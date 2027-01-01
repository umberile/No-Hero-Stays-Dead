import { DEAD, LIVING, RISING, WORLD_H, WORLD_W, World } from './world';

/** Spawn a living hero on a ring around the lich, just out of view. */
function spawnRing(w: World, min: number, max: number): void {
  const a = w.random() * Math.PI * 2, r = min + w.random() * (max - min);
  w.spawn(w.randomHero(), LIVING, w.lichX + Math.cos(a) * r, w.lichY + Math.sin(a) * r);
}

// The camera never shows more than 1280x720, so this box around the lich is always off screen.
const EDGE_X = 680, EDGE_Y = 410;

/** Spawn a living hero just out of view, never on a side where the map has run out. */
function spawnOffscreen(w: World, weights: readonly number[]): void {
  let x = 0, y = 0;
  // The map is wider than the view, so a side with room always exists. The bound is only a backstop.
  for (let tries = 0; tries < 32; tries++) {
    const p = (w.random() * 2 - 1), side = w.random() < 0.5 ? -1 : 1;
    const flank = w.random() * (EDGE_X + EDGE_Y) < EDGE_Y;
    x = w.lichX + (flank ? side * EDGE_X : p * EDGE_X);
    y = w.lichY + (flank ? p * EDGE_Y : side * EDGE_Y);
    if (x >= 8 && x <= WORLD_W - 8 && y >= 8 && y <= WORLD_H - 8) break;
  }
  w.spawn(w.randomHero(weights), LIVING, x, y);
}

export interface Act {
  name: string;
  minutes: number;
  from: number; // heroes per second when the act opens
  to: number; // and when it closes
  weights: readonly number[]; // spawn share by hero type: knight, archer, mage, cleric, rogue
}

// New hero types arrive act by act, so each one is learned before the next.
export const ACTS: readonly Act[] = [
  { name: 'The Vanguard', minutes: 10, from: 1.2, to: 5, weights: [65, 35, 0, 0, 0] },
  { name: 'The Crusade', minutes: 11, from: 4, to: 11, weights: [42, 24, 0, 12, 22] },
  { name: 'The Last Heroes', minutes: 11, from: 9, to: 20, weights: [36, 22, 12, 10, 20] },
];
export const SIEGE_TICKS = ACTS.reduce((t, a) => t + a.minutes * 3600, 0);
export const LULL = 12 * 60; // ticks without new heroes at the start of each later act
const SURGE_EVERY = 60 * 60, SURGE_FROM = 40 * 60; // the last 20 s of every minute is a surge

/** The siege: three timed acts. Outlive the last one and the lich wins. */
export class SiegeDirector {
  /** Siege clock. Stops when the siege ends either way. */
  tick = 0;
  act = 0;
  /** Ticks since the current act began. */
  actTick = 0;
  won = false;
  private debt = 12;

  get ticksLeft(): number { return ACTS[this.act].minutes * 3600 - this.actTick; }

  step(w: World): void {
    if (this.won || w.lichHp <= 0) return;
    this.tick++;
    this.actTick++;
    if (this.ticksLeft <= 0) {
      if (this.act === ACTS.length - 1) { this.won = true; return; }
      this.act++;
      this.actTick = 0;
    }
    if (this.act > 0 && this.actTick < LULL) return;
    const act = ACTS[this.act];
    const rate = act.from + (act.to - act.from) * (this.actTick / (act.minutes * 3600));
    this.debt += (rate * (this.actTick % SURGE_EVERY >= SURGE_FROM ? 1.8 : 0.6)) / 60;
    while (this.debt >= 1) {
      this.debt--;
      // A full field drops the spawn, so no backlog bursts out later.
      if (w.active < 2200) spawnOffscreen(w, act.weights);
    }
  }
}

/** Holds the field at a fixed number of fighting units and drives the lich by itself. */
export class StressDirector {
  constructor(readonly units: number) {}

  static world(units: number, seed = 7): World {
    return new World({ seed, capacity: units * 3, undeadCap: Math.floor(units * 0.6), invincible: true });
  }

  populate(w: World): void {
    for (let i = 0; i < this.units; i++) {
      const dead = i % 2 === 0;
      const a = w.random() * Math.PI * 2, r = (dead ? 40 : 330) + w.random() * 260;
      w.spawn(w.randomHero(), dead ? DEAD : LIVING, w.lichX + Math.cos(a) * r, w.lichY + Math.sin(a) * r);
    }
  }

  step(w: World): void {
    const a = w.tick / 400;
    w.moveX = WORLD_W / 2 + Math.cos(a) * 260 - w.lichX;
    w.moveY = WORLD_H / 2 + Math.sin(a) * 160 - w.lichY;
    w.raise();
    // Raising alone cannot outpace endless reinforcements, so top up the undead too.
    // Otherwise they die out and this measures walking instead of fighting.
    for (let k = w.count[DEAD] + w.count[RISING]; k < this.units * 0.4; k++) {
      const b = w.random() * Math.PI * 2, r = 40 + w.random() * 200;
      w.spawn(w.randomHero(), DEAD, w.lichX + Math.cos(b) * r, w.lichY + Math.sin(b) * r);
    }
    while (w.active < this.units) {
      const before = w.active;
      spawnRing(w, 420, 700);
      if (w.active === before) break; // out of slots
    }
  }
}
