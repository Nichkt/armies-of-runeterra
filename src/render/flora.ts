/**
 * Painted scenery: trees, bushes, rocks and grass built from many small brush dabs (lit from the
 * upper left, like the rest of the board), rendered once into cached sprites and brushed over with
 * the oil filter. Drawing a prop is then a single drawImage.
 */
import { oilPaint } from './oil';
import { mix, rand, rgba, shade, type Ctx } from './paint';

/** Supersampling of cached prop sprites (props are drawn at up to ~2.5x camera zoom). */
const PR = 3;

interface Sprite {
  c: HTMLCanvasElement;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

const cache = new Map<string, Sprite>();

/**
 * Returns a cached sprite of size (w, h) with its ground anchor at (ax, ay), painted by `draw`
 * with the anchor at (ax, ay) in a w×h coordinate space.
 */
export function propSprite(key: string, w: number, h: number, ax: number, ay: number, draw: (ctx: Ctx, x: number, y: number) => void, brush = 2): Sprite {
  let s = cache.get(key);
  if (!s) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * PR);
    c.height = Math.ceil(h * PR);
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.scale(PR, PR);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    draw(ctx, ax, ay);
    if (brush > 0) oilPaint(c, brush, 0.9);
    s = { c, w, h, ax, ay };
    cache.set(key, s);
  }
  return s;
}

export function drawSprite(ctx: Ctx, s: Sprite, x: number, y: number, scale = 1, flip = false): void {
  if (flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(s.c, -s.ax * scale, -s.ay * scale, s.w * scale, s.h * scale);
    ctx.restore();
  } else ctx.drawImage(s.c, x - s.ax * scale, y - s.ay * scale, s.w * scale, s.h * scale);
}

/** Soft contact shadow cast down-right by the sun; `flat` squashes it with the camera pitch. */
export function groundShadow(ctx: Ctx, x: number, y: number, rx: number, flat: number, a = 0.3, reach = 0.35): void {
  const ry = rx * flat * 0.8;
  const cx = x + rx * reach;
  const g = ctx.createRadialGradient(cx, y, 0, cx, y, rx);
  g.addColorStop(0, `rgba(10,14,8,${a})`);
  g.addColorStop(0.6, `rgba(10,14,8,${a * 0.6})`);
  g.addColorStop(1, 'rgba(10,14,8,0)');
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-cx, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ brushes

/** Light from the upper left: -1 (shadow side) .. 1 (lit side) for an offset inside a blob. */
function lightAt(dx: number, dy: number, rx: number, ry: number): number {
  return Math.max(-1, Math.min(1, (-dx / rx) * 0.6 + (-dy / ry) * 0.8));
}

/** One leafy clump: a dark core, then many small leaf-shaped dabs shaded by the light direction. */
function clump(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, dark: string, light: string, r: () => number, density = 1, leaf = 1.6): void {
  const deep = shade(dark, -0.35);
  // Irregular dark mass so gaps between dabs read as depth, not holes.
  ctx.fillStyle = deep;
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.78 + r() * 0.2;
    const px = cx + Math.cos(a) * rx * k;
    const py = cy + Math.sin(a) * ry * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  const count = Math.round(rx * ry * 0.55 * density);
  const hi = mix(light, '#fff6c8', 0.35);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const dx = Math.cos(a) * d * rx;
    const dy = Math.sin(a) * d * ry;
    const l = lightAt(dx, dy, rx, ry) + (r() - 0.5) * 0.5;
    const col = l > 0.55 ? mix(light, hi, (l - 0.55) * 1.6) : l > -0.2 ? mix(dark, light, (l + 0.2) / 0.75) : mix(deep, dark, (l + 1) / 0.8);
    ctx.fillStyle = col;
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.rotate(r() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, leaf * (0.8 + r() * 0.6), leaf * (0.45 + r() * 0.3), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** A tapered, slightly bent stroke shaded across its width (bark, branches, stems). */
function bough(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, color: string, bend = 0): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (x0 + x1) / 2 + nx * bend;
  const my = (y0 + y1) / 2 + ny * bend;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
  ctx.quadraticCurveTo(mx + nx * (w0 + w1) * 0.5, my + ny * (w0 + w1) * 0.5, x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.quadraticCurveTo(mx - nx * (w0 + w1) * 0.5, my - ny * (w0 + w1) * 0.5, x0 - nx * w0, y0 - ny * w0);
  ctx.closePath();
  const g = ctx.createLinearGradient(x0 - w0 * 1.2, 0, x0 + w0 * 1.2, 0);
  g.addColorStop(0, shade(color, 0.28));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -0.45));
  ctx.fillStyle = g;
  ctx.fill();
}

function barkLines(ctx: Ctx, x: number, y0: number, y1: number, w: number, color: string, r: () => number): void {
  ctx.strokeStyle = rgba(shade(color, -0.5), 0.55);
  ctx.lineWidth = 0.35;
  for (let i = 0; i < 5; i++) {
    const ox = (r() - 0.5) * w * 1.4;
    ctx.beginPath();
    ctx.moveTo(x + ox, y0 - r() * 2);
    ctx.lineTo(x + ox * 0.8 + (r() - 0.5), y1 + r() * 3);
    ctx.stroke();
  }
}

function roots(ctx: Ctx, x: number, y: number, w: number, color: string): void {
  for (const s of [-1, 1]) bough(ctx, x, y - 2.5, x + s * w * 1.9, y + 0.6, w * 0.45, 0.2, color, s * 0.8);
}

// ------------------------------------------------------------------ trees

export interface TreeOpts {
  dark: string;
  light: string;
  bark?: string;
  /** Blossom or fruit colour sprinkled through the crown. */
  dots?: string | null;
  seed: number;
}

/** Broadleaf tree: flared trunk that forks into the crown, built from several leafy clumps. */
export function deciduous(ctx: Ctx, x: number, y: number, o: TreeOpts): void {
  const r = rand(o.seed);
  const bark = o.bark ?? '#5b4130';
  const lean = (r() - 0.5) * 3;
  const H = 20 + r() * 5;
  const topX = x + lean;
  const topY = y - H;
  // Back clumps (darker, behind the trunk).
  const back: [number, number, number, number][] = [];
  const front: [number, number, number, number][] = [];
  const n = 6 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.6;
    const d = 4 + r() * 7;
    const rx = 6 + r() * 4;
    const cx = topX + Math.cos(a) * d * 1.1;
    const cy = topY - 4 + Math.sin(a) * d * 0.8;
    (i % 3 === 0 ? back : front).push([cx, cy, rx, rx * (0.8 + r() * 0.15)]);
  }
  front.sort((p, q) => p[1] - q[1]);
  for (const [cx, cy, rx, ry] of back) clump(ctx, cx, cy, rx, ry, shade(o.dark, -0.15), shade(o.light, -0.2), r);
  bough(ctx, x, y, topX, topY + 4, 2.4, 1.3, bark, lean * 0.4);
  roots(ctx, x, y, 2.4, bark);
  barkLines(ctx, x, y - 1, topY + 7, 1.6, bark, r);
  for (let i = 0; i < 3; i++) {
    const s = i % 2 ? 1 : -1;
    const by = y - H * (0.55 + i * 0.12);
    bough(ctx, x + lean * 0.5, by, topX + s * (5 + r() * 5), by - 6 - r() * 4, 1, 0.35, bark, s * 1.5);
  }
  for (const [cx, cy, rx, ry] of front) clump(ctx, cx, cy, rx, ry, o.dark, o.light, r);
  // Crown silhouette top light: a few bright dabs catching the sun.
  const hi = mix(o.light, '#fff4c0', 0.5);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = rgba(hi, 0.8);
    ctx.beginPath();
    ctx.ellipse(topX - 6 + r() * 8, topY - 10 + r() * 7, 1.2, 0.7, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (o.dots) {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 3 ? o.dots : mix(o.dots, '#ffffff', 0.4);
      ctx.beginPath();
      ctx.arc(topX + (r() - 0.5) * 20, topY - 4 + (r() - 0.5) * 15, 0.9 + r() * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Conifer: a straight trunk with drooping tiers of needle strokes, optional snow on each tier. */
export function conifer(ctx: Ctx, x: number, y: number, o: TreeOpts & { snow?: boolean }): void {
  const r = rand(o.seed);
  const bark = o.bark ?? '#4a3626';
  const H = 34 + r() * 6;
  bough(ctx, x, y, x, y - H, 1.8, 0.4, bark, 0);
  roots(ctx, x, y, 1.6, bark);
  const tiers = 6;
  const deep = shade(o.dark, -0.35);
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1);
    const by = y - 6 - t * (H - 10);
    const hw = (11.5 - t * 9) * (0.9 + r() * 0.2);
    const th = 9 - t * 3;
    // Tier mass.
    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.moveTo(x, by - th);
    ctx.quadraticCurveTo(x - hw * 0.5, by - th * 0.4, x - hw, by + 1.5);
    ctx.quadraticCurveTo(x, by + 3.5, x + hw, by + 1.5);
    ctx.quadraticCurveTo(x + hw * 0.5, by - th * 0.4, x, by - th);
    ctx.fill();
    // Needle sprays, lit on the left.
    const strokes = Math.round(hw * 4);
    for (let i = 0; i < strokes; i++) {
      const side = r() < 0.5 ? -1 : 1;
      const f = Math.sqrt(r());
      const sx = x + side * f * hw * 0.25;
      const sy = by - th * (1 - f) * 0.9;
      const ex = x + side * f * hw * (0.75 + r() * 0.3);
      const ey = by + 1.5 - (1 - f) * th * 0.5 + r() * 1.5;
      const l = -side * 0.5 + (r() - 0.3) * 0.8 - t * 0.2;
      ctx.strokeStyle = l > 0.3 ? mix(o.light, '#f4f0c0', (l - 0.3) * 0.5) : l > -0.3 ? mix(o.dark, o.light, l + 0.3) : o.dark;
      ctx.lineWidth = 0.7 + r() * 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 1, ex, ey);
      ctx.stroke();
    }
    if (o.snow) {
      ctx.fillStyle = '#eef4f8';
      ctx.beginPath();
      ctx.moveTo(x, by - th - 0.5);
      ctx.quadraticCurveTo(x - hw * 0.45, by - th * 0.4, x - hw * 0.8, by + 0.3);
      ctx.quadraticCurveTo(x - hw * 0.3, by - 1, x + hw * 0.2, by - th * 0.35);
      ctx.quadraticCurveTo(x + hw * 0.1, by - th * 0.7, x, by - th - 0.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(170,200,225,0.8)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(x + (r() - 0.2) * hw * 0.8, by - r() * th * 0.5, 1.4, 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** Palm: a ringed, curving trunk with a crown of feathered fronds. */
export function palm(ctx: Ctx, x: number, y: number, o: TreeOpts): void {
  const r = rand(o.seed);
  const bark = o.bark ?? '#8a6a42';
  const bend = 6 + r() * 4;
  const tx = x + bend;
  const ty = y - 32 - r() * 5;
  const segs = 10;
  roots(ctx, x, y, 2, bark);
  for (let i = 0; i < segs; i++) {
    const a = i / segs;
    const b = (i + 1) / segs;
    const px = (t: number) => x + bend * t * t;
    const py = (t: number) => y + (ty - y) * t;
    bough(ctx, px(a), py(a), px(b), py(b) + 0.3, 2.3 - a * 0.8, 2.3 - b * 0.8, i % 2 ? bark : shade(bark, -0.12), 0);
  }
  const fronds = 8;
  for (let k = 0; k < fronds; k++) {
    const a = (k / fronds) * Math.PI * 2 + r() * 0.4;
    const len = 13 + r() * 5;
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.45 + 6;
    const mx = tx + Math.cos(a) * len * 0.5;
    const my = ty + Math.sin(a) * len * 0.25 - 4;
    const lit = Math.cos(a) < 0.2 && Math.sin(a) < 0.4;
    const col = lit ? o.light : o.dark;
    ctx.strokeStyle = shade(col, -0.3);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const qx = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * mx + t * t * ex;
      const qy = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * my + t * t * ey;
      const ll = 4.5 * Math.sin(t * Math.PI) + 1;
      ctx.strokeStyle = i % 3 ? col : mix(col, '#f6f0b0', 0.25);
      ctx.lineWidth = 0.9;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(qx + s * ll * 0.5 * Math.sin(a) + Math.cos(a) * 1.5, qy + ll * 0.8);
        ctx.stroke();
      }
    }
  }
  for (const [dx, dy] of [[-1.5, 2], [1.5, 2.5], [0, 3.5]]) {
    ctx.fillStyle = '#5a3c1e';
    ctx.beginPath();
    ctx.arc(tx + dx, ty + dy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Gnarled dead tree: recursive tapering branches. */
export function deadTree(ctx: Ctx, x: number, y: number, o: { bark: string; seed: number }): void {
  const r = rand(o.seed);
  const branch = (x0: number, y0: number, a: number, len: number, w: number, depth: number) => {
    const x1 = x0 + Math.cos(a) * len;
    const y1 = y0 + Math.sin(a) * len;
    bough(ctx, x0, y0, x1, y1, w, w * 0.6, o.bark, (r() - 0.5) * 3);
    if (depth <= 0 || w < 0.35) return;
    const kids = depth > 2 ? 2 : 1 + Math.round(r());
    for (let i = 0; i < kids; i++) branch(x1, y1, a + (r() - 0.5) * 1.3 + (i ? 0.4 : -0.4), len * (0.6 + r() * 0.2), w * 0.6, depth - 1);
  };
  roots(ctx, x, y, 2.4, o.bark);
  branch(x, y, -Math.PI / 2 + (r() - 0.5) * 0.25, 14, 2.4, 4);
  barkLines(ctx, x, y - 1, y - 12, 1.5, o.bark, r);
}

/** Leafy shrub. */
export function shrub(ctx: Ctx, x: number, y: number, o: TreeOpts): void {
  const r = rand(o.seed);
  clump(ctx, x - 3, y - 4, 5, 3.8, o.dark, o.light, r, 1.2, 1.2);
  clump(ctx, x + 3, y - 4, 5, 3.8, o.dark, o.light, r, 1.2, 1.2);
  clump(ctx, x, y - 6.5, 5.2, 4.2, o.dark, o.light, r, 1.2, 1.2);
  if (o.dots) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = o.dots;
      ctx.beginPath();
      ctx.arc(x + (r() - 0.5) * 11, y - 3 - r() * 7, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Faceted boulder with brushy light and moss on top. */
export function boulder(ctx: Ctx, x: number, y: number, color: string, seed: number, moss: string | null): void {
  const r = rand(seed);
  const n = 8;
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    const rr = 0.8 + r() * 0.3;
    pts.push(x + Math.cos(a) * 6 * rr, y + Math.sin(a) * 6 * rr * (i > 1 && i < n - 2 ? 1 : 0.6));
  }
  pts.push(x + 5, y + 1.4, x - 5, y + 1.4);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i], pts[i + 1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - 6, y - 6, x + 5, y + 1);
  g.addColorStop(0, shade(color, 0.35));
  g.addColorStop(0.5, color);
  g.addColorStop(1, shade(color, -0.45));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 26; i++) {
    const px = x - 6 + r() * 12;
    const py = y - 7 + r() * 8;
    const l = lightAt(px - x, py - y + 3, 6, 5);
    ctx.strokeStyle = rgba(l > 0 ? shade(color, 0.45) : shade(color, -0.55), 0.35);
    ctx.lineWidth = 0.8 + r();
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 1.5 + r() * 2, py + (r() - 0.5));
    ctx.stroke();
  }
  if (moss) {
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = rgba(i % 2 ? moss : shade(moss, 0.25), 0.85);
      ctx.beginPath();
      ctx.ellipse(x - 4 + r() * 6, y - 6.5 + r() * 2.5, 1.2, 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A clump of grass blades of varied tones. */
export function grass(ctx: Ctx, x: number, y: number, base: string, seed: number): void {
  const r = rand(seed);
  const lite = mix(base, '#f0eaa0', 0.35);
  for (let i = 0; i < 14; i++) {
    const ox = (r() - 0.5) * 7;
    const h = 4 + r() * 5;
    const lean = (r() - 0.5) * 5 + ox * 0.3;
    ctx.strokeStyle = i % 3 === 0 ? lite : i % 3 === 1 ? base : shade(base, -0.3);
    ctx.lineWidth = 0.6 + r() * 0.5;
    ctx.beginPath();
    ctx.moveTo(x + ox, y);
    ctx.quadraticCurveTo(x + ox + lean * 0.2, y - h * 0.6, x + ox + lean, y - h);
    ctx.stroke();
  }
}

/** Mountain crag: stacked rock faces with strata strokes and optional snow caps. */
export function cragPeaks(ctx: Ctx, x: number, y: number, color: string, snow: boolean, blunt: boolean, seed: number): void {
  const r = rand(seed);
  const peaks = blunt ? [[-9, 15, 13], [7, 19, 14], [-1, 11, 12]] : [[-11, 20, 13], [8, 25, 14], [-2, 31, 14], [14, 14, 10]];
  // Scree and scrub around the foot of the mountain.
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2;
    const px = x + Math.cos(a) * (12 + r() * 12);
    const py = y + Math.sin(a) * (3 + r() * 3);
    ctx.fillStyle = rgba(r() < 0.5 ? shade(color, -0.3) : shade(color, 0.1), 0.9);
    ctx.beginPath();
    ctx.ellipse(px, py, 1.4 + r() * 1.6, 0.9 + r(), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  peaks.sort((a, b) => b[1] - a[1]);
  // Tallest first so the shorter, nearer spurs overlap them.
  for (const [dx, hgt, hw] of peaks) {
    const bx = x + dx;
    const tip = y - hgt;
    const topW = blunt ? hw * 0.45 : 0;
    const tipX = bx + (r() - 0.5) * 2;
    const ridge = tipX + 1.5;
    const sh = hgt * (0.45 + r() * 0.2);
    const L = [tipX - topW, tip, bx - hw * 0.55, y - sh, bx - hw * 0.7, y - sh * 0.7, bx - hw, y - 1, ridge - 1, y + 2, ridge, tip + hgt * 0.15];
    const R = [tipX + topW, tip, ridge, tip + hgt * 0.15, ridge - 1, y + 2, bx + hw, y - 2, bx + hw * 0.75, y - sh * 0.6, bx + hw * 0.5, y - sh * 0.9];
    for (const [pts, c] of [[L, shade(color, 0.25)], [R, shade(color, -0.35)]] as [number[], string][]) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, pts[i], pts[i + 1]);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, tip, 0, y + 2);
      g.addColorStop(0, shade(c, 0.1));
      g.addColorStop(1, shade(c, -0.25));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Strata and cracks as dry-brush strokes.
      for (let i = 0; i < 16; i++) {
        const sy = tip + r() * (y - tip);
        const sx = bx - hw + r() * hw * 2;
        ctx.strokeStyle = rgba(r() < 0.5 ? shade(c, -0.4) : shade(c, 0.3), 0.4);
        ctx.lineWidth = 0.5 + r() * 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 3 + r() * 4, sy + (r() - 0.3) * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (snow && !blunt) {
      ctx.fillStyle = '#f2f6f9';
      ctx.beginPath();
      ctx.moveTo(tipX, tip);
      ctx.lineTo(tipX - hw * 0.42, tip + hgt * 0.3);
      ctx.lineTo(tipX - hw * 0.15, tip + hgt * 0.24);
      ctx.lineTo(ridge, tip + hgt * 0.34);
      ctx.lineTo(tipX + hw * 0.35, tip + hgt * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(160,190,215,0.9)';
      ctx.beginPath();
      ctx.moveTo(ridge, tip + hgt * 0.15);
      ctx.lineTo(tipX + hw * 0.35, tip + hgt * 0.36);
      ctx.lineTo(ridge, tip + hgt * 0.34);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** Mushroom tree (Zaun, Bandle, Icathia). */
export function mushroom(ctx: Ctx, x: number, y: number, cap: string, glowCol: string, seed: number): void {
  const r = rand(seed);
  bough(ctx, x, y, x + (r() - 0.5) * 3, y - 18, 2.6, 1.8, '#c4bea2', 1);
  const cy = y - 19;
  ctx.beginPath();
  ctx.ellipse(x, cy, 11, 7, 0, Math.PI, 0);
  ctx.quadraticCurveTo(x, cy + 4, x - 11, cy);
  const g = ctx.createRadialGradient(x - 4, cy - 5, 1, x, cy - 2, 12);
  g.addColorStop(0, shade(cap, 0.4));
  g.addColorStop(0.6, cap);
  g.addColorStop(1, shade(cap, -0.4));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = rgba(shade(cap, -0.5), 0.7);
  ctx.beginPath();
  ctx.ellipse(x, cy, 10, 2, 0, 0, Math.PI);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const px = x - 7 + r() * 13;
    const py = cy - 1 - r() * 5;
    const gg = ctx.createRadialGradient(px, py, 0, px, py, 3);
    gg.addColorStop(0, rgba('#ffffff', 0.9));
    gg.addColorStop(0.4, rgba(glowCol, 0.8));
    gg.addColorStop(1, rgba(glowCol, 0));
    ctx.fillStyle = gg;
    ctx.fillRect(px - 3, py - 3, 6, 6);
  }
}

