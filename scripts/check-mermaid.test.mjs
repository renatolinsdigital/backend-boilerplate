import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkMarkdown } from './check-mermaid.mjs';

const diagram = (body) => `# Doc\n\n\`\`\`mermaid\n${body}\n\`\`\`\n`;
const problemsOf = (body) => checkMarkdown(diagram(body), 'doc.md');

describe('check-mermaid: flowcharts', () => {
  it('accepts quoted labels that are short and broken with <br/>', () => {
    const problems = problemsOf(
      [
        'flowchart TD',
        '  A["Request"] -->|"validated"| B["Pipe<br/>(Zod)"]',
        '  B --> C{"Allowed?"}',
        '  C -->|"yes"| D(["Controller"])',
      ].join('\n'),
    );

    assert.deepEqual(problems, []);
  });

  it('allows brackets, parentheses and pipes inside a quoted label', () => {
    assert.deepEqual(
      problemsOf('flowchart LR\n  A["pipe (body) | x[0]"] -->|"a | b"| B["ok"]'),
      [],
    );
  });

  it('rejects an unquoted node label, naming the node', () => {
    const [problem] = problemsOf('flowchart LR\n  A[Plain label] --> B["ok"]');

    assert.match(problem, /doc\.md:5: label of node A is not quoted/);
  });

  it('rejects an unquoted edge label', () => {
    assert.match(
      problemsOf('flowchart LR\n  A["a"] -->|text| B["b"]')[0],
      /edge label is not quoted/,
    );
  });

  it('rejects a label line longer than 24 characters and says how to fix it', () => {
    const [problem] = problemsOf(
      'flowchart LR\n  A["This label is far too long to fit"] --> B["ok"]',
    );

    assert.match(problem, /is 33 characters \(max 24\): break it with <br\/>/);
  });

  it('accepts the same text once it is broken into short lines', () => {
    assert.deepEqual(
      problemsOf('flowchart LR\n  A["This label is far<br/>too long to fit"] --> B["ok"]'),
      [],
    );
  });

  it('rejects more than 4 lines in a label', () => {
    const problems = problemsOf('flowchart LR\n  A["a<br/>b<br/>c<br/>d<br/>e"] --> B["ok"]');

    assert.match(problems[0], /5 lines \(max 4\)/);
  });

  it('rejects backticks and HTML other than <br/>', () => {
    assert.match(problemsOf('flowchart LR\n  A["`code`"] --> B["ok"]')[0], /backtick/);
    assert.match(problemsOf('flowchart LR\n  A["<b>bold</b>"] --> B["ok"]')[0], /HTML <b>/);
  });

  it('rejects a diagram with more than 14 nodes', () => {
    const edges = Array.from(
      { length: 15 },
      (_, i) => `  N${i}["n${i}"] --> N${i + 1}["n${i + 1}"]`,
    );
    const problems = problemsOf(['flowchart TD', ...edges].join('\n'));

    assert.match(problems.at(-1), /16 nodes \(max 14\): split the diagram/);
  });

  it('ignores style lines and comments', () => {
    assert.deepEqual(
      problemsOf(
        'flowchart LR\n  %% a comment with [brackets]\n  A["a"] --> B["b"]\n  classDef warn fill:#fdd\n  class A warn',
      ),
      [],
    );
  });
});

describe('check-mermaid: sequence diagrams', () => {
  it('accepts short messages, notes and aliases', () => {
    const problems = problemsOf(
      [
        'sequenceDiagram',
        '  participant C as Client',
        '  participant A as API',
        '  C->>A: POST /auth/login',
        '  A-->>C: access + refresh token',
        '  Note over C,A: single use tokens',
      ].join('\n'),
    );

    assert.deepEqual(problems, []);
  });

  it('rejects a message longer than 44 characters', () => {
    const [problem] = problemsOf('sequenceDiagram\n  C->>A: ' + 'x'.repeat(50));

    assert.match(problem, /message line .* is 50 characters \(max 44\)/);
  });

  it('rejects a long note and a long alias', () => {
    assert.match(
      problemsOf('sequenceDiagram\n  Note over C,A: ' + 'y'.repeat(40))[0],
      /note line .* \(max 36\)/,
    );
    assert.match(
      problemsOf('sequenceDiagram\n  participant A as ' + 'z'.repeat(30))[0],
      /alias .* \(max 24\)/,
    );
  });

  it('accepts a long message split with <br/>', () => {
    assert.deepEqual(
      problemsOf(
        'sequenceDiagram\n  C->>A: first part of the message<br/>second part of the message',
      ),
      [],
    );
  });
});

describe('check-mermaid: other diagrams and the document', () => {
  it('checks state and ER relationship labels', () => {
    assert.deepEqual(
      problemsOf('stateDiagram-v2\n  [*] --> Active\n  Active --> Revoked: reused'),
      [],
    );
    assert.match(
      problemsOf('stateDiagram-v2\n  Active --> Revoked: ' + 'q'.repeat(30))[0],
      /relation label/,
    );
    assert.deepEqual(
      problemsOf('erDiagram\n  User ||--o{ RefreshToken : "owns"\n  User {\n    int id\n  }'),
      [],
    );
  });

  it('reports the line number of the offending diagram line in the document', () => {
    const markdown = [
      '# Title',
      '',
      'text',
      '',
      '```mermaid',
      'flowchart TD',
      '  A[bad] --> B["ok"]',
      '```',
    ].join('\n');

    assert.match(checkMarkdown(markdown, 'x.md')[0], /^x\.md:7: /);
  });

  it('ignores code blocks that are not mermaid and files without diagrams', () => {
    assert.deepEqual(checkMarkdown('```js\nconst a = [bad] --> b;\n```\n'), []);
    assert.deepEqual(checkMarkdown('no diagrams here'), []);
  });
});
