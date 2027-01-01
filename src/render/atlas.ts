import { Rectangle, Texture } from 'pixi.js';

const S = 64;
const INK = '#050605';
type Ctx = CanvasRenderingContext2D;

// Every silhouette is white with a black outline, so a tint colours the body and leaves the outline black.
function body(c: Ctx, path: (c: Ctx) => void): void {
  c.beginPath();
  path(c);
  c.lineWidth = 6; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = '#fff'; c.fill();
}
function line(c: Ctx, width: number, path: (c: Ctx) => void): void {
  c.beginPath(); path(c);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = width + 5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = width; c.strokeStyle = '#fff'; c.stroke();
}
const poly = (...p: number[]) => (c: Ctx) => {
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
};
const disc = (x: number, y: number, r: number) => (c: Ctx) => c.arc(x, y, r, 0, Math.PI * 2);

const DRAW: Record<string, (c: Ctx) => void> = {
  // Broad, with a tower shield in front and a raised sword.
  knight(c) {
    line(c, 4, c => { c.moveTo(16, 34); c.lineTo(12, 8); });
    body(c, poly(18, 26, 40, 26, 44, 58, 32, 58, 30, 48, 27, 58, 16, 58));
    body(c, poly(22, 10, 38, 10, 38, 24, 22, 24));
    body(c, poly(36, 24, 56, 24, 56, 42, 46, 54, 36, 42));
  },
  // Slim, behind a tall bow.
  archer(c) {
    body(c, poly(22, 26, 36, 26, 38, 58, 30, 58, 29, 46, 26, 58, 18, 58));
    body(c, disc(29, 18, 7));
    line(c, 4, c => c.arc(34, 34, 22, -1.15, 1.15));
    line(c, 1.5, c => { c.moveTo(43, 14); c.lineTo(36, 34); c.lineTo(43, 54); });
  },
  // Wide pointed hat and a staff with an orb.
  mage(c) {
    line(c, 3, c => { c.moveTo(50, 58); c.lineTo(50, 18); });
    body(c, disc(50, 13, 6));
    body(c, poly(22, 28, 36, 28, 44, 58, 12, 58));
    body(c, poly(28, 2, 46, 27, 10, 27));
  },
  // Round hood, full robe, tall cross.
  cleric(c) {
    line(c, 4, c => { c.moveTo(50, 58); c.lineTo(50, 8); c.moveTo(41, 19); c.lineTo(59, 19); });
    body(c, poly(20, 26, 36, 26, 42, 58, 14, 58));
    body(c, disc(28, 19, 10));
  },
  // Low forward lunge with two blades.
  rogue(c) {
    line(c, 3, c => { c.moveTo(38, 38); c.lineTo(60, 32); c.moveTo(22, 40); c.lineTo(4, 50); });
    body(c, poly(20, 34, 40, 28, 42, 42, 50, 58, 41, 58, 32, 48, 18, 58, 8, 58));
    body(c, poly(32, 16, 52, 24, 44, 36, 32, 34));
  },
  // Crowned, ragged, twice the size of anyone else once scaled.
  lich(c) {
    line(c, 3, c => { c.moveTo(54, 60); c.lineTo(54, 12); });
    body(c, poly(54, 2, 60, 11, 54, 20, 48, 11));
    body(c, poly(20, 26, 40, 26, 50, 60, 42, 54, 36, 61, 30, 54, 24, 61, 18, 54, 8, 60));
    body(c, poly(20, 26, 18, 6, 24, 13, 30, 3, 36, 13, 42, 6, 40, 26));
    c.fillStyle = INK; c.fillRect(23, 17, 5, 5); c.fillRect(32, 17, 5, 5);
  },
  corpse(c) {
    body(c, poly(8, 50, 20, 43, 44, 44, 58, 50, 54, 57, 12, 57));
    body(c, disc(12, 48, 6));
    line(c, 2.5, c => { c.moveTo(38, 46); c.lineTo(44, 28); });
  },
  spark(c) { c.fillStyle = '#fff'; c.beginPath(); disc(32, 32, 12)(c); c.fill(); },
  streak(c) { c.fillStyle = '#fff'; c.fillRect(0, 29, 64, 6); },
  ring(c) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); disc(32, 32, 28)(c); c.stroke(); },
  // Column of light: solid at the ground, gone at the top.
  column(c) {
    const g = c.createLinearGradient(0, 60, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(20, 0, 24, 60);
  },
};

export type Shape = 'knight' | 'archer' | 'mage' | 'cleric' | 'rogue' | 'lich' | 'corpse' | 'spark' | 'streak' | 'ring' | 'column';

/** Draw all shapes into one canvas so everything batches from a single texture. */
export function buildAtlas(): Record<Shape, Texture> {
  const names = Object.keys(DRAW) as Shape[];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S * 4;
  const c = canvas.getContext('2d')!;
  const sheet = Texture.from(canvas);
  const out = {} as Record<Shape, Texture>;
  names.forEach((name, i) => {
    const x = (i % 4) * S, y = ((i / 4) | 0) * S;
    c.save();
    c.beginPath(); c.rect(x, y, S, S); c.clip();
    c.translate(x, y);
    DRAW[name](c);
    c.restore();
    out[name] = new Texture({ source: sheet.source, frame: new Rectangle(x + 0.5, y + 0.5, S - 1, S - 1) });
  });
  sheet.source.update();
  return out;
}
