// VEILWARD hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — a browser opens
// game/index.html and plays it offline. This program's one job is the
// hand-in: copy game/ and screenshots/ into the output directory and
// write dossier.json there with the vendored make.fun library, so the
// dossier is byte for byte the one the library builds from these files.
//
// Run it locally the way the grader will:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, restated so a local run can report a breach in plain
// words before the dossier is even attempted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function tallyTree(root: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const stat = statSync(path);
      entries += 1;
      if (stat.isDirectory()) walk(path);
      else bytes += stat.size;
    }
  };
  walk(root);
  return { entries, bytes };
}

function preflight(): string[] {
  const problems: string[] = [];
  const gameDir = join(repoDir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing — the page a browser opens must sit at game/’s root');
  } else {
    const tally = tallyTree(gameDir);
    if (tally.entries > (caps.game_max_files ?? 993)) {
      problems.push(`game/ holds ${tally.entries} entries, over the ${caps.game_max_files} cap`);
    }
    if (tally.bytes > (caps.game_max_bytes ?? 50331648)) {
      problems.push(`game/ weighs ${tally.bytes} bytes, over the ${caps.game_max_bytes} cap`);
    }
  }
  const shotsDir = join(repoDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images — the hand-in wants 3 or 4`);
  }
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > (caps.screenshots?.max_bytes ?? 262144)) {
      problems.push(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
    }
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

const problems = preflight();
try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  if (problems.length > 0) {
    console.error(`main.ts: dossier written, but the preflight found problems:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  if (problems.length > 0) console.error(`  preflight also found:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
}
