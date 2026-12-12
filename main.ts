// The Inkbound Labyrinth — hand-in program.
// Copies the playable game and its screenshots into the output directory and
// writes the dossier the judge reads, using the kit's own dossier builder.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Caps named by the competition gate: at most four screenshots of 256 KiB,
// a game tree of at most 993 entries and 48 MiB, paths of at most 1000 bytes,
// and a dossier text of at most 160 KiB.
const gateCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTreeIntoOutput(name: string): void {
  cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
}

function handInTheGame(): void {
  // Fail loudly here rather than handing the grader a half-empty output:
  // the playable entry page and the screenshots must both be present.
  const entryPage = join(repoRoot, 'game', 'index.html');
  if (!existsSync(entryPage)) throw new Error(`missing playable entry page: ${entryPage}`);
  const screenshotNames = readdirSync(join(repoRoot, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (screenshotNames.length < 3 || screenshotNames.length > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${screenshotNames.length}: ${screenshotNames.join(', ')}`);
  }
  mkdirSync(outputDir, { recursive: true });
  copyTreeIntoOutput('game');
  copyTreeIntoOutput('screenshots');
  const dossier = buildDossier(repoRoot, gateCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `handed in game/, ${screenshotNames.length} screenshots (${screenshotNames.join(', ')}) ` +
      `and dossier.json (${dossier.length} bytes) to ${outputDir}`,
  );
}

handInTheGame();
