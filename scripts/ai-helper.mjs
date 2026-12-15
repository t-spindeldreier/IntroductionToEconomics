// AI helper for the stage: a tiny server on THIS computer that forwards the stage
// page's marking requests to KI:connect.nrw and adds the API key. KI:connect does not
// accept calls straight from a web page (no CORS), and the key must never be in the app.
//
// It also serves the stage itself at http://localhost:8787/#/stage (the live site's files,
// fetched from GitHub Pages): browsers block a page on the internet from calling a helper
// on this computer, but a page served by the helper may call it. Students still join on
// the public site: the stage shows the public address in its QR code.
//
// Start it before class: double-click start-ai-helper.cmd (or: node scripts/ai-helper.mjs).
// The key is read from the file .econ-ai-key in your home folder (never commit it).
// Only the stage page on the live site and local test pages may use it, and only for
// listing models and chat completions. It logs how many requests it forwarded, never texts.

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { exec } from 'node:child_process';

const PORT = Number(process.env.ECON_AI_PORT ?? 8787);
const UPSTREAM = (process.env.ECON_AI_URL ?? 'https://chat.kiconnect.nrw/api/v1').replace(/\/$/, '');
const KEY_FILE = join(homedir(), '.econ-ai-key');
const SITE = (process.env.ECON_SITE ?? 'https://t-spindeldreier.github.io/IntroductionToEconomics').replace(/\/$/, '');
const ALLOWED = [/^https:\/\/t-spindeldreier\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

let key;
try {
  key = readFileSync(KEY_FILE, 'utf8').trim();
} catch {
  console.error(`No API key found. Put your KI:connect key into ${KEY_FILE} (one line) and start again.`);
  process.exit(1);
}

let forwarded = 0, failed = 0;
const server = createServer(async (req, res) => {
  const origin = req.headers.origin ?? '';
  if (origin && !ALLOWED.some((r) => r.test(origin))) { res.writeHead(403).end(); return; }
  const cors = {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
  const path = (req.url ?? '').split('?')[0];
  // The stage page: the live site's files, passed through unchanged.
  if (req.method === 'GET' && !path.startsWith('/v1/')) {
    try {
      const page = await fetch(SITE + (path === '/' ? '/index.html' : path), { signal: AbortSignal.timeout(20000), cache: 'no-store' });
      const type = page.headers.get('content-type') ?? 'application/octet-stream';
      res.writeHead(page.status, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(Buffer.from(await page.arrayBuffer()));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'text/plain' }).end(`Could not load the stage from ${SITE}: ${e}`);
    }
    return;
  }
  const ok = (req.method === 'GET' && path === '/v1/models') || (req.method === 'POST' && path === '/v1/chat/completions');
  if (!ok) { res.writeHead(404, cors).end(); return; }
  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const upstream = await fetch(UPSTREAM + path.slice(3), {
      method: req.method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
      signal: AbortSignal.timeout(60000),
    });
    const body = Buffer.from(await upstream.arrayBuffer());
    if (upstream.ok) forwarded++;
    else {
      failed++;
      // Why it failed (status, path, the server's message): never the students' texts.
      const limit = [...upstream.headers].filter(([h]) => /retry|limit/i.test(h)).map(([h, v]) => `${h}=${v}`).join(' ');
      console.log(`\n${new Date().toLocaleTimeString()} ${upstream.status} ${path} ${body.toString().slice(0, 160)} ${limit}`);
    }
    res.writeHead(upstream.status, { ...cors, 'Content-Type': 'application/json' }).end(body);
  } catch (e) {
    failed++;
    res.writeHead(502, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify({ error: { message: String(e) } }));
  }
  process.stdout.write(`\rForwarded ${forwarded} requests, ${failed} failed.   `);
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Another AI helper is already running (port ${PORT}). Close its window first, then start this one again.`);
  else console.error(e);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`AI helper running. Open the stage here (not on github.io):  http://localhost:${PORT}/#/stage`);
  console.log(`AI requests go to ${UPSTREAM}. Leave this window open during class. Close it to stop.`);
  // With --open (start-ai-helper.cmd): open the stage in the default browser.
  if (process.argv.includes('--open')) {
    const url = `http://localhost:${PORT}/#/stage`;
    exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`);
  }
});
