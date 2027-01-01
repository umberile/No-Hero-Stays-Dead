const SECONDS = 30, WARMUP = 3;

/** Collects frame timings for a fixed run, then reports once. */
export class PerfRun {
  private readonly frame: number[] = [];
  private readonly cpu: number[] = [];
  private elapsed = 0;
  private hidden = false;
  report = '';

  constructor(private readonly units: number, private readonly gpu: string) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.hidden = true; });
  }

  get progress(): string { return this.report ? 'done' : `${Math.min(SECONDS, Math.floor(this.elapsed))}/${SECONDS}s`; }

  add(frameMs: number, cpuMs: number, minActive: number): void {
    if (this.report) return;
    this.elapsed += frameMs / 1000;
    if (this.elapsed < WARMUP) return;
    this.frame.push(frameMs);
    this.cpu.push(cpuMs);
    if (this.elapsed < SECONDS) return;
    const avg = this.frame.reduce((a, b) => a + b, 0) / this.frame.length;
    const f = this.frame.sort((a, b) => a - b), c = this.cpu.sort((a, b) => a - b);
    const q = (v: number[], p: number) => v[Math.floor((v.length - 1) * p)];
    const fps = 1000 / avg;
    // 20 ms leaves room for timer jitter on a 60 Hz screen but still catches dropped frames.
    const pass = fps >= 58 && q(f, 0.95) <= 20 && minActive >= this.units;
    this.report = [
      this.hidden ? 'INVALID: tab was hidden, reload and keep it visible' : pass ? 'PASS: 60 fps' : 'FAIL: below 60 fps',
      '',
      `units fighting   ${minActive} or more`,
      `average          ${fps.toFixed(1)} fps`,
      `frame p95 / p99  ${q(f, 0.95).toFixed(1)} / ${q(f, 0.99).toFixed(1)} ms`,
      `cpu p50 / p95    ${q(c, 0.5).toFixed(1)} / ${q(c, 0.95).toFixed(1)} ms`,
      `screen           ${innerWidth}x${innerHeight} @${devicePixelRatio}`,
      `gpu              ${this.gpu}`,
      '',
      'Screenshot this and send it back.',
    ].join('\n');
  }
}
