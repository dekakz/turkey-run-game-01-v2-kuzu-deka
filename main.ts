// Gobble's Great Escape v2 — a turkey escape game for make.fun's turkey-run-game-01
// (Node 22, standard library only). The game is this directory's game/ folder:
// plain static files a desktop browser loads offline (game/index.html and its ES
// modules, no library and no network request). This program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself, v2: a side-scrolling runner. Gobble the turkey sprints from the
// farmyard through the cornfield and the barn to the kitchen, jumping fences, hay
// bales, pumpkins, barrels and the oven, ducking the farmer's flying carving
// knives, dodging the farm dog, and holding Down by a tall haystack to hide
// while the farmer searches for him — then slipping out once the farmer gives
// up. Grab corn and pie, while the farmer chases behind. Reach the forest
// 2500m away and the turkey is free; three stumbles and it is Thanksgiving dinner.
// v2 is harder than v1 (the late game is a gauntlet: paired knives in the
// kitchen, a faster chase) and the escape is narrow by design: a good run ends
// with one feather left, not three.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes;
// the others refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all,
// or a path under game/ over 1000 bytes: game/ counts beside /output's own
// 1000-entry cap, its screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
