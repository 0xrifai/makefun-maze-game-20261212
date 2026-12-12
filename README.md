# The Inkbound Labyrinth

A lantern-cartographer maze game for the desktop browser. You carry a lantern
through five ink-dark labyrinths, charting the map as you explore, hunting the
glowing golden exit gate before your oil runs dry.

The maze is always in view, but only where your lantern has been does it turn
to warm parchment — and the cartographer's map at the right fills in corridor
by corridor. Every run is timed and counted: steps, wrong turns, shards, oil
and score all ride in the top bar.

## Play it

```sh
node serve.ts          # then open http://localhost:8080/
```

Or serve the `game/` folder with any static HTTP server and open
`game/index.html`. The game is fully offline: no network requests, no build
step, no dependencies — every sound is synthesised with WebAudio.

## Controls

| Input | What it does |
| --- | --- |
| WASD / arrow keys | Walk the corridors |
| Mouse click on a corridor | Plant a route beacon and auto-walk the charted path there |
| Mouse click on buttons | Thread, chalk, pause, help, mute, difficulty, menus |
| Space / C | Drop (or rub out) a chalk mark |
| T | Unfurl the guiding thread — shows the route, costs score |
| P / Esc | Pause |
| H | Help handbook |
| M | Mute |
| R | Restart the current depth |
| Enter | Confirm (start, next depth, retry) |

## How a run works

- **Five depths**, each a freshly generated seeded maze, larger and loopier
  than the last: The Shallow Margin, Brassbound Stacks, The Drowned Index,
  Wisp Hollow and The Sealed Folio.
- **The map fills as you go.** Explored corridors turn parchment on both the
  main chart and the cartographer's minimap; unexplored ink stays hatched.
  The golden exit gate glows from the start and a compass always bears on it,
  so the challenge is the route, not guessing where the goal is.
- **Oil is the clock that bites.** The lantern drains constantly; entering a
  dead end (a counted wrong turn) and brushing a patrolling wisp burn extra.
  Ink-wells refill the lantern, once each.
- **Tools change the route.** Brass keys hide in dead ends and open locked
  doors that genuinely bar the way. Chalk marks record your own notes. The
  guiding thread briefly draws the true route at a score cost. Clicking a
  corridor plants a beacon and auto-walks the charted path.
- **Score** rewards star shards, leftover oil and fast, clean depths, scaled
  by difficulty: Wanderer (gentle), Cartographer (intended) or Nightmare
  (vast mazes, thirsty lantern, many wisps, quadruple score).

## Source map

The game is plain ES modules under `game/`, one job per file:

- `game/src/config.js` — palette, difficulties, level plans, tuning numbers
- `game/src/seeded-random.js` — deterministic random source for seeded charts
- `game/src/maze-generator.js` — carves mazes; places exit, keys, doors, shards, wells, wisp patrols
- `game/src/pathfinding.js` — breadth-first routes for thread, beacon and patrols
- `game/src/game-state.js` — the run: movement, oil, scoring, wisps, tools
- `game/src/input.js` — keyboard and mouse as plain intentions
- `game/src/audio.js` — synthesised WebAudio sounds, no audio files
- `game/src/renderer.js` — maze, HUD, panels and every screen
- `game/src/minimap.js` — the cartographer's map that fills as you explore
- `game/src/screenshot-modes.js` — deterministic poses (`?shot=cover|title|depth|victory`)
- `game/src/main.js` — boot, button routing and the frame loop

`main.ts` at the root is the hand-in program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's dossier builder. `serve.ts` is a dependency-free local server.

## License

MIT — see `LICENSE`.
