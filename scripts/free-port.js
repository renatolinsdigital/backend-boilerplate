/**
 * Frees a TCP port by killing the process that is LISTENING on it.
 *
 * Usage: node scripts/free-port.js [port]   (defaults to PORT from .env, then 3000)
 *
 * Only listening sockets are matched, so client connections to the port
 * (e.g. a browser tab) are never killed.
 */
const { execFile } = require('child_process');

require('dotenv').config({ quiet: true });

const rawPort = process.argv[2] || process.env.PORT || '3000';
const port = Number(rawPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Invalid port: ${rawPort}`);
  process.exit(1);
}

function run(command, args) {
  return new Promise((resolve) => {
    execFile(command, args, (_error, stdout) => resolve(stdout || ''));
  });
}

async function findListeningPids() {
  if (process.platform === 'win32') {
    const output = await run('netstat', ['-ano', '-p', 'tcp']);
    const pids = new Set();

    for (const line of output.split(/\r?\n/)) {
      // Columns: Proto  Local Address  Foreign Address  State  PID
      const [, localAddress, , state, pid] = line.trim().split(/\s+/);
      if (state === 'LISTENING' && localAddress?.endsWith(`:${port}`) && pid && pid !== '0') {
        pids.add(pid);
      }
    }

    return [...pids];
  }

  const output = await run('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN']);
  return output
    .split('\n')
    .map((pid) => pid.trim())
    .filter(Boolean);
}

async function main() {
  console.log(`Attempting to free port ${port}...`);

  const pids = await findListeningPids();

  if (pids.length === 0) {
    console.log(`No process is listening on port ${port}`);
    return;
  }

  for (const pid of pids) {
    try {
      process.kill(Number(pid), 'SIGKILL');
      console.log(`✓ Killed process ${pid} on port ${port}`);
    } catch (error) {
      console.error(`Failed to kill process ${pid}:`, error.message);
    }
  }
}

main();
