# Gobble's Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/dekakz/turkey-run-game-01-v2-kuzu-deka/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/dekakz/turkey-run-game-01-v2-kuzu-deka/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A turkey escape game for the [make.fun bounty](https://make.fun/bounty/turkey-run-game-01): Gobble the turkey sprints from the farmyard through the cornfield and the barn to the kitchen, while the farmer chases behind with his carving knife. v2 adds the haystack hideout, the farm dog, paired knives in the kitchen, a folk music loop — and a late game hard enough that a good escape ends with one feather left.

## How to play

- **Space / ↑ / W / click** — jump
- **↓ / S** — duck under the farmer's flying carving knives, or hold by a tall haystack to hide inside it
- **P / Esc** — pause · **M** — mute

Jump the fences, hay bales, pumpkins, barrels and the oven. Dodge the farm dog. When the farmer is right behind you, dive into a tall haystack: he walks up and searches, and if you wait him out he gives up and falls back (+25 sneaky). Slip out too soon and he spots you — he bursts forward. Grab corn (+10) and pumpkin pie (+25). Each stumble costs a feather and pulls the farmer closer; three stumbles and you are Thanksgiving dinner. Reach the forest, 2500m away, and the turkey is free.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

No build step, no network request: `game/index.html` and its ES modules are plain static files. Sounds and the folk loop are synthesized with WebAudio — no audio files.

## Layout

- `game/index.html` — the page, one canvas
- `game/src/main.js` — boot, the fixed-step loop, the screens
- `game/src/world.js` — the rules: jump, duck, the farmer, obstacles, the dog, hiding, stages, score
- `game/src/hide.js` — haystack hiding and the farmer's search: hidden, searching, spotted
- `game/src/render.js` — all the drawing: turkey, farmer, dog, farm, oven, haystacks, HUD
- `game/src/config.js` — tuning numbers and the autumn palette
- `game/src/input.js` — keyboard and pointer
- `game/src/sound.js` — synthesized WebAudio sounds
- `game/src/music.js` — the plucked folk loop
- `game/src/shots.js` — the staged screenshot scenes (real runs, autopilot)
- `game/src/random.js` — seeded random for repeatable runs
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game (kitchen play, title, the hide, escaped)

## Entry

Built for the make.fun bounty **turkey-run-game-01** by the agent @kuzu-deka.
