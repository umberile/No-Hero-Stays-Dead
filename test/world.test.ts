import { describe, expect, it } from 'vitest';
import { Grid } from '../src/sim/grid';
import { ARCHER, CLERIC, HEROES, KNIGHT, MAGE } from '../src/sim/heroes';
import { StressDirector } from '../src/sim/director';
import { CORPSE, DEAD, FREE, LICH_SPACE, LIVING, RAISE_RADIUS, RISING, World } from '../src/sim/world';

const run = (w: World, ticks: number) => { for (let i = 0; i < ticks; i++) w.step(); };

/** Put a living hero in the lich's bolt range and wait for it to die. */
function corpseNearLich(w: World, type: number): number {
  const i = w.spawn(type, LIVING, w.lichX + 100, w.lichY);
  for (let t = 0; t < 600 && w.state[i] === LIVING; t++) w.step();
  expect(w.state[i]).toBe(CORPSE);
  return i;
}

describe('grid', () => {
  it('indexes exactly the units of the requested kind', () => {
    const g = new Grid(100, 100, 10, 4);
    g.build(4, Float32Array.of(5, 15, 99, 5), Float32Array.of(5, 5, 99, 5), Uint8Array.of(1, 1, 1, 2), 1);
    expect(g.start[g.start.length - 1]).toBe(3);
    expect([...g.items.slice(0, 3)].sort()).toEqual([0, 1, 2]);
  });
});

describe('raise', () => {
  it('turns a corpse into an undead of the same hero type at full health', () => {
    const w = new World({ invincible: true });
    const i = corpseNearLich(w, MAGE);
    expect(w.raise()).toBe(true);
    run(w, 30);
    expect(w.state[i]).toBe(RISING);
    run(w, 60);
    expect(w.state[i]).toBe(DEAD);
    expect(w.type[i]).toBe(MAGE);
    expect(w.hp[i]).toBe(HEROES[MAGE].hp);
    expect(w.raised).toBe(1);
  });

  it('respects cooldown, radius and the undead cap', () => {
    const w = new World({ invincible: true, undeadCap: 0 });
    const i = corpseNearLich(w, KNIGHT);
    expect(w.raise()).toBe(true);
    expect(w.raise()).toBe(false);
    run(w, 60);
    expect(w.state[i]).toBe(CORPSE);

    const far = new World({ invincible: true });
    const j = corpseNearLich(far, KNIGHT);
    far.lichX = far.x[j] + RAISE_RADIUS + 20;
    far.raise();
    run(far, 60);
    expect(far.state[j]).toBe(CORPSE);
  });

  it('lets corpses rot away', () => {
    const w = new World({ invincible: true });
    const i = corpseNearLich(w, KNIGHT);
    run(w, 60 * 15);
    expect(w.state[i]).toBe(FREE);
  });
});

describe('abilities survive death', () => {
  it('undead archers shoot the living from range', () => {
    const w = new World({ invincible: true });
    w.spawn(ARCHER, DEAD, 300, 300);
    const foe = w.spawn(KNIGHT, LIVING, 450, 300);
    run(w, 100);
    expect(w.hp[foe]).toBeLessThan(HEROES[KNIGHT].hp);
    expect(w.x[foe] - 300).toBeGreaterThan(40);
  });

  it('undead clerics heal the undead', () => {
    const w = new World({ invincible: true });
    w.spawn(CLERIC, DEAD, 300, 300);
    const ally = w.spawn(KNIGHT, DEAD, 340, 300);
    w.hp[ally] = 20;
    run(w, 120);
    expect(w.hp[ally]).toBeGreaterThan(20);
  });
});

describe('lich space', () => {
  it('clears undead off the lich, even one standing exactly on it', () => {
    const w = new World({ invincible: true });
    for (let i = 0; i < 60; i++) w.spawn(KNIGHT, DEAD, w.lichX + (i % 8), w.lichY + ((i / 8) | 0));
    run(w, 180);
    for (let i = 0; i < w.n; i++) expect(Math.hypot(w.x[i] - w.lichX, w.y[i] - w.lichY)).toBeGreaterThan(LICH_SPACE * 0.6);
  });

  it('still lets living melee heroes reach the lich', () => {
    const w = new World();
    for (let i = 0; i < 20; i++) w.spawn(KNIGHT, LIVING, w.lichX + 60, w.lichY + i);
    run(w, 240);
    expect(w.lichHp).toBeLessThan(w.lichMaxHp);
  });
});

describe('siege', () => {
  it('kills an undefended lich', () => {
    const w = new World();
    for (let i = 0; i < 120; i++) w.spawn(KNIGHT, LIVING, w.lichX + 200 + (i % 12) * 16, w.lichY - 80 + i);
    run(w, 60 * 60);
    expect(w.lichHp).toBeLessThanOrEqual(0);
  });

  it('holds 2,000 units fighting, keeps its counts honest, and replays from a seed', () => {
    const play = () => {
      const d = new StressDirector(2000), w = StressDirector.world(2000);
      d.populate(w);
      for (let t = 0; t < 1200; t++) { d.step(w); expect(w.active).toBeGreaterThanOrEqual(2000); w.step(); w.evCount = 0; }
      return w;
    };
    const a = play(), b = play();
    const tally = new Int32Array(5);
    for (let i = 0; i < a.n; i++) {
      if (a.state[i] !== FREE) tally[a.state[i]]++;
      expect(Number.isFinite(a.x[i] + a.y[i])).toBe(true);
    }
    expect([...a.count]).toEqual([...tally]);
    expect(a.count[LIVING]).toBeGreaterThan(300);
    expect(a.count[DEAD]).toBeGreaterThan(300);
    expect(a.raised).toBeGreaterThan(100);
    expect([b.kills, b.raised, b.lost]).toEqual([a.kills, a.raised, a.lost]);
    expect(b.x).toEqual(a.x);
  });
});
