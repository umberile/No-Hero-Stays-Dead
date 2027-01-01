import { DEAD, LIVING, RISING, WORLD_H, WORLD_W, World } from './world';

/** Spawn a living hero on a ring around the lich, just out of view. */
function spawnRing(w: World, min: number, max: number): void {
  const a = w.random() * Math.PI * 2, r = min + w.random() * (max - min);
  w.spawn(w.randomHero(), LIVING, w.lichX + Math.cos(a) * r, w.lichY + Math.sin(a) * r);
}

/** Placeholder pacing for the prototype: a steadily thickening siege. Acts replace this. */
export class SiegeDirector {
  private debt = 12;
  step(w: World): void {
    const minutes = w.tick / 3600;
    this.debt += (1.5 + minutes * 3) / 60;
    while (this.debt >= 1 && w.active < 2200) {
      this.debt--;
      spawnRing(w, 480, 620);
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
