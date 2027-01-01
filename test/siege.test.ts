import { describe, expect, it } from 'vitest';
import { ACTS, LULL, SIEGE_TICKS, SiegeDirector } from '../src/sim/director';
import { LIVING, WORLD_H, WORLD_W, World } from '../src/sim/world';

describe('siege director', () => {
  it('runs three acts in order for 30 to 35 minutes, then is won once and stays won', () => {
    const d = new SiegeDirector(), w = new World({ invincible: true, capacity: 2500 });
    const starts = [0];
    while (!d.won) {
      const act = d.act;
      d.step(w);
      if (d.act !== act) starts.push(d.tick);
      if (d.tick > SIEGE_TICKS) break;
    }
    expect(d.won).toBe(true);
    expect(d.tick).toBe(SIEGE_TICKS);
    expect(SIEGE_TICKS / 3600).toBeGreaterThanOrEqual(30);
    expect(SIEGE_TICKS / 3600).toBeLessThanOrEqual(35);
    expect(starts).toEqual([0, ACTS[0].minutes * 3600, (ACTS[0].minutes + ACTS[1].minutes) * 3600]);
    const before = w.active;
    for (let i = 0; i < 600; i++) d.step(w);
    expect(d.tick).toBe(SIEGE_TICKS);
    expect(w.active).toBe(before);
  });

  it('opens each later act with a lull, and only sends the heroes that act allows', () => {
    for (let act = 0; act < ACTS.length; act++) {
      expect(ACTS[act].weights.reduce((a, b) => a + b, 0)).toBe(100);
      const d = new SiegeDirector(), w = new World({ seed: 3 });
      d.act = act;
      if (act > 0) {
        for (let i = 0; i < LULL - 1; i++) d.step(w);
        expect(w.active).toBe(0);
      }
      while (w.active < 400) d.step(w);
      const seen = [0, 0, 0, 0, 0];
      for (let i = 0; i < w.n; i++) seen[w.type[i]]++;
      expect(seen.map(n => n > 0)).toEqual(ACTS[act].weights.map(n => n > 0));
    }
  });

  it('never spawns a hero in view, even with the lich in a corner', () => {
    for (const [x, y] of [[WORLD_W / 2, WORLD_H / 2], [20, 20], [WORLD_W - 20, WORLD_H - 20]]) {
      const d = new SiegeDirector(), w = new World({ seed: 5 });
      w.lichX = x; w.lichY = y;
      while (w.active < 300) d.step(w);
      for (let i = 0; i < w.n; i++) {
        expect(w.state[i]).toBe(LIVING);
        expect(Math.abs(w.x[i] - x) > 640 || Math.abs(w.y[i] - y) > 360).toBe(true);
      }
    }
  });

  it('stops when the lich falls', () => {
    const d = new SiegeDirector(), w = new World();
    w.lichHp = 0;
    d.step(w);
    expect(d.tick).toBe(0);
    expect(d.won).toBe(false);
  });
});
