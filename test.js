// Starts the server like a real client does and downloads the free sample: npm test
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const dir = await mkdtemp(path.join(tmpdir(), 'tierclip-')), env = { ...process.env, TIERCLIP_FOLDER: dir }; delete env.TIERCLIP_KEY;
const client = new Client({ name: 'test', version: '1.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [new URL('index.js', import.meta.url).pathname], env }));
const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { bad: !!r.isError, text: r.content[0].text, data: r.structuredContent }; };
try {
  assert.deepEqual((await client.listTools()).tools.map(t => t.name).sort(), ['account_status', 'download_background', 'search_backgrounds']);
  const all = await call('search_backgrounds'); assert.match(all.text, /Free for everyone: \S+/); const free = /Free for everyone: ([a-z0-9-]+)/.exec(all.text)[1];
  const hit = await call('search_backgrounds', { query: 'minecraft', limit: 3 }); assert.match(hit.text, /minecraft-/);
  const other = /- (minecraft-[a-z0-9-]+):/.exec(hit.text)[1], locked = await call('download_background', { id: other }); assert.ok(locked.bad); assert.match(locked.text, /Lifetime/);
  const got = await call('download_background', { id: free }); assert.ok(!got.bad, got.text); assert.ok((await stat(got.data.path)).size > 100_000);
  assert.match((await call('download_background', { id: free })).text, /Already/);
  assert.ok((await call('download_background', { id: 'no-such-video' })).bad);
  assert.match((await call('account_status')).text, /No key set/);
  console.log('ok:', all.text.split('\n')[0], '|', got.text.split('\n')[0]);
} finally { await client.close(); await rm(dir, { recursive: true, force: true }); }
