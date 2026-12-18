#!/usr/bin/env node
// Tierclip MCP server: find satisfying background videos and save them to this computer.
// Without a key one sample video can be downloaded. A Tierclip Lifetime key gives 10 videos a day.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const API = (process.env.TIERCLIP_API || 'https://tierclip.com').replace(/\/$/, '');
const KEY = (process.env.TIERCLIP_KEY || '').trim();
const home = p => p.replace(/^~(?=$|[\\/])/, homedir());
const FOLDER = path.resolve(home(process.env.TIERCLIP_FOLDER || path.join(homedir(), 'Downloads', 'Tierclip')));
const PRICING = 'https://tierclip.com/#pricing';

async function api(what, body) {
  let r;
  try {
    r = await fetch(`${API}/api/mcp/${what}`, {
      ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(30_000),
    });
  } catch { throw new Error('Tierclip did not answer. Check the internet connection and try again.'); }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(d?.error || `Tierclip answered with an error (${r.status}). Try again in a minute.`);
  return d;
}

let list, at = 0;
async function catalog() {
  if (!list || Date.now() - at > 10 * 60_000) { list = await api('catalog'); at = Date.now(); }
  return list;
}

const text = (t, data) => ({ content: [{ type: 'text', text: t }], ...(data ? { structuredContent: data } : {}) });
// Errors go back as a readable answer, so the assistant can tell the person what to do.
const safe = fn => async args => { try { return await fn(args); } catch (e) { return { ...text(e.message), isError: true }; } };

const server = new McpServer({ name: 'tierclip', version: '1.0.0' });

server.registerTool('search_backgrounds', {
  title: 'Search backgrounds',
  description: 'Find vertical 1080x1920 background videos from Tierclip: gameplay, physics simulations, slime, kinetic sand, hydraulic press, marble runs, cleaning and crafts. Returns ids for download_background and short previews. Without a query it lists the categories.',
  inputSchema: {
    query: z.string().optional().describe('English words, for example "marble", "subway", "kinetic sand"'),
    category: z.string().optional().describe('Category name or part of it, for example "Minecraft"'),
    limit: z.number().int().min(1).max(50).default(10),
  },
  annotations: { readOnlyHint: true, openWorldHint: true },
}, safe(async ({ query = '', category = '', limit = 10 }) => {
  const c = await catalog(), words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length && !category) {
    const n = {}; for (const v of c.videos) n[v.category] = (n[v.category] || 0) + 1;
    return text(`${c.videos.length} videos:\n${Object.entries(n).map(([k, x]) => `- ${k}: ${x}`).join('\n')}\n\nFree for everyone: ${c.free}. Search with a query or a category to see ids.`);
  }
  const found = c.videos.filter(v => (!category || v.category.toLowerCase().includes(category.toLowerCase()))
    && words.every(w => `${v.id} ${v.name} ${v.about || ''} ${v.category} ${v.author || ''}`.toLowerCase().includes(w)));
  if (!found.length) return text('Nothing found. Try one simpler word, or call this tool without a query to see the categories.');
  const rows = found.slice(0, limit).map(v => `- ${v.id}: ${v.name} (${v.category}${v.seconds ? `, ${v.seconds} s` : ''}${v.author ? `, by ${v.author}` : ''})${v.id === c.free ? ' [free]' : ''}\n  preview: ${v.preview}`);
  return text(`${found.length} found${found.length > rows.length ? `, first ${rows.length} shown` : ''}:\n${rows.join('\n')}`);
}));

server.registerTool('download_background', {
  title: 'Download a background',
  description: `Save one background video (MP4, no sound) to this computer and return its path. With a Tierclip Lifetime key: 10 different videos a day. Without a key: one sample. If the answer contains a credit line, the person must put it in the description of their video.`,
  inputSchema: {
    id: z.string().regex(/^[a-z0-9-]{1,80}$/i).describe('Video id from search_backgrounds'),
    folder: z.string().optional().describe('Where to save it. Default: Downloads/Tierclip'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
}, safe(async ({ id, folder }) => {
  const dir = folder ? path.resolve(home(folder)) : FOLDER, file = path.join(dir, `tierclip-${id}.mp4`);
  const size = await stat(file).then(s => s.size, () => 0);
  if (size) return text(`Already on this computer: ${file}`, { path: file });
  const d = await api('download', { id, key: KEY || undefined }), part = `${file}.part`;
  await mkdir(dir, { recursive: true });
  try {
    const r = await fetch(d.url); if (!r.ok || !r.body) throw new Error(String(r.status));
    await pipeline(Readable.fromWeb(r.body), createWriteStream(part));
    const want = Number(r.headers.get('content-length')), got = (await stat(part)).size;
    if (want && want !== got) throw new Error('cut off');
    await rename(part, file);
  } catch { await rm(part, { force: true }); throw new Error('The download broke off. Ask for the same video again: it doesn’t count twice on the same day.'); }
  return text([`Saved: ${file}`, d.credit && `Credit line, required in the video description: ${d.credit}`, d.left != null ? `Downloads left today: ${d.left}` : `This is the free sample. Tierclip Lifetime gives 10 videos a day: ${PRICING}`].filter(Boolean).join('\n'),
    { path: file, ...(d.credit ? { credit: d.credit } : {}), ...(d.left != null ? { left: d.left } : {}) });
}));

server.registerTool('account_status', {
  title: 'Plan and downloads left',
  description: 'Show whether a Lifetime key is set and how many downloads are left today.',
  inputSchema: {},
  annotations: { readOnlyHint: true, openWorldHint: true },
}, safe(async () => {
  const c = await catalog(); if (!KEY) return text(`No key set. Free: one video, ${c.free}. Lifetime gives ${c.perDay} videos a day: ${PRICING}`);
  const s = await api('status', { key: KEY });
  if (s.plan === 'lifetime') return text(`Lifetime is active. ${s.left} of ${s.perDay} downloads left today (resets at 00:00 UTC).`);
  return text(s.plan === 'free' ? `This key isn’t active. Check TIERCLIP_KEY. Free: one video, ${c.free}.` : `This key is for ${s.plan}. Downloads through MCP come with Lifetime: ${PRICING}. Free: one video, ${c.free}.`);
}));

await server.connect(new StdioServerTransport());
