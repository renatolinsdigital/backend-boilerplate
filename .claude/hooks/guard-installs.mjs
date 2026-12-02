#!/usr/bin/env node
// PreToolUse hook for Bash and PowerShell. Turns commands that bring new code onto the
// machine into a permission prompt, even when the assistant forgot to ask first
// (.claude/rules/ask-first.md). It is a safety net, not the question: ask in chat first.
//
// Restoring what a committed manifest already declares needs no prompt: `npm ci`,
// `npm install` with no package name, `docker compose up`, `docker build`.
// Calls to a local server (curl http://localhost:3000) are not downloads.

import fs from 'node:fs';
import path from 'node:path';

const LOCAL_HOST = /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?(\/|$)/i;
const PACKAGE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const SYSTEM_INSTALLERS = new Set([
  'winget',
  'choco',
  'scoop',
  'brew',
  'apt',
  'apt-get',
  'dnf',
  'yum',
  'pacman',
  'zypper',
]);
const DOWNLOADERS = new Set([
  'curl',
  'wget',
  'iwr',
  'irm',
  'invoke-webrequest',
  'invoke-restmethod',
  'start-bitstransfer',
]);
const SHELL_SINKS = new Set(['sh', 'bash', 'zsh', 'iex', 'invoke-expression']);

function readPayload() {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    return null;
  }
}

const programName = (token = '') =>
  token
    .replace(/^["']|["']$/g, '')
    .split(/[\\/]/)
    .pop()
    .toLowerCase()
    .replace(/\.(exe|cmd|bat|ps1)$/, '');

const isFlag = (token) => token.startsWith('-');

function splitSegments(command) {
  // keep `|` as its own boundary so "curl ... | sh" can be recognised
  return command
    .split(/&&|\|\||;|\n/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function tokenize(segment) {
  return segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
}

function hasLocalBin(name, cwd) {
  const bin = name.replace(/^["']|["']$/g, '');
  if (!bin || (bin.startsWith('@') === false && /[\\/:]/.test(bin))) return false;
  const binDirectory = path.join(cwd, 'node_modules', '.bin');
  return ['', '.cmd', '.ps1'].some((extension) =>
    fs.existsSync(path.join(binDirectory, bin + extension)),
  );
}

/** Returns a short description of what the command would bring in, or null when it is fine. */
function describeInstall(segment, cwd) {
  const tokens = tokenize(segment);
  const program = programName(tokens[0]);
  const args = tokens.slice(1);
  const subcommand = (args.find((arg) => !isFlag(arg)) ?? '').toLowerCase();
  const operands = args.filter((arg) => !isFlag(arg)).slice(1);

  if (PACKAGE_MANAGERS.has(program)) {
    if (['install', 'i', 'add'].includes(subcommand) && operands.length > 0)
      return `${program} ${subcommand} ${operands.join(' ')}`;
    if (['create', 'init'].includes(subcommand) && operands.length > 0)
      return `${program} ${subcommand} ${operands[0]}`;
    if (['dlx', 'x'].includes(subcommand))
      return `${program} ${subcommand} ${operands[0] ?? ''}`.trim();
    if (program === 'npm' && subcommand === 'exec') {
      return hasLocalBin(operands[0], cwd) ? null : `npm exec ${operands[0] ?? ''}`.trim();
    }
    return null;
  }

  if (program === 'npx' || program === 'bunx') {
    const target = args.find((arg) => !isFlag(arg));
    if (!target || hasLocalBin(target, cwd)) return null;
    return `${program} ${target} (not installed in this project)`;
  }

  if (['pip', 'pip3', 'pipx', 'uv', 'poetry', 'cargo', 'go', 'gem', 'composer'].includes(program)) {
    return ['install', 'add', 'get'].includes(subcommand)
      ? `${program} ${subcommand} ${operands.join(' ')}`.trim()
      : null;
  }

  if (SYSTEM_INSTALLERS.has(program)) {
    return ['install', 'add', 'upgrade'].includes(subcommand)
      ? `${program} ${subcommand} ${operands.join(' ')}`.trim()
      : null;
  }

  if (program === 'git' && ['clone', 'submodule'].includes(subcommand)) return `git ${subcommand}`;
  if (
    program === 'gh' &&
    (subcommand === 'extension' || (subcommand === 'repo' && operands[0] === 'clone'))
  )
    return `gh ${args.join(' ')}`;
  if (program === 'docker' && (subcommand === 'pull' || subcommand === 'run'))
    return `docker ${subcommand} ${operands.join(' ')}`.trim();
  if (program === 'code' && args.some((arg) => arg.startsWith('--install-extension')))
    return 'a VS Code extension';

  if (DOWNLOADERS.has(program)) {
    const target = args.find(
      (arg) => /^["']?https?:\/\//i.test(arg) || /^["']?[\w.-]+\.[a-z]{2,}\//i.test(arg),
    );
    if (!target || LOCAL_HOST.test(target.replace(/^["']|["']$/g, ''))) return null;
    return `a download from ${target.replace(/^["']|["']$/g, '')}`;
  }

  return null;
}

function pipesIntoShell(command) {
  const parts = command.split('|').map((part) => part.trim());
  if (parts.length < 2) return false;
  const [first, ...rest] = parts;
  const source = programName(tokenize(first)[0]);
  return (
    (DOWNLOADERS.has(source) || source === 'cat') &&
    rest.some((part) => SHELL_SINKS.has(programName(tokenize(part)[0])))
  );
}

export function findInstall(command, cwd = process.cwd()) {
  if (pipesIntoShell(command)) return 'a script piped into a shell (read it first)';

  for (const segment of splitSegments(command)) {
    const found = describeInstall(segment.split('|')[0].trim(), cwd);
    if (found) return found;
  }
  return null;
}

const payload = readPayload();
const command = payload?.tool_input?.command;

if (typeof command === 'string') {
  const found = findInstall(command, payload.cwd ?? process.cwd());

  if (found) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'ask',
          permissionDecisionReason: `This brings something new onto the machine: ${found}. The user decides what enters the project (.claude/rules/ask-first.md). Approve only if it was agreed in chat.`,
        },
      }),
    );
  }
}
