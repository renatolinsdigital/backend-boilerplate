/**
 * Runs Vitest from a working directory with an upper-case Windows drive letter.
 *
 * Why: when a terminal or IDE starts in `d:\...` (lower case), Vitest 5 loads two copies of
 * itself (`d:` and `D:`) and every spec fails with "Cannot read properties of undefined
 * (reading 'config')". Restarting it from `D:\...` avoids that. Nothing changes elsewhere.
 *
 * Usage (see package.json): node scripts/vitest.mjs run [vitest options]
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitestEntry = path.join(cwd, 'node_modules', 'vitest', 'vitest.mjs');

if (!existsSync(vitestEntry)) {
  console.error('Vitest is not installed. Run `npm install` first.');
  process.exit(1);
}

const result = spawnSync(process.execPath, [vitestEntry, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
