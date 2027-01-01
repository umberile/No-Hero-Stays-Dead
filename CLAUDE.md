# No Hero Stays Dead

Reverse survivors for Asmongold's AI Game Jam. You are a lich; dead heroes rise with their abilities intact.
Read PROGRESS.md next: it has the schedule, current state, and the "Waiting on me" list.

## Commands
- `npm ci`, then `npm run dev` to play locally
- `npm test` simulation tests; `npm run build` typecheck and build `dist/index.html`
- `npm run bench` headless simulation cost
- `npm run siege 2` plays whole sieges headless with a bot, for comparing pacing. The number is the seed. Takes up to a minute
- `npm run smoke play`, `npm run smoke siege` and `npm run smoke stress` drive the built file in headless Chromium and write `shots/`.
  Build first. They can run at the same time. Look at the screenshots.

## Layout
- `src/sim/` the game with no rendering or DOM. Typed arrays, fixed 60 Hz tick, seeded RNG, so runs replay exactly.
  - `world.ts` units, combat, raising. `heroes.ts` hero stats. `grid.ts` neighbour lookup. `director.ts` acts and spawning.
- `src/render/` Pixi. `atlas.ts` draws every silhouette in code; `view.ts` reads the world and drains its visual events.
- `src/perf.ts` the 30-second frame rate test, opened with `#stress` or T.

## Rules
- Inside `src/sim/` never use `Math.random`, wall-clock time, or per-tick allocation.
- Abilities belong to the hero type, never to a side. That is the game's premise.
- Living are bone, undead are green, outlines and ground are near-black. No other hues.
- The build stays a single self-contained HTML file that works by double-click and on itch.io.
- Headless Chromium here uses a software GPU. Its frame rate is never evidence about real hardware.
- Work on `claude/daily`. Never push to main, force push, commit secrets, or publish anything.
