import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { permissionDecisionOf, runHook } from './testHelpers.mjs';

const decisionFor = (toolName, toolInput) =>
  permissionDecisionOf(
    runHook('protect-secrets.mjs', { tool_name: toolName, tool_input: toolInput }),
  );

describe('protect-secrets', () => {
  it('denies reading an env file or a private key', () => {
    for (const filePath of [
      '.env',
      'apps/api/.env.local',
      'C:\\app\\.env.production',
      'certs/server.key',
      'deploy.pem',
      'id_ed25519',
    ]) {
      assert.equal(decisionFor('Read', { file_path: filePath }), 'deny', filePath);
    }
  });

  it('lets the example env file be read, since it holds names and not values', () => {
    for (const filePath of ['.env.example', '.env.sample', '.env.production.example']) {
      assert.equal(decisionFor('Read', { file_path: filePath }), null, filePath);
    }
  });

  it('asks before writing a secrets file, but not the example', () => {
    assert.equal(decisionFor('Write', { file_path: '.env', content: 'A=1' }), 'ask');
    assert.equal(decisionFor('Edit', { file_path: 'config/prod.pem' }), 'ask');
    assert.equal(decisionFor('Write', { file_path: '.env.example', content: 'A=' }), null);
  });

  it('denies shell commands that print a secrets file', () => {
    for (const command of [
      'cat .env',
      'Get-Content src/.env.local',
      'grep DATABASE_URL .env',
      'head -n 3 .env.production',
      "node -e \"console.log(require('fs').readFileSync('.env', 'utf8'))\"",
      'cat < .env',
    ]) {
      assert.equal(decisionFor('Bash', { command }), 'deny', command);
    }
  });

  it('lets commands that copy the example or only mention process.env through', () => {
    for (const command of [
      'cp .env.example .env',
      'cat .env.example',
      'grep -rn "process.env.PORT" src',
      'npm run build',
    ]) {
      assert.equal(decisionFor('Bash', { command }), null, command);
    }
  });

  it('denies a grep aimed at an env file, and allows one aimed at source', () => {
    assert.equal(decisionFor('Grep', { pattern: 'SECRET', path: '.env' }), 'deny');
    assert.equal(decisionFor('Grep', { pattern: 'SECRET', path: 'src' }), null);
  });

  it('stays silent for tools it does not judge and for broken input', () => {
    assert.equal(decisionFor('WebSearch', { query: '.env' }), null);
    assert.equal(permissionDecisionOf(runHook('protect-secrets.mjs', 'not json')), null);
  });
});
