import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import zlib from 'node:zlib';

import { makeTemporaryDirectory, runHook } from './testHelpers.mjs';

function project() {
  const root = makeTemporaryDirectory('prompt-history-');
  return { root, environment: { CLAUDE_PROJECT_DIR: root } };
}

const submit = (prompt, { root, environment }, session = 'abcdef123456') =>
  runHook(
    'prompt-history.mjs',
    { hook_event_name: 'UserPromptSubmit', session_id: session, prompt },
    { environment, cwd: root },
  );

const record = (root) =>
  fs
    .readFileSync(path.join(root, '.claude', 'prompt-history.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

describe('prompt-history', () => {
  it('records each prompt with its date and session, oldest first', () => {
    const p = project();

    assert.equal(submit('first prompt', p).exitCode, 0);
    assert.equal(submit('second prompt', p, 'zzzz9999').exitCode, 0);

    const entries = record(p.root);
    assert.deepEqual(
      entries.map((entry) => entry.prompt),
      ['first prompt', 'second prompt'],
    );
    assert.equal(entries[1].session, 'zzzz9999');
    assert.ok(!Number.isNaN(Date.parse(entries[0].at)));
  });

  it('builds a .docx that is a valid ZIP holding every prompt, XML-escaped', () => {
    const p = project();
    submit('say <b>hello</b> & goodbye', p);
    submit('line one\nline two', p);

    const docx = fs.readFileSync(path.join(p.root, 'prompt_history.docx'));
    const text = docx.toString('utf8');

    assert.equal(docx.subarray(0, 2).toString(), 'PK');
    for (const part of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml']) {
      assert.ok(text.includes(part), part);
    }
    assert.ok(text.includes('say &lt;b&gt;hello&lt;/b&gt; &amp; goodbye'));
    assert.ok(
      text.includes(
        'line one</w:t></w:r><w:r><w:br/></w:r><w:r><w:t xml:space="preserve">line two',
      ),
    );
    assert.ok(!text.includes('<b>hello</b>'));
  });

  it('writes correct checksums, so Word accepts the file', () => {
    const p = project();
    submit('anything', p);
    const docx = fs.readFileSync(path.join(p.root, 'prompt_history.docx'));

    // walk the local file headers and compare each stored CRC with a recomputed one
    let offset = 0;
    let parts = 0;
    while (docx.readUInt32LE(offset) === 0x04034b50) {
      const crc = docx.readUInt32LE(offset + 14);
      const size = docx.readUInt32LE(offset + 18);
      const nameLength = docx.readUInt16LE(offset + 26);
      const dataStart = offset + 30 + nameLength;

      assert.equal(zlib.crc32(docx.subarray(dataStart, dataStart + size)), crc);
      offset = dataStart + size;
      parts++;
    }
    assert.equal(parts, 3);
  });

  it('keeps the .docx in step with the record, and --rebuild repairs a deleted copy', () => {
    const p = project();
    submit('one', p);
    fs.rmSync(path.join(p.root, 'prompt_history.docx'));

    assert.equal(
      runHook('prompt-history.mjs', '', {
        args: ['--rebuild'],
        environment: p.environment,
        cwd: p.root,
      }).exitCode,
      0,
    );
    assert.ok(fs.existsSync(path.join(p.root, 'prompt_history.docx')));
  });

  it('--dump prints the history, and --last limits it', () => {
    const p = project();
    for (const prompt of ['alpha', 'bravo', 'charlie']) submit(prompt, p);

    const all = runHook('prompt-history.mjs', '', {
      args: ['--dump'],
      environment: p.environment,
      cwd: p.root,
    });
    const last = runHook('prompt-history.mjs', '', {
      args: ['--dump', '--last', '1'],
      environment: p.environment,
      cwd: p.root,
    });

    assert.match(all.stdout, /alpha[\s\S]*bravo[\s\S]*charlie/);
    assert.match(last.stdout, /charlie/);
    assert.doesNotMatch(last.stdout, /alpha|bravo/);
  });

  it('never blocks a prompt: empty prompts, broken input and unwritable folders all exit 0', () => {
    const p = project();

    assert.equal(submit('   ', p).exitCode, 0);
    assert.equal(
      runHook('prompt-history.mjs', 'not json', { environment: p.environment, cwd: p.root })
        .exitCode,
      0,
    );
    assert.equal(fs.existsSync(path.join(p.root, '.claude', 'prompt-history.jsonl')), false);

    const blocked = project();
    fs.writeFileSync(path.join(blocked.root, '.claude'), 'a file where the folder should be');
    assert.equal(submit('hello', blocked).exitCode, 0);
  });
});
