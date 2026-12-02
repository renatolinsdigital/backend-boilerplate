/**
 * Checks the Mermaid diagrams in the Markdown files so that no label gets cut off.
 *
 * Mermaid sizes a node from the width of its text, and renderers (GitHub, VS Code, mermaid-cli)
 * clip text that is long, unquoted or full of markup. These rules keep labels safe everywhere
 * and are written down in .claude/rules/room-docs.md:
 *
 *   - every flowchart label and edge label is quoted:   A["text"]   A -->|"text"| B
 *   - at most 24 characters per line and 4 lines per label; break lines with <br/>
 *   - sequence diagrams: at most 44 characters per message line, 36 per note, 24 per alias
 *   - no backticks and no HTML other than <br/>
 *   - at most 14 nodes in one flowchart: split the diagram before it needs scrolling
 *
 * Usage: node scripts/check-mermaid.mjs [file.md ...]   (default: README, AGENTS, docs, .claude)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITS = {
  labelLine: 24,
  labelLines: 4,
  messageLine: 44,
  noteLine: 36,
  alias: 24,
  flowchartNodes: 14,
};

const OPENERS = String.raw`\(\[|\[\(|\(\(|\[\[|\[|\(|\{`;
const CLOSERS = String.raw`\]\)|\)\]|\)\)|\]\]|\]|\)|\}`;
const QUOTED_NODE = new RegExp(`(${OPENERS})"([^"]*)"(${CLOSERS})`, 'g');
// the lookahead also rejects a nested opener, so `(["x"])` is not read as `(` followed by `[`
const UNQUOTED_NODE = new RegExp(`(?:^|[\\s&;>-])([A-Za-z_][\\w]*)(${OPENERS})(?!["\\[(])`);
const QUOTED_EDGE = /\|"([^"]*)"\|/g;
const UNQUOTED_EDGE = /\|(?!")([^|]+)\|/;
const FLOW_KEYWORDS = new Set([
  'flowchart',
  'graph',
  'subgraph',
  'end',
  'direction',
  'TD',
  'TB',
  'BT',
  'RL',
  'LR',
  'classDef',
  'class',
  'style',
  'linkStyle',
  'click',
]);
const SKIPPED_FLOW_LINES = /^\s*(classDef|class|style|linkStyle|click|%%)\b/;

function labelProblems(text, { maxLine, subject }) {
  const problems = [];
  const lines = text.split('<br/>');

  if (lines.length > LIMITS.labelLines) {
    problems.push(
      `${subject} "${text}" has ${lines.length} lines (max ${LIMITS.labelLines}): shorten it`,
    );
  }
  for (const line of lines) {
    if (line.length > maxLine) {
      problems.push(
        `${subject} line "${line}" is ${line.length} characters (max ${maxLine}): break it with <br/>`,
      );
    }
  }
  return problems;
}

function textProblems(line) {
  const problems = [];

  if (line.includes('`'))
    problems.push(
      'contains a backtick: markdown strings and code spans are clipped by some renderers',
    );

  const html = line.replace(/<br\/>/g, '').match(/<\/?[a-zA-Z][^>]*>/);
  if (html) problems.push(`contains HTML ${html[0]}: only <br/> is allowed`);

  return problems;
}

function flowchartNodeIds(line) {
  const stripped = line
    .replace(QUOTED_NODE, '')
    .replace(QUOTED_EDGE, '')
    .replace(/"[^"]*"/g, '');

  return [...stripped.matchAll(/[A-Za-z_]\w*/g)]
    .map((match) => match[0])
    .filter((token) => !FLOW_KEYWORDS.has(token));
}

function checkFlowchart(lines) {
  const problems = [];
  const nodes = new Set();

  lines.forEach(({ text, number }, index) => {
    if (index === 0 || SKIPPED_FLOW_LINES.test(text)) return;

    for (const message of textProblems(text)) problems.push({ number, message });

    // Look for unquoted labels outside the quoted ones: "pipe (body)" is fine inside quotes
    const outsideQuotes = text.replace(/"[^"]*"/g, '""');
    const unquotedNode = UNQUOTED_NODE.exec(outsideQuotes);
    if (unquotedNode) {
      problems.push({
        number,
        message: `label of node ${unquotedNode[1]} is not quoted: write ${unquotedNode[1]}["text"]`,
      });
    }
    if (UNQUOTED_EDGE.test(outsideQuotes)) {
      problems.push({ number, message: 'edge label is not quoted: write -->|"text"|' });
    }

    for (const match of text.matchAll(QUOTED_NODE)) {
      for (const message of labelProblems(match[2], {
        maxLine: LIMITS.labelLine,
        subject: 'label',
      })) {
        problems.push({ number, message });
      }
    }
    for (const match of text.matchAll(QUOTED_EDGE)) {
      for (const message of labelProblems(match[1], {
        maxLine: LIMITS.labelLine,
        subject: 'edge label',
      })) {
        problems.push({ number, message });
      }
    }

    if (/-->|---|-\.|==>|--[ox]|~~~/.test(text) || QUOTED_NODE.test(text)) {
      QUOTED_NODE.lastIndex = 0;
      flowchartNodeIds(text).forEach((id) => nodes.add(id));
    }
  });

  if (nodes.size > LIMITS.flowchartNodes) {
    problems.push({
      number: lines[0].number,
      message: `${nodes.size} nodes (max ${LIMITS.flowchartNodes}): split the diagram`,
    });
  }
  return problems;
}

function checkSequence(lines) {
  const problems = [];

  lines.forEach(({ text, number }, index) => {
    if (index === 0) return;
    for (const message of textProblems(text)) problems.push({ number, message });

    const alias = /^\s*(?:participant|actor)\s+\S+\s+as\s+(.+?)\s*$/.exec(text);
    if (alias && alias[1].length > LIMITS.alias) {
      problems.push({
        number,
        message: `participant alias "${alias[1]}" is ${alias[1].length} characters (max ${LIMITS.alias})`,
      });
    }

    const note = /^\s*Note\s+(?:over|left of|right of)\s+[^:]+:\s*(.+)$/i.exec(text);
    if (note) {
      for (const message of labelProblems(note[1], { maxLine: LIMITS.noteLine, subject: 'note' }))
        problems.push({ number, message });
      return;
    }

    const block = /^\s*(?:loop|alt|else|opt|par|and|critical|break|rect)\b\s*(.*)$/i.exec(text);
    if (block && block[1]) {
      for (const message of labelProblems(block[1], {
        maxLine: LIMITS.noteLine,
        subject: 'block title',
      }))
        problems.push({ number, message });
      return;
    }

    const arrow = /^\s*[\w ]+?\s*(?:--?>>|--?>|--?x|--?\)|<<--?>>)\+?-?\s*[\w ]+?\s*:\s*(.+)$/.exec(
      text,
    );
    if (arrow) {
      for (const message of labelProblems(arrow[1], {
        maxLine: LIMITS.messageLine,
        subject: 'message',
      }))
        problems.push({ number, message });
    }
  });
  return problems;
}

function checkStateOrEr(lines) {
  const problems = [];

  lines.forEach(({ text, number }, index) => {
    if (index === 0) return;
    for (const message of textProblems(text)) problems.push({ number, message });

    const relation = /(?:-->|\|\|--|}o--|--o\{|\.\.|--)[^:]*:\s*"?([^"]+)"?\s*$/.exec(text);
    if (relation) {
      for (const message of labelProblems(relation[1].trim(), {
        maxLine: LIMITS.labelLine,
        subject: 'relation label',
      })) {
        problems.push({ number, message });
      }
    }

    const stateName = /state\s+"([^"]+)"\s+as/.exec(text);
    if (stateName) {
      for (const message of labelProblems(stateName[1], {
        maxLine: LIMITS.labelLine,
        subject: 'state name',
      }))
        problems.push({ number, message });
    }
  });
  return problems;
}

/** Returns [{ number, message }] for one diagram; `lines` are { text, number } without the fence. */
export function checkDiagram(lines) {
  const first = (lines[0]?.text ?? '').trim();

  if (/^(flowchart|graph)\b/.test(first)) return checkFlowchart(lines);
  if (/^sequenceDiagram\b/.test(first)) return checkSequence(lines);
  return checkStateOrEr(lines);
}

/** Finds every ```mermaid block in a Markdown text and checks it. */
export function checkMarkdown(markdown, file = 'input.md') {
  const problems = [];
  const lines = markdown.split(/\r?\n/);
  let block = null;

  lines.forEach((text, index) => {
    const number = index + 1;

    if (!block && /^\s*```mermaid\s*$/.test(text)) {
      block = [];
    } else if (block && /^\s*```\s*$/.test(text)) {
      const found = block.length ? checkDiagram(block) : [];
      for (const { number: line, message } of found) problems.push(`${file}:${line}: ${message}`);
      block = null;
    } else if (block && text.trim() && !text.trim().startsWith('%%')) {
      block.push({ text, number });
    }
  });

  return problems;
}

function* markdownFiles(directory) {
  for (const entry of readdirSync(directory)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'generated') continue;
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) yield* markdownFiles(full);
    else if (entry.endsWith('.md')) yield full;
  }
}

function main() {
  const given = process.argv.slice(2);
  const files = given.length
    ? given
    : [...['README.md', 'AGENTS.md'], ...markdownFiles('docs'), ...markdownFiles('.claude')];

  let diagrams = 0;
  const problems = [];

  for (const file of files) {
    let markdown;
    try {
      markdown = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    diagrams += (markdown.match(/^\s*```mermaid\s*$/gm) ?? []).length;
    problems.push(...checkMarkdown(markdown, file.replaceAll('\\', '/')));
  }

  if (problems.length) {
    console.error(problems.join('\n'));
    console.error(
      `\n${problems.length} Mermaid problem(s). The rules are in .claude/rules/room-docs.md.`,
    );
    process.exitCode = 1;
  } else {
    console.log(`Mermaid check passed: ${diagrams} diagram(s) in ${files.length} file(s).`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
