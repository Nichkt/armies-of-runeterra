/**
 * Per-champion ultimate choreography. Each script drives the caster's body (leaps, dashes, blinks,
 * growth), spawns signature effects (Garen's falling sword, Jinx's rocket, Thresh's box...) and
 * jolts the victims, all through a small Director API provided by the renderer.
 */
import { projectileFx, type Fx, type ImpactKind, type P } from './attack-fx';
import { shockwaveFx } from './ult-fx';

type Draw = Fx['draw'];

/** Animatable body of a unit on the board (offsets in world px). */
export interface UnitBody {
  ox: number;
  oy: number;
  /** Height above the ground (its shadow stays put). */
  air: number;
  scale: number;
  /** Squash (<0) and stretch (>0). */
  sq: number;
  /** Extra spin (radians). */
  spin: number;
  alpha: number;
  flash: number;
  flashColor: 'white' | 'red';
}

export interface Director {
  /** Caster's ground point and the point it casts from. */
  c: P;
  hand: P;
  color: string;
  /** Ground points of the area tiles, the main target, and their centroid. */
  area: P[];
  target: P | null;
  focus: P;
  caster: UnitBody | null;
  /** Units standing in the area (not the caster). */
  victims: UnitBody[];
  /** Vertical squash of the board (1 = top-down, ~0.5 default). */
  flat: number;
  /** Tile width in world px. */
  tw: number;
  wait(ms: number): Promise<void>;
  tween(ms: number, f: (t: number) => void): Promise<void>;
  fx(draw: Draw, ms: number): void;
  impact(kind: ImpactKind, at: P, scale?: number): void;
  shake(n: number): void;
  flash(color?: string, ms?: number): void;
  /** Camera punch-in (fraction of zoom). */
  punch(n: number): void;
  /** Light up the area tiles. */
  tiles(ms?: number): void;
  /** A fading afterimage of the caster at an offset from its tile. */
  ghost(ox: number, oy: number, alpha?: number, ms?: number): void;
  /** Flash and knock every victim (power ~ px of airborne jolt). */
  hit(power?: number, from?: P): void;
  seed(): number;
}

const TAU = Math.PI * 2;
const eo = (t: number) => 1 - (1 - t) ** 3;
const ei = (t: number) => t * t * t;
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

function rnd(seed: number, i: number): number {
  const s = Math.sin(seed * 91.7 + i * 47.31) * 43758.5453;
  return s - Math.floor(s);
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number): void {
  if (r <= 0 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba('#ffffff', a));
  g.addColorStop(0.3, rgba(color, a * 0.85));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// ------------------------------------------------------------------ effect primitives

/** A thick layered beam that swells in, holds and collapses. */
function beamFx(a: P, b: P, color: string, w: number): Draw {
  return (ctx, p) => {
    const env = p < 0.15 ? eo(p / 0.15) : p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
    const flick = 1 + Math.sin(p * 90) * 0.08;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [k, col, al] of [
      [1.8, color, 0.25],
      [1, color, 0.7],
      [0.38, '#ffffff', 1],
    ] as [number, string, number][]) {
      ctx.strokeStyle = rgba(col, al * env);
      ctx.lineWidth = w * k * env * flick;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    glow(ctx, a.x, a.y, w * 1.6 * env, color, 0.9 * env);
    glow(ctx, b.x, b.y, w * 2.2 * env, color, 0.9 * env);
    for (let i = 0; i < 14; i++) {
      const s = (rnd(7, i) + p * 2.5) % 1;
      const q = lerp(a, b, s);
      const off = (rnd(9, i) - 0.5) * w * 1.6;
      glow(ctx, q.x + off * 0.4, q.y + off, 3 + rnd(3, i) * 4, color, env * 0.8);
    }
  };
}

/** Something travelling along `pos(t)` with a glowing trail; `head` draws it facing `ang`. */
function pathFx(pos: (t: number) => P, head: (ctx: CanvasRenderingContext2D, q: P, ang: number, p: number) => void, trail: string, tw = 6): Draw {
  return (ctx, p) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const t0 = Math.max(0, p - (i + 1) * 0.022);
      const t1 = Math.max(0, p - i * 0.022);
      const q0 = pos(t0);
      const q1 = pos(t1);
      ctx.strokeStyle = rgba(trail, 0.55 * (1 - i / 10));
      ctx.lineWidth = tw * (1 - i / 12);
      ctx.beginPath();
      ctx.moveTo(q0.x, q0.y);
      ctx.lineTo(q1.x, q1.y);
      ctx.stroke();
    }
    ctx.restore();
    const q = pos(p);
    const q2 = pos(Math.max(0, p - 0.02));
    head(ctx, q, Math.atan2(q.y - q2.y, q.x - q2.x), p);
  };
}

const arc = (a: P, b: P, h: number) => (t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * h });

/** A crescent slash sweeping open around `c`. */
function slashFx(c: P, ang: number, r: number, color: string, w = 10, sweep = 2.4, flat = 0.55): Draw {
  return (ctx, p) => {
    const a0 = ang - sweep / 2;
    const a1 = a0 + sweep * eo(Math.min(1, p * 2.2));
    const al = p < 0.5 ? 1 : 1 - (p - 0.5) / 0.5;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1, flat);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [k, col, a] of [
      [1.8, color, 0.35],
      [1, color, 0.85],
      [0.35, '#ffffff', 1],
    ] as [number, string, number][]) {
      ctx.strokeStyle = rgba(col, a * al);
      ctx.lineWidth = w * k;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1 + p * 0.15), Math.max(a0, a1 - 1.6), a1);
      ctx.stroke();
    }
    ctx.restore();
  };
}

/** Billowing puffs (toxic gas, sandstorm, frost mist). */
function cloudFx(c: P, color: string, radius: number, seed: number, flat: number, n = 18): Draw {
  return (ctx, p) => {
    const al = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
    for (let i = 0; i < n; i++) {
      const a = rnd(seed, i) * TAU + p * (rnd(seed, i + 40) - 0.5) * 2;
      const d = radius * (0.2 + rnd(seed, i + 20) * 0.8) * (0.6 + eo(p) * 0.4);
      const x = c.x + Math.cos(a) * d;
      const y = c.y + Math.sin(a) * d * flat - 8 - p * 14 * rnd(seed, i + 60);
      const r = (10 + rnd(seed, i + 80) * 14) * (0.7 + p * 0.6);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(color, 0.5 * al));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  };
}

/** Ground-hugging crystal spikes bursting outward (ice, crystal arrow, Sejuani). */
function spikesFx(c: P, color: string, radius: number, seed: number, flat: number, n = 12): Draw {
  return (ctx, p) => {
    const grow = eo(Math.min(1, p * 3));
    const al = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU + rnd(seed, i) * 0.5;
      const d = radius * (0.3 + rnd(seed, i + 9) * 0.7);
      return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d * flat, h: (14 + rnd(seed, i + 3) * 22) * grow, w: 4 + rnd(seed, i + 5) * 4 };
    }).sort((a, b) => a.y - b.y);
    ctx.globalAlpha = al;
    for (const s of pts) {
      ctx.beginPath();
      ctx.moveTo(s.x - s.w, s.y);
      ctx.lineTo(s.x - s.w * 0.2, s.y - s.h);
      ctx.lineTo(s.x + s.w, s.y);
      ctx.closePath();
      ctx.fillStyle = rgba(color, 0.85);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s.x - s.w * 0.2, s.y - s.h);
      ctx.lineTo(s.x + s.w, s.y);
      ctx.lineTo(s.x + s.w * 0.15, s.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,40,70,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
}

/** Garen: a colossal sword drops from the sky and buries itself in the target. */
function swordFx(at: P): Draw {
  return (ctx, p) => {
    const fall = Math.min(1, p / 0.3);
    const y = at.y - 260 * (1 - ei(fall)) + 6;
    const al = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
    ctx.save();
    ctx.globalAlpha = al;
    if (fall >= 1) {
      ctx.globalCompositeOperation = 'lighter';
      const pg = ctx.createLinearGradient(at.x, at.y - 200, at.x, at.y);
      pg.addColorStop(0, 'rgba(255,230,140,0)');
      pg.addColorStop(1, `rgba(255,230,140,${0.55 * al})`);
      ctx.fillStyle = pg;
      ctx.fillRect(at.x - 16, at.y - 200, 32, 200);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.translate(at.x, y);
    // Blade (tip at the origin), guard, grip, pommel.
    const bl = 96;
    const bg = ctx.createLinearGradient(-8, 0, 8, 0);
    bg.addColorStop(0, '#9aa8b8');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(1, '#6c7a8c');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#1a1410';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-8, -16);
    ctx.lineTo(-7, -bl);
    ctx.lineTo(7, -bl);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8c35a';
    ctx.fillRect(-24, -bl - 7, 48, 8);
    ctx.strokeRect(-24, -bl - 7, 48, 8);
    ctx.fillStyle = '#3a5ec0';
    ctx.fillRect(-3.5, -bl - 28, 7, 21);
    ctx.strokeRect(-3.5, -bl - 28, 7, 21);
    ctx.beginPath();
    ctx.arc(0, -bl - 31, 5, 0, TAU);
    ctx.fillStyle = '#e8c35a';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (fall < 1) glow(ctx, at.x, y - 40, 50, '#ffe08a', 0.35);
  };
}

/** Cho'Gath: jaws open wide over the target, then snap shut. */
function mawFx(at: P, color: string): Draw {
  return (ctx, p) => {
    const open = p < 0.55 ? eo(p / 0.55) : Math.max(0, 1 - (p - 0.55) / 0.08);
    const al = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;
    const gap = 6 + open * 44;
    const y0 = at.y - 26;
    ctx.save();
    ctx.globalAlpha = al;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(at.x, y0 + s * gap * 0.5);
      ctx.scale(1, s);
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.quadraticCurveTo(0, -46, 46, 0);
      ctx.closePath();
      ctx.fillStyle = '#2a1238';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f1e6d0';
      for (let i = 0; i < 7; i++) {
        const x = -38 + i * 12.6;
        ctx.beginPath();
        ctx.moveTo(x - 4.5, -1);
        ctx.lineTo(x, 13 - Math.abs(i - 3) * 1.5);
        ctx.lineTo(x + 4.5, -1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    if (p > 0.55 && p < 0.75) glow(ctx, at.x, y0, 60, color, (0.75 - p) * 4);
  };
}

/** Katarina: daggers whirling around her. */
function bladesFx(c: P, color: string, r: number, n: number, flat: number): Draw {
  return (ctx, p) => {
    const al = p < 0.85 ? 1 : 1 - (p - 0.85) / 0.15;
    const rad = r * (p < 0.15 ? eo(p / 0.15) : 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + p * TAU * 3.2;
      const x = c.x + Math.cos(a) * rad;
      const y = c.y - 16 + Math.sin(a) * rad * flat;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(color, 0.4 * al);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 16, rad, rad * flat, 0, a - 0.7, a);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2 + p * 40);
      ctx.fillStyle = '#e8eef4';
      ctx.strokeStyle = '#300810';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(2.5, 2);
      ctx.lineTo(0, 4);
      ctx.lineTo(-2.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(-3.5, 3, 7, 2);
      ctx.restore();
    }
  };
}

/** Caitlyn: a scope reticle closing in on the target. */
function reticleFx(at: P, color: string): Draw {
  return (ctx, p) => {
    const r = 18 + 70 * (1 - eo(Math.min(1, p / 0.8)));
    const al = p < 0.9 ? 1 : 1 - (p - 0.9) / 0.1;
    const y = at.y - 20;
    ctx.save();
    ctx.translate(at.x, y);
    ctx.rotate(p * 2);
    ctx.strokeStyle = rgba(color, 0.95 * al);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
      ctx.stroke();
    }
    ctx.restore();
    if (p > 0.8) glow(ctx, at.x, y, 22, '#ff3030', al * 0.8);
  };
}

/** Thresh: a ring of spectral walls rising around the area. */
function boxFx(c: P, r: number, color: string, flat: number): Draw {
  return (ctx, p) => {
    const rise = eo(Math.min(1, p / 0.25));
    const al = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;
    const n = 16;
    const bars = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * flat };
    }).sort((a, b) => a.y - b.y);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bars) {
      const h = 58 * rise;
      const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y - h);
      g.addColorStop(0, rgba(color, 0.75 * al));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(b.x - 5, b.y - h, 10, h);
      ctx.fillStyle = rgba('#ffffff', 0.6 * al);
      ctx.fillRect(b.x - 1, b.y - h * 0.9, 2, h * 0.9);
    }
    ctx.strokeStyle = rgba(color, 0.8 * al);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, r, r * flat, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };
}

/** Ekko: a clock face spinning backwards under him. */
function clockFx(c: P, color: string, r: number, flat: number): Draw {
  return (ctx, p) => {
    const al = p < 0.15 ? p / 0.15 : p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1, flat);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(color, 0.9 * al);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      ctx.lineTo(Math.cos(a) * r * (i % 3 ? 0.7 : 0.6), Math.sin(a) * r * (i % 3 ? 0.7 : 0.6));
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    const hand = -p * TAU * 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(hand) * r * 0.75, Math.sin(hand) * r * 0.75);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(hand / 12) * r * 0.45, Math.sin(hand / 12) * r * 0.45);
    ctx.stroke();
    ctx.restore();
  };
}

/** Hecarim / Azir: spectral riders or sand soldiers charging from `a` to `b`. */
function chargeLineFx(a: P, b: P, color: string, n: number, seed: number, kind: 'rider' | 'soldier'): Draw {
  return (ctx, p) => {
    const dir = b.x >= a.x ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const lag = rnd(seed, i) * 0.25;
      const t = Math.max(0, Math.min(1, (p - lag) / 0.6));
      if (t <= 0) continue;
      const side = (i - (n - 1) / 2) * 14;
      const q = lerp(a, b, eo(t));
      const x = q.x + side * 0.5;
      const y = q.y + side * 0.35;
      const al = t < 1 ? 0.9 : Math.max(0, 1 - (p - lag - 0.6) / 0.25);
      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(x, y);
      ctx.scale(dir, 1);
      if (kind === 'rider') {
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, -14, -16, 22, color, 0.5);
        ctx.fillStyle = rgba(color, 0.65);
        ctx.beginPath();
        // Horse body, neck and head in one spectral silhouette, with a flame tail.
        ctx.ellipse(-4, -16, 14, 7, -0.1, 0, TAU);
        ctx.moveTo(6, -20);
        ctx.lineTo(14, -32);
        ctx.lineTo(20, -30);
        ctx.lineTo(12, -16);
        ctx.fill();
        ctx.fillRect(-14, -12, 3, 12);
        ctx.fillRect(4, -12, 3, 12);
        ctx.beginPath();
        ctx.ellipse(-2, -30, 4, 8, 0, 0, TAU);
        ctx.fill();
        for (let k = 0; k < 4; k++) glow(ctx, -20 - k * 7, -18 + Math.sin(p * 30 + k) * 3, 7 - k, color, 0.6);
      } else {
        const rise = Math.min(1, t * 3);
        ctx.beginPath();
        ctx.rect(-20, -60, 40, 60);
        ctx.clip();
        ctx.translate(0, 34 * (1 - rise));
        ctx.fillStyle = '#c9a25a';
        ctx.strokeStyle = '#4a3416';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, -30, 5, 6, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-5, -25, 10, 22);
        ctx.strokeRect(-5, -25, 10, 22);
        ctx.fillStyle = '#e8c35a';
        ctx.fillRect(4, -27, 7, 20);
        ctx.strokeRect(4, -27, 7, 20);
        ctx.strokeStyle = '#7a5a2a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -14);
        ctx.lineTo(20, -24);
        ctx.stroke();
        ctx.fillStyle = '#e8eef4';
        ctx.beginPath();
        ctx.moveTo(20, -24);
        ctx.lineTo(15, -24);
        ctx.lineTo(18, -20);
        ctx.fill();
      }
      ctx.restore();
    }
  };
}

/** Miss Fortune: a hail of bullets streaking into the area. */
function bulletRainFx(pts: P[], color: string, seed: number, n: number, flat: number): Draw {
  return (ctx, p) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 0.75;
      const t = (p - t0) / 0.12;
      if (t < 0 || t > 1.6) continue;
      const g = pts[i % pts.length];
      const gx = g.x + (rnd(seed, i) - 0.5) * 50;
      const gy = g.y + (rnd(seed, i + 30) - 0.5) * 50 * flat;
      if (t <= 1) {
        const hx = gx + 90 * (1 - t);
        const hy = gy - 140 * (1 - t);
        ctx.strokeStyle = rgba(color, 0.95);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hx + 18, hy - 28);
        ctx.lineTo(hx, hy);
        ctx.stroke();
      } else glow(ctx, gx, gy - 3, 12 * (1.6 - t) * 2, color, (1.6 - t) * 1.4);
    }
    ctx.restore();
  };
}

const cannonball = (r: number) => (ctx: CanvasRenderingContext2D, q: P) => {
  glow(ctx, q.x, q.y, r * 2.6, '#ff8a2a', 0.45);
  ctx.beginPath();
  ctx.arc(q.x, q.y, r, 0, TAU);
  ctx.fillStyle = '#2a2622';
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(q.x - r * 0.35, q.y - r * 0.35, r * 0.3, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fill();
};

function rocketHead(ctx: CanvasRenderingContext2D, q: P, ang: number, p: number): void {
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(ang);
  for (let i = 0; i < 3; i++) glow(ctx, -18 - i * 6, Math.sin(p * 80 + i) * 2, 9 - i * 2, '#ffb030', 0.9);
  ctx.fillStyle = '#3a8eff';
  ctx.strokeStyle = '#100820';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(6, -6);
  ctx.lineTo(-14, -6);
  ctx.lineTo(-14, 6);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff5ad8';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(6, -6);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-16, -10, 6, 4);
  ctx.fillRect(-16, 6, 6, 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 7px system-ui';
  ctx.fillText('☺', -6, 3);
  ctx.restore();
}

function crystalArrowHead(color: string) {
  return (ctx: CanvasRenderingContext2D, q: P, ang: number) => {
    glow(ctx, q.x, q.y, 30, color, 0.6);
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#e8fbff';
    ctx.strokeStyle = '#2a6a9a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(4, -8);
    ctx.lineTo(-22, -3);
    ctx.lineTo(-22, 3);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(color, 0.9);
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(4, -8);
    ctx.lineTo(4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
}

function orbHead(color: string, r = 7) {
  return (ctx: CanvasRenderingContext2D, q: P) => {
    glow(ctx, q.x, q.y, r * 3, color, 0.8);
    ctx.beginPath();
    ctx.arc(q.x, q.y, r * 0.6, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
  };
}

function mushroomHead(ctx: CanvasRenderingContext2D, q: P, _a: number, p: number): void {
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(p * 12);
  ctx.fillStyle = '#f1e6c8';
  ctx.fillRect(-2.5, 0, 5, 7);
  ctx.beginPath();
  ctx.arc(0, 0, 8, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#7fc43a';
  ctx.fill();
  ctx.strokeStyle = '#1e3008';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#d93a3a';
  ctx.beginPath();
  ctx.arc(-3, -4, 1.8, 0, TAU);
  ctx.arc(3, -3, 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function bolaHead(ctx: CanvasRenderingContext2D, q: P, _a: number, p: number): void {
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(p * 30);
  ctx.strokeStyle = '#5a4630';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();
  for (const s of [-1, 1]) {
    glow(ctx, s * 12, 0, 14, '#a8d8ff', 0.5);
    ctx.beginPath();
    ctx.arc(s * 12, 0, 6, 0, TAU);
    ctx.fillStyle = '#cfeaff';
    ctx.fill();
    ctx.strokeStyle = '#2a4a6a';
    ctx.stroke();
  }
  ctx.restore();
}

/** A spinning ring of motes rising around a point (power-up auras). */
function auraFx(c: P, color: string, r: number, flat: number, seed: number): Draw {
  return (ctx, p) => {
    const al = p < 0.2 ? p / 0.2 : p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const a = rnd(seed, i) * TAU + p * TAU * (1 + rnd(seed, i + 5));
      const h = ((rnd(seed, i + 9) + p * 1.5) % 1) * 90;
      glow(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * flat - h, 4 + rnd(seed, i + 2) * 4, color, al * (1 - h / 110));
    }
    ctx.strokeStyle = rgba(color, 0.7 * al);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, r, r * flat, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  };
}

// ------------------------------------------------------------------ choreography helpers

/** Moves the caster's body to `to` (a ground point) over `ms`, optionally in a leap of height `h`. */
async function travel(d: Director, to: P, ms: number, h = 0, ghosts = 0): Promise<void> {
  const b = d.caster;
  if (!b) return d.wait(ms);
  const sx = b.ox;
  const sy = b.oy;
  const tx = to.x - d.c.x;
  const ty = to.y - d.c.y;
  let lastGhost = 0;
  await d.tween(ms, (t) => {
    const e = h ? t : eo(t);
    b.ox = sx + (tx - sx) * e;
    b.oy = sy + (ty - sy) * e;
    b.air = Math.sin(t * Math.PI) * h;
    b.sq = h ? (t < 0.5 ? 0.12 : -0.05) : 0.1;
    if (ghosts && t - lastGhost > 1 / ghosts) {
      lastGhost = t;
      d.ghost(b.ox, b.oy - b.air, 0.5, 260);
    }
  });
  b.sq = 0;
}

/** Brings the caster home with a hop and a landing squash. */
async function home(d: Director, ms = 220): Promise<void> {
  const b = d.caster;
  if (!b) return;
  await travel(d, d.c, ms, Math.min(26, Math.hypot(b.ox, b.oy) * 0.25));
  await land(d);
}

async function land(d: Director, k = 0.22): Promise<void> {
  const b = d.caster;
  if (!b) return;
  await d.tween(160, (t) => (b.sq = -k * Math.sin(t * Math.PI)));
  b.sq = 0;
}

/** A wind-up crouch then stretch. */
async function windup(d: Director, ms = 260): Promise<void> {
  const b = d.caster;
  if (!b) return d.wait(ms);
  await d.tween(ms, (t) => (b.sq = -0.2 * Math.sin(t * Math.PI * 0.5)));
  b.sq = 0.12;
}

function bigHit(d: Director, at: P, kind: ImpactKind, scale: number, shake: number, wave = 0): void {
  d.impact(kind, at, scale);
  if (wave) d.fx(shockwaveFx(at, d.color, wave, d.seed()), 900);
  d.shake(shake);
  d.flash(d.color, 360);
  d.punch(0.05);
  d.tiles();
  d.hit(18, at);
}

const above = (p: P, h: number): P => ({ x: p.x, y: p.y - h });

// ------------------------------------------------------------------ the scripts

export type UltScript = (d: Director) => Promise<void>;

export const ULT_SCRIPTS: Record<string, UltScript> = {
  async Garen(d) {
    const at = d.target ?? d.focus;
    const b = d.caster;
    if (b) await d.tween(320, (t) => ((b.sq = 0.2 * t), (b.air = 6 * t)));
    d.fx(swordFx(at), 1500);
    await d.wait(420);
    if (b) ((b.sq = 0), (b.air = 0));
    bigHit(d, above(at, 14), 'smash', 2, 18, 110);
    d.fx(cloudFx(at, '#d8c8a0', 46, d.seed(), d.flat, 12), 900);
    await d.wait(500);
  },

  async Darius(d) {
    const at = d.target ?? d.focus;
    await windup(d, 220);
    const land0 = lerp(d.c, at, 0.75);
    await travel(d, land0, 420, 70, 6);
    d.fx(slashFx(above(at, 20), Math.PI * 0.5, 40, d.color, 14, 3.2, 1), 600);
    bigHit(d, above(at, 16), 'heavy', 2.2, 16, 80);
    await land(d, 0.3);
    await d.wait(240);
    await home(d);
  },

  async Yasuo(d) {
    const b = d.caster;
    const at = d.target ?? d.focus;
    d.fx(cloudFx(d.c, '#d8f4ff', 30, d.seed(), d.flat, 10), 600);
    if (b) await d.tween(120, (t) => (b.alpha = 1 - t));
    if (b) ((b.ox = at.x - d.c.x + 18), (b.oy = at.y - d.c.y - 8), (b.air = 42));
    d.hit(40, at);
    if (b) await d.tween(100, (t) => (b.alpha = t));
    for (let i = 0; i < 4; i++) {
      d.fx(slashFx(above(at, 40), i * 1.3, 32 + i * 4, d.color, 8, 2.2, 0.8), 420);
      d.shake(5);
      if (b) b.spin = (i % 2 ? -1 : 1) * 0.5;
      await d.wait(110);
    }
    if (b) b.spin = 0;
    bigHit(d, above(at, 10), 'slash', 2, 14, 70);
    await d.wait(200);
    if (b) await d.tween(100, (t) => (b.alpha = 1 - t));
    if (b) ((b.ox = 0), (b.oy = 0), (b.air = 0));
    if (b) await d.tween(140, (t) => (b.alpha = t));
    await land(d);
  },

  async "Kai'Sa"(d) {
    const at = d.target ?? d.focus;
    d.fx(auraFx(d.c, d.color, 26, d.flat, d.seed()), 700);
    await d.wait(260);
    await travel(d, lerp(d.c, at, 0.6), 260, 0, 8);
    for (let i = 0; i < 10; i++) {
      const a = above(d.c, 40);
      const from = { x: a.x + (d.caster?.ox ?? 0) + (rnd(i, 3) - 0.5) * 40, y: a.y + (d.caster?.oy ?? 0) - rnd(i, 5) * 30 };
      d.fx(projectileFx('missiles', from, above(at, 18), d.color, 0.8, d.seed()), 260);
      await d.wait(30);
    }
    await d.wait(160);
    bigHit(d, above(at, 18), 'burst', 1.8, 12, 70);
    await d.wait(220);
    await home(d);
  },

  async Vi(d) {
    const at = d.target ?? d.focus;
    await windup(d, 300);
    await travel(d, lerp(d.c, at, 0.72), 300, 0, 10);
    const b = d.caster;
    if (b) await d.tween(120, (t) => ((b.air = 18 * t), (b.sq = 0.2)));
    d.hit(50, at);
    bigHit(d, above(at, 30), 'smash', 2.2, 18, 80);
    await d.wait(260);
    await home(d);
  },

  async "Cho'Gath"(d) {
    const at = d.target ?? d.focus;
    const b = d.caster;
    if (b) await d.tween(300, (t) => (b.scale = 1 + 0.35 * eo(t)));
    d.fx(mawFx(at, d.color), 1100);
    await d.wait(620);
    bigHit(d, above(at, 22), 'bite', 2.2, 16, 70);
    await d.wait(300);
    if (b) await d.tween(260, (t) => (b.scale = 1.35 - 0.35 * t + Math.sin(t * Math.PI) * 0.1));
  },

  async Katarina(d) {
    const b = d.caster;
    d.fx(bladesFx(d.c, d.color, 46, 8, d.flat), 1300);
    if (b) void d.tween(1200, (t) => ((b.spin = t * TAU * 4), (b.air = Math.sin(t * Math.PI) * 10)));
    for (let k = 0; k < 3; k++) {
      for (const p of d.area) d.fx(projectileFx('throw', above(d.c, 24), above(p, 16), d.color, 0.7, d.seed()), 220);
      await d.wait(240);
      for (const p of d.area) d.impact('slash', above(p, 16), 0.9);
      d.shake(6);
      d.hit(8);
    }
    await d.wait(400);
    if (b) ((b.spin = 0), (b.air = 0));
    bigHit(d, d.c, 'flurry', 1.4, 10, 90);
    await land(d);
  },

  async Caitlyn(d) {
    const at = d.target ?? d.focus;
    d.fx(reticleFx(at, d.color), 900);
    await d.wait(900);
    const b = d.caster;
    if (b) void d.tween(220, (t) => (b.ox = -(at.x > d.c.x ? 1 : -1) * 8 * Math.sin(t * Math.PI)));
    d.fx(beamFx(d.hand, above(at, 18), d.color, 5), 320);
    await d.wait(80);
    bigHit(d, above(at, 18), 'pierce', 2, 12, 60);
    await d.wait(260);
  },

  async Ashe(d) {
    const at = d.target ?? d.focus;
    await windup(d, 300);
    d.fx(pathFx((t) => lerp(d.hand, above(at, 18), t), crystalArrowHead(d.color), d.color, 10), 520);
    await d.wait(520);
    d.fx(spikesFx(at, '#bfefff', 56, d.seed(), d.flat, 14), 1200);
    bigHit(d, above(at, 18), 'burst', 2, 14, 90);
    await d.wait(400);
  },

  async Sejuani(d) {
    const at = d.target ?? d.focus;
    await windup(d, 260);
    d.fx(pathFx(arc(d.hand, above(at, 10), 60), bolaHead, '#a8d8ff', 4), 560);
    await d.wait(560);
    d.fx(spikesFx(at, '#d4f0ff', 70, d.seed(), d.flat, 18), 1300);
    d.fx(cloudFx(at, '#e8f6ff', 70, d.seed(), d.flat), 1200);
    bigHit(d, above(at, 10), 'smash', 2, 16, 110);
    await d.wait(420);
  },

  async Teemo(d) {
    const at = d.target ?? d.focus;
    d.fx(pathFx(arc(d.hand, at, 70), mushroomHead, d.color, 3), 560);
    await d.wait(560);
    d.impact('splat', above(at, 6), 1.6);
    d.fx(cloudFx(at, '#8ee04a', 80, d.seed(), d.flat, 24), 1600);
    d.shake(8);
    d.tiles();
    d.hit(10);
    d.punch(0.04);
    await d.wait(700);
  },

  async Tristana(d) {
    const at = d.target ?? d.focus;
    const b = d.caster;
    const dir = at.x >= d.c.x ? 1 : -1;
    await windup(d, 240);
    if (b) void d.tween(320, (t) => ((b.ox = -dir * 14 * Math.sin(t * Math.PI)), (b.air = 6 * Math.sin(t * Math.PI))));
    d.impact('explode', d.hand, 0.8);
    d.fx(pathFx((t) => lerp(d.hand, above(at, 16), t), cannonball(9), '#ff8a2a', 8), 300);
    await d.wait(300);
    bigHit(d, above(at, 16), 'explode', 2.2, 16, 80);
    d.hit(30, d.c);
    await d.wait(380);
  },

  async 'Miss Fortune'(d) {
    const b = d.caster;
    if (b) void d.tween(1300, (t) => (b.ox = Math.sin(t * 40) * 1.5));
    d.fx(bulletRainFx(d.area, d.color, d.seed(), 40, d.flat), 1400);
    for (let i = 0; i < 6; i++) {
      await d.wait(190);
      d.shake(5);
      d.hit(6);
    }
    if (b) b.ox = 0;
    bigHit(d, d.focus, 'spark', 1.6, 10, 100);
    await d.wait(300);
  },

  async Gangplank(d) {
    d.flash('#ff6a2a', 200);
    for (let i = 0; i < Math.max(6, d.area.length * 2); i++) {
      const g = d.area[i % d.area.length];
      const p = { x: g.x + (rnd(i, 7) - 0.5) * 30, y: g.y + (rnd(i, 9) - 0.5) * 16 };
      d.fx(pathFx((t) => ({ x: p.x + 40 * (1 - t), y: p.y - 6 - 240 * (1 - ei(t)) }), cannonball(7), '#ff8a2a', 6), 420);
      void d.wait(420).then(() => {
        d.impact('explode', above(p, 8), 1.3);
        d.shake(7);
      });
      await d.wait(90);
    }
    await d.wait(380);
    bigHit(d, d.focus, 'explode', 1.6, 12, 110);
    await d.wait(300);
  },

  async Jinx(d) {
    const at = d.target ?? d.focus;
    const b = d.caster;
    await windup(d, 260);
    if (b) void d.tween(260, (t) => (b.ox = -(at.x >= d.c.x ? 1 : -1) * 10 * Math.sin(t * Math.PI)));
    const dist = Math.hypot(at.x - d.c.x, at.y - d.c.y);
    const fly = Math.min(1100, 520 + dist);
    d.fx(pathFx(arc(d.hand, above(at, 10), 60 + dist * 0.3), rocketHead, '#ff9a40', 9), fly);
    await d.wait(fly);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      d.impact('explode', { x: at.x + Math.cos(a) * 28, y: at.y + Math.sin(a) * 14 - 10 }, 1.3);
    }
    bigHit(d, above(at, 14), 'explode', 3, 22, 140);
    d.fx(cloudFx(at, '#ff5ad8', 70, d.seed(), d.flat, 16), 1200);
    await d.wait(450);
  },

  async Lux(d) {
    const end = d.area.length ? d.area[d.area.length - 1] : d.focus;
    const b = d.caster;
    if (b) void d.tween(1300, (t) => (b.air = Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * 12 * (t > 0.85 ? (1 - t) / 0.15 : 1)));
    d.fx((ctx, p) => {
      const r = 6 + p * 18;
      glow(ctx, d.hand.x, d.hand.y - 10, r * 2.4, d.color, 0.9);
      ctx.save();
      ctx.translate(d.hand.x, d.hand.y - 10);
      ctx.rotate(p * 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        ctx.rotate(TAU / 3);
        ctx.strokeRect(-r / 2, -r / 2, r, r);
      }
      ctx.restore();
    }, 560);
    await d.wait(560);
    const dx = end.x - d.c.x;
    const dy = end.y - d.c.y;
    const far = { x: end.x + dx * 0.15, y: end.y - 22 + dy * 0.15 };
    d.fx(beamFx(above(d.hand, 10), far, d.color, 22), 900);
    d.shake(10);
    d.punch(0.04);
    await d.wait(220);
    d.tiles(1000);
    d.flash(d.color, 420);
    for (const p of d.area) d.impact('burst', above(p, 16), 1.2);
    d.hit(14);
    d.shake(14);
    await d.wait(500);
  },

  async Ahri(d) {
    const b = d.caster;
    const targets = d.area.length ? d.area : [d.focus];
    for (let k = 0; k < 3; k++) {
      // Three dashes, firing a spirit orb at every target after each.
      const hop = { x: d.c.x + (k - 1) * 20, y: d.c.y + (k % 2 ? -10 : 10) };
      await travel(d, hop, 160, 6, 4);
      for (const tgt of targets) {
        const a = above({ x: d.c.x + (b?.ox ?? 0), y: d.c.y + (b?.oy ?? 0) }, 28);
        const z = above(tgt, 18);
        const ctrl = { x: (a.x + z.x) / 2 + (rnd(k, tgt.x) - 0.5) * 80, y: Math.min(a.y, z.y) - 50 };
        d.fx(pathFx((t) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * ctrl.x + t * t * z.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * ctrl.y + t * t * z.y }), orbHead(d.color), d.color, 5), 380);
      }
      await d.wait(380);
      for (const tgt of targets) d.impact('burst', above(tgt, 18), 1.1);
      d.shake(6);
      d.hit(8);
    }
    bigHit(d, d.focus, 'burst', 1.2, 10, 80);
    await home(d);
  },

  async Thresh(d) {
    const r = Math.max(d.tw * 1.25, ...d.area.map((p) => Math.hypot(p.x - d.c.x, (p.y - d.c.y) / Math.max(0.3, d.flat)) + d.tw * 0.35));
    d.fx(boxFx(d.c, r, d.color, d.flat), 1500);
    await d.wait(420);
    d.shake(12);
    d.flash(d.color, 300);
    d.punch(0.05);
    d.tiles();
    d.hit(10);
    for (const p of d.area) d.impact('spark', above(p, 18), 1.1);
    await d.wait(600);
  },

  async Hecarim(d) {
    const at = d.target ?? d.focus;
    d.fx(chargeLineFx(d.c, at, d.color, 5, d.seed(), 'rider'), 1100);
    await travel(d, lerp(d.c, at, 0.85), 480, 0, 10);
    bigHit(d, above(at, 12), 'smash', 2, 16, 100);
    d.hit(30, d.c);
    await d.wait(300);
    await home(d, 300);
  },

  async Azir(d) {
    const pts = d.area.length ? d.area : [d.focus];
    const dir = { x: pts[pts.length - 1].x - d.c.x, y: pts[pts.length - 1].y - d.c.y };
    const len = Math.hypot(dir.x, dir.y) || 1;
    const back = { x: (-dir.x / len) * 40, y: (-dir.y / len) * 40 };
    for (const p of pts) d.fx(chargeLineFx({ x: p.x + back.x, y: p.y + back.y }, { x: p.x + back.x * -0.6, y: p.y + back.y * -0.6 }, d.color, 2, d.seed(), 'soldier'), 1300);
    d.fx(cloudFx(d.focus, '#e8c47a', 60, d.seed(), d.flat, 16), 1300);
    await d.wait(700);
    d.shake(14);
    d.flash(d.color, 360);
    d.punch(0.05);
    d.tiles();
    d.hit(22);
    for (const p of pts) d.impact('thrust', above(p, 16), 1.2);
    await d.wait(500);
  },

  async Nasus(d) {
    const b = d.caster;
    d.fx(auraFx(d.c, d.color, 34, d.flat, d.seed()), 1600);
    d.fx(cloudFx(d.c, '#d8b070', d.tw * 1.6, d.seed(), d.flat, 26), 1700);
    if (b) await d.tween(500, (t) => (b.scale = 1 + 0.7 * eo(t)));
    bigHit(d, d.c, 'smash', 2.2, 18, d.tw * 2);
    await d.wait(700);
    if (b) await d.tween(320, (t) => (b.scale = 1.7 - 0.7 * eo(t)));
    await land(d);
  },

  async Ekko(d) {
    const b = d.caster;
    d.fx(clockFx(d.c, d.color, d.tw * 0.9, d.flat), 1500);
    for (let i = 0; i < 5; i++) {
      const ang = i * 1.3;
      d.ghost(Math.cos(ang) * 30, Math.sin(ang) * 14, 0.55, 700 - i * 80);
      await d.wait(90);
    }
    if (b) await d.tween(160, (t) => (b.alpha = 1 - t * 0.8));
    if (b) await d.tween(220, (t) => (b.alpha = 0.2 + t * 0.8));
    bigHit(d, d.c, 'burst', 2, 14, d.tw * 1.6);
    await d.wait(400);
  },
};
