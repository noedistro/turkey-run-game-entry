# Gobble Dash: Turkey Escape

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/noedistro/turkey-run-game-entry/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/noedistro/turkey-run-game-entry/reward.svg)](https://make.fun/c/turkey-run-game-01)

Thanksgiving Eve on Cranberry Hollow Farm. The dinner menu is chalked on the
barn door — and Giblet's name is on it. Run, jump and hide from the farmyard,
through the barn, into the farmhouse kitchen, past the glowing oven and the
swinging carving knife, out the kitchen window to Freedom Woods.

**Gobble Dash: Turkey Escape — 3 Stages, 12 Haystack Hides, 22 Obstacles,
Farmer Chase to the Woods.**

## How to play

You are Giblet, a plump turkey with strong opinions about being dinner.
Farmer Bramwell Crumb is behind you and he is not in a festive mood.

| Input | Action |
|---|---|
| ← → or A / D | Slow down / speed up a little |
| ↑ / W / Space / click | Jump (tap = hop, hold = higher) |
| ↓ / S (hold) | Hide — only inside a haystack, bush or pantry crate |
| P or Esc | Pause |
| M | Mute / unmute |
| R | Restart the run |
| Enter | Start / confirm |

- Grab corn (+10). A golden feather (+50) restores one life, once per run.
- Bramwell patrols, searches, chases and corners. Hide and he loses the
  trail; stay hidden until his suspicion empties and he wanders off.
- Under 2 metres he lunges — jump clean over him. The oven burns only while
  its door is open. The knife glints before it swings.
- 3 drumstick lives. Reach 300 m and leap the kitchen window to escape.

## The run

- **Stage 1 — The Farmyard (0–100 m):** fences, hay bales, pumpkin piles,
  mud puddles. 6 obstacles, 4 haystack hides.
- **Stage 2 — The Barn (100–200 m):** feed sacks, a swinging lantern, a barn
  cat that pounces. 7 obstacles, 4 hides.
- **Stage 3 — The Kitchen (200–300 m):** the glowing oven, the carving
  knife, rolling pins, a boiling pot. 9 obstacles, 4 hides.

22 obstacles and 12 hides per run, laid out fresh from a seed every run.
Best distance and best score are kept for the session — beat your own run.

## Running it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No network, no build step, no files besides the code itself:

```
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in your browser. Keyboard and mouse both
fully work. Sound is synthesized in code (WebAudio); M mutes it.

## Tests

Unit and gate tests live in `tests/` and run with the Node test runner —
no dependencies:

```
node --test tests/*.test.js
```

They cover the farmer AI states, hazard collisions and telegraphs, scoring
and overflow clamps, the seeded stage layouts (including the exact 6+7+9=22
hazard count and 12 hides per run), input buffering and coyote time, audio
guards, and the entry gate itself (references, file caps, screenshot sizes,
and `main.ts` writing byte-identical output twice).

## About this entry

Built for the make.fun competition `turkey-run-game-01` ("Make the best
turkey escape game"). Vanilla JavaScript and canvas only — no libraries, no
images, no audio files, no network requests. All art is hand-drawn vector in
code; all sound is synthesized. Entry program: `main.ts` at the repository
root copies `game/` and `screenshots/` and writes `dossier.json`.

MIT License — see LICENSE.
