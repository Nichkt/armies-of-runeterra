/**
 * Title screen backdrop: a live AI-vs-AI battle on a random themed map, plus a lineup of
 * high-resolution champion renders standing on glowing pedestals.
 */
import { aiNextCommand } from '../ai/ai';
import { applyCommand, createGame, type PlayerSetup } from '../core/game';
import type { GameState, PlayableRegionId } from '../core/types';
import { CHAMPIONS_BY_REGION } from '../data/champions';
import { RANDOM_THEMES, randomMap } from '../data/random-map';
import { PLAYABLE_REGIONS, REGIONS } from '../data/regions';
import { REGION_UNITS } from '../data/units';
import { Renderer } from '../render/renderer';
import { ANCHOR_X, ANCHOR_Y, SPRITE_H, SPRITE_W, heroSprite, spriteBounds } from '../render/sprites';

const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const shuffle = <T>(a: readonly T[]): T[] => [...a].sort(() => Math.random() - 0.5);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** A self-playing skirmish rendered behind the title menu. */
export class TitleBattle {
  private renderer: Renderer | null = null;
  private destroyed = false;
  private state!: GameState;

  constructor(
    private canvas: HTMLCanvasElement,
    private onCaption: (text: string) => void,
  ) {
    void this.loop();
  }

  destroy(): void {
    this.destroyed = true;
    this.renderer?.destroy();
    this.renderer = null;
  }

  private newBattle(): GameState {
    const regions = shuffle(PLAYABLE_REGIONS);
    const count = Math.random() < 0.5 ? 2 : 4;
    const map = randomMap(Math.floor(Math.random() * 1e6), count, pick(RANDOM_THEMES));
    const players: PlayerSetup[] = [];
    for (let i = 0; i < count; i++) {
      const regs = (i % 2 ? [regions[i * 2]] : [regions[i * 2], regions[i * 2 + 1]]) as PlayableRegionId[];
      players.push({ name: REGIONS[regs[0]].name, kind: 'ai', aiLevel: 'hard', regions: regs, champion: pick(CHAMPIONS_BY_REGION[regs[0]]).id, mana: 400 });
    }
    return createGame({
      mapId: map.id,
      map,
      players,
      jungle: true,
      vpTarget: 99999,
      turnLimit: 40,
      armies: players.map((p, i) => ({
        owner: i,
        defIds: [0, 1, 2, 3, 4].map((k) => {
          const pool = REGION_UNITS[p.regions[k % p.regions.length]];
          return pool[Math.min(pool.length - 1, 1 + Math.floor(Math.random() * 6))].id;
        }),
      })),
    });
  }

  private caption(): void {
    const s = this.state;
    const names = s.players.filter((p) => p.alive && p.kind !== 'jungle').map((p) => p.name);
    this.onCaption(`Live battle: ${names.join(' vs ')} · ${s.mapName} · Round ${s.round}`);
  }

  private async loop(): Promise<void> {
    while (!this.destroyed) {
      this.state = this.newBattle();
      if (this.renderer) this.renderer.setState(this.state);
      else this.renderer = new Renderer(this.canvas, this.state);
      const r = this.renderer;
      r.speed = 0.9;
      r.follow = true;
      r.zoom = Math.max(r.zoom * 1.5, 1);
      r.focus({ x: this.state.width >> 1, y: this.state.height >> 1 }, true);
      this.caption();
      for (let guard = 0; guard < 4000 && !this.destroyed && this.state.status === 'playing'; guard++) {
        const pid = this.state.current;
        let cmd = aiNextCommand(this.state, pid);
        let res = applyCommand(this.state, cmd);
        if (!res.ok) {
          cmd = { type: 'endTurn' };
          res = applyCommand(this.state, cmd);
        }
        await r.play(res.events);
        if (this.destroyed) return;
        r.sync(this.state);
        if (cmd.type === 'endTurn') this.caption();
        await wait(cmd.type === 'endTurn' ? 250 : 120);
      }
      await wait(1500);
    }
  }
}

interface Hero {
  sprite: HTMLCanvasElement;
  color: string;
  top: number;
  x: number;
  scale: number;
  flip: boolean;
  phase: number;
}

interface Mote {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
  life: number;
  color: string;
}

/** Five champions from five different regions, posed like a splash-art lineup. */
export class HeroLineup {
  private heroes: Hero[] = [];
  private motes: Mote[] = [];
  private raf = 0;
  private t0 = performance.now();

  constructor(private canvas: HTMLCanvasElement) {
    const regions = shuffle(PLAYABLE_REGIONS).slice(0, 5);
    const slots = [
      { x: 0.12, scale: 0.72 },
      { x: 0.88, scale: 0.72 },
      { x: 0.31, scale: 0.86 },
      { x: 0.69, scale: 0.86 },
      { x: 0.5, scale: 1 },
    ];
    // Render after first paint so the title appears instantly.
    requestAnimationFrame(() => {
      this.heroes = slots.map((sl, i) => {
        const def = pick(CHAMPIONS_BY_REGION[regions[i]]);
        const color = REGIONS[regions[i]].primary;
        const b = spriteBounds(def, color);
        return { sprite: heroSprite(def, color, 6), color, top: b.y0, x: sl.x, scale: sl.scale, flip: sl.x > 0.5, phase: Math.random() * 6 };
      });
    });
    const loop = () => {
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
  }

  private draw(): void {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const rect = c.getBoundingClientRect();
    const W = Math.max(1, Math.round(rect.width * dpr));
    const H = Math.max(1, Math.round(rect.height * dpr));
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    const ctx = c.getContext('2d')!;
    const t = (performance.now() - this.t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    const groundY = H * 0.9;
    const maxH = H * 0.62;
    for (const hero of this.heroes) {
      const fx = hero.x * W;
      const fy = groundY - (1 - hero.scale) * H * 0.35;
      const k = (maxH * hero.scale) / (ANCHOR_Y - hero.top);
      const bob = Math.sin(t * 1.5 + hero.phase) * 3 * dpr * hero.scale;
      const pw = 42 * k;
      // Soft aura behind the champion.
      const cy = fy - (ANCHOR_Y - hero.top) * k * 0.5;
      const aura = ctx.createRadialGradient(fx, cy, 0, fx, cy, pw * 0.85);
      aura.addColorStop(0, hero.color + '40');
      aura.addColorStop(1, hero.color + '00');
      ctx.fillStyle = aura;
      ctx.fillRect(fx - pw * 0.85, cy - pw * 0.85, pw * 1.7, pw * 1.7);
      // Glowing pedestal rune.
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(1, 0.32);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, pw * 0.75);
      glow.addColorStop(0, hero.color + 'aa');
      glow.addColorStop(0.6, hero.color + '33');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, pw * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hero.color;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 2 + hero.phase);
      ctx.lineWidth = 2.5 * dpr;
      ctx.beginPath();
      ctx.arc(0, 0, pw * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(t * 0.4 + hero.phase);
      ctx.setLineDash([8 * dpr, 10 * dpr]);
      ctx.beginPath();
      ctx.arc(0, 0, pw * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // The champion.
      ctx.save();
      ctx.translate(fx, fy + bob);
      if (hero.flip) ctx.scale(-1, 1);
      ctx.shadowColor = hero.color;
      ctx.shadowBlur = 10 * dpr;
      ctx.drawImage(hero.sprite, -ANCHOR_X * k, -ANCHOR_Y * k, SPRITE_W * k, SPRITE_H * k);
      ctx.restore();
      if (Math.random() < 0.25) {
        this.motes.push({ x: fx + (Math.random() - 0.5) * pw, y: fy, vx: (Math.random() - 0.5) * 0.3, vy: -(0.5 + Math.random()) * dpr, r: (1 + Math.random() * 2) * dpr, life: 1, color: hero.color });
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      m.x += m.vx;
      m.y += m.vy;
      m.life -= 0.006;
      ctx.globalAlpha = Math.max(0, m.life) * 0.8;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.motes = this.motes.filter((m) => m.life > 0);
  }
}
