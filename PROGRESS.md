# Progress

## Schedule (2027)
| Date | Milestone | Status |
|---|---|---|
| Jan 4 | 2,000 units moving and fighting at 60 fps, with raising | Built. **60 fps not yet confirmed on real hardware** |
| Jan 10 | Playable start to finish | Started: three acts with a win and a loss. Bosses and upgrades missing |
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
Unblocked, and the priority for Jan 10. One slice per run:
1. ~~Timed three-act director with a clock, win screen and loss screen.~~ Done Jan 1.
2. **Next:** one boss per act, which can be raised as a lieutenant. Act III's boss should be the climax of the ending.
3. Upgrades between acts. Each later act already opens with a 12-second lull to hold the choice.

## Known problems
- Archer and lich shots hit instantly; there are no travelling projectiles.
- No bosses, upgrades or sound yet. Balance has only been tried with a bot, never by a person.
- The siege is won when the clock runs out, whatever is still standing. It needs a real climax.
- In bot sieges the lich takes almost no damage from about minute 10 to minute 28. The middle may be dull.
- The stress test tops up the undead directly, because raising alone cannot keep pace with endless reinforcements.

## Design calls made so far (say so if you disagree)
- A raised hero that falls again crumbles for good. Corpses last 14 seconds.
- Raising is a wave from the lich: 190 px reach, 2.5 s cooldown, hold Space.
- Undead keep 40 px clear of the lich, so it is never buried. Living heroes can still close in and hit it.
- An arc under the lich shows the raise recharging: full and thick means ready.
- The lich also fires a weak automatic bolt so there is always a first corpse.
- Acts: The Vanguard (10 min, Knights and Archers), The Crusade (11 min, adds Clerics and Rogues), The Last Heroes (11 min, adds Mages).
- The last 20 seconds of every minute is a surge. Heroes always arrive from off screen.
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
- Added the three-act, 32-minute siege: act and clock readout, act banners, win and loss screens, and `npm run siege` to play it headless with a bot.
  Heroes used to pop in at the left and right of the screen; they now always spawn out of view.
  Ran: 14 tests pass (4 new). All three headless smoke runs finish without errors. The siege one jumps the clock to see the act change, win and loss.
  Bot sieges: standing still dies within about a minute on 3 of 3 seeds. The moving bot won 1 of 3 (the others died at 9.7 and 31.9 minutes).
  Simulation tick at 2,000 units p95 1.0 ms. Frame rate on real hardware still not measured. Nobody has played a full siege in the browser.
