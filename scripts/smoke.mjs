// Opens the built file in headless Chromium, plays it, and runs the stress test. Needs Playwright.
// `smoke play`, `smoke siege` or `smoke stress` runs one part, so they can run side by side.
// Frame rates printed here come from a software renderer and are not evidence about real hardware.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }

mkdirSync('shots', { recursive: true });
const url = pathToFileURL('dist/index.html').href;
const browser = await pw.chromium.launch();

async function open(hash) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url + hash);
  await page.waitForFunction(() => window.__game?.world.tick > 5);
  return { page, errors };
}

const only = process.argv[2];

async function smokePlay() {
  const play = await open('');
  const x0 = await play.page.evaluate(() => __game.world.lichX);
  await play.page.keyboard.down('KeyD');
  await play.page.waitForFunction(x => __game.world.lichX > x + 20, x0);
  await play.page.keyboard.up('KeyD');
  await play.page.keyboard.down('Space');
  await play.page.waitForFunction(() => __game.world.raised >= 1, null, { timeout: 40000 });
  await play.page.screenshot({ path: 'shots/play.png' });
  assert.deepEqual(play.errors, []);
  console.log('play: lich moves, hero raised, no errors');
  await play.page.close();
}

// Jumps the siege clock instead of playing 32 minutes: act change, win screen, then the loss screen.
async function smokeSiege() {
  const { page, errors } = await open('');
  const text = id => page.evaluate(i => document.getElementById(i).textContent, id);
  const shows = (id, s) => page.waitForFunction(([i, t]) => document.getElementById(i).textContent.includes(t), [id, s], { timeout: 15000 });
  await shows('clock', 'ACT I: THE VANGUARD');
  await page.evaluate(() => { __game.siege.actTick += __game.siege.ticksLeft - 20; });
  await shows('banner', 'ACT II: THE CRUSADE');
  await page.screenshot({ path: 'shots/act2.png' });
  await page.evaluate(() => { __game.siege.act = 2; __game.siege.actTick = 0; __game.siege.actTick = __game.siege.ticksLeft - 20; });
  await shows('report', 'THE SIEGE IS BROKEN');
  assert.equal(await text('clock'), '');
  const tick = await page.evaluate(() => __game.world.tick);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => __game.world.tick), tick);
  await page.screenshot({ path: 'shots/won.png' });
  await Promise.all([page.waitForEvent('load'), page.keyboard.press('KeyR')]);
  await page.waitForFunction(() => window.__game?.siege && !__game.siege.won && __game.world.tick > 5);
  await page.evaluate(() => { __game.world.lichHp = 0; });
  await shows('report', 'THE SIEGE HAS BROKEN YOU');
  await page.screenshot({ path: 'shots/lost.png' });
  assert.deepEqual(errors, []);
  console.log('siege: act change, win, restart and loss screens, no errors');
  await page.close();
}

async function smokeStress() {
  const st = await open('#stress');
  await st.page.waitForFunction(() => __game.world.raised > 20 && __game.world.waveR > 90, null, { timeout: 40000, polling: 30 });
  await st.page.screenshot({ path: 'shots/stress.png' });
  await st.page.waitForFunction(() => __game.perf.report, null, { timeout: 90000 });
  assert.deepEqual(st.errors, []);
  console.log('stress (software renderer, not real hardware):\n' + await st.page.evaluate(() => __game.perf.report));
}

try {
  if (!only || only === 'play') await smokePlay();
  if (!only || only === 'siege') await smokeSiege();
  if (!only || only === 'stress') await smokeStress();
} finally {
  await browser.close();
}
