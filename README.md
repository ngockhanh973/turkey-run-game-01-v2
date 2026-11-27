# Oven Break: Second Helping 🦃

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Made with JavaScript](https://img.shields.io/badge/made%20with-JavaScript-yellow)
![Runs offline](https://img.shields.io/badge/runs-offline-blue)

A complete turkey escape game for the make.fun **turkey-run-game-01** bounty.
It runs offline in a desktop browser from its own static files — no network,
no build step, no audio files (every sound is synthesised with WebAudio).

## The story

Thanksgiving, 5:00 PM. The oven is hot, farmer Jedediah Pluck has a cleaver,
and you are the main course — unless the bread turkey takes your place.

1. **FARMYARD** — gather 6 ingredients spread across three fenced pens.
   Two gates are locked: toss corn at a lever, or wait until the farmer
   wanders off his post. He patrols with a vision cone and good ears, and
   when he is sure he saw you, he throws his pitchfork (watch the red streak).
2. **HAY BARN** — bake the decoy. Hold SPACE near the oven to stoke it and
   keep the needle in the green band: too hot and the loaf scorches black,
   eating one ingredient (a spare sack appears in the barn); too cold and
   it stays raw.
3. **KITCHEN** — plate the bread turkey on the long dining table, dodge the
   falling carving knives and the oven bursts, and slip out the curtained
   window while the farmer saws away at the loaf. He notices the crumbs
   after 20 seconds — run.

Golden wishbones hide in every stage (behind the haystack, up on the roof
beam, behind the pantry shelf). Find all three for +500 points.

## Round 2 — "THE FARMER KNOWS YOUR FACE"

Escape once and the end screen offers **PLAY ROUND 2**: the farmer is faster,
knives fall closer together, the dinner clock runs faster, every point is
worth double — and **Granny Pluck** patrols the kitchen with her rolling pin,
guarding the window whenever the kitchen gets loud.

## Controls

| Key | Does what |
| --- | --- |
| WASD / Arrows | Move |
| Shift | Sprint (fast, but loud) |
| Space | Hop (ducks a falling knife) / stoke the oven |
| E | Grab a nearby ingredient |
| Q | Toss corn (−50 score, draws the farmer, opens gate levers) |
| F | Feather Cloak — invisible for 3 seconds |
| M | Mute |
| R | Restart from the end screen |

## Play it

```sh
# serve game/ with any static server, then open game/index.html
node serve.ts        # or: python3 -m http.server 8000 -d game
```

Screenshots are real renders of the game's own code: load
`game/index.html?shot=play&stage=kitchen&seed=1` (and `farmyard`, `barn`,
`end`) and capture the frozen frame.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts` library. Run it twice: the two outputs
are byte-identical.

## Layout

- `game/src/tune.js` — every number the game reads
- `game/src/dice.js` — seeded random + geometry helpers
- `game/src/keys.js` — keyboard / mouse, edge-triggered taps
- `game/src/audio.js` — WebAudio synth: gobbles, steps, alarms, oven hiss
- `game/src/farmer.js` — Jedediah: patrol, probe, chase, hunt, carving
- `game/src/granny.js` — Granny Pluck, Round 2 kitchen patrol
- `game/src/dangers.js` — kitchen knives, pitchfork throws, oven bursts
- `game/src/baking.js` — the oven minigame (green band / scorch / raw)
- `game/src/places.js` — stages, locked gates, exits
- `game/src/round2.js` — Round 2 rules and multipliers
- `game/src/draw.js` — the world, the cast, the hazards, the set dressing
- `game/src/overlay.js` — HUD, minimap, roster, log, title, story, end
- `game/src/frames.js` — deterministic screenshots + the autopilot
- `game/src/game.js` — the state machine that wires it all together

## License

MIT — see `LICENSE`.
