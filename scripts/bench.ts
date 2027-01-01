// Headless cost of the simulation alone. Says nothing about GPU or browser frame rate.
import { StressDirector } from '../src/sim/director';
import { CORPSE, DEAD, LIVING } from '../src/sim/world';

for (const units of [2000, 3000, 4000]) {
  const d = new StressDirector(units);
  const w = StressDirector.world(units);
  d.populate(w);
  const ms: number[] = [];
  for (let t = 0; t < 1500; t++) {
    const t0 = performance.now();
    d.step(w);
    w.step();
    w.evCount = 0;
    if (t >= 300) ms.push(performance.now() - t0);
  }
  ms.sort((a, b) => a - b);
  const q = (p: number) => ms[Math.floor(ms.length * p)].toFixed(2);
  console.log(`${units} units  tick p50 ${q(0.5)}ms p95 ${q(0.95)}ms p99 ${q(0.99)}ms | living ${w.count[LIVING]} undead ${w.count[DEAD]} corpses ${w.count[CORPSE]} kills ${w.kills} raised ${w.raised} lost ${w.lost}`);
}
