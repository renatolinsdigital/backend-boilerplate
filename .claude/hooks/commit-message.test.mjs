import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { makeTemporaryDirectory, runHook } from './testHelpers.mjs';

const directory = makeTemporaryDirectory();
let counter = 0;

function check(message) {
  const file = path.join(directory, `COMMIT_EDITMSG_${counter++}`);
  fs.writeFileSync(file, message);
  return runHook('commit-message.mjs', '', { args: [file] });
}

describe('commit-message', () => {
  it('accepts well-formed headers', () => {
    for (const header of [
      'feat: add refresh tokens',
      'fix(auth): keep refresh tokens single use',
      'feat!: change the error shape',
      'refactor(users): split the password service',
      'docs: add lessons learned',
      'build(deps): bump zod',
    ]) {
      assert.equal(check(`${header}\n`).exitCode, 0, header);
    }
  });

  it('accepts a body and footers after a blank line', () => {
    const message =
      'fix: stop leaking errors\n\nThe filter forwarded raw messages.\n\nRefs: ENG-12\nBREAKING CHANGE: bodies changed\n';

    assert.equal(check(message).exitCode, 0);
  });

  it('passes the messages git writes itself and ignores comments', () => {
    assert.equal(check('Merge branch "x" into main\n').exitCode, 0);
    assert.equal(check('Revert "feat: add x"\n').exitCode, 0);
    assert.equal(check('fixup! feat: add x\n').exitCode, 0);
    assert.equal(check('# only a comment\n').exitCode, 0);
    assert.equal(check('fix: ok\n# Please enter the commit message\n').exitCode, 0);
  });

  it('rejects a header that is not Conventional Commits, with the reason', () => {
    const cases = [
      ['Added password reset', /not in the form/],
      ['wip: stuff', /not a commit type/],
      ['feat(): add x', /scope in brackets is empty/],
      ['feat:add x', /exactly one space/],
      ['feat: Add x', /capital letter/],
      ['feat: add x.', /full stop/],
      ['feat: ', /description after the colon is empty/],
      [`feat: ${'x'.repeat(80)}`, /characters long/],
      ['feat: add x\nbody without a blank line', /blank line/],
    ];

    for (const [message, expected] of cases) {
      const result = check(`${message}\n`);
      assert.equal(result.exitCode, 1, message);
      assert.match(result.stderr, expected, message);
    }
  });

  it('shows an example header and where the message is kept', () => {
    const result = check('nope\n');

    assert.match(result.stderr, /feat\(auth\): add password reset by email/);
    assert.match(result.stderr, /COMMIT_EDITMSG/);
  });

  it('fails clearly when no file is given or the file is missing', () => {
    assert.equal(runHook('commit-message.mjs', '').exitCode, 1);
    assert.equal(
      runHook('commit-message.mjs', '', { args: [path.join(directory, 'missing')] }).exitCode,
      1,
    );
  });
});
