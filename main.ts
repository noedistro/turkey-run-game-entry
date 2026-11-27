// main.ts — Gobble Dash entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts (kept unchanged). Runs twice byte-identical:
// nothing here reads the clock, random numbers, or environment beyond the
// output directory path itself.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });

// Empty the previous run's output, one child at a time. The output directory
// itself is a volume the grader mounts, so removing it would fail with
// EBUSY ("Device or resource busy") and kill the grade run — never rmSync
// the directory itself, only what is inside it.
for (const child of readdirSync(outDir)) {
  rmSync(join(outDir, child), { recursive: true, force: true });
}

// Copy the game and its screenshots in, then build the dossier. The caps
// below are the scorer's own: at most 4 screenshots of 256 KiB, at most
// 993 game files / 48 MiB, paths under 1000 bytes, dossier text under 160 KiB.
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
