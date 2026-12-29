/** Screen-space weather per region, the day/night cycle, and board-space summon/death/capture effects. */
import type { MapTheme, RegionId } from '../core/types';
import type { Fx, P } from './attack-fx';

type Ctx = CanvasRenderingContext2D;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  phase: number;
}

type Kind = 'snow' | 'mist' | 'dust' | 'smog' | 'petals' | 'rain' | 'embers' | 'sparks' | 'fireflies' | 'void' | 'pollen';

const WEATHER: Record<MapTheme, Kind> = {
  freljord: 'snow',
  shadow: 'mist',
  shurima: 'dust',
  zaun: 'smog',
  ionia: 'petals',
  bilgewater: 'rain',
  noxus: 'embers',
  piltover: 'sparks',
  bandle: 'fireflies',
  icathia: 'void',
  demacia: 'pollen',
};

const DENSITY: Record<Kind, number> = { snow: 1, mist: 0.12, dust: 0.5, smog: 0.35, petals: 0.3, rain: 1.4, embers: 0.4, sparks: 0.25, fireflies: 0.22, void: 0.35, pollen: 0.25 };

export class Weather {
  private ps: Particle[] = [];
  private kind: Kind;
  private last = 0;

  constructor(theme: MapTheme) {
    this.kind = WEATHER[theme];
  }

  setTheme(theme: MapTheme): void {
    if (WEATHER[theme] !== this.kind) {
      this.kind = WEATHER[theme];
      this.ps = [];
    }
  }

  private spawn(w: number, h: number, anywhere: boolean): Particle {
    const k = this.kind;
    const rising = k === 'smog' || k === 'embers' || k === 'void';
    const p: Particle = { x: Math.random() * w, y: anywhere ? Math.random() * h : rising ? h + 10 : -10, vx: 0, vy: 0, s: 1, phase: Math.random() * 10 };
    switch (k) {
      case 'snow':
        p.vx = -8 + Math.random() * 6;
        p.vy = 28 + Math.random() * 30;
        p.s = 1 + Math.random() * 2.2;
        break;
      case 'rain':
        p.vx = -90;
        p.vy = 520 + Math.random() * 200;
        p.s = 10 + Math.random() * 10;
        break;
      case 'mist':
        p.vx = 8 + Math.random() * 10;
        p.vy = 0;
        p.s = 80 + Math.random() * 120;
        if (!anywhere) {
          p.x = -p.s;
          p.y = Math.random() * h;
        }
        break;
      case 'dust':
        p.vx = 60 + Math.random() * 80;
        p.vy = 6;
        p.s = 1 + Math.random() * 1.5;
        if (!anywhere) {
          p.x = -10;
          p.y = Math.random() * h;
        }
        break;
      case 'smog':
      case 'void':
      case 'embers':
        p.vx = -6 + Math.random() * 12;
        p.vy = -(14 + Math.random() * 22);
        p.s = k === 'smog' ? 2 + Math.random() * 4 : 1 + Math.random() * 2;
        break;
      case 'petals':
      case 'pollen':
        p.vx = 14 + Math.random() * 16;
        p.vy = 16 + Math.random() * 14;
        p.s = k === 'petals' ? 2.5 + Math.random() * 2 : 1 + Math.random();
        break;
      case 'sparks':
      case 'fireflies':
        p.vx = -10 + Math.random() * 20;
        p.vy = -10 + Math.random() * 20;
        p.s = 1.2 + Math.random() * 1.6;
        p.y = Math.random() * h;
        break;
    }
    return p;
  }

  draw(ctx: Ctx, w: number, h: number, now: number): void {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    const want = Math.round(((w * h) / 9000) * DENSITY[this.kind]);
    while (this.ps.length < want) this.ps.push(this.spawn(w, h, dt === 0));
    if (this.ps.length > want) this.ps.length = want;
    const t = now / 1000;
    ctx.save();
    for (let i = 0; i < this.ps.length; i++) {
      const p = this.ps[i];
      p.x += (p.vx + Math.sin(t * 1.3 + p.phase) * (this.kind === 'snow' || this.kind === 'petals' ? 12 : 0)) * dt;
      p.y += p.vy * dt;
      if (this.kind === 'fireflies' || this.kind === 'sparks') {
        p.vx += (Math.random() - 0.5) * 30 * dt;
        p.vy += (Math.random() - 0.5) * 30 * dt;
      }
      if (p.x < -p.s * 2 - 20 || p.x > w + p.s * 2 + 20 || p.y < -30 || p.y > h + 30) {
        this.ps[i] = this.spawn(w, h, this.kind === 'fireflies' || this.kind === 'sparks');
        continue;
      }
      this.drawOne(ctx, p, t);
    }
    ctx.restore();
  }

  private drawOne(ctx: Ctx, p: Particle, t: number): void {
    switch (this.kind) {
      case 'snow':
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
        ctx.fill();
        return;
      case 'rain':
        ctx.strokeStyle = 'rgba(170,200,230,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.s * 0.17, p.y - p.s);
        ctx.stroke();
        return;
      case 'mist': {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
        g.addColorStop(0, 'rgba(90,220,170,0.10)');
        g.addColorStop(1, 'rgba(90,220,170,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
        return;
      }
      case 'dust':
        ctx.strokeStyle = 'rgba(240,210,150,0.4)';
        ctx.lineWidth = p.s;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 12, p.y - 1);
        ctx.stroke();
        return;
      case 'petals':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(t * 2 + p.phase);
        ctx.fillStyle = 'rgba(255,170,200,0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      default: {
        const col =
          this.kind === 'smog' ? '158,255,58' : this.kind === 'embers' ? '255,120,50' : this.kind === 'void' ? '200,90,255' : this.kind === 'sparks' ? '120,220,255' : this.kind === 'fireflies' ? '255,230,110' : '255,230,150';
        const a = this.kind === 'smog' ? 0.25 : 0.5 + 0.45 * Math.sin(t * 3 + p.phase);
        ctx.fillStyle = `rgba(${col},${Math.max(0, a)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
        ctx.fill();
        if (this.kind !== 'smog' && this.kind !== 'pollen') {
          ctx.fillStyle = `rgba(${col},${Math.max(0, a) * 0.25})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.s * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

/** Day/night by round: four rounds of day, then dusk, two of night, and dawn. Cosmetic only. */
export function dayTint(round: number): { color: string; label: string } | null {
  const phase = (round - 1) % 8;
  if (phase < 4) return null;
  if (phase === 4) return { color: 'rgba(255,110,40,0.13)', label: 'Dusk' };
  if (phase === 7) return { color: 'rgba(255,190,140,0.10)', label: 'Dawn' };
  return { color: 'rgba(14,24,70,0.30)', label: 'Night' };
}

export const REGION_FX: Record<RegionId, string> = {
  demacia: '#fff2b0',
  noxus: '#ff3a3a',
  ionia: '#ff9ad0',
  freljord: '#9fe0ff',
  shurima: '#ffd75a',
  zaun: '#9eff3a',
  piltover: '#4ad0ff',
  bilgewater: '#3ac8c0',
  shadow: '#3ddc97',
  bandle: '#c890ff',
  icathia: '#c44aff',
  neutral: '#e0c080',
};

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** A column of light with a ground ring and rising motes in the region's colour. */
export function summonFx(ground: P, region: RegionId, seed: number): Fx['draw'] {
  const col = REGION_FX[region];
  return (ctx, p) => {
    const a = Math.sin(p * Math.PI);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, ground.y - 110, 0, ground.y);
    g.addColorStop(0, rgba(col, 0));
    g.addColorStop(1, rgba(col, 0.55 * a));
    ctx.fillStyle = g;
    const wd = 14 + 10 * (1 - p);
    ctx.fillRect(ground.x - wd, ground.y - 110, wd * 2, 110);
    ctx.save();
    ctx.translate(ground.x, ground.y);
    ctx.scale(1, 0.5);
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + p * 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 10; i++) {
      const r = ((seed * 31 + i * 17) % 100) / 100;
      const x = ground.x + Math.cos(i * 2.4 + r) * (8 + r * 16);
      const y = ground.y - p * (40 + r * 60) - r * 10;
      ctx.fillStyle = rgba(col, a * 0.9);
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + r * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
}

/** Expanding rings of the new owner's colour when a structure is captured. */
export function captureFx(ground: P, color: string): Fx['draw'] {
  return (ctx, p) => {
    ctx.save();
    ctx.translate(ground.x, ground.y);
    ctx.scale(1, 0.5);
    for (let i = 0; i < 3; i++) {
      const q = p * 1.4 - i * 0.2;
      if (q <= 0 || q >= 1) continue;
      ctx.strokeStyle = rgba(color.startsWith('#') && color.length === 7 ? color : '#ffd76a', 1 - q);
      ctx.lineWidth = 4 * (1 - q) + 1;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + q * 70, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };
}

/** Wisps rising off a unit that dissolves (spirits, mages, the Void). */
export function dissolveFx(ground: P, color: string, seed: number): Fx['draw'] {
  return (ctx, p) => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const r = ((seed * 13 + i * 29) % 100) / 100;
      const x = ground.x + (r - 0.5) * 30 + Math.sin(p * 6 + i) * 4;
      const y = ground.y - 10 - r * 40 - p * 50;
      ctx.fillStyle = rgba(color, (1 - p) * 0.8);
      ctx.beginPath();
      ctx.arc(x, y, 2 + r * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
}

/** A puff of ground dust (burrowing, landing, toppling over). */
export function dustFx(ground: P, seed: number, color = '#c8b08a'): Fx['draw'] {
  return (ctx, p) => {
    for (let i = 0; i < 9; i++) {
      const r = ((seed * 7 + i * 41) % 100) / 100;
      const a = (i / 9) * Math.PI * 2;
      const d = 6 + p * (16 + r * 14);
      ctx.fillStyle = rgba(color, (1 - p) * 0.55);
      ctx.beginPath();
      ctx.arc(ground.x + Math.cos(a) * d, ground.y + Math.sin(a) * d * 0.45 - p * 6, 3 + r * 4 * (1 - p * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  };
}
