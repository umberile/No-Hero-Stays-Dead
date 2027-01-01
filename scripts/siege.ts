// Plays whole sieges headless with a simple bot and prints one row per two minutes.
// `npm run siege 2` picks the seed; run several seeds side by side, each takes up to a minute.
// For comparing pacing changes. A bot surviving or dying is not evidence about how a person will do.
import { ACTS, SiegeDirector, SIEGE_TICKS } from '../src/sim/director';
import { KNIGHT } from '../src/sim/heroes';
import { CORPSE, DEAD, LIVING, WORLD_H, WORLD_W, World } from '../src/sim/world';

/** Walks to nearby corpses, backs away from heroes that get close, raises whenever it can. */
function bot(w: World): void {
  let mx = (WORLD_W / 2 - w.lichX) / 2000, my = (WORLD_H / 2 - w.lichY) / 2000;
  let bodies = 0;
  for (let i = 0; i < w.n; i++) {
    const s = w.state[i];
    if (s !== LIVING && s !== CORPSE) continue;
    const dx = w.x[i] - w.lichX, dy = w.y[i] - w.lichY, d = Math.hypot(dx, dy) || 1;
    if (s === CORPSE && d < 400) { mx += dx / d / 30; my += dy / d / 30; if (d < 170) bodies++; }
    if (s === LIVING && d < 200) { mx -= (dx / d) * (1 - d / 200); my -= (dy / d) * (1 - d / 200); }
  }
  w.moveX = mx; w.moveY = my;
  if (bodies) w.raise();
}

const seed = Number(process.argv[2] ?? 1);
for (const name of ['idle', 'bot']) {
  const d = new SiegeDirector(), w = new World({ seed });
  for (let i = 0; i < 6; i++) w.spawn(KNIGHT, DEAD, w.lichX + Math.cos(i) * 60, w.lichY + Math.sin(i) * 60);
  console.log(`\n${name}, seed ${seed}`);
  while (!d.won && w.lichHp > 0) {
    if (name === 'bot') bot(w);
    d.step(w);
    w.step();
    w.evCount = 0;
    if (d.tick % 7200 === 0) console.log(`${String(d.tick / 3600).padStart(3)} min  act ${d.act + 1}  lich ${w.lichHp.toFixed(0).padStart(3)}  living ${w.count[LIVING]}  undead ${w.count[DEAD]}  kills ${w.kills}  raised ${w.raised}`);
  }
  console.log(`${d.won ? 'WON' : 'DIED'} at ${(d.tick / 3600).toFixed(1)} of ${SIEGE_TICKS / 3600} min, act ${d.act + 1} (${ACTS[d.act].name}), kills ${w.kills}`);
}
