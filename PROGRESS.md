# Progress

## Schedule (2027)
| Date | Milestone | Status |
|---|---|---|
| Jan 4 | 2,000 units moving and fighting at 60 fps, with raising | Built. **60 fps not yet confirmed on real hardware** |
| Jan 10 | Playable start to finish | Not started |
| Jan 18 | Content lock | |
| Jan 28, 11:59 PM Central | Submission deadline | |

## Waiting on me
1. **Make `main` the default branch** in GitHub Settings (it is `claude/daily` today). `main` itself was created Jan 1 at the user's request.
2. **Run the frame rate test (decides the Jan 4 milestone).** Open the game, press T, keep the tab visible for 30 seconds,
   and send the result panel. A FAIL means recommending Godot and stopping for a decision.
3. **Art direction.** The current silhouettes are placeholders (confirmed Jan 1). Say what should change: the character shapes only,
   or the flat black, bone and green look itself. A reference image or game helps. Don't do final art before this is answered.
4. **Desktop or Godot.** The game should end up as its own PC program. Recommended: keep this code and wrap it with Electron
   as a Windows `.exe`. Alternative: rewrite in Godot. Don't start either before this is answered. Also check whether the jam requires a browser build.

## Next step
Unblocked, and the priority for Jan 10: the run structure. Suggested slices, one per run:
1. A timed three-act director (about 32 minutes) with an act and clock readout, and a win screen when the last act is survived.
2. One boss per act, which can be raised as a lieutenant.
3. Upgrades between acts.

## Known problems
- Archer and lich shots hit instantly; there are no travelling projectiles.
- Siege pacing is a placeholder ramp with no acts, bosses, upgrades or ending. Balance is untuned. No sound.
- The stress test tops up the undead directly, because raising alone cannot keep pace with endless reinforcements.

## Design calls made so far (say so if you disagree)
- A raised hero that falls again crumbles for good. Corpses last 14 seconds.
- Raising is a wave from the lich: 190 px reach, 2.5 s cooldown, hold Space.
- Undead keep 40 px clear of the lich, so it is never buried. Living heroes can still close in and hit it.
- An arc under the lich shows the raise recharging: full and thick means ready.
- The lich also fires a weak automatic bolt so there is always a first corpse.
- Heroes: Knight (armour), Archer (range), Mage (area blast), Cleric (heals), Rogue (fast blades).

## AI tools and assets used
- Code, design and docs: Claude (Claude Code).
- Art (placeholder): silhouettes drawn in code by Claude. No image generators, no third-party art, no audio yet.
- Libraries: PixiJS (MIT). Build tools: Vite, Vitest, TypeScript, vite-plugin-singlefile.

## Log
### Jan 1
- Set up the project, CI build, simulation, renderer, raise effect, and frame rate test.
- Ran: 8 simulation tests pass. In headless Chromium the lich moves, a hero is raised, and the stress test holds 2,000+ units with no errors.
- Measured in the cloud container: simulation tick at 2,000 units p95 1.0 ms; all per-frame CPU work p95 3.7 ms (a 60 fps frame is 16.7 ms).
- Not measured: frame rate on a real GPU. The software renderer there gave 26 fps, which says nothing either way.
- Made the lich readable in its own horde: larger, cut out with a heavy black outline, undead pushed off it, and a raise recharge arc drawn over the crowd.
  Ran: 10 simulation tests pass (2 new), both headless smoke runs finish without errors, and screenshots at 2,000 units show the lich and arc clearly.
  Simulation tick at 2,000 units p95 1.2 ms. Frame rate on real hardware still not measured.
