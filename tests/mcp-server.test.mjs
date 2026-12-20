import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';

const SERVER = resolve('server/mcp-server.mjs');

function startClient(home) {
  const proc = spawn('node', [SERVER], {
    env: { ...process.env, ORCA_CAT_HOME: home },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const rl = createInterface({ input: proc.stdout });
  const pending = new Map();
  let nextId = 1;

  rl.on('line', line => {
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      const { resolve: res, reject: rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    }
  });

  const call = (method, params) =>
    new Promise((res, rej) => {
      const id = nextId++;
      pending.set(id, { resolve: res, reject: rej });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  return {
    call,
    close: () => {
      proc.kill();
      rl.close();
    },
  };
}

test('MCP server handles initialize, tools/list, resources/read, and score lifecycle', async () => {
  const home = mkdtempSync(join(tmpdir(), 'orca-mcp-'));
  const client = startClient(home);
  try {
    const init = await client.call('initialize', { protocolVersion: '2025-03-26' });
    assert.equal(init.serverInfo.name, 'atomic-orca-cat-stage');

    const { tools } = await client.call('tools/list', {});
    const scoreTool = tools.find(t => t.name === 'score');
    assert.equal(scoreTool._meta.ui.resourceUri, 'ui://atomic-orca-cat/stage.html');
    assert.deepEqual(
      scoreTool._meta['com.google.antigravity/ui'].entrypoints.map(e => e.type),
      ['aux_pane', 'global'],
    );
    for (const appOnly of ['stage_poll', 'stage_inspect', 'stage_action']) {
      assert.deepEqual(tools.find(t => t.name === appOnly)._meta.ui.visibility, ['app']);
    }

    const res = await client.call('resources/read', { uri: 'ui://atomic-orca-cat/stage.html' });
    assert.equal(res.contents[0].mimeType, 'text/html;profile=mcp-app');
    assert.ok(res.contents[0].text.includes('Orca Stage'));

    const created = await client.call('tools/call', {
      name: 'score',
      arguments: {
        title: 'Demo Flow',
        phase: 'play',
        tasks: [{ title: 'Build widget', player: 'chef', kind: 'subagent' }],
      },
    });
    assert.match(created.content[0].text, /Demo Flow · play · 0\/1 accepted/);
    assert.equal(created.structuredContent.stage.rows[0].cast, 'chef');

    const readBack = await client.call('tools/call', { name: 'score', arguments: {} });
    assert.match(readBack.content[0].text, /1\. Build widget · chef/);

    const polled = await client.call('tools/call', { name: 'stage_poll', arguments: {} });
    assert.equal(polled.structuredContent.score.title, 'Demo Flow');

    const finished = await client.call('tools/call', {
      name: 'score',
      arguments: { accepted: 1, finished: true },
    });
    assert.match(finished.content[0].text, /finished/);
  } finally {
    client.close();
    rmSync(home, { recursive: true, force: true });
  }
});
