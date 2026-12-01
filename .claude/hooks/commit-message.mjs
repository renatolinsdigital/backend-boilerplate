#!/usr/bin/env node
// Checks a commit message against Conventional Commits 1.0.0 (.claude/rules/commits.md).
// Git runs it as the commit-msg hook with the path of the message file; a malformed header
// exits 1 with the reasons and git aborts the commit. Wired in .husky/commit-msg:
//
//   node .claude/hooks/commit-message.mjs "$1"
//
// Messages that git writes itself (merges, reverts, fixup! and squash!) pass.

import fs from 'node:fs';

const COMMIT_TYPES = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'test',
  'docs',
  'style',
  'build',
  'ci',
  'chore',
  'revert',
];
const MAX_HEADER_LENGTH = 72;
const HEADER_PATTERN = /^(?<type>[^\s(!:]+)(?:\((?<scope>[^()]*)\))?!?:(?<description>.*)$/;
const GIT_WRITTEN_HEADER = /^(Merge |Revert "|(fixup|squash|amend)! )/;
// `git commit -v` appends the diff below this line; git drops it, and so do we
const SCISSORS_LINE = /^# -+ >8 -+$/;
const EXAMPLES = ['feat(auth): add password reset by email', 'fix: keep refresh tokens single use'];

function meaningfulLines(message) {
  const lines = [];

  for (const line of message.split(/\r?\n/)) {
    if (SCISSORS_LINE.test(line)) break;
    if (!line.startsWith('#')) lines.push(line.trimEnd());
  }

  while (lines.length && !lines[0]) lines.shift();
  return lines;
}

export function findProblems(message) {
  const lines = meaningfulLines(message);
  // Git aborts an empty message on its own
  if (!lines.length) return [];

  const [header, lineAfterHeader] = lines;
  if (GIT_WRITTEN_HEADER.test(header)) return [];

  const problems = [];
  const match = HEADER_PATTERN.exec(header);

  if (!match) {
    problems.push(`The header "${header}" is not in the form "type(scope): description".`);
  } else {
    const { type, scope, description } = match.groups;

    if (!COMMIT_TYPES.includes(type)) {
      problems.push(`"${type}" is not a commit type. Use one of: ${COMMIT_TYPES.join(', ')}.`);
    }
    if (scope !== undefined && !scope.trim()) {
      problems.push('The scope in brackets is empty: name the area, or drop the brackets.');
    }
    if (!description.trim()) {
      problems.push('The description after the colon is empty.');
    } else if (!/^ \S/.test(description)) {
      problems.push('Write exactly one space after the colon.');
    } else {
      if (/^ [A-Z][a-z]/.test(description)) {
        problems.push(
          'The description starts with a capital letter: write "add password reset", not "Add password reset".',
        );
      }
      if (description.endsWith('.'))
        problems.push('The description ends with a full stop: drop it.');
    }
  }

  const headerLength = [...header].length;
  if (headerLength > MAX_HEADER_LENGTH) {
    problems.push(
      `The header is ${headerLength} characters long: keep it to ${MAX_HEADER_LENGTH} or fewer.`,
    );
  }
  if (lineAfterHeader) problems.push('Leave a blank line between the header and the body.');

  return problems;
}

function run(messageFilePath) {
  if (!messageFilePath) {
    process.stderr.write('Usage: node .claude/hooks/commit-message.mjs <commit message file>\n');
    return 1;
  }

  let message;
  try {
    message = fs.readFileSync(messageFilePath, 'utf8');
  } catch (error) {
    process.stderr.write(
      `Could not read the commit message at ${messageFilePath}: ${error.message}\n`,
    );
    return 1;
  }

  const problems = findProblems(message);
  if (!problems.length) return 0;

  process.stderr.write(
    [
      'Commit message rejected: it does not follow Conventional Commits (.claude/rules/commits.md).',
      ...problems.map((problem) => `  ${problem}`),
      'A header looks like:',
      ...EXAMPLES.map((example) => `  ${example}`),
      `The message is kept in ${messageFilePath}; fix it and commit again.`,
    ].join('\n') + '\n',
  );
  return 1;
}

process.exitCode = run(process.argv[2]);
