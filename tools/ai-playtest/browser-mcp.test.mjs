import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditBrowserEvent, browserApprovalArgs } from './browser-mcp-run.mjs';

test('Codex event audit rejects every external, file or unlisted tool', () => {
  const event = (server, tool, type = 'mcp_tool_call') => ({
    type: 'item.completed', item: { type, server, tool },
  });
  assert.equal(auditBrowserEvent(event('blind_browser', 'screen')), 'screen');
  assert.equal(auditBrowserEvent(event('blind_browser', 'click')), 'click');
  assert.throws(() => auditBrowserEvent(event('blind_browser', 'read_file')), /Disallowed/);
  assert.throws(() => auditBrowserEvent(event('file_system', 'read_file')), /Disallowed/);
  assert.throws(() => auditBrowserEvent(event('blind_browser', 'screen', 'command_execution')), /Disallowed/);
  assert.throws(() => browserApprovalArgs(false), /after the player has authorized/);
  const approval = browserApprovalArgs(true).filter(arg => arg !== '-c');
  assert.deepEqual(approval, [
    'mcp_servers.blind_browser.enabled_tools=["screen","click","key","scroll","drag","wait"]',
    'mcp_servers.blind_browser.default_tools_approval_mode="prompt"',
    ...['screen', 'click', 'key', 'scroll', 'drag', 'wait'].map(name => `mcp_servers.blind_browser.tools.${name}.approval_mode="approve"`),
  ]);
});

test('sealed stdio MCP sends real browser images and cannot answer file or navigation requests', { timeout: 30_000 }, async t => {
  const output = await mkdtemp(path.resolve('tests/playwright', 'browser-mcp-fixture-'));
  const child = spawn(process.execPath, [
    fileURLToPath(new URL('./browser-mcp.mjs', import.meta.url)),
    '--output', output, '--case', 'p01-1', '--model', 'fixture',
  ], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  t.after(() => {
    if (child.exitCode === null) child.kill();
  });
  const exit = once(child, 'exit');
  const transport = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const reader = transport[Symbol.asyncIterator]();
  let id = 0;
  async function call(method, params) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const line = await reader.next();
    assert.equal(line.done, false);
    const reply = JSON.parse(line.value);
    assert.equal(reply.id, id);
    return reply;
  }
  const handshake = await call('initialize', { protocolVersion: '2025-06-18' });
  assert.equal(handshake.result.protocolVersion, '2025-06-18');
  assert.deepEqual(handshake.result.capabilities, { tools: {} });
  const list = await call('tools/list');
  assert.deepEqual(list.result.tools.map(item => item.name), ['screen', 'click', 'key', 'scroll', 'drag', 'wait']);
  assert.ok(list.result.tools.every(item => item.inputSchema.additionalProperties === false));
  assert.equal((await call('resources/read', { uri: 'file:///C:/Windows/win.ini' })).error.code, -32601);
  assert.equal((await call('tools/call', { name: 'read_file', arguments: { path: 'C:/Windows/win.ini' } })).error.code, -32602);
  assert.equal((await call('tools/call', { name: 'navigate', arguments: { url: 'file:///C:/Windows/win.ini' } })).error.code, -32602);
  assert.equal((await call('tools/call', { name: 'click', arguments: { label: 'Bananstykker', path: '../../AGENTS.md' } })).error.code, -32602);
  assert.equal((await call('tools/call', { name: 'key', arguments: { key: 'Control+l' } })).error.code, -32602);
  const frame = await call('tools/call', { name: 'screen', arguments: {} });
  const image = frame.result.content.find(item => item.type === 'image');
  assert.equal(image.mimeType, 'image/jpeg');
  assert.deepEqual(Buffer.from(image.data, 'base64').subarray(0, 3), Buffer.from([0xff, 0xd8, 0xff]));
  const clicked = await call('tools/call', { name: 'click', arguments: { label: 'Bananstykker' } });
  assert.ok(clicked.result.content.some(item => item.type === 'image'));
  for (const caption of ['Bekræft', 'Hastighed: 1×', 'Hastighed: 5×']) {
    const reply = await call('tools/call', { name: 'click', arguments: { label: caption } });
    assert.ok(reply.result.content.some(item => item.type === 'image'), caption);
  }
  const waited = await call('tools/call', { name: 'wait', arguments: { ms: 10000 } });
  assert.ok(waited.result.content.some(item => item.type === 'image'));
  const next = await call('tools/call', { name: 'click', arguments: { label: 'Næste bane' } });
  assert.ok(next.result.content.some(item => item.type === 'image'));
  child.stdin.end();
  assert.deepEqual(await exit, [0, null]);
  const report = JSON.parse(await readFile(path.join(output, 'report.json'), 'utf8'));
  assert.equal(report.journey, true);
  assert.equal(report.startLevel, 1);
  assert.deepEqual(report.runs[0].reachedLevels, [1, 2]);
  assert.deepEqual(report.runs[0].completedLevels, [1]);
  assert.deepEqual(report.runs[0].actions[0].action, { type: 'click', label: 'Bananstykker' });
  assert.deepEqual(report.runs[0].actions.at(-1).action, { type: 'click', label: 'Næste bane' });
  assert.equal(report.runs[0].actions[0].meaningful, true);
});
