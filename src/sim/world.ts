import { Grid } from './grid';
import { CLERIC, HEROES, HERO_COUNT } from './heroes';

export const WORLD_W = 2400, WORLD_H = 1600;
export const TICK = 1 / 60;

// Unit state. LIVING and DEAD fight each other; the rest are inert.
export const FREE = 0, LIVING = 1, DEAD = 2, CORPSE = 3, RISING = 4;

export const RAISE_RADIUS = 190;
export const RAISE_SPEED = 420; // px/s of the expanding wave
export const RAISE_COOLDOWN = 2.5;
export const RISE_TIME = 0.55;
const HERO_WEIGHTS = HEROES.map(h => h.weight);
const CORPSE_TIME = 14;
const SIGHT = 260;
const THINK_EVERY = 10; // ticks between target searches per unit
const BODY = 15; // personal space, px
export const LICH_SPACE = 40; // the undead keep this far from the lich, so it is never buried
const LICH_PUSH = 260; // px/s at the centre; must beat the lich's own speed
const BOLT_RANGE = 240, BOLT_DAMAGE = 45, BOLT_COOLDOWN = 0.4;

// Visual events, drained by the renderer once per frame.
export const EV_SHOT = 0, EV_BLAST = 1, EV_HEAL = 2, EV_RISE = 3, EV_DEATH = 4, EV_BOLT = 5, EV_WAVE = 6;
const EV_MAX = 1024;

export interface WorldOptions {
  seed?: number;
  capacity?: number;
  /** Most undead (including rising) the lich can hold. */
  undeadCap?: number;
  invincible?: boolean;
}

export class World {
  readonly capacity: number;
  n = 0; // high-water mark: every used slot is below this
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly px: Float32Array; // previous tick, for interpolation
  readonly py: Float32Array;
  readonly hp: Float32Array;
  readonly cd: Float32Array;
  readonly timer: Float32Array; // corpse lifetime left, or rise time left
  readonly state: Uint8Array;
  readonly type: Uint8Array;
  readonly face: Int8Array;
  private readonly target: Int32Array;
  private readonly targetGen: Uint32Array;
  private readonly gen: Uint32Array; // bumped whenever a slot changes side or dies
  private readonly free: number[] = [];

  /** Counts by state. */
  readonly count = new Int32Array(5);
  kills = 0;
  raised = 0;
  lost = 0;
  tick = 0;

  lichX = WORLD_W / 2;
  lichY = WORLD_H / 2;
  lichPX = this.lichX;
  lichPY = this.lichY;
  lichHp = 300;
  readonly lichMaxHp = 300;
  moveX = 0;
  moveY = 0;
  raiseCd = 0;
  waveR = -1; // < 0 when no raise is in flight
  waveX = 0;
  waveY = 0;
  private boltCd = 0;

  evCount = 0;
  readonly evKind = new Uint8Array(EV_MAX);
  readonly ev = new Float32Array(EV_MAX * 4);

  private readonly near: Grid[]; // fine grids by side, for separation
  private readonly far: Grid[]; // coarse grids by side, for targeting
  private readonly undeadCap: number;
  private readonly invincible: boolean;
  private rng: number;

  constructor(opts: WorldOptions = {}) {
    const cap = (this.capacity = opts.capacity ?? 6000);
    this.undeadCap = opts.undeadCap ?? 1000;
    this.invincible = opts.invincible ?? false;
    this.rng = (opts.seed ?? 1) >>> 0;
    const f = () => new Float32Array(cap);
    this.x = f(); this.y = f(); this.px = f(); this.py = f();
    this.hp = f(); this.cd = f(); this.timer = f();
    this.state = new Uint8Array(cap);
    this.type = new Uint8Array(cap);
    this.face = new Int8Array(cap).fill(1);
    this.target = new Int32Array(cap).fill(-1);
    this.targetGen = new Uint32Array(cap);
    this.gen = new Uint32Array(cap);
    const grids = (cell: number) => [LIVING, DEAD].map(() => new Grid(WORLD_W, WORLD_H, cell, cap));
    this.near = grids(20);
    this.far = grids(64);
  }

  /** Seeded so runs replay exactly (mulberry32). */
  random(): number {
    let t = (this.rng = (this.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A hero type drawn by spawn share. Shares add up to 100. */
  randomHero(weights: readonly number[] = HERO_WEIGHTS): number {
    let r = this.random() * 100;
    for (let t = 0; t < HERO_COUNT; t++) if ((r -= weights[t]) < 0) return t;
    return 0;
  }

  /** Living plus undead plus rising: everything on its feet. */
  get active(): number {
    return this.count[LIVING] + this.count[DEAD] + this.count[RISING];
  }

  spawn(type: number, side: number, x: number, y: number): number {
    const i = this.free.pop() ?? (this.n < this.capacity ? this.n++ : -1);
    if (i < 0) return -1;
    this.type[i] = type;
    this.x[i] = this.px[i] = clamp(x, 8, WORLD_W - 8);
    this.y[i] = this.py[i] = clamp(y, 8, WORLD_H - 8);
    this.hp[i] = HEROES[type].hp;
    this.cd[i] = this.random() * HEROES[type].cooldown;
    this.target[i] = -1;
    this.setState(i, side);
    return i;
  }

  private setState(i: number, s: number): void {
    if (this.state[i] !== FREE) this.count[this.state[i]]--;
    if (s !== FREE) this.count[s]++;
    this.state[i] = s;
    this.gen[i]++;
  }

  private emit(kind: number, a: number, b: number, c: number, d: number): void {
    if (this.evCount >= EV_MAX) return;
    const o = this.evCount * 4;
    this.evKind[this.evCount++] = kind;
    this.ev[o] = a; this.ev[o + 1] = b; this.ev[o + 2] = c; this.ev[o + 3] = d;
  }

  /** Start the raise wave. Returns false while on cooldown. */
  raise(): boolean {
    if (this.raiseCd > 0 || this.lichHp <= 0) return false;
    this.raiseCd = RAISE_COOLDOWN;
    this.waveR = 0;
    this.waveX = this.lichX;
    this.waveY = this.lichY;
    this.emit(EV_WAVE, this.lichX, this.lichY, 0, 0);
    return true;
  }

  private hurt(i: number, damage: number): void {
    const s = this.state[i];
    if (s !== LIVING && s !== DEAD) return;
    this.hp[i] -= damage * (1 - HEROES[this.type[i]].armor);
    if (this.hp[i] > 0) return;
    this.emit(EV_DEATH, this.x[i], this.y[i], s, 0);
    if (s === LIVING) {
      this.kills++;
      this.timer[i] = CORPSE_TIME;
      this.setState(i, CORPSE);
    } else {
      // The undead crumble: a hero can be raised once.
      this.lost++;
      this.release(i);
    }
  }

  private release(i: number): void {
    this.setState(i, FREE);
    this.free.push(i);
  }

  step(): void {
    if (this.lichHp <= 0) return;
    this.tick++;
    this.px.set(this.x);
    this.py.set(this.y);
    this.stepLich();
    this.stepInert();
    for (let s = 0; s < 2; s++) {
      this.near[s].build(this.n, this.x, this.y, this.state, s + 1);
      this.far[s].build(this.n, this.x, this.y, this.state, s + 1);
    }
    for (let i = 0; i < this.n; i++) {
      const s = this.state[i];
      if (s === LIVING || s === DEAD) this.stepUnit(i, s);
    }
  }

  private stepLich(): void {
    this.lichPX = this.lichX;
    this.lichPY = this.lichY;
    const len = Math.hypot(this.moveX, this.moveY);
    if (len > 0) {
      this.lichX = clamp(this.lichX + (this.moveX / len) * 120 * TICK, 20, WORLD_W - 20);
      this.lichY = clamp(this.lichY + (this.moveY / len) * 120 * TICK, 20, WORLD_H - 20);
    }
    this.raiseCd = Math.max(0, this.raiseCd - TICK);
    this.boltCd -= TICK;
    if (this.boltCd <= 0) {
      const t = this.nearest(this.lichX, this.lichY, LIVING, BOLT_RANGE);
      if (t >= 0) {
        this.boltCd = BOLT_COOLDOWN;
        this.emit(EV_BOLT, this.lichX, this.lichY - 14, this.x[t], this.y[t]);
        this.hurt(t, BOLT_DAMAGE);
      }
    }
  }

  /** Corpses rot, the raise wave sweeps outward, and risen heroes get up. */
  private stepInert(): void {
    const sweeping = this.waveR >= 0;
    if (sweeping) this.waveR += RAISE_SPEED * TICK;
    const r2 = this.waveR * this.waveR;
    let room = this.undeadCap - this.count[DEAD] - this.count[RISING];
    for (let i = 0; i < this.n; i++) {
      const s = this.state[i];
      if (s === CORPSE) {
        if (sweeping && room > 0) {
          const dx = this.x[i] - this.waveX, dy = this.y[i] - this.waveY;
          if (dx * dx + dy * dy <= r2) {
            room--;
            this.raised++;
            this.timer[i] = RISE_TIME;
            this.setState(i, RISING);
            this.emit(EV_RISE, this.x[i], this.y[i], 0, 0);
            continue;
          }
        }
        if ((this.timer[i] -= TICK) <= 0) this.release(i);
      } else if (s === RISING && (this.timer[i] -= TICK) <= 0) {
        this.hp[i] = HEROES[this.type[i]].hp;
        this.cd[i] = 0;
        this.target[i] = -1;
        this.setState(i, DEAD);
      }
    }
    if (this.waveR >= RAISE_RADIUS) this.waveR = -1;
  }

  private stepUnit(i: number, side: number): void {
    const def = HEROES[this.type[i]];
    const x = this.x[i], y = this.y[i];
    const healer = def.attack === 'heal';
    this.cd[i] -= TICK;

    let t = this.target[i];
    if (t >= 0 && this.gen[t] !== this.targetGen[i]) t = this.target[i] = -1;
    if ((this.tick + i) % THINK_EVERY === 0) {
      t = healer ? this.mostHurt(i, side, def.range) : this.nearest(x, y, 3 - side, SIGHT);
      this.target[i] = t;
      if (t >= 0) this.targetGen[i] = this.gen[t];
    }

    // Where to go: the target if there is one, else the lich (to attack, or to guard).
    const toLich = t < 0;
    const gx = toLich ? this.lichX : this.x[t];
    const gy = toLich ? this.lichY : this.y[t];
    const dx = gx - x, dy = gy - y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const stop = toLich ? (side === DEAD ? 70 : healer ? 90 : def.range + 4) : def.range;
    let vx = 0, vy = 0;
    if (dist > stop) {
      vx = (dx / dist) * def.speed;
      vy = (dy / dist) * def.speed;
    } else if (this.cd[i] <= 0) {
      if (!toLich) {
        this.cd[i] = def.cooldown;
        this.act(i, side, t);
      } else if (side === LIVING && !healer) {
        this.cd[i] = def.cooldown;
        if (def.attack !== 'melee') this.emit(EV_SHOT, x, y - 8, gx, gy - 8);
        if (!this.invincible) this.lichHp -= def.damage * 0.25;
      }
    }
    if (dx > 2) this.face[i] = 1;
    else if (dx < -2) this.face[i] = -1;

    const push = this.separation(i, x, y);
    // Undead only: the living have to get close enough to hit.
    if (side === DEAD) {
      const ox = x - this.lichX, oy = y - this.lichY;
      const d2 = ox * ox + oy * oy;
      if (d2 < LICH_SPACE * LICH_SPACE) {
        const d = Math.sqrt(d2);
        const f = LICH_PUSH * (1 - d / LICH_SPACE);
        push.x += d > 0.1 ? (ox / d) * f : this.face[i] * f;
        push.y += d > 0.1 ? (oy / d) * f : 0;
      }
    }
    this.x[i] = clamp(x + (vx + push.x) * TICK, 8, WORLD_W - 8);
    this.y[i] = clamp(y + (vy + push.y) * TICK, 8, WORLD_H - 8);
  }

  private act(i: number, side: number, t: number): void {
    const def = HEROES[this.type[i]];
    const tx = this.x[t], ty = this.y[t];
    switch (def.attack) {
      case 'heal':
        this.hp[t] = Math.min(HEROES[this.type[t]].hp, this.hp[t] + def.damage);
        this.emit(EV_HEAL, tx, ty, side, 0);
        return;
      case 'blast': {
        this.emit(EV_BLAST, tx, ty, def.splash, side);
        const g = this.near[2 - side]; // grid of the other side
        const r2 = def.splash * def.splash;
        for (let r = g.row(ty - def.splash); r <= g.row(ty + def.splash); r++) {
          const a = g.start[r * g.cols + g.col(tx - def.splash)];
          const b = g.start[r * g.cols + g.col(tx + def.splash) + 1];
          for (let k = a; k < b; k++) {
            const j = g.items[k];
            const ex = this.x[j] - tx, ey = this.y[j] - ty;
            if (ex * ex + ey * ey <= r2) this.hurt(j, def.damage);
          }
        }
        return;
      }
      case 'shot':
        this.emit(EV_SHOT, this.x[i], this.y[i] - 8, tx, ty - 8);
    }
    this.hurt(t, def.damage);
  }

  private readonly pushOut = { x: 0, y: 0 };

  /** Push away from overlapping neighbours on both sides. */
  private separation(i: number, x: number, y: number): { x: number; y: number } {
    let sx = 0, sy = 0;
    for (let s = 0; s < 2; s++) {
      const g = this.near[s];
      const c0 = g.col(x - BODY), c1 = g.col(x + BODY), r1 = g.row(y + BODY);
      for (let r = g.row(y - BODY); r <= r1; r++) {
        const b = g.start[r * g.cols + c1 + 1];
        for (let k = g.start[r * g.cols + c0]; k < b; k++) {
          const j = g.items[k];
          if (j === i) continue;
          const dx = x - this.x[j], dy = y - this.y[j];
          const d2 = dx * dx + dy * dy;
          if (d2 >= BODY * BODY) continue;
          if (d2 < 0.01) {
            // Exactly stacked: split by index so the pair separates.
            sx += i < j ? 1 : -1;
            continue;
          }
          const d = Math.sqrt(d2);
          const f = (1 - d / BODY) / d;
          sx += dx * f;
          sy += dy * f;
        }
      }
    }
    const m = Math.sqrt(sx * sx + sy * sy);
    const k = m > 1 ? 90 / m : 90;
    this.pushOut.x = sx * k;
    this.pushOut.y = sy * k;
    return this.pushOut;
  }

  /** Nearest unit of a side, searching outward ring by ring and stopping early. */
  private nearest(x: number, y: number, side: number, range: number): number {
    const g = this.far[side - 1];
    const cx = g.col(x), cy = g.row(y);
    const rings = Math.ceil(range / g.cell);
    let best = -1, bestD = range * range;
    for (let ring = 0; ring <= rings; ring++) {
      const inner = (ring - 1) * g.cell;
      if (best >= 0 && inner > 0 && inner * inner > bestD) break;
      for (let r = Math.max(0, cy - ring); r <= Math.min(g.rows - 1, cy + ring); r++) {
        const edge = r === cy - ring || r === cy + ring;
        const stride = edge || ring === 0 ? 1 : 2 * ring;
        for (let c = cx - ring; c <= cx + ring; c += stride) {
          if (c < 0 || c >= g.cols) continue;
          const cell = r * g.cols + c;
          for (let k = g.start[cell]; k < g.start[cell + 1]; k++) {
            const j = g.items[k];
            if (this.state[j] !== side) continue;
            const dx = this.x[j] - x, dy = this.y[j] - y;
            const d = dx * dx + dy * dy;
            if (d < bestD) { bestD = d; best = j; }
          }
        }
      }
    }
    return best;
  }

  /** Most wounded ally in range. Clerics skip other clerics so they never lock together. */
  private mostHurt(i: number, side: number, range: number): number {
    const g = this.far[side - 1];
    const x = this.x[i], y = this.y[i];
    let best = -1, worst = 0.95;
    for (let r = g.row(y - range); r <= g.row(y + range); r++) {
      const b = g.start[r * g.cols + g.col(x + range) + 1];
      for (let k = g.start[r * g.cols + g.col(x - range)]; k < b; k++) {
        const j = g.items[k];
        if (this.state[j] !== side || this.type[j] === CLERIC) continue;
        const frac = this.hp[j] / HEROES[this.type[j]].hp;
        if (frac >= worst) continue;
        const dx = this.x[j] - x, dy = this.y[j] - y;
        if (dx * dx + dy * dy <= range * range) { worst = frac; best = j; }
      }
    }
    return best;
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
