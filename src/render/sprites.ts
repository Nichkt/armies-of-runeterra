import type { Shape, UnitDef } from '../core/types';
import { REGIONS } from '../data/regions';

/** Sprites are drawn once at this size into an offscreen canvas and scaled when blitted. */
export const SPRITE = 64;

type Ctx = CanvasRenderingContext2D;

interface Palette {
  body: string;
  accent: string;
  dark: string;
  team: string;
  skin: string;
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function fillStroke(ctx: Ctx, fill: string, stroke = 'rgba(0,0,0,0.75)', w = 2): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = w;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke?: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  fillStroke(ctx, fill, stroke);
}

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, r = 3): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  fillStroke(ctx, fill);
}

function poly(ctx: Ctx, pts: number[], fill: string, stroke?: string): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  fillStroke(ctx, fill, stroke);
}

function line(ctx: Ctx, pts: number[], color: string, w: number): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.lineWidth = w + 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function eyes(ctx: Ctx, x: number, y: number, gap: number, r: number, color = '#fff'): void {
  circle(ctx, x - gap, y, r, color, 'rgba(0,0,0,0.6)');
  circle(ctx, x + gap, y, r, color, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(x - gap, y, r * 0.45, 0, Math.PI * 2);
  ctx.arc(x + gap, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function glow(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function humanoid(ctx: Ctx, p: Palette, opts: { cx?: number; scale?: number; helmet?: boolean } = {}): void {
  const cx = opts.cx ?? 32;
  const s = opts.scale ?? 1;
  rect(ctx, cx - 4 * s, 44, 3.5 * s, 10 * s, p.dark, 1);
  rect(ctx, cx + 0.5 * s, 44, 3.5 * s, 10 * s, p.dark, 1);
  rect(ctx, cx - 8 * s, 28, 16 * s, 18 * s, p.body, 4);
  circle(ctx, cx, 22 - (s - 1) * 6, 7 * s, p.skin);
  if (opts.helmet) {
    ctx.beginPath();
    ctx.arc(cx, 21 - (s - 1) * 6, 7.5 * s, Math.PI, 0);
    fillStroke(ctx, p.accent);
  }
}

const DRAW: Record<Shape, (ctx: Ctx, p: Palette) => void> = {
  soldier(ctx, p) {
    line(ctx, [46, 10, 46, 54], '#c9c2b0', 2.5);
    poly(ctx, [43, 12, 46, 4, 49, 12], '#e8e8e8');
    humanoid(ctx, p, { helmet: true });
    ctx.beginPath();
    ctx.moveTo(14, 28);
    ctx.lineTo(26, 28);
    ctx.lineTo(26, 40);
    ctx.quadraticCurveTo(20, 48, 14, 40);
    ctx.closePath();
    fillStroke(ctx, p.accent);
  },
  archer(ctx, p) {
    humanoid(ctx, p);
    ctx.beginPath();
    ctx.arc(32, 19, 8, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(32, 12);
    fillStroke(ctx, p.accent);
    ctx.beginPath();
    ctx.arc(36, 34, 16, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#8a5a2b';
    ctx.stroke();
    line(ctx, [41, 20, 41, 48], '#ddd', 1);
    line(ctx, [24, 34, 52, 34], '#c9c2b0', 1.5);
  },
  mage(ctx, p) {
    glow(ctx, 47, 14, 12, shade(p.accent, 0.3) + 'cc');
    line(ctx, [47, 16, 44, 56], '#6b4a2b', 3);
    circle(ctx, 47, 14, 5, p.accent);
    poly(ctx, [32, 24, 18, 56, 46, 56], p.body);
    circle(ctx, 32, 22, 7, p.skin);
    poly(ctx, [22, 20, 32, 2, 42, 20], p.accent);
  },
  rider(ctx, p) {
    line(ctx, [16, 44, 14, 58], p.dark, 3.5);
    line(ctx, [24, 46, 24, 58], p.dark, 3.5);
    line(ctx, [42, 46, 42, 58], p.dark, 3.5);
    line(ctx, [50, 44, 52, 58], p.dark, 3.5);
    ctx.beginPath();
    ctx.ellipse(33, 42, 20, 9, 0, 0, Math.PI * 2);
    fillStroke(ctx, shade(p.body, -0.25));
    poly(ctx, [48, 40, 58, 28, 62, 32, 54, 44], shade(p.body, -0.25));
    humanoid(ctx, p, { cx: 30, scale: 0.8, helmet: true });
    line(ctx, [16, 36, 62, 14], '#d8d0b8', 2);
  },
  beast(ctx, p) {
    line(ctx, [18, 44, 16, 56], p.dark, 4);
    line(ctx, [26, 46, 26, 56], p.dark, 4);
    line(ctx, [40, 46, 40, 56], p.dark, 4);
    line(ctx, [48, 44, 50, 56], p.dark, 4);
    line(ctx, [12, 38, 4, 28], p.body, 3);
    ctx.beginPath();
    ctx.ellipse(31, 40, 20, 10, 0, 0, Math.PI * 2);
    fillStroke(ctx, p.body);
    ctx.beginPath();
    ctx.ellipse(31, 36, 14, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(p.body, 0.25);
    ctx.fill();
    circle(ctx, 50, 30, 9, p.body);
    poly(ctx, [44, 24, 46, 14, 50, 22], p.accent);
    poly(ctx, [52, 22, 56, 13, 57, 24], p.accent);
    poly(ctx, [56, 32, 63, 34, 56, 37], shade(p.body, -0.2));
    circle(ctx, 53, 28, 1.8, '#ff3', 'rgba(0,0,0,0.6)');
  },
  bird(ctx, p) {
    poly(ctx, [32, 34, 4, 18, 12, 30, 2, 34, 30, 40], p.accent);
    poly(ctx, [32, 34, 60, 18, 52, 30, 62, 34, 34, 40], p.accent);
    ctx.beginPath();
    ctx.ellipse(32, 36, 8, 13, 0, 0, Math.PI * 2);
    fillStroke(ctx, p.body);
    circle(ctx, 32, 22, 6, p.body);
    poly(ctx, [29, 24, 32, 32, 35, 24], '#f0b429');
    poly(ctx, [28, 48, 32, 58, 36, 48], p.accent);
    eyes(ctx, 32, 20, 3, 1.6);
  },
  dragon(ctx, p) {
    poly(ctx, [30, 30, 2, 6, 10, 24, 2, 30, 22, 40], shade(p.accent, -0.1));
    poly(ctx, [34, 30, 62, 6, 54, 24, 62, 30, 42, 40], shade(p.accent, -0.1));
    line(ctx, [32, 46, 20, 56, 8, 54], p.body, 5);
    ctx.beginPath();
    ctx.ellipse(32, 40, 10, 12, 0, 0, Math.PI * 2);
    fillStroke(ctx, p.body);
    line(ctx, [32, 30, 36, 18], p.body, 6);
    circle(ctx, 38, 14, 7, p.body);
    poly(ctx, [36, 8, 34, 0, 40, 7], '#eee');
    poly(ctx, [41, 9, 44, 1, 44, 10], '#eee');
    circle(ctx, 40, 13, 1.8, '#ff3', 'rgba(0,0,0,0.6)');
  },
  serpent(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(6, 56);
    ctx.bezierCurveTo(4, 36, 30, 48, 28, 32);
    ctx.bezierCurveTo(26, 18, 42, 12, 46, 18);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 15;
    ctx.stroke();
    ctx.strokeStyle = p.body;
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = shade(p.body, 0.3);
    ctx.lineWidth = 3;
    ctx.stroke();
    poly(ctx, [20, 40, 12, 30, 24, 34], p.accent);
    ctx.beginPath();
    ctx.ellipse(50, 18, 11, 8, -0.3, 0, Math.PI * 2);
    fillStroke(ctx, p.body);
    poly(ctx, [44, 10, 40, 2, 50, 9], p.accent);
    circle(ctx, 53, 15, 2, '#ff3', 'rgba(0,0,0,0.6)');
    line(ctx, [58, 22, 62, 26], '#e33', 1.5);
  },
  golem(ctx, p) {
    rect(ctx, 20, 46, 9, 12, p.dark, 2);
    rect(ctx, 35, 46, 9, 12, p.dark, 2);
    rect(ctx, 6, 24, 10, 22, p.body, 4);
    rect(ctx, 48, 24, 10, 22, p.body, 4);
    rect(ctx, 14, 18, 36, 32, p.body, 6);
    rect(ctx, 24, 8, 16, 13, shade(p.body, -0.15), 4);
    rect(ctx, 22, 28, 20, 6, p.accent, 2);
    eyes(ctx, 32, 14, 4, 1.8, p.accent);
  },
  machine(ctx, p) {
    line(ctx, [20, 44, 12, 58], p.dark, 4);
    line(ctx, [44, 44, 52, 58], p.dark, 4);
    line(ctx, [32, 46, 32, 58], p.dark, 4);
    rect(ctx, 12, 20, 40, 28, p.body, 6);
    rect(ctx, 46, 26, 16, 6, '#555', 2);
    glow(ctx, 30, 34, 14, '#5ff6');
    circle(ctx, 30, 34, 6, '#7ef', 'rgba(0,0,0,0.7)');
    rect(ctx, 18, 12, 22, 10, p.accent, 3);
    rect(ctx, 22, 15, 14, 4, '#9ef', 1);
  },
  ghost(ctx, p) {
    glow(ctx, 32, 30, 30, shade(p.body, 0.2) + '66');
    ctx.beginPath();
    ctx.moveTo(14, 56);
    ctx.lineTo(14, 28);
    ctx.arc(32, 28, 18, Math.PI, 0);
    ctx.lineTo(50, 56);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(50 - i * 9 - 4.5, 48, 50 - (i + 1) * 9, 56);
    ctx.closePath();
    ctx.globalAlpha = 0.9;
    fillStroke(ctx, p.body);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.ellipse(25, 28, 4, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(39, 28, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(25, 27, 1.5, 0, Math.PI * 2);
    ctx.arc(39, 27, 1.5, 0, Math.PI * 2);
    ctx.fill();
  },
  bug(ctx, p) {
    for (const [x1, y1, x2, y2] of [[22, 40, 8, 52], [30, 42, 24, 58], [40, 42, 46, 58], [46, 40, 58, 52], [22, 34, 6, 30], [46, 34, 60, 30]]) line(ctx, [x1, y1, x2, y2], p.dark, 2.5);
    circle(ctx, 22, 40, 9, shade(p.body, -0.2));
    circle(ctx, 36, 38, 12, p.body);
    circle(ctx, 50, 30, 8, p.body);
    poly(ctx, [55, 26, 63, 20, 58, 30], p.accent);
    poly(ctx, [55, 34, 63, 40, 58, 30], p.accent);
    for (let i = 0; i < 3; i++) poly(ctx, [28 + i * 7, 28, 31 + i * 7, 18, 34 + i * 7, 28], p.accent);
    circle(ctx, 52, 28, 2, '#f4f', 'rgba(0,0,0,0.6)');
  },
  ship(ctx, p) {
    ctx.beginPath();
    ctx.ellipse(32, 18, 22, 13, 0, 0, Math.PI * 2);
    fillStroke(ctx, p.accent);
    line(ctx, [14, 20, 50, 20], shade(p.accent, -0.3), 1.5);
    line(ctx, [18, 28, 22, 40], '#5a3b1e', 1.5);
    line(ctx, [46, 28, 42, 40], '#5a3b1e', 1.5);
    ctx.beginPath();
    ctx.moveTo(8, 40);
    ctx.lineTo(56, 40);
    ctx.lineTo(48, 54);
    ctx.lineTo(16, 54);
    ctx.closePath();
    fillStroke(ctx, p.body);
    rect(ctx, 52, 42, 10, 4, '#444', 1);
    for (let i = 0; i < 3; i++) circle(ctx, 20 + i * 12, 47, 2.5, '#222');
  },
  colossus(ctx, p) {
    glow(ctx, 32, 14, 20, shade(p.accent, 0.4) + 'aa');
    poly(ctx, [24, 22, 2, 8, 6, 26, 2, 36, 24, 34], shade(p.accent, 0.1));
    poly(ctx, [40, 22, 62, 8, 58, 26, 62, 36, 40, 34], shade(p.accent, 0.1));
    rect(ctx, 22, 44, 8, 16, p.dark, 2);
    rect(ctx, 34, 44, 8, 16, p.dark, 2);
    rect(ctx, 18, 20, 28, 28, p.body, 6);
    circle(ctx, 32, 13, 8, p.skin);
    ctx.beginPath();
    ctx.arc(32, 12, 12, Math.PI * 1.15, Math.PI * 1.85);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffe680';
    ctx.stroke();
    rect(ctx, 26, 26, 12, 14, p.accent, 3);
  },
  yordle(ctx, p) {
    rect(ctx, 24, 48, 6, 8, p.dark, 2);
    rect(ctx, 34, 48, 6, 8, p.dark, 2);
    ctx.beginPath();
    ctx.ellipse(32, 42, 13, 10, 0, 0, Math.PI * 2);
    fillStroke(ctx, p.body);
    poly(ctx, [20, 26, 4, 14, 18, 34], p.skin);
    poly(ctx, [44, 26, 60, 14, 46, 34], p.skin);
    circle(ctx, 32, 28, 12, p.skin);
    ctx.beginPath();
    ctx.arc(32, 24, 12, Math.PI, 0);
    fillStroke(ctx, p.accent);
    eyes(ctx, 32, 30, 5, 3.2);
  },
  cannon(ctx, p) {
    ctx.save();
    ctx.translate(30, 34);
    ctx.rotate(-0.45);
    rect(ctx, -6, -7, 34, 14, '#4a4a4a', 4);
    rect(ctx, 24, -8, 6, 16, '#333', 2);
    ctx.restore();
    rect(ctx, 12, 36, 34, 10, p.body, 3);
    rect(ctx, 16, 32, 10, 6, p.accent, 2);
    for (const x of [18, 40]) {
      circle(ctx, x, 50, 8, '#6b4a2b');
      circle(ctx, x, 50, 2.5, '#2b1a0b');
    }
  },
  blob(ctx, p) {
    ctx.beginPath();
    ctx.moveTo(8, 54);
    ctx.bezierCurveTo(2, 24, 22, 8, 34, 10);
    ctx.bezierCurveTo(52, 10, 64, 30, 56, 54);
    ctx.closePath();
    fillStroke(ctx, p.body);
    circle(ctx, 20, 40, 4, shade(p.body, 0.25), 'rgba(0,0,0,0)');
    circle(ctx, 46, 44, 3, shade(p.body, 0.25), 'rgba(0,0,0,0)');
    eyes(ctx, 32, 26, 8, 4.5, p.accent);
    ctx.beginPath();
    ctx.arc(32, 38, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111';
    ctx.stroke();
  },
  crab(ctx, p) {
    for (const [x1, y1, x2, y2] of [[20, 44, 8, 54], [26, 46, 18, 58], [44, 44, 56, 54], [38, 46, 46, 58]]) line(ctx, [x1, y1, x2, y2], p.dark, 2.5);
    line(ctx, [20, 36, 10, 26], p.body, 4);
    line(ctx, [44, 36, 54, 26], p.body, 4);
    poly(ctx, [10, 26, 2, 16, 8, 14, 14, 22], p.accent);
    poly(ctx, [54, 26, 62, 16, 56, 14, 50, 22], p.accent);
    ctx.beginPath();
    ctx.ellipse(32, 40, 18, 11, 0, 0, Math.PI * 2);
    fillStroke(ctx, p.body);
    ctx.beginPath();
    ctx.ellipse(32, 37, 12, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(p.body, 0.3);
    ctx.fill();
    eyes(ctx, 32, 28, 5, 2.6);
  },
  commander(ctx, p) {
    line(ctx, [14, 6, 14, 56], '#6b4a2b', 2.5);
    poly(ctx, [15, 6, 30, 10, 15, 16], p.team);
    humanoid(ctx, p, { scale: 1.05 });
    poly(ctx, [24, 14, 26, 6, 29, 12, 32, 4, 35, 12, 38, 6, 40, 14], '#f2c94c');
    ctx.beginPath();
    ctx.moveTo(22, 28);
    ctx.lineTo(42, 28);
    ctx.lineTo(46, 52);
    ctx.lineTo(18, 52);
    ctx.closePath();
    ctx.globalAlpha = 0.85;
    fillStroke(ctx, p.team);
    ctx.globalAlpha = 1;
    rect(ctx, 25, 30, 14, 14, p.body, 3);
    line(ctx, [48, 30, 54, 12], '#ddd', 3);
  },
};

const cache = new Map<string, HTMLCanvasElement>();

/** A unit sprite (without team base) for the given definition, tinted by its region. */
export function unitSprite(def: UnitDef, teamColor: string): HTMLCanvasElement {
  const key = `${def.id}|${teamColor}`;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = SPRITE;
  c.height = SPRITE;
  const ctx = c.getContext('2d')!;
  const region = REGIONS[def.region];
  const tierShift = def.tier > 0 ? (def.tier - 6) * 0.035 : 0;
  const p: Palette = {
    body: shade(region.primary, -tierShift),
    accent: region.secondary,
    dark: shade(region.secondary, -0.45),
    team: teamColor,
    skin: def.region === 'shadow' ? '#b7e4c7' : def.region === 'icathia' ? '#c8a2e8' : '#e8c39e',
  };
  // Higher tiers are drawn larger so rosters that share a silhouette remain distinguishable.
  const scale = def.tier === 0 ? 1 : 0.76 + 0.24 * (Math.min(def.tier, 11) / 11);
  ctx.save();
  ctx.translate(32, 60);
  ctx.scale(scale, scale);
  ctx.translate(-32, -60);
  const flies = def.abilities.includes('flying') && !['bird', 'dragon', 'ghost', 'ship', 'machine'].includes(def.shape);
  if (flies) wings(ctx, p);
  DRAW[def.shape](ctx, p);
  accessories(ctx, def, p);
  ctx.restore();
  if (def.tier >= 9) {
    for (let i = 0; i < def.tier - 8; i++) star(ctx, 7 + i * 9, 7, 4, '#ffd700');
  }
  cache.set(key, c);
  return c;
}

function star(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  poly(ctx, pts, color, 'rgba(0,0,0,0.7)');
}

function wings(ctx: Ctx, p: Palette): void {
  poly(ctx, [26, 30, 4, 16, 8, 34, 22, 40], shade(p.accent, 0.3));
  poly(ctx, [38, 30, 60, 16, 56, 34, 42, 40], shade(p.accent, 0.3));
}

/** Small archetype props layered on top of the base silhouette. */
function accessories(ctx: Ctx, def: UnitDef, p: Palette): void {
  const s = def.shape;
  const a = def.archetype;
  if ((a === 'archer' || (def.maxRange > 1 && !def.abilities.includes('magic') && a !== 'siege')) && !['archer', 'cannon', 'ship', 'machine'].includes(s)) {
    ctx.beginPath();
    ctx.arc(50, 34, 10, -Math.PI / 2.2, Math.PI / 2.2);
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    line(ctx, [52, 25, 52, 43], '#eee', 0.8);
  }
  if ((a === 'mage' || a === 'support' || def.abilities.includes('magic')) && s !== 'mage') {
    glow(ctx, 52, 14, 9, p.accent);
    circle(ctx, 52, 14, 4, shade(p.accent, 0.4));
  }
  if (def.abilities.includes('heal')) {
    rect(ctx, 46, 44, 12, 4, '#6bff95', 1);
    rect(ctx, 50, 40, 4, 12, '#6bff95', 1);
  }
  if ((a === 'tank' || def.abilities.includes('spellShield')) && !['golem', 'machine', 'colossus', 'ship', 'cannon'].includes(s)) {
    ctx.beginPath();
    ctx.moveTo(8, 30);
    ctx.lineTo(20, 30);
    ctx.lineTo(20, 42);
    ctx.quadraticCurveTo(14, 50, 8, 42);
    ctx.closePath();
    fillStroke(ctx, def.abilities.includes('spellShield') ? '#e8e2d0' : p.accent);
    circle(ctx, 14, 37, 2, p.team);
  }
  if (def.abilities.includes('stealth')) {
    ctx.fillStyle = 'rgba(20,20,30,0.55)';
    ctx.beginPath();
    ctx.ellipse(32, 20, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (def.abilities.includes('undying')) {
    ctx.fillStyle = 'rgba(61,220,151,0.8)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✝', 52, 56);
  }
}

/** Draws a unit with its team base, HP badge and tier badge, centred in a tile. */
export function drawUnit(
  ctx: Ctx,
  def: UnitDef,
  teamColor: string,
  x: number,
  y: number,
  size: number,
  opts: { hp?: number; acted?: boolean; boss?: boolean; alpha?: number; flash?: number } = {},
): void {
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  const cx = x + size / 2;
  const by = y + size * 0.84;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, by, size * 0.36, size * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = teamColor;
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.beginPath();
  ctx.ellipse(cx, by, size * 0.36, size * 0.12, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (opts.boss) {
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.beginPath();
    ctx.ellipse(cx, by, size * 0.44, size * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.acted) ctx.filter = 'grayscale(0.75) brightness(0.75)';
  ctx.drawImage(unitSprite(def, teamColor), x + size * 0.06, y - size * 0.02, size * 0.88, size * 0.88);
  ctx.filter = 'none';
  if (opts.flash) {
    ctx.globalAlpha = opts.flash;
    ctx.fillStyle = '#fff';
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(unitSprite(def, teamColor), x + size * 0.06, y - size * 0.02, size * 0.88, size * 0.88);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = opts.alpha ?? 1;
  }
  if (opts.hp !== undefined && opts.hp < 10) {
    const r = size * 0.17;
    const hx = x + size - r - 1;
    const hy = y + size - r - 1;
    ctx.fillStyle = opts.hp <= 3 ? '#c0392b' : '#1d1d1d';
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(r * 1.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.hp), hx, hy + 0.5);
  }
  ctx.restore();
}

const iconCache = new Map<string, string>();

/** Data-URL icon for DOM use (codex, summon menu). */
export function unitIcon(def: UnitDef, teamColor = '#c8aa6e', size = 48): string {
  const key = `${def.id}|${teamColor}|${size}`;
  let url = iconCache.get(key);
  if (url) return url;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  drawUnit(c.getContext('2d')!, def, teamColor, 0, 0, size);
  url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}
