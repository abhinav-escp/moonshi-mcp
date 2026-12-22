import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BIN = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'moonshi-mcp.mjs');

function runStdio(messages, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN], {
      env: { ...process.env, MOONSHI_API_KEY: '', ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      const lines = stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
      resolve({ code, lines, stderr });
    });
    for (const m of messages) {
      child.stdin.write(JSON.stringify(m) + '\n');
    }
    child.stdin.end();
  });
}

test('initialize, tools/list, prompts, and moonshi_formats work locally without API key', async () => {
  const { code, lines, stderr } = await runStdio([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'ping' },
    { jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 4, method: 'prompts/list', params: {} },
    { jsonrpc: '2.0', id: 5, method: 'prompts/get', params: { name: 'cold_email', arguments: { recipient: 'VP Eng at Acme', offer: 'cut build times 40%' } } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'moonshi_formats', arguments: {} } },
    { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'moonshi_write', arguments: { prompt: 'hello' } } },
  ]);
  assert.equal(code, 0, stderr);
  assert.equal(stderr, '');
  const byId = Object.fromEntries(lines.map((m) => [m.id, m]));
  assert.equal(byId[1].result.serverInfo.name, 'moonshi');
  assert.equal(byId[1].result.serverInfo.version, '1.1.0');
  assert.equal(byId[1].result.protocolVersion, '2025-03-26');
  assert.ok(byId[1].result.capabilities.prompts);
  assert.deepEqual(byId[2].result, {});
  assert.deepEqual(
    byId[3].result.tools.map((t) => t.name),
    ['moonshi_write', 'moonshi_rewrite', 'moonshi_voice', 'moonshi_balance', 'moonshi_formats'],
  );
  assert.ok(byId[3].result.tools.every((t) => t.annotations && typeof t.annotations.readOnlyHint === 'boolean'));
  assert.deepEqual(
    byId[4].result.prompts.map((p) => p.name),
    ['linkedin_from_git', 'x_thread_from_notes', 'cold_email', 'de_slop', 'setup_voice'],
  );
  assert.match(byId[5].result.messages[0].content.text, /VP Eng at Acme/);
  assert.equal(byId[6].result.isError, false);
  assert.match(byId[6].result.content[0].text, /linkedin/i);
  assert.equal(byId[7].result.isError, true);
  assert.match(byId[7].result.content[0].text, /MOONSHI_API_KEY/);
});
