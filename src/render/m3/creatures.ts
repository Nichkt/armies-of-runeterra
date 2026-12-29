/** 3D beasts, mounts, monsters and spirits. Feet at origin, facing +X. */
import type * as THREE from 'three';
import { ball, bone, box, cone, cyl, dome, ghostly, glowBall, group, halo, lathe, limb, shade, slab, torus, type V3 } from './base';
import { BONE, human, wings } from './kit';
import type { H, K } from './style';

const DARK = '#141010';

interface Quad {
  body: string;
  belly?: string;
  len?: number;
  h?: number;
  legW?: number;
  legLen?: number;
  hoof?: string;
  neck?: number;
  mane?: string;
  tail?: string;
  tails?: number;
  barding?: boolean;
  head: 'horse' | 'wolf' | 'fox' | 'bear' | 'elnuk' | 'basilisk' | 'poro' | 'drake' | 'chimera' | 'scarab' | 'fish' | 'cat' | 'boar';
  eyes?: string;
  spikes?: string;
  glow?: string;
  ghost?: boolean;
  wide?: number;
}

function eyePair(g: THREE.Object3D, at: V3, gap: number, col?: string, r = 0.55): void {
  for (const z of [-1, 1]) {
    if (col) glowBall(g, r, col, [at[0], at[1], at[2] + z * gap]);
    else ball(g, r, DARK, [at[0], at[1], at[2] + z * gap], undefined, 0);
  }
}

/** Generic quadruped. Returns the saddle point. */
function quad(k: K, q: Quad, parent: THREE.Object3D = k.g): V3 {
  const make = (): V3 => {
    const L = q.len ?? 24;
    const Hh = q.h ?? 16;
    const W = (q.wide ?? 1) * L * 0.22;
    const legLen = q.legLen ?? Hh * 0.62;
    const lw = (q.legW ?? 3) * 0.55;
    const g = group(parent);
    const by = q.head === 'fish' ? Hh * 0.9 : legLen + Hh * 0.3;
    const body = q.body;
    if (q.head === 'poro') {
      ball(g, 8, body, [0, 8, 0], [1.05, 0.95, 1], 1);
      for (const z of [-1, 1]) {
        limb(g, [3, 13, z * 3.4], [5.5, 16.5, z * 5.6], 1.3, 0.4, '#e8d8b0');
        ball(g, 1.5, DARK, [7.2, 9.5, z * 2.6], undefined, 0);
        ball(g, 0.5, '#ffffff', [8.4, 10.2, z * 2.6], undefined, 0);
        box(g, 2.4, 1.6, 1.8, shade(body, -0.1), [2, 0.8, z * 4]);
      }
      box(g, 1.6, 2.6, 1.6, '#e85a7a', [8.2, 5.8, 0], [0, 0, 0.4]);
      cone(g, 1, 2.6, body, [-8, 10, 0], [0, 0, 1.1], 5);
      return [0, 15, 0];
    }
    if (q.head === 'scarab') {
      dome(g, L * 0.55, body, [0, 3, 0], [1, 0.75, 0.85], 'shiny');
      box(g, 0.4, L * 0.35, L * 0.04, shade(body, -0.3), [0, 3 + L * 0.2, 0], [0, 0, Math.PI / 2]);
      ball(g, 3.5, shade(body, -0.25), [L * 0.55, 4, 0], [1, 0.8, 1.1], 0, 'shiny');
      for (const z of [-1, 1]) {
        limb(g, [L * 0.6, 4, z * 1.5], [L * 0.85, 6, z * 3], 0.6, 0.2, '#d9a93a', 4, 'metal');
        for (let i = -1; i <= 1; i++) {
          limb(g, [i * 5, 4, z * 5], [i * 6, 4, z * 10], 0.9, 0.7, shade(body, -0.35));
          limb(g, [i * 6, 4, z * 10], [i * 6.5 + 1, 0, z * 11], 0.7, 0.3, shade(body, -0.35));
        }
      }
      torus(g, L * 0.3, 0.5, '#d9a93a', [0, 3 + L * 0.38, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
      return [0, 3 + L * 0.42, 0];
    }
    // Torso.
    ball(g, 1, body, [0, by, 0], [L * 0.5, Hh * 0.32, W], 1);
    if (q.belly) ball(g, 1, q.belly, [0.5, by - Hh * 0.1, 0], [L * 0.42, Hh * 0.24, W * 0.88], 1);
    if (q.head === 'fish') {
      // Tail fin, dorsal fin, side fins.
      slab(g, [[0, 0], [-6, 6], [-4, 0], [-6, -6]], 0.6, shade(body, -0.2), [-L * 0.48, by, 0]);
      slab(g, [[-6, 0], [4, 0], [-3, 6]], 0.6, shade(body, -0.25), [0, by + Hh * 0.28, 0]);
      for (const z of [-1, 1]) slab(g, [[0, 0], [-5, -1], [-3, -4]], 0.4, shade(body, 0.1), [L * 0.15, by - 2, z * W], [z * 0.6, 0, 0]);
    } else {
      // Legs.
      const lc = shade(body, -0.12);
      for (const [x, z] of [[L * 0.3, -1], [L * 0.3, 1], [-L * 0.3, -1], [-L * 0.3, 1]] as const) {
        const top: V3 = [x, by - Hh * 0.08, z * W * 0.6];
        const front = x > 0;
        const knee: V3 = [x + (front ? 0.8 : -1.4), legLen * 0.5, z * W * 0.62];
        const foot: V3 = [x + (front ? 0.6 : 0.2) + (z > 0 ? 1.2 : -0.8), 1, z * W * 0.62];
        bone(g, top, knee, lw * 1.4, lw, lc);
        bone(g, knee, foot, lw, lw * 0.85, lc);
        box(g, lw * 2.2, 1.8, lw * 2, q.hoof ?? shade(body, -0.45), [foot[0] + 0.3, 0.9, foot[2]]);
      }
    }
    // Barding.
    if (q.barding) {
      box(g, L * 0.75, Hh * 0.38, W * 2.15, k.team, [0, by - Hh * 0.12, 0]);
      box(g, L * 0.76, 1.2, W * 2.2, k.st.accent, [0, by - Hh * 0.33, 0], undefined, 'metal');
    }
    // Tail.
    if (q.head !== 'fish') {
      const tc = q.tail ?? q.mane ?? shade(body, -0.2);
      const n = q.tails ?? 1;
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * 2.4;
        const t0: V3 = [-L * 0.48, by + 1, z * 0.4];
        if (q.head === 'horse') limb(g, t0, [-L * 0.62, by - Hh * 0.45, z], 1.6, 0.9, tc);
        else if (q.head === 'drake' || q.head === 'basilisk') {
          limb(g, t0, [-L * 0.8, by - 2, z], W * 0.55, W * 0.3, body);
          limb(g, [-L * 0.8, by - 2, z], [-L * 1.05, 2, z], W * 0.3, 0.3, body);
        } else if (q.head === 'fox') {
          limb(g, t0, [-L * 0.7, by + 3 + i * 2, z * 2.4], 1.6, 3.4, tc);
          limb(g, [-L * 0.7, by + 3 + i * 2, z * 2.4], [-L * 0.85, by + 9 + i * 2, z * 3], 3.4, 0.8, tc);
          if (q.glow) glowBall(g, 1, q.glow, [-L * 0.85, by + 9 + i * 2, z * 3]);
        } else {
          limb(g, t0, [-L * 0.7, by + 2, z], 1.4, 0.8, tc);
          limb(g, [-L * 0.7, by + 2, z], [-L * 0.85, by - 3, z], 0.8, 0.3, tc);
        }
      }
    }
    // Spikes along the back.
    if (q.spikes) for (let i = 0; i < 5; i++) cone(g, 1.1, 3.2, q.spikes, [L * (0.3 - i * 0.15), by + Hh * 0.3, 0], [0, 0, 0.35], 4);
    // Neck + head.
    const nk: V3 = [L * 0.42, by + Hh * 0.15, 0];
    let hp: V3;
    const hc = q.head;
    if (hc === 'fish') hp = [L * 0.48, by, 0];
    else if (hc === 'horse' || hc === 'elnuk') hp = [L * 0.62, by + Hh * 0.6, 0];
    else if (hc === 'drake' || hc === 'basilisk') hp = [L * 0.66, by + Hh * 0.35, 0];
    else hp = [L * 0.55, by + Hh * 0.25, 0];
    if (hc !== 'fish') limb(g, nk, hp, W * 0.62, W * 0.45, body);
    if (q.mane && (hc === 'horse' || hc === 'chimera' || hc === 'elnuk')) {
      if (hc === 'chimera') torus(g, W * 0.75, 1.6, q.mane, hp, [0, Math.PI / 2, 0]);
      else limb(g, [nk[0] - 2, nk[1] + W * 0.5, 0], [hp[0] - 1.5, hp[1] + 2.4, 0], 1.6, 1.2, q.mane);
    }
    const H = group(g, hp);
    switch (hc) {
      case 'horse':
        ball(H, 2.8, body, [0, 0, 0], [1.1, 1, 0.9], 0);
        box(H, 7, 3.2, 3.2, body, [3.4, -1.6, 0], [0, 0, -0.55]);
        box(H, 2, 2, 2.6, shade(body, -0.3), [6.6, -3.8, 0], [0, 0, -0.55]);
        for (const z of [-1, 1]) cone(H, 0.7, 2.4, body, [-0.4, 3, z * 1.2], [z * -0.2, 0, 0.2], 4);
        eyePair(H, [1.6, 0.8, 0], 1.6, q.eyes, 0.45);
        if (q.barding) {
          box(H, 6, 2.2, 3.4, k.st.metal, [3, -0.6, 0], [0, 0, -0.55], 'metal');
          cone(H, 0.6, 3, k.st.accent, [2.6, 2.6, 0], [0, 0, -0.6], 4, 'metal');
        }
        break;
      case 'wolf':
      case 'fox':
      case 'cat':
        ball(H, 3.4, body, [0, 0, 0], [1, 0.9, 0.95], 0);
        cone(H, 1.8, 4.2, shade(body, hc === 'fox' ? 0.1 : -0.1), [4, -0.8, 0], [0, 0, -Math.PI / 2], 5);
        ball(H, 0.6, DARK, [6, -0.8, 0], undefined, 0);
        for (const z of [-1, 1]) cone(H, 1.1, hc === 'fox' ? 4 : 3, body, [-0.6, 3.2, z * 1.7], [z * -0.25, 0, -0.15], 4);
        eyePair(H, [2.4, 0.9, 0], 1.4, q.eyes);
        if (q.mane) torus(H, 3.2, 1.3, q.mane, [-1.6, -0.6, 0], [0, Math.PI / 2, 0]);
        break;
      case 'boar':
        ball(H, 4, body, [0, 0, 0], [1.1, 0.95, 1], 0);
        cyl(H, 1.8, 2.2, 3, shade(body, 0.2), [4.4, -1, 0], [0, 0, -Math.PI / 2], 6);
        for (const z of [-1, 1]) {
          limb(H, [4.5, -2, z * 1.8], [6.2, 1.5, z * 2.6], 0.6, 0.2, BONE);
          cone(H, 1, 2.6, body, [-1, 3.6, z * 2], [z * -0.4, 0, 0.3], 4);
        }
        eyePair(H, [2.8, 1.2, 0], 1.8, q.eyes);
        break;
      case 'bear':
        ball(H, 4, body, [0, 0, 0], undefined, 0);
        box(H, 3.2, 2.6, 2.8, shade(body, 0.2), [3.8, -1, 0]);
        for (const z of [-1, 1]) ball(H, 1.2, body, [-0.6, 3.6, z * 2.4], undefined, 0);
        eyePair(H, [3, 1, 0], 1.6, q.eyes);
        break;
      case 'elnuk':
        ball(H, 3.6, body, [0, 0, 0], [1.1, 1, 1], 0);
        box(H, 4, 3, 3, shade(body, -0.1), [3.6, -1.6, 0], [0, 0, -0.4]);
        for (const z of [-1, 1]) {
          limb(H, [0, 2.6, z * 2], [-3, 6, z * 5], 1.1, 0.8, '#8a7a5a');
          limb(H, [-3, 6, z * 5], [0, 9, z * 7], 0.8, 0.2, '#8a7a5a');
        }
        eyePair(H, [2.6, 1, 0], 1.8, q.eyes);
        break;
      case 'drake':
      case 'basilisk':
        box(H, 6, 3.6, 4, body, [1.5, 0, 0]);
        box(H, 5, 1.6, 3.4, shade(q.belly ?? body, -0.1), [3, -2.2, 0], [0, 0, 0.2]);
        for (const z of [-1, 1]) {
          cone(H, 0.8, 4.5, q.spikes ?? BONE, [-1, 2.6, z * 1.6], [z * -0.3, 0, 1.1], 4);
          if (hc === 'basilisk') slab(H, [[0, 0], [-5, 4], [-6, -1]], 0.4, q.spikes ?? body, [-1, 0.5, z * 2], [z * 0.5, 0, 0]);
        }
        eyePair(H, [3.2, 1.4, 0], 1.6, q.eyes);
        break;
      case 'chimera':
        ball(H, 3.8, body, [0, 0, 0], undefined, 0);
        box(H, 3.4, 2.6, 3, shade(body, 0.15), [3.6, -1, 0]);
        for (const z of [-1, 1]) cone(H, 1.2, 4, q.mane ?? body, [-1, 3.4, z * 2], [z * -0.3, 0, -0.2], 4);
        eyePair(H, [3, 1.2, 0], 1.6, q.eyes);
        if (q.glow) halo(g, 12, q.glow, 0.4, 0.35);
        break;
      case 'fish':
        cone(H, Hh * 0.28, 6, body, [3, 0, 0], [0, 0, -Math.PI / 2], 6);
        eyePair(H, [2, 1.6, 0], 2.6, q.eyes ?? '#f2e6a0', 0.7);
        break;
      default:
    }
    return [0, by + Hh * 0.3, 0];
  };
  return q.ghost ? ghostly(q.glow ?? '#3ddc97', 0.75, make) : make();
}

export type MountKind = 'horse' | 'warhorse' | 'spectral' | 'elnuk' | 'basilisk' | 'poro' | 'scarab' | 'fish' | 'drakehound' | 'wolf' | 'boar' | 'centaur';

const MOUNTS: Record<Exclude<MountKind, 'centaur'>, Quad> = {
  horse: { head: 'horse', body: '#7a5236', mane: '#2a1a10', belly: '#9a7050', len: 24, h: 17 },
  warhorse: { head: 'horse', body: '#e6e2da', mane: '#c8c0b0', len: 25, h: 18, barding: true, legW: 3.4 },
  spectral: { head: 'horse', body: '#3a5a50', mane: '#3ddc97', len: 24, h: 17, eyes: '#3ddc97', glow: '#3ddc97', ghost: true },
  elnuk: { head: 'elnuk', body: '#d8d0c2', mane: '#efe9de', len: 26, h: 18, legW: 3.8 },
  basilisk: { head: 'basilisk', body: '#5a6a3a', belly: '#b8a870', len: 28, h: 13, legW: 3.8, legLen: 9, spikes: '#8a1c1c', eyes: '#ffcf3a' },
  poro: { head: 'poro', body: '#f2f0ec', len: 16, h: 11 },
  scarab: { head: 'scarab', body: '#2a7ea8', len: 22, h: 12 },
  fish: { head: 'fish', body: '#3a8aa0', belly: '#a8d8d0', len: 26, h: 12, legLen: 0 },
  drakehound: { head: 'drake', body: '#6a7a8a', belly: '#c8d0d8', len: 22, h: 13, legW: 3.2, spikes: '#cfe6f3' },
  wolf: { head: 'wolf', body: '#5a5a62', len: 20, h: 13 },
  boar: { head: 'boar', body: '#4a3a32', mane: '#cfe6f3', len: 24, h: 16, legW: 4, spikes: '#cfe6f3', wide: 1.25 },
};

export function rider(k: K, mount: MountKind, o: H, scale = 1): void {
  const g = group(k.g, [0, 0, 0], undefined, [scale, scale, scale]);
  if (mount === 'centaur') {
    // Hecarim: a spectral horse body with a knight's torso where the neck should be.
    const q: Quad = { head: 'fish', body: '#2e4a44', len: 26, h: 18, glow: '#3ddc97', ghost: true };
    ghostly('#3ddc97', 0.85, () => {
      const L = 26;
      const by = 15;
      ball(g, 1, q.body, [-2, by, 0], [L * 0.5, 5.5, 6], 1);
      box(g, L * 0.7, 4, 12.6, k.team, [-2, by + 1, 0]);
      for (const [x, z] of [[6, -1], [6, 1], [-9, -1], [-9, 1]] as const) {
        bone(g, [x, by - 2, z * 4], [x + 1, 7, z * 4], 2.2, 1.7, '#4f5f5c', 'metal');
        bone(g, [x + 1, 7, z * 4], [x + 1.5, 1, z * 4], 1.7, 1.4, '#4f5f5c', 'metal');
        glowBall(g, 1.4, '#3ddc97', [x + 1.5, 1, z * 4]);
      }
      for (let i = 0; i < 3; i++) limb(g, [-14, by + 1, (i - 1) * 1.5], [-22, by - 6 + i * 2, (i - 1) * 3], 1.8, 0.3, '#3ddc97', 5, 'glow');
    });
    const up = group(g, [8, 0, 0]);
    human({ ...k, g: up }, { ...o, seated: true, ghost: '#3ddc97', hover: 3 });
    return;
  }
  const seat = quad({ ...k, g }, MOUNTS[mount], g);
  if (mount !== 'poro' && mount !== 'scarab') {
    box(g, 6, 1.6, 7.5, mount === 'warhorse' ? k.team : k.st.leather, [seat[0], seat[1] + 0.4, 0]);
    box(g, 1, 2.4, 6, shade(k.st.leather, -0.2), [seat[0] + 3, seat[1] + 1.4, 0]);
  }
  const up = group(g, [seat[0] - 1, seat[1] - 14, 0]);
  human({ ...k, g: up }, { ...o, seated: true });
}

export type BeastKind = 'wolf' | 'murkwolf' | 'drake' | 'fox' | 'bear' | 'chimera' | 'basilisk' | 'mutant' | 'frostdrake';

export function beast(k: K, kind: BeastKind, color?: string): void {
  const m: Record<BeastKind, Quad> = {
    wolf: { head: 'wolf', body: color ?? '#6a6a72', belly: '#b8b8c0', len: 22, h: 14, mane: shade(color ?? '#6a6a72', 0.2) },
    murkwolf: { head: 'wolf', body: '#2e2e3a', len: 24, h: 15, eyes: '#7ae0ff', mane: '#1a1a24', spikes: '#4a4a6a' },
    drake: { head: 'drake', body: color ?? '#7a8a98', belly: '#d0d8e0', len: 24, h: 14, legW: 3.4, spikes: '#cfe6f3', eyes: color ? '#ff6a3a' : undefined },
    fox: { head: 'fox', body: color ?? '#f2f0ea', belly: '#ffffff', tail: '#ffffff', tails: 3, len: 20, h: 13, eyes: '#7ae0ff', glow: '#9fe0ff' },
    bear: { head: 'bear', body: color ?? '#6a4a32', len: 26, h: 17, legW: 4.4, wide: 1.2 },
    chimera: { head: 'chimera', body: color ?? '#c88a3a', mane: '#6a2a8a', len: 26, h: 17, legW: 4, tail: '#6a2a8a', eyes: '#7ae0ff', glow: '#b06aff' },
    basilisk: { head: 'basilisk', body: '#5a6a3a', belly: '#b8a870', len: 28, h: 13, legW: 3.8, legLen: 9, spikes: '#8a1c1c', eyes: '#ffcf3a' },
    mutant: { head: 'wolf', body: '#5a6a4a', len: 26, h: 17, legW: 4.4, eyes: '#9eff3a', spikes: '#9eff3a', glow: '#9eff3a', mane: '#3a4a2a', wide: 1.15 },
    frostdrake: { head: 'drake', body: '#8fb8d8', belly: '#e8f4ff', len: 26, h: 15, legW: 3.6, spikes: '#ffffff', eyes: '#8fe0ff' },
  };
  quad(k, m[kind]);
  if (kind === 'mutant') for (let i = 0; i < 3; i++) glowBall(k.g, 1.3, '#9eff3a', [-4 + i * 4, 18 + (i % 2) * 2, 3.5]);
}

// ------------------------------------------------------------------ brutes

export type BruteKind = 'troll' | 'yeti' | 'minotaur' | 'ursine' | 'primal' | 'mutant' | 'ghoul' | 'brawler' | 'krug';

export function brute(k: K, kind: BruteKind): void {
  const P: Record<BruteKind, { skin: string; fur?: string; s: number; eyes?: string; club?: string }> = {
    troll: { skin: '#7fa6b8', fur: '#d8e4ea', s: 1.25, club: '#cfe6f3' },
    yeti: { skin: '#c8d8e4', fur: '#f2f6fa', s: 1.3, eyes: '#8fe0ff' },
    minotaur: { skin: '#6a4030', fur: '#3a2418', s: 1.3, eyes: '#ff3a3a' },
    ursine: { skin: '#6a4a32', fur: '#4a3020', s: 1.15, eyes: '#8fe0ff' },
    primal: { skin: '#c89a6a', fur: '#e8d8b8', s: 0.95, eyes: '#ff7ae0' },
    mutant: { skin: '#7a8a5a', s: 1.2, eyes: '#9eff3a' },
    ghoul: { skin: '#8aa898', s: 0.95, eyes: '#3ddc97' },
    brawler: { skin: '#d0a888', s: 1.12, eyes: '#9eff3a' },
    krug: { skin: '#8a8070', s: 1.15, eyes: '#ffb03a' },
  };
  const p = P[kind];
  const g = group(k.g, [0, 0, 0], undefined, [p.s, p.s, p.s]);
  const fur = p.fur ?? p.skin;
  const hunch = kind === 'ghoul' ? 3 : 1.5;
  // Legs.
  for (const z of [-1, 1]) {
    bone(g, [0, 13, z * 3.4], [1 + z * 0.5, 6.5, z * 3.8], 2.8, 2.4, fur);
    bone(g, [1 + z * 0.5, 6.5, z * 3.8], [1.5 + z, 1.2, z * 4], 2.4, 2, shade(fur, -0.1));
    box(g, 5, 2.4, 3.6, shade(p.skin, -0.3), [2.5 + z, 1.2, z * 4]);
  }
  // Torso: big hunched barrel.
  ball(g, 1, fur, [hunch * 0.5, 20, 0], [6.2, 8.4, 7.2], 1);
  if (p.fur && kind !== 'primal') ball(g, 1, p.skin, [hunch * 0.5 + 3.2, 19, 0], [3.6, 6, 5.2], 1);
  if (kind !== 'krug' && kind !== 'yeti') cyl(g, 6.2, 6.4, 2, kind === 'brawler' ? '#3a3a32' : k.team, [hunch * 0.5, 13.5, 0], undefined, 8, undefined, [0.95, 1, 1.12]);
  else box(g, 1.4, 6, 6, k.team, [hunch * 0.5 + 5.8, 15, 0]);
  if (kind === 'krug') {
    for (const [x, y, z, r] of [[-2, 26, -3, 3.2], [2, 27, 3, 2.6], [-4, 21, 4, 2.8], [3, 16, -4, 2.4]] as const) ball(g, r, shade(p.skin, -0.12), [x, y, z], undefined, 0);
    glowBall(g, 1.6, '#ffb03a', [5.5, 20, 0]);
  }
  if (kind === 'mutant' || kind === 'brawler') {
    cyl(g, 1.6, 1.6, 7, '#5e5a4c', [-5, 24, -2], [0.3, 0, 0.3], 7, 'metal');
    glowBall(g, 1.1, '#9eff3a', [-6.2, 28, -3]);
    for (let i = 0; i < 3; i++) glowBall(g, 0.9, '#9eff3a', [-2 + i * 3, 26 - i * 3, 5.5]);
  }
  // Arms: thick, long, knuckles near the ground.
  const sh = (z: number): V3 => [hunch, 25, z * 7];
  for (const z of [-1, 1]) {
    const hand: V3 = [hunch + 6, 9, z * 8];
    const elbow: V3 = [hunch + 1, 16, z * 9];
    ball(g, 3.6, fur, sh(z), undefined, 0);
    bone(g, sh(z), elbow, 3.2, 2.7, fur);
    bone(g, elbow, hand, 2.7, 2.4, shade(fur, -0.05));
    if (kind === 'brawler' && z > 0) {
      box(g, 6.5, 6, 6, '#6c6a5a', [hand[0] + 1, hand[1], hand[2]], undefined, 'metal');
      glowBall(g, 1.5, '#9eff3a', [hand[0] + 4.4, hand[1], hand[2]]);
    } else ball(g, 2.9, shade(p.skin, -0.05), hand, undefined, 0);
    if (kind === 'ghoul') for (const d of [-1.2, 0, 1.2]) limb(g, hand, [hand[0] + 3.5, hand[1] - 2, hand[2] + d], 0.5, 0.15, '#e8e0c8');
  }
  if (p.club) {
    limb(g, [hunch + 6, 9, 8], [hunch + 12, 28, 8], 1.2, 2.4, shade(p.club, -0.1));
    ball(g, 3.6, p.club, [hunch + 12.5, 29, 8], [1, 1.3, 1], 0);
  }
  if (kind === 'minotaur') {
    limb(g, [hunch + 6, 6, 8], [hunch + 8, 31, 8], 0.8, 0.8, '#5a4032');
    slab(g, [[0, 0], [7, 2], [8, -6], [3, -9], [0, -4]], 0.6, '#8a8a90', [hunch + 8.2, 30, 8], undefined, 'metal');
  }
  // Head.
  const hp: V3 = [hunch + 5, kind === 'ghoul' ? 27 : 30, 0];
  const H = group(g, hp);
  switch (kind) {
    case 'minotaur':
      ball(H, 4.2, p.skin, [0, 0, 0], undefined, 0);
      box(H, 4, 3.6, 4.4, shade(p.skin, 0.1), [3.4, -1.4, 0]);
      torus(H, 1.2, 0.3, '#c8a84a', [5.4, -2.6, 0], [0, Math.PI / 2, 0], undefined, 'metal');
      for (const z of [-1, 1]) {
        limb(H, [-0.5, 2.4, z * 3], [0, 5, z * 7], 1.2, 0.9, BONE);
        limb(H, [0, 5, z * 7], [2, 9, z * 7], 0.9, 0.2, BONE);
      }
      break;
    case 'ursine':
      ball(H, 4.4, fur, [0, 0, 0], undefined, 0);
      box(H, 3.4, 2.6, 3, shade(p.skin, 0.2), [4, -1, 0]);
      for (const z of [-1, 1]) ball(H, 1.4, fur, [-0.6, 4, z * 2.8], undefined, 0);
      limb(H, [-3, 3, 3], [-6, 6, 6], 0.4, 0.2, '#8fe0ff', 4, 'glow');
      break;
    case 'primal':
      ball(H, 5.6, p.skin, [0, 0, 0], undefined, 1);
      for (const z of [-1, 1]) slab(H, [[0, 0], [-4, 3], [-11, 2], [-4, -2]], 0.5, p.skin, [-1, 2.5, z * 4.6], [z * -0.5, 0, 0.25]);
      dome(H, 5.9, fur, [-0.6, 0.4, 0], [1, 0.9, 1], undefined, [0, 0, 0.4]);
      break;
    case 'krug':
      ball(H, 4, shade(p.skin, 0.05), [0, -1, 0], [1.1, 0.9, 1.1], 0);
      box(H, 1, 1.2, 4, '#2a1a0a', [4, -1.4, 0]);
      break;
    default:
      ball(H, 4, kind === 'yeti' || kind === 'troll' ? fur : p.skin, [0, 0, 0], undefined, 0);
      if (kind === 'troll' || kind === 'yeti') {
        for (const z of [-1, 1]) cone(H, 0.6, 2, '#ffffff', [3.6, -1.6, z * 1.2], [0, 0, Math.PI], 4);
        for (const z of [-1, 1]) limb(H, [-2, 2.5, z * 2], [-4, 6, z * 4], 0.9, 0.2, '#e8dcc0');
      }
      if (kind === 'brawler') for (let i = 0; i < 4; i++) cone(H, 0.9, 3, '#9eff3a', [-2 + i * 1.4, 4, 0], [0, 0, 0.3], 4);
      if (kind === 'ghoul' || kind === 'mutant' || kind === 'brawler') box(H, 0.8, 1, 3, '#1a1010', [3.7, -1.6, 0]);
  }
  eyePair(H, [kind === 'primal' ? 5 : 3.6, 0.8, 0], 1.6, p.eyes);
}

// ------------------------------------------------------------------ birds & winged

export function bird(k: K, color: string, accent: string, size = 1, rider?: H): void {
  const g = group(k.g, [0, 0, 0], undefined, [size, size, size]);
  const y = 15;
  ball(g, 1, color, [0, y, 0], [10, 5.6, 5.4], 1);
  ball(g, 1, shade(color, 0.2), [2, y - 1.6, 0], [7.4, 3.6, 4.4], 1);
  // Tail fan.
  slab(g, [[0, 0], [-8, 4], [-9, 0], [-8, -4]], 0.6, shade(color, -0.12), [-9, y + 1, 0], [Math.PI / 2, 0, 0.2]);
  // Legs.
  for (const z of [-1, 1]) {
    limb(g, [0, y - 4, z * 2.4], [1, 1.5, z * 2.6], 0.8, 0.6, accent);
    for (const d of [-0.8, 0, 0.8]) limb(g, [1, 1, z * 2.6], [3.4, 0.4, z * 2.6 + d], 0.4, 0.2, accent);
  }
  // Neck and head.
  limb(g, [7, y + 2, 0], [10, y + 8, 0], 2.6, 2.2, color);
  ball(g, 3, color, [11, y + 9.5, 0], undefined, 0);
  cone(g, 1.3, 4.4, accent, [14.6, y + 9, 0], [0, 0, -Math.PI / 2 - 0.2], 4, 'shiny');
  eyePair(g, [12.6, y + 10.4, 0], 1.6);
  // Wings, raised.
  wings(g, 'feather', shade(color, -0.05), [0, y + 3, 0], 1.25);
  if (rider) {
    const up = group(g, [-1, y + 2 - 14, 0]);
    human({ ...k, g: up }, { ...rider, seated: true });
  }
}

export function dragon(k: K, kind: 'frost' | 'elemental' | 'spirit' | 'void', color: string, size = 1): void {
  const g = group(k.g, [0, 0, 0], undefined, [size, size, size]);
  const make = () => {
    const kk = { ...k, g };
    const belly = kind === 'void' ? '#c44aff' : shade(color, 0.35);
    quad(kk, { head: 'drake', body: color, belly, len: 30, h: 16, legW: 4, spikes: kind === 'frost' ? '#ffffff' : shade(color, -0.3), eyes: kind === 'frost' ? '#8fe0ff' : kind === 'void' ? '#c44aff' : '#ffcf3a' }, g);
    wings(g, kind === 'spirit' ? 'feather' : 'bat', kind === 'spirit' ? '#cfeef8' : shade(color, -0.2), [2, 20, 0], 1.45);
    if (kind === 'elemental') glowBall(g, 1.6, '#ff8a3a', [23, 16, 0]);
    if (kind === 'spirit') for (let i = 0; i < 4; i++) glowBall(g, 0.9, '#8fd8e8', [-8 + i * 5, 26 + (i % 2) * 2, 0]);
  };
  if (kind === 'spirit') ghostly('#bff0ff', 0.85, make);
  else make();
}

export function serpent(k: K, kind: 'sea' | 'chem' | 'baron', size = 1): void {
  const g = group(k.g, [0, 0, 0], undefined, [size, size, size]);
  const P = {
    sea: { body: '#2a6a7a', belly: '#a8d8c8', fin: '#3ad0c0', eyes: '#ffcf3a' },
    chem: { body: '#4a5a2a', belly: '#9eff3a', fin: '#9eff3a', eyes: '#9eff3a' },
    baron: { body: '#4a2a6a', belly: '#9a6ad0', fin: '#c44aff', eyes: '#ff4aff' },
  }[kind];
  // Coils rising out of the ground: a chain of tapering segments.
  const pts: V3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push([-12 + t * 20 + Math.sin(t * 5) * 2, 2 + Math.pow(t, 1.4) * 26, Math.sin(t * 6.2) * 6 * (1 - t)]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const r0 = 5.2 - i * 0.28;
    const r1 = 5.2 - (i + 1) * 0.28;
    limb(g, pts[i], pts[i + 1], r0, r1, i % 2 ? P.body : shade(P.body, 0.08), 7);
    ball(g, r1, P.body, pts[i + 1], undefined, 0);
    if (i % 2 === 0) cone(g, 1, 3.2, P.fin, [pts[i][0] - 1, pts[i][1] + r0, pts[i][2]], [0, 0, 0.5], 4);
  }
  // Ground coil.
  torus(g, 8, 3.6, P.body, [-6, 2.5, 0], [Math.PI / 2, 0, 0], Math.PI * 1.5);
  const hp = pts[pts.length - 1];
  const H = group(g, hp, [0, 0, -0.35]);
  box(H, 9, 4.4, 6, P.body, [3, 0, 0]);
  box(H, 8, 1.8, 5, P.belly, [3.4, -2.8, 0], [0, 0, 0.18]);
  for (let i = 0; i < 4; i++) cone(H, 0.4, 1.8, '#f2ece0', [1.5 + i * 1.8, -1.9, 2.2], [Math.PI, 0, 0], 4);
  eyePair(H, [5, 1.6, 0], 2.6, P.eyes, 0.8);
  for (const z of [-1, 1]) slab(H, [[0, 0], [-6, 5], [-7, -2]], 0.5, P.fin, [-1, 1, z * 3], [z * 0.6, 0, 0]);
  if (kind === 'baron') {
    for (const z of [-1, 1]) {
      limb(H, [0, 2, z * 2.6], [-6, 9, z * 5], 1.4, 0.8, '#2a1a3a');
      limb(H, [-6, 9, z * 5], [-4, 14, z * 6], 0.8, 0.2, '#2a1a3a');
    }
    for (let i = 0; i < 4; i++) glowBall(g, 1, '#c44aff', [pts[i * 2 + 1][0], pts[i * 2 + 1][1], pts[i * 2 + 1][2] + 4]);
    halo(g, 18, '#9a4aff', 0.4, 0.35);
  }
  if (kind === 'chem') halo(g, 16, '#9eff3a', 0.4, 0.3);
}

// ------------------------------------------------------------------ the Void and the jungle

export type BugKind = 'voidling' | 'grub' | 'burrower' | 'hunter' | 'herald' | 'queen' | 'riftherald';

const VOID = '#3d2a5e';
const VOID_GLOW = '#c44aff';

export function bug(k: K, kind: BugKind): void {
  const g = k.g;
  const legs = (n: number, x0: number, x1: number, y: number, z: number, len: number, col: string) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
      for (const s of [-1, 1]) {
        const knee: V3 = [x + 1, y + len * 0.4, s * (z + len * 0.6)];
        bone(g, [x, y, s * z], knee, 1.1, 0.8, col);
        limb(g, knee, [x + 2, 0.2, s * (z + len)], 0.8, 0.2, col);
      }
    }
  };
  switch (kind) {
    case 'voidling': {
      ball(g, 1, VOID, [0, 9, 0], [5, 4, 4], 1, 'shiny');
      dome(g, 4.6, '#6a4a9a', [0, 10, 0], [1.1, 0.9, 1], 'shiny');
      legs(2, -2, 2, 8, 3, 6, '#2a1a3a');
      glowBall(g, 1.3, VOID_GLOW, [4.6, 10, 0]);
      for (const z of [-1, 1]) slab(g, [[0, 0], [-6, 8], [-9, 3]], 0.3, '#8a6aff', [-1, 13, z * 2], [z * 0.7, 0, 0], 'glow');
      break;
    }
    case 'grub': {
      for (let i = 0; i < 5; i++) ball(g, 3.6 - i * 0.3, i % 2 ? VOID : '#5a3a7a', [6 - i * 4, 4.4, Math.sin(i) * 1.2], [1, 1, 1.05], 1, 'shiny');
      glowBall(g, 1.4, VOID_GLOW, [9.2, 5.6, 0]);
      for (let i = 0; i < 5; i++) cone(g, 0.8, 2.6, '#c8a8e8', [6 - i * 4, 8, 0], undefined, 4);
      break;
    }
    case 'burrower': {
      cone(g, 7, 12, VOID, [-3, 6, 0], [0, 0, Math.PI / 2 + 0.5], 7, 'shiny');
      ball(g, 6.4, '#5a3a7a', [3, 9, 0], undefined, 1, 'shiny');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        cone(g, 1.3, 5, '#e8d8f2', [8.5, 9 + Math.sin(a) * 3.4, Math.cos(a) * 3.4], [0, 0, -Math.PI / 2], 4);
      }
      glowBall(g, 2.4, '#ff4aff', [8, 9, 0]);
      break;
    }
    case 'hunter': {
      ball(g, 1, VOID, [-4, 10, 0], [7, 5, 4.6], 1, 'shiny');
      limb(g, [0, 11, 0], [5, 20, 0], 3, 2.2, '#5a3a7a', 6, 'shiny');
      ball(g, 3.4, VOID, [6.5, 23, 0], [1.3, 0.9, 1], 0, 'shiny');
      eyePair(g, [9.6, 23.6, 0], 1.4, VOID_GLOW);
      for (const z of [-1, 1]) {
        bone(g, [4, 19, z * 3], [9, 22, z * 5], 1.2, 1, '#5a3a7a');
        slab(g, [[0, 0], [6, -2], [11, -10], [5, -4]], 0.5, '#e8d8f2', [9, 22, z * 5], undefined, 'shiny');
      }
      legs(2, -8, -2, 9, 3, 9, '#2a1a3a');
      for (let i = 0; i < 3; i++) cone(g, 1, 4, '#8a6aff', [-8 + i * 3, 14.5, 0], [0, 0, 0.6], 4);
      break;
    }
    case 'herald':
    case 'riftherald': {
      const rift = kind === 'riftherald';
      const body = rift ? '#4a2a7a' : VOID;
      ball(g, 1, body, [0, 15, 0], [11, 9, 9], 1, 'shiny');
      dome(g, 10.5, rift ? '#7a4aba' : '#5a3a7a', [-1, 16, 0], [1.1, 1.0, 1], 'shiny');
      for (let i = 0; i < 4; i++) cone(g, 1.6, 6, '#e8d8f2', [-8 + i * 4, 25, 0], [0, 0, 0.5], 4);
      // Big eye (the herald's back-eye).
      if (rift) {
        ball(g, 4.4, '#f2e6ff', [-6, 22, 0], undefined, 1);
        glowBall(g, 2.2, '#ff3aff', [-3, 23, 2.2]);
      }
      box(g, 6, 5, 9, shade(body, -0.2), [10, 14, 0]);
      for (const z of [-1, 1]) {
        limb(g, [12, 12, z * 3], [16, 6, z * 3.6], 1.2, 0.4, '#e8d8f2');
        bone(g, [6, 16, z * 8], [12, 18, z * 13], 2.2, 1.8, body);
        slab(g, [[0, 0], [8, 4], [12, -2], [4, -4]], 0.8, '#e8d8f2', [12, 18, z * 13], undefined, 'shiny');
      }
      eyePair(g, [13, 16, 0], 2.6, VOID_GLOW, 0.9);
      legs(3, -7, 5, 10, 7, 9, shade(body, -0.3));
      if (rift) halo(g, 18, '#c44aff', 0.4, 0.3);
      break;
    }
    case 'queen': {
      ball(g, 1, '#5a3a7a', [-10, 12, 0], [12, 9, 9], 1, 'shiny');
      for (let i = 0; i < 4; i++) glowBall(g, 1.4, VOID_GLOW, [-16 + i * 4, 18 + (i % 2) * 2, 6]);
      ball(g, 1, VOID, [4, 18, 0], [6, 7, 6], 1, 'shiny');
      ball(g, 4.4, VOID, [9, 27, 0], [1.2, 1, 1], 0, 'shiny');
      for (let i = 0; i < 5; i++) cone(g, 1, 6, '#e8d8f2', [6 + i * 0.6, 31, (i - 2) * 1.8], [(i - 2) * 0.3, 0, 0.5], 4);
      eyePair(g, [13, 27.6, 0], 1.8, VOID_GLOW);
      for (const z of [-1, 1]) slab(g, [[0, 0], [7, -1], [12, -8], [5, -3]], 0.5, '#e8d8f2', [9, 20, z * 6], undefined, 'shiny');
      wings(g, 'void', '#8a6aff', [0, 22, 0], 1.3);
      legs(3, -6, 6, 10, 5, 9, '#2a1a3a');
      halo(g, 20, VOID_GLOW, 0.4, 0.3);
      break;
    }
  }
}

export function blob(k: K, kind: 'gromp' | 'spawn' | 'feaster'): void {
  const g = k.g;
  if (kind === 'gromp') {
    ball(g, 1, '#5a7a3a', [0, 10, 0], [11, 9, 10], 1);
    ball(g, 1, '#c8c890', [4, 7, 0], [8, 6, 8], 1);
    for (let i = 0; i < 6; i++) ball(g, 1.3, '#8aaa3a', [-4 + (i % 3) * 3, 17, (i < 3 ? -1 : 1) * 4], undefined, 0);
    for (const z of [-1, 1]) {
      ball(g, 3, '#5a7a3a', [6, 18, z * 4.4], undefined, 0);
      ball(g, 1.8, '#f2e6a0', [8, 19, z * 4.6], undefined, 0);
      ball(g, 0.9, DARK, [9.4, 19.2, z * 4.7], undefined, 0);
      bone(g, [6, 6, z * 8], [10, 1, z * 9], 2.4, 1.8, '#5a7a3a');
      bone(g, [-6, 7, z * 8], [-7, 1, z * 11], 3, 2.2, '#5a7a3a');
    }
    box(g, 1, 1, 12, '#2a1a10', [10.6, 11, 0]);
    torus(g, 3, 0.7, '#3a6a2a', [-8, 16, 0], undefined, Math.PI);
    return;
  }
  if (kind === 'spawn') {
    ball(g, 1, '#3a2a5a', [0, 10, 0], [10, 9, 9], 1, 'shiny');
    ball(g, 5, '#f2e6ff', [5, 14, 0], undefined, 1);
    glowBall(g, 2.6, '#ff3aff', [9, 14.6, 1]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      limb(g, [Math.cos(a) * 6, 4, Math.sin(a) * 6], [Math.cos(a) * 14, 1, Math.sin(a) * 14], 2, 0.4, '#5a3a7a', 6, 'shiny');
    }
    for (let i = 0; i < 4; i++) glowBall(g, 1, VOID_GLOW, [-6 + i * 3, 16 + (i % 2) * 2, -5]);
    return;
  }
  // Vile feaster: a bloated, stitched ghoul.
  ball(g, 1, '#7a9a88', [0, 13, 0], [9, 10, 9], 1);
  ball(g, 1, '#a8c8b0', [4, 11, 0], [6, 7, 7], 1);
  for (let i = 0; i < 4; i++) box(g, 0.4, 0.4, 6, '#2a2a22', [8.4, 8 + i * 2, 0]);
  ball(g, 4, '#7a9a88', [6, 24, 0], undefined, 0);
  box(g, 2, 2.2, 5, '#3a1010', [9.4, 22.6, 0]);
  eyePair(g, [9.4, 25, 0], 1.6, '#3ddc97');
  for (const z of [-1, 1]) {
    bone(g, [2, 18, z * 8], [8, 10, z * 10], 2.4, 2, '#7a9a88');
    bone(g, [0, 5, z * 4], [1, 0.6, z * 4.5], 2.6, 2.2, '#6a8a78');
  }
  halo(g, 12, '#3ddc97', 0.4, 0.3);
}

export function crab(k: K, kind: 'scuttle' | 'brackern'): void {
  const g = k.g;
  if (kind === 'scuttle') {
    dome(g, 8, '#3a8aa0', [0, 4, 0], [1.1, 0.8, 1], 'shiny');
    torus(g, 8, 1, '#e8a87a', [0, 4, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) cone(g, 1.4, 3, '#cfeef8', [-3 + i * 2, 9.4, (i % 2 ? 1 : -1) * 2], undefined, 5, 'shiny');
    for (const z of [-1, 1]) {
      limb(g, [6, 7, z * 3], [8, 12, z * 3.4], 0.5, 0.5, '#e8a87a');
      ball(g, 1.2, '#f2f6ff', [8, 12.5, z * 3.4], undefined, 0);
      ball(g, 0.55, DARK, [9, 12.7, z * 3.4], undefined, 0);
      for (let i = 0; i < 3; i++) {
        bone(g, [-3 + i * 3, 4, z * 7], [-3 + i * 3.4, 4.5, z * 11], 0.9, 0.7, '#e8a87a');
        limb(g, [-3 + i * 3.4, 4.5, z * 11], [-2 + i * 3.6, 0, z * 12.4], 0.7, 0.2, '#e8a87a');
      }
    }
    return;
  }
  // Brackern: a crystal-backed desert scorpion.
  ball(g, 1, '#6a4a7a', [0, 7, 0], [9, 4.5, 7], 1, 'shiny');
  for (let i = 0; i < 5; i++) cone(g, 1.6, 6, '#9ad8ff', [-4 + i * 2, 12, (i % 2 ? 1 : -1) * 2.2], [(i % 2 ? 1 : -1) * 0.3, 0, 0.2], 5, 'shiny');
  const tail: V3[] = [[-8, 8, 0], [-13, 13, 0], [-14, 20, 0], [-10, 26, 0], [-4, 27, 0]];
  for (let i = 0; i < tail.length - 1; i++) bone(g, tail[i], tail[i + 1], 2.6 - i * 0.4, 2.2 - i * 0.4, '#6a4a7a', 'shiny');
  cone(g, 1.3, 5, '#9ad8ff', [-1, 25, 0], [0, 0, 2], 5, 'shiny');
  glowBall(g, 1.2, '#9ad8ff', [-4, 27, 0]);
  for (const z of [-1, 1]) {
    bone(g, [7, 7, z * 4], [12, 8, z * 7], 1.4, 1.2, '#6a4a7a');
    slab(g, [[0, 0], [6, 2], [5, -1], [6, -3], [0, -2.5]], 1.6, '#6a4a7a', [12, 8.6, z * 7], undefined, 'shiny');
    for (let i = 0; i < 3; i++) {
      bone(g, [-3 + i * 3, 6, z * 6], [-3 + i * 3.4, 6.5, z * 10], 0.9, 0.7, '#4a3a5a');
      limb(g, [-3 + i * 3.4, 6.5, z * 10], [-2 + i * 3.6, 0, z * 11.4], 0.7, 0.2, '#4a3a5a');
    }
  }
  eyePair(g, [9, 9, 0], 1.6, '#9ad8ff');
}

export function spirit(k: K, kind: 'bandlewood' | 'fae'): void {
  const g = k.g;
  if (kind === 'fae') {
    ghostly('#ffb8f0', 0.85, () => {
      const up = group(g, [0, 8, 0]);
      human({ ...k, g: up }, { s: 0.55, bigHead: 1.4, ears: 'fox', head: 'bare', hair: '#ff9ae8', skin: '#f2d8f0', top: '#c86ae0', skirt: '#e8a0f2', weapon: 'wand', glow: '#ff7ae0', hairdo: 'flow' });
    });
    wings(g, 'butterfly', '#ff9ae8', [-1, 20, 0], 0.9);
    for (let i = 0; i < 5; i++) glowBall(g, 0.6, '#ffe0f8', [Math.cos(i * 1.3) * 8, 6 + i * 4, Math.sin(i * 1.3) * 8]);
    halo(g, 8, '#ff7ae0', 0.4, 0.4);
    return;
  }
  // Bandlewood spirit: a mossy walking stump with glowing eyes and blossoms.
  lathe(g, [[7, 0], [6, 2], [4.6, 8], [5, 18], [5.6, 26], [0.1, 28]], '#6a4a2e', [0, 0, 0], 7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    limb(g, [Math.cos(a) * 4, 3, Math.sin(a) * 4], [Math.cos(a) * 9, 0.4, Math.sin(a) * 9], 1.6, 0.6, '#5a3a22');
  }
  dome(g, 8, '#4a9a5a', [0, 24, 0], [1.1, 0.9, 1.1]);
  for (let i = 0; i < 6; i++) ball(g, 1.1, i % 2 ? '#ff9ae8' : '#fff0a8', [Math.cos(i) * 6.4, 27 + (i % 3), Math.sin(i) * 6.4], undefined, 0);
  for (const z of [-1, 1]) {
    bone(g, [1, 18, z * 5], [7, 13, z * 8], 1.4, 1, '#5a3a22');
    limb(g, [7, 13, z * 8], [10, 15, z * 9], 1, 0.3, '#5a3a22');
  }
  eyePair(g, [5.4, 18, 0], 1.8, '#9eff3a', 0.9);
  box(g, 0.8, 1, 3, '#2a1a10', [5.6, 14.6, 0]);
  halo(g, 10, '#9eff3a', 0.4, 0.3);
}
