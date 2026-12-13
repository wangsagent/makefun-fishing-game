// Lantern Tide hand-in: copies the static game and its screenshots to
// the output directory and writes the dossier the judge reads, using
// the kit's own buildDossier so the gate rebuilds identical bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

for (const needed of ['game/index.html', 'screenshots']) {
  if (!existsSync(join(repoRoot, needed))) {
    throw new Error(`Lantern Tide hand-in: missing ${needed} beside main.ts`);
  }
}
const shotCount = readdirSync(join(repoRoot, 'screenshots')).length;
if (shotCount < 3 || shotCount > 4) {
  throw new Error(`Lantern Tide hand-in: expected 3-4 screenshots, found ${shotCount}`);
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Lantern Tide handed in: dossier.json is ${dossier.length} bytes.`);
