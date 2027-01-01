import { Application, Container, Graphics, Particle, ParticleContainer, type Texture } from 'pixi.js';
import {
  CORPSE, DEAD, EV_BLAST, EV_BOLT, EV_DEATH, EV_HEAL, EV_RISE, EV_SHOT, EV_WAVE, FREE, LIVING,
  LICH_SPACE, RAISE_COOLDOWN, RAISE_RADIUS, RISE_TIME, RISING, WORLD_H, WORLD_W, type World,
} from '../sim/world';
import { buildAtlas, type Shape } from './atlas';

const BLACK = 0x0b0c0b, BONE = 0xe6dfc8, GREEN = 0x5dff7a;
const DIM_BONE = 0x7d7969;
const UNIT = 0.5, LICH = 1.25;
const FX_MAX = 3000;
const TYPES: Shape[] = ['knight', 'archer', 'mage', 'cleric', 'rogue'];

interface Fx { p: Particle; life: number; max: number; vx: number; vy: number; grow: number; alpha: number }

export class View {
  readonly world = new Container();
  private readonly units: ParticleContainer;
  private readonly fxLayer: ParticleContainer;
  private readonly pool: Particle[] = [];
  private readonly fx: Fx[] = [];
  private fxLive = 0;
  private readonly wave = new Graphics();
  private readonly gauge = new Graphics();
  private readonly tex: Record<Shape, Texture>;
  private readonly order: Int32Array;
  private readonly rowStart = new Int32Array(WORLD_H / 4 + 2);
  private shake = 0;

  constructor(private readonly app: Application, private readonly w: World) {
    const tex = (this.tex = buildAtlas());
    this.order = new Int32Array(w.capacity);
    const all = { position: true, vertex: true, rotation: true, uvs: true, color: true };
    this.units = new ParticleContainer({ texture: tex.knight, dynamicProperties: all });
    this.fxLayer = new ParticleContainer({ texture: tex.spark, dynamicProperties: all });
    // Fixed-size pools: particles are parked invisible rather than added and removed.
    for (let i = 0; i < w.capacity + 2; i++) {
      const p = new Particle({ texture: tex.knight, anchorX: 0.5, anchorY: 0.92, alpha: 0 });
      this.pool.push(p);
      this.units.addParticle(p);
    }
    for (let i = 0; i < FX_MAX; i++) {
      const p = new Particle({ texture: tex.spark, anchorX: 0.5, anchorY: 0.5, alpha: 0 });
      this.fx.push({ p, life: 0, max: 1, vx: 0, vy: 0, grow: 0, alpha: 1 });
      this.fxLayer.addParticle(p);
    }
    const ground = new Graphics();
    ground.rect(0, 0, WORLD_W, WORLD_H).fill(0x171a17).stroke({ width: 6, color: DIM_BONE });
    // Sparse tufts so movement reads against the floor.
    for (let i = 0; i < 420; i++) {
      const x = (i * 7919) % WORLD_W, y = (i * 104729) % WORLD_H;
      ground.rect(x, y, 10 + (i % 3) * 8, 3);
    }
    ground.fill(0x222722);
    this.world.addChild(ground, this.wave, this.units, this.gauge, this.fxLayer);
    app.stage.addChild(this.world);
    app.renderer.background.color = BLACK;
  }

  private spawnFx(shape: Shape, x: number, y: number, tint: number, life: number, sx: number, sy: number,
    o: { vx?: number; vy?: number; rot?: number; grow?: number; alpha?: number; anchorY?: number } = {}): void {
    if (this.fxLive >= FX_MAX) return;
    const f = this.fx[this.fxLive++];
    const p = f.p;
    p.texture = this.tex[shape];
    p.x = x; p.y = y; p.tint = tint; p.scaleX = sx; p.scaleY = sy;
    p.rotation = o.rot ?? 0;
    p.anchorY = o.anchorY ?? 0.5;
    f.life = f.max = life;
    f.vx = o.vx ?? 0; f.vy = o.vy ?? 0; f.grow = o.grow ?? 0; f.alpha = o.alpha ?? 1;
    p.alpha = f.alpha;
  }

  private streak(x0: number, y0: number, x1: number, y1: number, tint: number, life: number, thick: number): void {
    const dx = x1 - x0, dy = y1 - y0;
    this.spawnFx('streak', (x0 + x1) / 2, (y0 + y1) / 2, tint, life, Math.hypot(dx, dy) / 64, thick, { rot: Math.atan2(dy, dx), alpha: 0.8 });
  }

  private burst(x: number, y: number, tint: number, n: number, speed: number, size: number, up: number): void {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
      this.spawnFx('spark', x, y, tint, 0.25 + Math.random() * 0.35, size, size, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - up });
    }
  }

  private drainEvents(): void {
    const { w } = this;
    for (let e = 0; e < w.evCount; e++) {
      const a = w.ev[e * 4], b = w.ev[e * 4 + 1], c = w.ev[e * 4 + 2], d = w.ev[e * 4 + 3];
      switch (w.evKind[e]) {
        case EV_SHOT: this.streak(a, b, c, d, BONE, 0.1, 0.3); break;
        case EV_BOLT: this.streak(a, b - 20, c, d - 8, GREEN, 0.16, 0.9); this.burst(c, d - 8, GREEN, 4, 90, 0.12, 0); break;
        case EV_BLAST: this.spawnFx('ring', a, b, d === DEAD ? GREEN : BONE, 0.28, c / 64, c / 64, { grow: 3.2 * (c / 42) }); break;
        case EV_HEAL: this.spawnFx('ring', a, b - 10, c === DEAD ? GREEN : BONE, 0.3, 0.3, 0.15, { vy: -45, alpha: 0.7 }); break;
        case EV_DEATH: this.burst(a, b - 8, c === DEAD ? GREEN : BONE, 5, 80, 0.13, 30); break;
        case EV_RISE:
          this.spawnFx('column', a, b + 2, GREEN, RISE_TIME, 0.9, 1.9, { anchorY: 0.94, alpha: 0.75 });
          this.spawnFx('ring', a, b - 2, GREEN, 0.45, 0.15, 0.08, { grow: 1.6 });
          this.burst(a, b - 6, GREEN, 6, 70, 0.14, 120);
          this.shake = Math.min(7, this.shake + 0.35);
          break;
        case EV_WAVE: this.shake = Math.min(7, this.shake + 3);
      }
    }
    w.evCount = 0;
  }

  private stepFx(dt: number): void {
    for (let i = 0; i < this.fxLive; i++) {
      const f = this.fx[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.p.alpha = 0;
        this.fx[i--] = this.fx[--this.fxLive];
        this.fx[this.fxLive] = f;
        continue;
      }
      const p = f.p;
      p.x += f.vx * dt; p.y += f.vy * dt;
      p.scaleX += f.grow * dt;
      p.scaleY += f.grow * dt * (p.texture === this.tex.ring && p.scaleY < p.scaleX * 0.9 ? 0.5 : 1);
      p.alpha = f.alpha * (f.life / f.max);
    }
  }

  /** Back-to-front draw order by counting sort on y; `lichRow` slots the lich in. */
  private sort(): number {
    const { w, order, rowStart } = this;
    rowStart.fill(0);
    let n = 0;
    for (let i = 0; i < w.n; i++) if (w.state[i] !== FREE) { rowStart[((w.y[i] / 4) | 0) + 1]++; n++; }
    for (let r = 1; r < rowStart.length; r++) rowStart[r] += rowStart[r - 1];
    for (let i = 0; i < w.n; i++) if (w.state[i] !== FREE) order[rowStart[(w.y[i] / 4) | 0]++] = i;
    return n;
  }

  /** `a` is how far we are between the previous and current tick. */
  draw(a: number, dt: number): void {
    const { w, tex, pool, order } = this;
    this.drainEvents();
    this.stepFx(dt);

    const n = this.sort();
    const lx = w.lichPX + (w.lichX - w.lichPX) * a, ly = w.lichPY + (w.lichY - w.lichPY) * a;
    const time = (w.tick + a) / 60;
    let k = 0, lichDrawn = false;
    const drawLich = () => {
      const y = ly + Math.sin(time * 3) * 2, face = w.moveX < 0 ? -1 : 1, alpha = w.lichHp > 0 ? 1 : 0.25;
      // A larger black copy behind it cuts the lich out of the green crowd.
      for (let back = 1; back >= 0; back--) {
        const p = pool[k++], scale = LICH * (back ? 1.22 : 1);
        p.texture = tex.lich; p.x = lx; p.y = y + back * 7;
        p.scaleX = face * scale; p.scaleY = scale;
        p.tint = back ? BLACK : GREEN; p.alpha = alpha;
      }
      lichDrawn = true;
    };
    for (let o = 0; o < n; o++) {
      const i = order[o];
      if (!lichDrawn && w.y[i] > w.lichY) drawLich();
      const p = pool[k++];
      const s = w.state[i];
      const x = w.px[i] + (w.x[i] - w.px[i]) * a, y = w.py[i] + (w.y[i] - w.py[i]) * a;
      p.x = x;
      p.alpha = 1;
      if (s === CORPSE) {
        p.texture = tex.corpse; p.y = y; p.tint = DIM_BONE;
        p.scaleX = w.face[i] * UNIT; p.scaleY = UNIT;
        p.alpha = Math.min(1, w.timer[i] / 2) * 0.85;
      } else if (s === RISING) {
        // Drag up out of the ground tall and thin, overshoot, then settle.
        const t = 1 - Math.max(0, w.timer[i]) / RISE_TIME;
        const pop = t < 0.7 ? (t / 0.7) * 1.35 : 1.35 - ((t - 0.7) / 0.3) * 0.35;
        p.texture = tex[TYPES[w.type[i]]]; p.y = y; p.tint = t < 0.75 ? 0xffffff : GREEN;
        p.scaleX = w.face[i] * UNIT * (1.5 - t * 0.5); p.scaleY = UNIT * pop;
      } else {
        const moving = Math.abs(w.x[i] - w.px[i]) + Math.abs(w.y[i] - w.py[i]) > 0.3;
        p.texture = tex[TYPES[w.type[i]]];
        p.y = y - (moving ? Math.abs(Math.sin(time * 9 + i)) * 3 : 0);
        p.tint = s === LIVING ? BONE : GREEN;
        p.scaleX = w.face[i] * UNIT; p.scaleY = UNIT;
      }
    }
    if (!lichDrawn) drawLich();
    for (; k < pool.length && pool[k].alpha !== 0; k++) pool[k].alpha = 0;

    this.wave.clear();
    this.gauge.clear();
    if (w.lichHp > 0) {
      this.wave.circle(lx, ly, LICH_SPACE).fill({ color: BLACK, alpha: 0.85 });
      // Raise recharge: an arc under the lich's feet, drawn over the crowd. Full and thick when ready.
      const ready = 1 - w.raiseCd / RAISE_COOLDOWN, from = Math.PI * 0.85, sweep = Math.PI * 0.7;
      const arc = (t: number, width: number, color: number) => this.gauge
        .moveTo(lx + Math.cos(from) * LICH_SPACE, ly + Math.sin(from) * LICH_SPACE)
        .arc(lx, ly, LICH_SPACE, from, from - sweep * t, true).stroke({ width, color, cap: 'round' });
      arc(1, 12, BLACK);
      if (ready > 0.02) arc(ready, ready >= 1 ? 6 : 3, GREEN);
    }
    if (w.waveR >= 0) {
      const fade = 1 - w.waveR / RAISE_RADIUS;
      this.wave.circle(w.waveX, w.waveY, w.waveR).fill({ color: GREEN, alpha: 0.05 + 0.12 * fade }).stroke({ width: 3 + 7 * fade, color: GREEN });
    }

    this.shake = Math.max(0, this.shake - dt * 14);
    const { width, height } = this.app.screen;
    const zoom = Math.max(width / 1280, height / 720);
    this.world.scale.set(zoom);
    this.world.x = width / 2 - lx * zoom + (Math.random() - 0.5) * this.shake;
    this.world.y = height / 2 - ly * zoom + (Math.random() - 0.5) * this.shake;
  }
}
