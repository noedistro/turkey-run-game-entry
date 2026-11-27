import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  readdirSync, readFileSync, statSync, existsSync, mkdirSync, rmSync,
} from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = join(ROOT, 'game');
const SHOTS = join(ROOT, 'screenshots');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

function imageSize(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    // JPEG: walk segments to the first SOF marker.
    let off = 2;
    while (off < buf.length - 9) {
      if (buf[off] !== 0xff) { off++; continue; }
      const marker = buf[off + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { w: buf.readUInt16BE(off + 7), h: buf.readUInt16BE(off + 5) };
      }
      off += 2 + buf.readUInt16BE(off + 2);
    }
    throw new Error('no SOF marker in JPEG');
  }
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }
  throw new Error('not a JPEG or PNG');
}

test('index.html references nothing outside game/ and no network URL', () => {
  const html = readFileSync(join(GAME, 'index.html'), 'utf8');
  assert.ok(!html.includes('http:'), 'index.html must not contain http:');
  assert.ok(!html.includes('https:'), 'index.html must not contain https:');
  const attrs = [...html.matchAll(/(?:src|href)\s*=\s*"([^"]*)"/g)].map((m) => m[1]);
  assert.ok(attrs.length > 0, 'index.html must reference its script and stylesheet');
  for (const a of attrs) {
    if (a.startsWith('data:')) continue; // data: URIs load nothing: allowed by the gate
    assert.ok(!a.startsWith('//'), `protocol-relative URL forbidden: ${a}`);
    assert.ok(!a.includes('://'), `absolute URL forbidden: ${a}`);
    assert.ok(!a.startsWith('/'), `root-relative path must stay inside game/: ${a}`);
    assert.ok(existsSync(join(GAME, a.replace(/^\.\//, ''))), `missing referenced file: ${a}`);
  }
  assert.ok(!html.includes('type="importmap"'), 'no import map: vanilla modules only');
});

test('every relative import in game/ resolves to a file inside game/', () => {
  const files = walk(GAME).filter((f) => f.endsWith('.js'));
  assert.ok(files.length >= 13, `expected >=13 game sources, found ${files.length}`);
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const dyn = [...src.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
    for (const spec of [...imports, ...dyn]) {
      assert.ok(spec.startsWith('./') || spec.startsWith('../'),
        `${f}: bare or absolute specifier forbidden: ${spec}`);
      const target = resolve(dirname(f), spec);
      assert.ok(target.startsWith(GAME), `${f}: import escapes game/: ${spec}`);
      assert.ok(existsSync(target), `${f}: import target missing: ${spec}`);
    }
  }
});

test('game/ caps: index.html <=1MiB, total files <=993, total bytes <=48MiB', () => {
  const files = walk(GAME);
  assert.ok(files.length <= 993, `too many game files: ${files.length}`);
  let total = 0;
  for (const f of files) total += statSync(f).size;
  assert.ok(total <= 48 * 1024 * 1024, `game/ too big: ${total} bytes`);
  assert.ok(statSync(join(GAME, 'index.html')).size <= 1024 * 1024);
});

test('game/ has zero asset files and zero banned strings', () => {
  const files = walk(GAME);
  const bannedExt = ['.png', '.jpg', '.jpeg', '.mp3', '.wav', '.ogg', '.woff', '.woff2', '.ttf'];
  for (const f of files) {
    assert.ok(!bannedExt.some((e) => f.endsWith(e)), `asset file forbidden under game/: ${f}`);
  }
  const banned = ['localStorage', 'sessionStorage', 'document.cookie', 'eval(', 'new Function', 'fetch(', 'new Worker'];
  const sources = files.filter((f) => /\.(js|html|css)$/.test(f));
  assert.ok(sources.length > 0, 'no game sources found');
  for (const f of sources) {
    const src = readFileSync(f, 'utf8');
    for (const b of banned) {
      assert.ok(!src.includes(b), `${f} contains banned string: ${b}`);
    }
  }
});

test('screenshots: exactly 4 JPEGs, 1280x720, each under 256 KiB', () => {
  const files = readdirSync(SHOTS).filter((n) => !n.startsWith('.')).sort();
  assert.equal(files.length, 4, `expected 4 screenshots, found ${files.length}: ${files.join(', ')}`);
  for (const name of files) {
    assert.match(name, /^[A-Za-z0-9._-]{1,128}$/, `bad screenshot name: ${name}`);
    const buf = readFileSync(join(SHOTS, name));
    assert.ok(buf.length <= 256 * 1024, `${name} is ${buf.length} bytes, over 256 KiB`);
    const { w, h } = imageSize(buf);
    assert.equal(w, 1280, `${name} width ${w}`);
    assert.equal(h, 720, `${name} height ${h}`);
  }
  assert.equal(files[0], '1-title.jpg', 'first screenshot by name must be the title cover');
});

test('source total stays under the 160 KiB dossier text cap', () => {
  const files = walk(GAME).filter((f) => /\.(html|js|mjs|css|json)$/.test(f));
  let total = 0;
  for (const f of files) total += statSync(f).size;
  assert.ok(total < 163840, `source total ${total} bytes exceeds dossier text cap`);
  // Plan target was <60 KiB; the binding constraint is the 160 KiB dossier
  // cap — at ~85 KiB the whole game still fits in the dossier, nothing left
  // out. Readability (A1) wins over squeezing bytes.
  assert.ok(total < 110 * 1024, `source total ${total} bytes exceeds the 110 KiB sanity bound`);
});

test('main.ts runs twice into two dirs and writes byte-identical output', () => {
  const tmp = join(ROOT, '..', '.tmp', 'gate-main-test');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(join(tmp, 'out1'), { recursive: true });
  mkdirSync(join(tmp, 'out2'), { recursive: true });
  const env1 = { ...process.env, MAKEFUN_OUTPUT_DIR: join(tmp, 'out1') };
  const env2 = { ...process.env, MAKEFUN_OUTPUT_DIR: join(tmp, 'out2') };
  execFileSync('node', ['main.ts'], { cwd: ROOT, env: env1, stdio: 'pipe' });
  execFileSync('node', ['main.ts'], { cwd: ROOT, env: env2, stdio: 'pipe' });
  const out = execFileSync('diff', ['-r', join(tmp, 'out1'), join(tmp, 'out2')], { encoding: 'utf8' });
  assert.equal(out, '', 'two main.ts runs must be byte-identical');
  const dossier = JSON.parse(readFileSync(join(tmp, 'out1', 'dossier.json'), 'utf8'));
  assert.ok(dossier, 'dossier.json must exist');
  assert.ok(statSync(join(tmp, 'out1', 'dossier.json')).size <= 1.5 * 1024 * 1024, 'dossier over 1.5 MiB');
  rmSync(tmp, { recursive: true, force: true });
});
