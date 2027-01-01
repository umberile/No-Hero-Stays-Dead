import { Application, type WebGLRenderer } from 'pixi.js';
import { PerfRun } from './perf';
import { View } from './render/view';
import { ACTS, SiegeDirector, SIEGE_TICKS, StressDirector } from './sim/director';
import { KNIGHT } from './sim/heroes';
import { DEAD, LIVING, RISING, TICK, World } from './sim/world';

// index.html            play
// index.html#stress     30 s frame-rate test with 2,000 units (#stress=3000 for more)
const stress = /^#stress(?:=(\d+))?$/.exec(location.hash);
const units = stress ? Math.min(10000, Math.max(100, Number(stress[1] ?? 2000))) : 0;
addEventListener('hashchange', () => location.reload());

const app = new Application();
await app.init({ preference: 'webgl', resizeTo: window, antialias: false, autoStart: false, resolution: Math.min(2, devicePixelRatio), autoDensity: true });
document.body.prepend(app.canvas);

const gl = (app.renderer as WebGLRenderer).gl;
const info = gl.getExtension('WEBGL_debug_renderer_info');
const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));

let director: SiegeDirector | StressDirector;
let siege: SiegeDirector | null = null;
let world: World;
if (stress) {
  const d = new StressDirector(units);
  world = StressDirector.world(units);
  d.populate(world);
  director = d;
} else {
  director = siege = new SiegeDirector();
  world = new World({ seed: Date.now() });
  for (let i = 0; i < 6; i++) world.spawn(KNIGHT, DEAD, world.lichX + Math.cos(i) * 60, world.lichY + Math.sin(i) * 60);
}
const view = new View(app, world);
const perf = stress ? new PerfRun(units, gpu) : null;

const keys = new Set<string>();
addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyR' && (world.lichHp <= 0 || siege?.won)) location.reload();
  if (e.code === 'KeyT' && !e.repeat) location.hash = stress ? '' : 'stress';
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const held = (...codes: string[]) => (codes.some(c => keys.has(c)) ? 1 : 0);

const hud = document.getElementById('hud')!, report = document.getElementById('report')!;
const clock = document.getElementById('clock')!, banner = document.getElementById('banner')!;
const NUMERALS = ['I', 'II', 'III'];
const mmss = (ticks: number) => { const s = Math.ceil(ticks / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let last = performance.now(), debt = 0, hudAt = 0, fpsFrames = 0, fps = 0;
let minActive = Infinity;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const ms = now - last;
  last = now;
  const t0 = performance.now();
  // Cap catch-up so a slow machine runs in slow motion instead of spiralling.
  debt = Math.min(debt + ms / 1000, TICK * 4);
  while (debt >= TICK) {
    debt -= TICK;
    if (!stress) {
      world.moveX = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      world.moveY = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
      if (keys.has('Space')) world.raise();
    }
    director.step(world);
    minActive = Math.min(minActive, world.active);
    if (!siege?.won) world.step();
  }
  view.draw(debt / TICK, Math.min(ms / 1000, 0.1));
  app.render();
  const cpu = performance.now() - t0;
  perf?.add(ms, cpu, minActive);

  fpsFrames++;
  if (now - hudAt < 500) return;
  fps = (fpsFrames * 1000) / (now - hudAt);
  hudAt = now; fpsFrames = 0;
  const c = world.count;
  hud.textContent = (perf ? `FRAME RATE TEST ${perf.progress}   T: back to game\n` : `WASD move   hold SPACE raise   T: frame rate test\nLich ${Math.max(0, Math.ceil(world.lichHp))}/${world.lichMaxHp}\n`)
    + `Living ${c[LIVING]}   Undead ${c[DEAD] + c[RISING]}   Raised ${world.raised}\n${fps.toFixed(0)} fps   cpu ${cpu.toFixed(1)} ms`;
  if (perf) report.textContent = perf.report;
  if (!siege) return;
  const title = `ACT ${NUMERALS[siege.act]}: ${ACTS[siege.act].name.toUpperCase()}`;
  const over = siege.won || world.lichHp <= 0;
  clock.textContent = over ? '' : `${title}   ${mmss(siege.ticksLeft)}`;
  banner.textContent = !over && siege.actTick < 240 ? title : '';
  const tally = `Heroes slain     ${world.kills}\nHeroes raised    ${world.raised}\nStill serving    ${c[DEAD] + c[RISING]}`;
  report.textContent = siege.won ? `THE SIEGE IS BROKEN\nNo hero stays dead.\n\n${tally}\n\nR to play again`
    : world.lichHp <= 0 ? `THE SIEGE HAS BROKEN YOU\n${title}\nYou held for ${mmss(siege.tick)} of ${mmss(SIEGE_TICKS)}\n\n${tally}\n\nR to rise again` : '';
}
requestAnimationFrame(frame);

// Read by scripts/smoke.mjs.
Object.assign(window, { __game: { world, perf, siege } });
