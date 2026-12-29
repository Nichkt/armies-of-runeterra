/** Big, champion-coloured effects for ultimates: charge-up, the shot itself, and the ground-shaking impact. */
import type { UnitDef } from '../core/types';
import { REGIONS } from '../data/regions';
import type { Fx, P } from './attack-fx';

const TAU = Math.PI * 2;

/** Signature colour of each champion's ultimate. */
const ULT_COLOR: Record<string, string> = {
  Teemo: '#8ee04a',
  Tristana: '#ff8a2a',
  'Miss Fortune': '#ffcf4a',
  Gangplank: '#ff6a2a',
  Garen: '#ffd76a',
  Lux: '#fff4b0',
  Ashe: '#8fe3ff',
  Sejuani: '#a8d8ff',
  "Kai'Sa": '#c35bff',
  "Cho'Gath": '#9b4dff',
  Yasuo: '#bff0ff',
  Ahri: '#ff7ad9',
  Darius: '#ff3030',
  Katarina: '#ff4060',
  Caitlyn: '#ffe08a',
  Vi: '#ff6ad0',
  Thresh: '#3dffb0',
  Hecarim: '#40ffd0',
  Azir: '#ffcc55',
  Nasus: '#c070ff',
  Jinx: '#ff5ad8',
  Ekko: '#3dffe0',
};

export function ultColor(def: UnitDef): string {
  return ULT_COLOR[def.name] ?? REGIONS[def.region]?.primary ?? '#ffd76a';
}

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

/** Energy converging on the caster and a pillar of light rising from its feet. */
export function chargeFx(c: P, color: string, seed: number): Fx['draw'] {
  return (ctx, p) => {
    ctx.globalCompositeOperation = 'lighter';
    const rise = Math.min(1, p * 1.6);
    const fade = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
    const h = 150 * rise;
    const w = 16 + 10 * Math.sin(p * Math.PI);
    const g = ctx.createLinearGradient(0, c.y - h, 0, c.y);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.5, rgba(color, 0.45 * fade));
    g.addColorStop(1, rgba('#ffffff', 0.8 * fade));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c.x - w, c.y);
    ctx.lineTo(c.x - w * 0.3, c.y - h);
    ctx.lineTo(c.x + w * 0.3, c.y - h);
    ctx.lineTo(c.x + w, c.y);
    ctx.closePath();
    ctx.fill();
    // Ground rune circle.
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1, 0.5);
    ctx.rotate(p * 3);
    ctx.strokeStyle = rgba(color, 0.9 * fade);
    ctx.lineWidth = 3;
    const r = 34 + 10 * p;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * TAU * 2;
      const x = Math.cos(a) * r * 0.86;
      const y = Math.sin(a) * r * 0.86;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    // Motes sucked inward.
    for (let i = 0; i < 22; i++) {
      const a = rnd(seed, i) * TAU;
      const d = (1 - ((p * 1.5 + rnd(seed, i + 40)) % 1)) * 70;
      glow(ctx, c.x + Math.cos(a) * d, c.y - 24 + Math.sin(a) * d * 0.55, 5, color, 0.9 * fade);
    }
    glow(ctx, c.x, c.y - 26, 30 * rise, color, 0.7 * fade);
  };
}

/** The ultimate's shot: a fat comet (or a sustained laser for beams) from a to b. */
export function ultShotFx(a: P, b: P, color: string, beam: boolean, seed: number): Fx['draw'] {
  return (ctx, p) => {
    ctx.globalCompositeOperation = 'lighter';
    if (beam) {
      const w = 26 * Math.sin(Math.min(1, p * 1.2) * Math.PI);
      for (const [lw, col, al] of [
        [w * 1.8, color, 0.25],
        [w, color, 0.7],
        [w * 0.4, '#ffffff', 1],
      ] as const) {
        ctx.strokeStyle = rgba(col, al);
        ctx.lineWidth = Math.max(0.5, lw);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const t = (rnd(seed, i) + p * 2) % 1;
        glow(ctx, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + (rnd(seed, i + 9) - 0.5) * w, 6, color, 0.8);
      }
      glow(ctx, a.x, a.y, 30, color, 0.9 * Math.sin(p * Math.PI));
      return;
    }
    const e = Math.min(1, p * 1.15);
    const x = a.x + (b.x - a.x) * e;
    const y = a.y + (b.y - a.y) * e - 60 * 4 * e * (1 - e) * 0.35;
    for (let i = 0; i < 12; i++) {
      const t = Math.max(0, e - i * 0.035);
      const tx = a.x + (b.x - a.x) * t;
      const ty = a.y + (b.y - a.y) * t - 60 * 4 * t * (1 - t) * 0.35;
      glow(ctx, tx, ty, 22 - i * 1.4, color, 0.75 - i * 0.055);
    }
    glow(ctx, x, y, 30, color, 1);
  };
}

/** The impact: a flash, expanding ground rings, a light column and flying shards. */
export function shockwaveFx(c: P, color: string, radius: number, seed: number): Fx['draw'] {
  return (ctx, p) => {
    ctx.globalCompositeOperation = 'lighter';
    const fade = 1 - p;
    glow(ctx, c.x, c.y - 20, 90 * (0.4 + p), color, 0.9 * fade * fade);
    for (let k = 0; k < 3; k++) {
      const q = Math.max(0, p * 1.3 - k * 0.15);
      if (q <= 0 || q >= 1) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, 0.5);
      ctx.strokeStyle = rgba(k === 0 ? '#ffffff' : color, (1 - q) * 0.95);
      ctx.lineWidth = 10 * (1 - q) + 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.2 + q), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // Column of light.
    const cw = 30 * fade;
    const g = ctx.createLinearGradient(0, c.y - 260, 0, c.y);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(1, rgba('#ffffff', 0.8 * fade));
    ctx.fillStyle = g;
    ctx.fillRect(c.x - cw / 2, c.y - 260, cw, 260);
    // Shards.
    for (let i = 0; i < 26; i++) {
      const a = rnd(seed, i) * TAU;
      const sp = 0.5 + rnd(seed, i + 30);
      const d = radius * 1.1 * sp * Math.min(1, p * 1.6);
      const x = c.x + Math.cos(a) * d;
      const y = c.y - 10 + Math.sin(a) * d * 0.5 - 90 * sp * p + 140 * p * p;
      ctx.fillStyle = rgba(i % 3 ? color : '#ffffff', fade);
      ctx.beginPath();
      ctx.arc(x, y, 3.2 * (1 - p * 0.5), 0, TAU);
      ctx.fill();
    }
  };
}

/** Spinning stars when a unit is stunned. */
export function stunBurstFx(c: P, seed: number): Fx['draw'] {
  return (ctx, p) => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rnd(seed, i);
      const d = 10 + 40 * p;
      glow(ctx, c.x + Math.cos(a) * d, c.y - 40 + Math.sin(a) * d * 0.5 - 10 * p, 7, '#ffe36a', 1 - p);
    }
  };
}

/** A bubble snapping around a unit when it gains a shield. */
export function shieldBurstFx(c: P): Fx['draw'] {
  return (ctx, p) => {
    ctx.globalCompositeOperation = 'lighter';
    const r = 22 + 14 * (1 - p) * (1 - p);
    ctx.strokeStyle = rgba('#a8e4ff', 1 - p);
    ctx.lineWidth = 4 * (1 - p) + 1;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 22, r, r * 1.15, 0, 0, TAU);
    ctx.stroke();
    glow(ctx, c.x, c.y - 22, r * 1.3, '#8fd8ff', 0.4 * (1 - p));
  };
}

/** Persistent overlays: a shimmering shield bubble and orbiting stun stars. */
export function drawStatus(ctx: CanvasRenderingContext2D, c: P, height: number, t: number, stunned: boolean, shield: number): void {
  if (shield > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = Math.max(18, height * 0.62);
    const cy = c.y - height * 0.5;
    const g = ctx.createRadialGradient(c.x, cy, r * 0.5, c.x, cy, r);
    g.addColorStop(0, 'rgba(120,200,255,0)');
    g.addColorStop(1, `rgba(150,220,255,${0.32 + 0.08 * Math.sin(t * 4)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(c.x, cy, r * 0.85, r, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,235,255,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  if (stunned) {
    ctx.save();
    const y = c.y - height - 8;
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i / 3) * TAU;
      const x = c.x + Math.cos(a) * 11;
      const yy = y + Math.sin(a) * 4;
      ctx.fillStyle = Math.sin(a) > 0 ? '#fff4a0' : '#d8b830';
      ctx.strokeStyle = '#3a2a00';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 2 : 5;
        const b = (k / 10) * TAU - Math.PI / 2;
        if (k === 0) ctx.moveTo(x + Math.cos(b) * r, yy + Math.sin(b) * r);
        else ctx.lineTo(x + Math.cos(b) * r, yy + Math.sin(b) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
