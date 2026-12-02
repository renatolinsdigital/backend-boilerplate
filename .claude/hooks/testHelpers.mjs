import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hooksDirectory = path.dirname(fileURLToPath(import.meta.url));

/** Runs a hook script the way Claude Code does: the JSON payload arrives on stdin. */
export function runHook(hookFileName, payload, { environment = {}, args = [], cwd } = {}) {
  const result = spawnSync(process.execPath, [path.join(hooksDirectory, hookFileName), ...args], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload ?? {}),
    encoding: 'utf8',
    cwd,
    env: { ...process.env, ...environment },
  });

  let output = null;
  try {
    output = result.stdout ? JSON.parse(result.stdout) : null;
  } catch {
    output = null;
  }

  return { exitCode: result.status, stdout: result.stdout, stderr: result.stderr, output };
}

/** 'allow' | 'ask' | 'deny' as printed by a PreToolUse hook, or null when it stayed silent. */
export function permissionDecisionOf(hookResult) {
  return hookResult.output?.hookSpecificOutput?.permissionDecision ?? null;
}

export function makeTemporaryDirectory(prefix = 'backend-boilerplate-hooks-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
