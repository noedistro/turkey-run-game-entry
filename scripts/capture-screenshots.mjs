// capture-screenshots.mjs — takes the entry's 4 screenshots as real renders
// of game/ in headless Chromium, via the ?shot= states in screenshot-states.js.
// Usage: npm i playwright-core (once, in this repo root) then:
//   node scripts/capture-screenshots.mjs
// Writes screenshots/1-title.jpg … 4-end-escaped.jpg, 1280x720 JPEG, each
// under 256 KiB (quality steps down if a shot runs over). Serves game/ on
// 127.0.0.1 from a tiny built-in static server; nothing leaves the machine.
import { createServer } from 'node:http';
import { readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const GAME_DIR = join(ROOT, 'game');
const SHOTS_DIR = join(ROOT, 'screenshots');

const SHOTS = [
  { shot: 'title', file: '1-title.jpg' },
  { shot: 'farm', file: '2-play-farmyard.jpg' },
  { shot: 'kitchen', file: '3-play-kitchen.jpg' },
  { shot: 'escaped', file: '4-end-escaped.jpg' },
];

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

function serve() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const path = decodeURIComponent(req.url.split('?')[0]);
      const file = join(GAME_DIR, path === '/' ? 'index.html' : path);
      if (!file.startsWith(GAME_DIR)) { res.writeHead(403); res.end(); return; }
      try {
        res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
        createReadStream(file).pipe(res);
      } catch (err) {
        res.writeHead(404); res.end();
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const server = await serve();
const port = server.address().port;
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH
  || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
await mkdir(SHOTS_DIR, { recursive: true });

for (const { shot, file } of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html?shot=${shot}&seed=42`, { waitUntil: 'load' });
  await page.waitForTimeout(700);
  const out = join(SHOTS_DIR, file);
  let quality = 85;
  for (;;) {
    await page.screenshot({ path: out, type: 'jpeg', quality });
    const size = (await stat(out)).size;
    console.log(`${file}: ${size} bytes at quality ${quality}`);
    if (size <= 256 * 1024 || quality <= 50) break;
    quality -= 15;
  }
  if (errors.length) console.log(`${file}: page errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
server.close();
console.log('done.');
