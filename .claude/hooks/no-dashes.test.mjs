import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { makeTemporaryDirectory, runHook } from './testHelpers.mjs';

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);
const directory = makeTemporaryDirectory();

function fileWith(name, content) {
  const filePath = path.join(directory, name);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
  return filePath;
}

const asHook = (filePath) =>
  runHook('no-dashes.mjs', { tool_name: 'Write', tool_input: { file_path: filePath } });

describe('no-dashes (as a hook)', () => {
  it('passes a file without em or en dashes, hyphenated words included', () => {
    const file = fileWith(
      'clean.md',
      'A scroll-driven, in-memory, server-rendered page.\nRanges: 1 to 16.\n',
    );

    assert.equal(asHook(file).exitCode, 0);
  });

  it('blocks the turn and lists the offending lines', () => {
    const file = fileWith(
      'dirty.md',
      `fine line\nit works ${EM_DASH} mostly\nrange 1${EN_DASH}16\n`,
    );

    const result = asHook(file);

    assert.equal(result.exitCode, 2);
    assert.match(result.stderr, /2: it works/);
    assert.match(result.stderr, /3: range 1/);
    assert.doesNotMatch(result.stderr, /1: fine line/);
  });

  it('ignores binary files, missing files, the lockfile and broken input', () => {
    const binary = path.join(directory, 'image.bin');
    fs.writeFileSync(binary, Buffer.from([0, 1, 2, 0xe2, 0x80, 0x94]));
    const lockfile = fileWith('package-lock.json', `{"x": "${EM_DASH}"}`);

    assert.equal(asHook(binary).exitCode, 0);
    assert.equal(asHook(path.join(directory, 'missing.md')).exitCode, 0);
    assert.equal(asHook(lockfile).exitCode, 0);
    assert.equal(runHook('no-dashes.mjs', 'not json').exitCode, 0);
  });
});

describe('no-dashes (--check)', () => {
  it('exits 0 for clean files and 1 when any file has a dash', () => {
    const clean = fileWith('a/clean.md', 'all good\n');
    const dirty = fileWith('a/dirty.md', `bad ${EM_DASH} line\n`);

    assert.equal(runHook('no-dashes.mjs', '', { args: ['--check', clean] }).exitCode, 0);

    const failing = runHook('no-dashes.mjs', '', { args: ['--check', clean, dirty] });
    assert.equal(failing.exitCode, 1);
    assert.match(failing.stderr, /dirty\.md/);
  });
});
