/** Creature models: mounts, beasts, brutes, birds, dragons, serpents, bugs, blobs, crabs. Feet at (0,0), facing right. */
import { ball, curve, flat, glow, limb, paint, polyPath, rgba, shade } from '../paint';
import { BONE, human, type H, type K } from './kit';

// ------------------------------------------------------------------ quadruped core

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
  head: 'horse' | 'wolf' | 'fox' | 'bear' | 'elnuk' | 'basilisk' | 'poro' | 'drake' | 'chimera' | 'scarab' | 'fish' | 'cat';
  eyes?: string;
  spikes?: string;
  glow?: string;
  ghost?: boolean;
}

/** Returns the saddle point (x, y) for riders. */
function quad(k: K, q: Quad): [number, number] {
  const { ctx } = k;
  const L = q.len ?? 22;
  const hgt = q.h ?? 17;
  const bw = q.legW ?? 3;
  const legLen = q.legLen ?? hgt - 4;
  const body = q.body;
  const dk = shade(body, -0.3);
  const bx0 = -L / 2;
  const bx1 = L / 2;
  const by = -hgt;
  const ghostAlpha = q.ghost ? 0.75 : 1;
  ctx.save();
  ctx.globalAlpha = ghostAlpha;
  if (q.glow) glow(ctx, 0, by, L * 0.9, q.glow, 0.35);
  // Tail(s).
  const tails = q.tails ?? 1;
  for (let i = 0; i < tails; i++) {
    const spread = (i - (tails - 1) / 2) * 3;
    if (q.head === 'fox') curve(ctx, [bx0 + 1, by, bx0 - 6, by - 4 + spread, bx0 - 9, by - 12 + spread * 1.4, bx0 - 5, by - 16 + spread], q.tail ?? body, 4.2);
    else if (q.head === 'drake' || q.head === 'basilisk' || q.head === 'scarab') curve(ctx, [bx0 + 2, by + 1, bx0 - 6, by + 3, bx0 - 12, by + 8], body, 3.6);
    else if (q.head !== 'poro' && q.head !== 'fish') curve(ctx, [bx0 + 1, by - 1, bx0 - 4, by + 2, bx0 - 6, by + 9], q.tail ?? dk, q.head === 'horse' ? 2.6 : 2.2);
  }
  // Far legs.
  const legs = q.head === 'scarab' ? 3 : 2;
  for (let i = 0; i < legs; i++) {
    const lx = legs === 3 ? bx0 + 3 + i * (L - 6) / 2 : i ? bx1 - 4 : bx0 + 4;
    if (q.head === 'scarab') limb(ctx, [lx - 2, by + 2, lx - 5, by + 7, lx - 3, -1], shade(dk, -0.2), 1.6);
    else limb(ctx, [lx - 2, by + 3, lx - 2.5, by + legLen * 0.55 + 3, lx - 1, -1.2], shade(dk, -0.15), bw);
  }
  // Body.
  if (q.head === 'scarab') {
    ctx.beginPath();
    ctx.ellipse(0, by, L * 0.55, hgt * 0.42, 0, Math.PI, 0);
    ctx.closePath();
    paint(ctx, body, bx0, by - hgt * 0.4, bx1, by, 1);
    limb(ctx, [0, by - hgt * 0.42, 0, by], shade(body, -0.4), 0.8, false);
    ball(ctx, bx1 + 1, by - 1, 4, 3.4, dk, 0.9);
    curve(ctx, [bx1 + 3, by - 3, bx1 + 7, by - 8, bx1 + 6, by - 11], k.st.metal, 1.6);
  } else if (q.head === 'poro') {
    ball(ctx, 0, by + 2, L * 0.5, hgt * 0.6, body, 1);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, by, L * 0.52, hgt * 0.3, -0.03, 0, Math.PI * 2);
    paint(ctx, body, bx0, by - hgt * 0.3, bx1, by + hgt * 0.3, 1);
    if (q.belly) {
      ctx.beginPath();
      ctx.ellipse(1, by + hgt * 0.15, L * 0.38, hgt * 0.13, 0, 0, Math.PI);
      ctx.fillStyle = rgba(q.belly, 0.8);
      ctx.fill();
    }
  }
  if (q.spikes) for (let i = 0; i < 4; i++) flat(ctx, [bx0 + 3 + i * 4, by - hgt * 0.26, bx0 + 4.5 + i * 4, by - hgt * 0.26 - 4, bx0 + 6 + i * 4, by - hgt * 0.26 + 0.5], q.spikes, 0.6);
  if (q.barding) {
    ctx.beginPath();
    ctx.moveTo(bx0 + 2, by - 4);
    ctx.lineTo(bx1 - 3, by - 4);
    ctx.lineTo(bx1 - 2, by + 6);
    ctx.lineTo(bx0 + 3, by + 7);
    ctx.closePath();
    paint(ctx, k.team, bx0, by - 4, bx1, by + 7, 0.9);
    ctx.strokeStyle = k.st.accent;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(bx1 - 2.2, by + 5.4);
    ctx.lineTo(bx0 + 3, by + 6.2);
    ctx.stroke();
  }
  // Near legs.
  const legCol = q.head === 'poro' ? shade(body, -0.1) : body;
  for (let i = 0; i < legs; i++) {
    const lx = legs === 3 ? bx0 + 4 + i * (L - 6) / 2 : i ? bx1 - 3 : bx0 + 5;
    if (q.head === 'scarab') limb(ctx, [lx, by + 2, lx + 3, by + 7, lx + 1, 0], dk, 1.8);
    else if (q.head === 'poro') ball(ctx, lx, -1.5, 2.4, 1.8, legCol, 0.7);
    else {
      limb(ctx, [lx, by + 3, lx + (i ? 0.5 : -0.5), by + legLen * 0.55 + 3, lx + 1, -1.2], legCol, bw + 0.4);
      ball(ctx, lx + 1.6, -1, bw * 0.62, 1.2, q.hoof ?? shade(body, -0.5), 0.6);
    }
  }
  // Neck + head.
  const nx = bx1 - 2;
  const ny = by - 2;
  const nk = q.neck ?? 9;
  const e = q.eyes;
  switch (q.head) {
    case 'horse':
    case 'elnuk': {
      limb(ctx, [nx - 2, ny + 2, nx + 3, ny - nk], body, 6);
      if (q.mane) curve(ctx, [nx - 3, ny - 1, nx - 1, ny - nk + 1, nx + 2, ny - nk - 1], q.mane, 2.2, false);
      polyPath(ctx, [nx + 1, ny - nk - 3, nx + 9, ny - nk + 3, nx + 9, ny - nk + 6, nx + 3, ny - nk + 4, nx, ny - nk + 1]);
      paint(ctx, body, nx, ny - nk - 3, nx + 9, ny - nk + 6, 0.9);
      if (q.barding) {
        polyPath(ctx, [nx + 1, ny - nk - 3, nx + 7, ny - nk + 1, nx + 2, ny - nk + 3]);
        paint(ctx, k.st.metal, nx, ny - nk - 3, nx + 7, ny - nk + 3, 0.6);
      }
      flat(ctx, [nx + 1, ny - nk - 2.5, nx + 2, ny - nk - 6, nx + 3, ny - nk - 2], shade(body, -0.2), 0.6);
      if (q.head === 'elnuk') {
        curve(ctx, [nx + 2, ny - nk - 2, nx - 1, ny - nk - 7, nx + 4, ny - nk - 10], BONE, 1.8);
        curve(ctx, [nx + 4, ny - nk - 1, nx + 6, ny - nk - 6, nx + 9, ny - nk - 8], shade(BONE, -0.15), 1.6);
      }
      ctx.fillStyle = e ?? '#111';
      ctx.beginPath();
      ctx.arc(nx + 4.5, ny - nk, e ? 1 : 0.7, 0, Math.PI * 2);
      ctx.fill();
      if (e) glow(ctx, nx + 4.5, ny - nk, 3, e, 0.9);
      break;
    }
    case 'wolf':
    case 'fox':
    case 'cat': {
      ball(ctx, nx + 4, ny - 3, 5, 4.4, body, 0.9);
      polyPath(ctx, [nx + 6, ny - 5, nx + 12, ny - 2.5, nx + 11.5, ny - 0.5, nx + 6, ny + 0.5]);
      paint(ctx, q.belly && q.head === 'fox' ? q.belly : body, nx + 6, ny - 5, nx + 12, ny + 1, 0.8);
      ball(ctx, nx + 12, ny - 2, 0.9, 0.9, '#141010', 0);
      flat(ctx, [nx + 1.5, ny - 6, nx + 2.5, ny - 11.5, nx + 5, ny - 6.5], shade(body, -0.15), 0.7);
      flat(ctx, [nx + 4, ny - 6.5, nx + 6, ny - 11, nx + 7, ny - 5.5], body, 0.7);
      if (q.mane) curve(ctx, [nx - 2, ny - 3, nx + 1, ny - 7, nx + 1, ny + 2], q.mane, 3.2, false);
      ctx.fillStyle = e ?? '#141010';
      ctx.fillRect(nx + 6.4, ny - 4.6, 1.6, 1);
      if (e) glow(ctx, nx + 7.2, ny - 4.1, 3, e, 0.9);
      break;
    }
    case 'bear':
      ball(ctx, nx + 4, ny - 1, 5.6, 5, body, 0.9);
      ball(ctx, nx + 9, ny + 0.5, 2.8, 2.2, shade(body, 0.15), 0.7);
      ball(ctx, nx + 1.5, ny - 5.5, 1.6, 1.6, body, 0.6);
      ctx.fillStyle = e ?? '#141010';
      ctx.fillRect(nx + 6, ny - 3, 1.3, 1.1);
      break;
    case 'drake':
    case 'basilisk': {
      limb(ctx, [nx - 1, ny + 1, nx + 3, ny - 4], body, 5);
      polyPath(ctx, [nx + 1, ny - 8, nx + 13, ny - 5, nx + 13, ny - 2, nx + 7, ny - 1, nx + 1, ny - 2]);
      paint(ctx, body, nx, ny - 8, nx + 13, ny - 1, 0.9);
      limb(ctx, [nx + 8, ny - 2.2, nx + 12.5, ny - 2.6], shade(body, -0.45), 0.6, false);
      curve(ctx, [nx + 2, ny - 7, nx - 1, ny - 11, nx - 4, ny - 11], q.spikes ?? BONE, 1.4);
      ctx.fillStyle = e ?? '#ffcf3a';
      ctx.fillRect(nx + 6, ny - 6.2, 1.8, 1.2);
      if (e) glow(ctx, nx + 6.8, ny - 5.6, 3, e, 0.9);
      break;
    }
    case 'poro':
      ball(ctx, nx + 1, ny - 1, 3.6, 3.2, '#ffd0a8', 0.6);
      ball(ctx, nx + 3, ny - 0.6, 1.2, 1, '#ff8aa0', 0.3);
      ctx.fillStyle = '#141010';
      ctx.beginPath();
      ctx.arc(nx, ny - 3, 1, 0, Math.PI * 2);
      ctx.fill();
      curve(ctx, [nx - 4, ny - 6, nx - 6, ny - 11, nx - 3, ny - 13], '#e8dcc0', 1.4);
      flat(ctx, [nx - 1, ny + 1, nx + 0.5, ny + 3, nx + 1.6, ny + 1], '#ff7a9a');
      break;
    case 'chimera': {
      ball(ctx, nx + 4, ny - 3, 5.4, 4.8, body, 0.9);
      polyPath(ctx, [nx + 6, ny - 5, nx + 12, ny - 2, nx + 7, ny + 1]);
      paint(ctx, body, nx + 6, ny - 5, nx + 12, ny + 1, 0.8);
      if (q.mane) {
        ctx.beginPath();
        ctx.arc(nx + 2.5, ny - 3, 7.5, Math.PI * 0.5, Math.PI * 1.7);
        ctx.lineWidth = 4;
        ctx.strokeStyle = q.mane;
        ctx.stroke();
      }
      curve(ctx, [nx + 2, ny - 7, nx - 2, ny - 13, nx + 3, ny - 16], BONE, 1.6);
      glow(ctx, nx + 7, ny - 4.5, 3, e ?? '#7ae0ff', 0.95);
      break;
    }
    case 'fish': {
      ctx.beginPath();
      ctx.moveTo(nx + 6, by);
      ctx.quadraticCurveTo(nx + 2, by - 6, nx - 6, by - 3);
      ctx.lineTo(nx - 6, by + 4);
      ctx.quadraticCurveTo(nx + 2, by + 5, nx + 6, by);
      paint(ctx, shade(body, 0.1), nx - 6, by - 6, nx + 6, by + 5, 0.9);
      ctx.fillStyle = '#141010';
      ctx.beginPath();
      ctx.arc(nx + 1.5, by - 1.5, 1, 0, Math.PI * 2);
      ctx.fill();
      flat(ctx, [bx0 + 1, by, bx0 - 7, by - 6, bx0 - 5, by, bx0 - 7, by + 6], shade(body, -0.2), 0.8);
      flat(ctx, [-2, by - hgt * 0.28, 2, by - hgt * 0.28 - 6, 5, by - hgt * 0.28], shade(body, -0.25), 0.7);
      break;
    }
    case 'scarab':
      break;
  }
  ctx.restore();
  if (q.head === 'poro') return [0, by - hgt * 0.45];
  return [-1, by - hgt * 0.22];
}

// ------------------------------------------------------------------ riders and beasts

export type MountKind = 'horse' | 'warhorse' | 'spectral' | 'elnuk' | 'basilisk' | 'poro' | 'scarab' | 'fish' | 'drakehound' | 'wolf';

const MOUNTS: Record<MountKind, (k: K) => Quad> = {
  horse: () => ({ head: 'horse', body: '#7a5236', mane: '#2a1a10', belly: '#9a7050', len: 24, h: 17 }),
  warhorse: () => ({ head: 'horse', body: '#e6e2da', mane: '#c8c0b0', len: 25, h: 18, barding: true, legW: 3.4 }),
  spectral: () => ({ head: 'horse', body: '#3a5a50', mane: '#3ddc97', len: 24, h: 17, eyes: '#3ddc97', glow: '#3ddc97', ghost: true }),
  elnuk: () => ({ head: 'elnuk', body: '#d8d0c2', mane: '#efe9de', len: 26, h: 18, legW: 3.8 }),
  basilisk: () => ({ head: 'basilisk', body: '#5a6a3a', belly: '#b8a870', len: 28, h: 13, legW: 3.8, legLen: 9, spikes: '#8a1c1c', eyes: '#ffcf3a' }),
  poro: () => ({ head: 'poro', body: '#f2f0ec', len: 16, h: 11 }),
  scarab: () => ({ head: 'scarab', body: '#2a7ea8', len: 22, h: 12 }),
  fish: () => ({ head: 'fish', body: '#3a8aa0', belly: '#a8d8d0', len: 26, h: 12, legLen: 0 }),
  drakehound: () => ({ head: 'drake', body: '#6a7a8a', belly: '#c8d0d8', len: 22, h: 13, legW: 3.2, spikes: '#cfe6f3' }),
  wolf: () => ({ head: 'wolf', body: '#5a5a62', len: 20, h: 13 }),
};

export function rider(k: K, mount: MountKind, o: H, scale = 1): void {
  const { ctx } = k;
  ctx.save();
  ctx.scale(scale, scale);
  if (mount === 'fish') ctx.translate(0, -4);
  const q = MOUNTS[mount](k);
  const [sx, sy] = quad(k, q);
  if (mount !== 'poro' && mount !== 'scarab') {
    polyPath(ctx, [sx - 4, sy - 1, sx + 3, sy - 1, sx + 4, sy + 4, sx - 5, sy + 4]);
    paint(ctx, mount === 'warhorse' ? k.team : k.st.leather, sx - 5, sy - 1, sx + 4, sy + 4, 0.7);
  }
  ctx.save();
  ctx.translate(sx, sy + 16);
  human(k, { ...o, seated: true });
  ctx.restore();
  ctx.restore();
}

export type BeastKind = 'wolf' | 'murkwolf' | 'drake' | 'fox' | 'bear' | 'chimera' | 'basilisk' | 'mutant' | 'frostdrake';

export function beast(k: K, kind: BeastKind, color?: string): void {
  const m: Record<BeastKind, Quad> = {
    wolf: { head: 'wolf', body: color ?? '#6a6a72', belly: '#b8b8c0', len: 22, h: 14, mane: shade(color ?? '#6a6a72', 0.2) },
    murkwolf: { head: 'wolf', body: '#2e2e3a', len: 24, h: 15, eyes: '#7ae0ff', mane: '#1a1a24', spikes: '#3a3a4a' },
    drake: { head: 'drake', body: color ?? '#7a8a98', belly: '#d0d8e0', len: 24, h: 14, legW: 3.4, spikes: '#cfe6f3', eyes: color ? '#ff6a3a' : undefined },
    fox: { head: 'fox', body: color ?? '#f2f0ea', belly: '#fff', tail: '#ffffff', tails: 3, len: 20, h: 13, eyes: '#7ae0ff', glow: '#9fe0ff' },
    bear: { head: 'bear', body: color ?? '#6a4a32', len: 26, h: 17, legW: 4.4 },
    chimera: { head: 'chimera', body: color ?? '#c88a3a', mane: '#6a2a8a', len: 26, h: 17, legW: 4, tail: '#6a2a8a', eyes: '#7ae0ff', glow: '#b06aff' },
    basilisk: { head: 'basilisk', body: '#5a6a3a', belly: '#b8a870', len: 28, h: 13, legW: 3.8, legLen: 9, spikes: '#8a1c1c', eyes: '#ffcf3a' },
    mutant: { head: 'wolf', body: '#5a6a4a', len: 26, h: 17, legW: 4.4, eyes: '#9eff3a', spikes: '#9eff3a', glow: '#9eff3a', mane: '#3a4a2a' },
    frostdrake: { head: 'drake', body: '#8fb8d8', belly: '#e8f4ff', len: 26, h: 15, legW: 3.6, spikes: '#ffffff', eyes: '#8fe0ff' },
  };
  quad(k, m[kind]);
}

// ------------------------------------------------------------------ brutes

export type BruteKind = 'troll' | 'yeti' | 'minotaur' | 'ursine' | 'primal' | 'mutant' | 'ghoul' | 'brawler' | 'krug';

export function brute(k: K, kind: BruteKind): void {
  const { ctx } = k;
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
  ctx.save();
  ctx.scale(p.s, p.s);
  const hunch = kind === 'ghoul' ? 4 : 0;
  // Back arm.
  limb(ctx, [-5, -25, -10, -18, -9, -9], shade(p.skin, -0.3), 5);
  ball(ctx, -9, -8, 2.8, 2.6, shade(p.skin, -0.3), 0.8);
  // Legs.
  limb(ctx, [-3, -14, -4, -7, -4, -1], shade(p.fur ?? p.skin, -0.25), 5);
  limb(ctx, [3, -14, 4, -7, 4.5, -1], p.fur ?? p.skin, 5);
  ball(ctx, -3.5, -1, 3, 1.6, shade(p.skin, -0.4), 0.8);
  ball(ctx, 5.5, -1, 3.2, 1.7, shade(p.skin, -0.3), 0.8);
  // Torso.
  ctx.save();
  ctx.translate(hunch, 0);
  ctx.beginPath();
  ctx.moveTo(-7, -13);
  ctx.quadraticCurveTo(-10, -26, -3, -31);
  ctx.quadraticCurveTo(7, -33, 9, -24);
  ctx.quadraticCurveTo(9, -15, 6, -12);
  ctx.closePath();
  paint(ctx, p.fur ?? p.skin, -10, -33, 9, -12, 1);
  if (p.fur && kind !== 'primal') {
    ctx.beginPath();
    ctx.ellipse(2.5, -20, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(p.skin, 0.85);
    ctx.fill();
  }
  if (kind === 'mutant') {
    for (let i = 0; i < 3; i++) glow(ctx, -4 + i * 3, -26 + i * 4, 3.5, '#9eff3a', 0.8);
    polyPath(ctx, [-8, -27, -5, -33, -3, -28]);
    paint(ctx, '#6c6a5a', -8, -33, -3, -27, 0.7);
  }
  if (kind === 'brawler') {
    polyPath(ctx, [-6, -28, -8, -33, -2, -31]);
    limb(ctx, [-7, -30, -9, -34], '#5e5a4c', 2.4);
    ball(ctx, -9, -34, 1.6, 1.6, '#9eff3a', 0.5);
    limb(ctx, [-6, -15, 7, -15], k.team, 2);
  } else if (kind !== 'krug') {
    limb(ctx, [-8, -16, 7, -15], k.team, 1.8);
  }
  if (kind === 'krug') {
    for (const [x, y, r] of [[-4, -28, 3], [4, -27, 2.4], [0, -20, 2.6]] as const) ball(ctx, x, y, r, r * 0.8, shade(p.skin, -0.12), 0.6);
    glow(ctx, 1, -22, 6, '#ffb03a', 0.45);
  }
  // Head.
  const hx = 7;
  const hy = -31;
  if (kind === 'minotaur') {
    ball(ctx, hx, hy, 4.2, 4, p.skin, 0.9);
    polyPath(ctx, [hx + 2, hy - 1, hx + 8, hy + 1, hx + 7.5, hy + 4, hx + 2, hy + 3]);
    paint(ctx, shade(p.skin, 0.1), hx + 2, hy - 1, hx + 8, hy + 4, 0.8);
    curve(ctx, [hx - 2, hy - 3, hx - 6, hy - 6, hx - 5, hy - 11], BONE, 2);
    curve(ctx, [hx + 1, hy - 3, hx + 4, hy - 8, hx + 2, hy - 12], shade(BONE, 0.1), 2);
    limb(ctx, [hx + 6.5, hy + 2, hx + 7.5, hy + 3.5], '#c8a84a', 0.8, false);
  } else if (kind === 'ursine') {
    ball(ctx, hx, hy, 4.4, 4, p.fur ?? p.skin, 0.9);
    ball(ctx, hx + 4.5, hy + 1, 2.6, 2, shade(p.skin, 0.2), 0.7);
    ball(ctx, hx - 2, hy - 4, 1.6, 1.6, p.fur ?? p.skin, 0.6);
    curve(ctx, [hx - 3, hy - 2, hx - 7, hy - 3, hx - 9, hy + 2], '#8fe0ff', 1, false);
  } else if (kind === 'primal') {
    ball(ctx, hx, hy - 1, 5.6, 5.2, p.skin, 0.9);
    polyPath(ctx, [hx - 3, hy - 3, hx - 12, hy - 9, hx - 2, hy - 6]);
    paint(ctx, p.skin, hx - 12, hy - 9, hx, hy - 3, 0.8);
    curve(ctx, [hx - 5, hy - 2, hx - 2, hy - 10, hx + 4, hy - 8], p.fur ?? '#fff', 3, false);
  } else if (kind === 'krug') {
    ball(ctx, hx - 1, hy + 1, 4, 3.6, shade(p.skin, 0.05), 0.9);
    ctx.fillStyle = '#2a1a0a';
    ctx.fillRect(hx + 0.5, hy + 1, 3, 1.4);
  } else {
    ball(ctx, hx, hy + (kind === 'ghoul' ? 3 : 0), 4, 3.8, kind === 'yeti' || kind === 'troll' ? p.fur ?? p.skin : p.skin, 0.9);
    if (kind === 'troll' || kind === 'yeti') {
      flat(ctx, [hx + 2, hy + 1.5, hx + 3, hy - 1.5, hx + 3.6, hy + 1.6], '#fff', 0.5);
      curve(ctx, [hx - 3, hy - 2, hx - 6, hy - 4, hx - 6, hy - 9], '#e8dcc0', 1.4);
    }
    if (kind === 'mutant' || kind === 'ghoul' || kind === 'brawler') {
      ctx.fillStyle = '#1a1010';
      ctx.fillRect(hx + 1, hy + (kind === 'ghoul' ? 5 : 2), 3, 1.2);
    }
    if (kind === 'brawler') {
      ctx.beginPath();
      ctx.moveTo(hx - 3, hy - 3);
      for (let i = 0; i < 4; i++) ctx.lineTo(hx - 3 + i * 1.6, hy - 7 - (i % 2));
      ctx.lineTo(hx + 2.5, hy - 3);
      ctx.closePath();
      paint(ctx, '#9eff3a', hx - 3, hy - 8, hx + 3, hy - 3, 0.6);
    }
  }
  const eyeY = kind === 'ghoul' ? hy + 2.5 : hy - 0.8;
  ctx.fillStyle = p.eyes ?? '#1a1010';
  ctx.fillRect(hx + 1.8, eyeY, 1.4, 1);
  if (p.eyes) glow(ctx, hx + 2.5, eyeY + 0.5, 2.6, p.eyes, 0.95);
  ctx.restore();
  // Front arm.
  const fx = 11 + hunch;
  limb(ctx, [5 + hunch, -26, 10 + hunch, -20, fx, -11], p.fur ?? p.skin, 5.2);
  if (kind === 'brawler') {
    ball(ctx, fx + 1, -10, 4.4, 4, '#6c6a5a', 0.9);
    glow(ctx, fx + 1, -10, 6, '#9eff3a', 0.6);
  } else if (kind === 'ghoul') {
    for (const d of [-1.5, 0, 1.5]) limb(ctx, [fx, -11, fx + 3.5, -8 + d], '#e8e0c8', 0.7);
  } else ball(ctx, fx, -10.5, 3, 2.8, shade(p.skin, -0.05), 0.8);
  if (p.club) {
    limb(ctx, [fx, -10, fx + 5, -28], shade(p.club, -0.1), 3.2);
    ball(ctx, fx + 5.4, -29, 3.4, 4.6, p.club, 0.8);
  }
  if (kind === 'minotaur') {
    limb(ctx, [fx - 1, -6, fx + 3, -30], '#5a4032', 1.6);
    ctx.beginPath();
    ctx.moveTo(fx + 3, -28);
    ctx.quadraticCurveTo(fx + 13, -32, fx + 11, -20);
    ctx.lineTo(fx + 2.4, -23);
    ctx.closePath();
    paint(ctx, '#8a8a90', fx + 2, -32, fx + 13, -20, 0.8);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ birds & winged

export function bird(k: K, color: string, accent: string, size = 1, rider?: H): void {
  const { ctx } = k;
  ctx.save();
  ctx.scale(size, size);
  const y = -16;
  // Far wing.
  polyPath(ctx, [-2, y - 2, -12, y - 18, -20, y - 22, -14, y - 10, -18, y - 8, -6, y + 1]);
  paint(ctx, shade(color, -0.3), -20, y - 22, 0, y, 0.8);
  // Tail.
  flat(ctx, [-8, y + 1, -18, y + 5, -16, y - 1, -18, y - 3, -8, y - 3], shade(color, -0.15), 0.8);
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, y, 10, 5.2, -0.15, 0, Math.PI * 2);
  paint(ctx, color, -10, y - 5, 10, y + 5, 1);
  ctx.beginPath();
  ctx.ellipse(2, y + 2, 6.5, 2.6, -0.15, 0, Math.PI);
  ctx.fillStyle = rgba(shade(color, 0.45), 0.9);
  ctx.fill();
  // Talons.
  limb(ctx, [0, y + 4, 1, y + 9], '#d9b44a', 1);
  limb(ctx, [3, y + 4, 4, y + 9], '#d9b44a', 1);
  // Head.
  ball(ctx, 10, y - 5, 4, 3.6, color, 0.9);
  flat(ctx, [12.5, y - 6.5, 18, y - 4, 13, y - 2.5], accent, 0.7);
  ctx.fillStyle = '#141010';
  ctx.beginPath();
  ctx.arc(11.5, y - 6, 0.9, 0, Math.PI * 2);
  ctx.fill();
  flat(ctx, [8, y - 8, 4, y - 12, 9.5, y - 8.6], shade(color, 0.2), 0.6);
  if (rider) {
    ctx.save();
    ctx.translate(-1, y + 12);
    human(k, { ...rider, seated: true, s: 0.8 });
    ctx.restore();
  }
  // Near wing.
  polyPath(ctx, [1, y - 3, -4, y - 20, 2, y - 30, 6, y - 24, 4, y - 14, 8, y - 6]);
  paint(ctx, color, -4, y - 30, 8, y - 3, 0.9);
  for (let i = 0; i < 3; i++) limb(ctx, [2, y - 5 - i * 4, -2 + i, y - 18 - i * 4], shade(color, -0.2), 0.6, false);
  ctx.restore();
}

export function dragon(k: K, kind: 'frost' | 'elemental' | 'spirit' | 'void', color: string, size = 1): void {
  const { ctx } = k;
  ctx.save();
  ctx.scale(size, size);
  const y = -18;
  if (kind === 'spirit') {
    glow(ctx, 0, y - 4, 26, color, 0.35);
    const pts: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(-22 + t * 34, y + Math.sin(t * Math.PI * 2.2) * 7 - t * 6);
    }
    curve(ctx, pts, shade(color, -0.15), 7.5);
    curve(ctx, pts, color, 4.2, false);
    for (let i = 1; i < 10; i += 2) {
      flat(ctx, [pts[i * 2] - 1.5, pts[i * 2 + 1] - 3.5, pts[i * 2] + 1, pts[i * 2 + 1] - 8, pts[i * 2] + 2, pts[i * 2 + 1] - 3], '#f2fbff', 0.5);
    }
    const hx = pts[20];
    const hy = pts[21];
    ball(ctx, hx + 2, hy - 1, 5, 4, color, 0.9);
    polyPath(ctx, [hx + 4, hy - 3, hx + 12, hy, hx + 5, hy + 2.5]);
    paint(ctx, color, hx + 4, hy - 3, hx + 12, hy + 2.5, 0.8);
    curve(ctx, [hx, hy - 3, hx - 4, hy - 9, hx - 1, hy - 13], '#f2e6c0', 1.6);
    curve(ctx, [hx + 6, hy + 1, hx + 12, hy + 5, hx + 16, hy + 3], '#f2fbff', 0.8, false);
    glow(ctx, hx + 4, hy - 1.5, 3, '#ffffff', 1);
    ctx.restore();
    return;
  }
  const dk = shade(color, -0.3);
  // Far wing.
  polyPath(ctx, [-2, y - 3, -6, y - 22, -20, y - 28, -16, y - 16, -22, y - 12, -10, y - 6]);
  paint(ctx, shade(dk, -0.1), -22, y - 28, 0, y, 0.8);
  // Tail.
  curve(ctx, [-8, y + 2, -16, y + 4, -24, y + 2, -28, y - 3], color, 4);
  flat(ctx, [-28, y - 3, -32, y - 7, -30, y - 1], dk, 0.6);
  // Legs.
  limb(ctx, [-5, y + 3, -6, y + 10, -4, -1], dk, 3.4);
  limb(ctx, [5, y + 3, 6, y + 10, 7, -1], dk, 3.4);
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, y, 12, 7, -0.1, 0, Math.PI * 2);
  paint(ctx, color, -12, y - 7, 12, y + 7, 1);
  ctx.beginPath();
  ctx.ellipse(2, y + 3.5, 8, 3, -0.1, 0, Math.PI);
  ctx.fillStyle = rgba(shade(color, 0.4), 0.8);
  ctx.fill();
  limb(ctx, [-3, y + 3, -2, y + 10, 0, -1], color, 3.8);
  limb(ctx, [7, y + 3, 9, y + 10, 10, -1], color, 3.8);
  // Neck & head.
  curve(ctx, [9, y - 2, 14, y - 9, 16, y - 15], color, 5.5);
  polyPath(ctx, [13, y - 19, 26, y - 16, 26, y - 13, 19, y - 12, 13, y - 13]);
  paint(ctx, color, 13, y - 19, 26, y - 12, 0.9);
  curve(ctx, [14, y - 18, 10, y - 23, 7, y - 24], kind === 'frost' ? '#ffffff' : BONE, 1.6);
  glow(ctx, 19, y - 16.5, 3.4, kind === 'void' ? '#c44aff' : kind === 'frost' ? '#8fe0ff' : '#ffb03a', 1);
  if (kind === 'elemental') glow(ctx, 27, y - 14, 7, '#ff7a2a', 0.7);
  if (kind === 'frost') for (let i = 0; i < 4; i++) flat(ctx, [-8 + i * 4, y - 6, -6 + i * 4, y - 11, -4 + i * 4, y - 6], '#e8f4ff', 0.5);
  // Near wing.
  polyPath(ctx, [0, y - 4, 4, y - 26, 16, y - 34, 12, y - 22, 18, y - 20, 6, y - 6]);
  paint(ctx, kind === 'void' ? '#4a2a6a' : shade(color, 0.05), 0, y - 34, 18, y - 4, 0.9);
  limb(ctx, [0, y - 4, 4, y - 26, 16, y - 34], dk, 1, false);
  ctx.restore();
}

// ------------------------------------------------------------------ serpents

export function serpent(k: K, kind: 'sea' | 'chem' | 'baron', size = 1): void {
  const { ctx } = k;
  const col = kind === 'sea' ? '#2a7a8a' : kind === 'chem' ? '#4a5a3a' : '#5a2a7a';
  const belly = kind === 'sea' ? '#a8d8c0' : kind === 'chem' ? '#9eff3a' : '#c88aff';
  ctx.save();
  ctx.scale(size, size);
  if (kind !== 'baron') {
    ctx.beginPath();
    ctx.ellipse(0, -1, 22, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = kind === 'sea' ? 'rgba(160,220,230,0.45)' : 'rgba(158,255,58,0.35)';
    ctx.fill();
  }
  // Back coil.
  ctx.beginPath();
  ctx.ellipse(-12, -3, 8, 6, 0, Math.PI, 0);
  ctx.lineWidth = 6;
  ctx.strokeStyle = shade(col, -0.3);
  ctx.stroke();
  // Body column.
  const pts = [-4, -1, -6, -14, 0, -26, 8, -32, 14, -30];
  curve(ctx, pts, shade(col, -0.1), kind === 'baron' ? 12 : 10);
  curve(ctx, [-3, -2, -4.5, -14, 1, -24], belly, 3.5, false);
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const x = -6 + t * 14;
    const yy = -10 - t * 20;
    flat(ctx, [x - 4, yy, x - 8, yy - 6, x - 2, yy - 3], kind === 'baron' ? '#c88aff' : shade(col, 0.3), 0.6);
  }
  // Head.
  polyPath(ctx, [8, -38, 22, -34, 24, -30, 16, -26, 8, -28]);
  paint(ctx, col, 8, -38, 24, -26, 1);
  limb(ctx, [14, -29.5, 23, -31], '#1a0a10', 0.7, false);
  glow(ctx, 15, -34, 3.4, kind === 'baron' ? '#c88aff' : kind === 'chem' ? '#9eff3a' : '#ffe86a', 1);
  if (kind === 'baron') {
    for (let i = 0; i < 3; i++) curve(ctx, [10 - i * 2, -37 + i, 4 - i * 3, -44 + i * 2, -4 - i * 2, -44 + i * 3], '#3a1a4a', 2.2);
    glow(ctx, 2, -20, 18, '#a04aff', 0.3);
  } else {
    flat(ctx, [10, -37, 6, -44, 13, -37.5], shade(col, 0.3), 0.6);
  }
  // Front coil.
  ctx.beginPath();
  ctx.ellipse(10, -2, 9, 5, 0, Math.PI, 0);
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = 'rgba(18,12,8,0.82)';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = col;
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ void bugs

export type BugKind = 'voidling' | 'grub' | 'burrower' | 'hunter' | 'herald' | 'queen' | 'riftherald';

export function bug(k: K, kind: BugKind): void {
  const { ctx } = k;
  const base = kind === 'riftherald' ? '#5a3a8a' : '#3d2a5e';
  const plate = kind === 'riftherald' ? '#a07ad8' : '#7a5aa8';
  const g = '#c44aff';
  const sz = { voidling: 0.7, grub: 0.75, burrower: 1, hunter: 1, herald: 1.1, queen: 1.45, riftherald: 1.4 }[kind];
  ctx.save();
  ctx.scale(sz, sz);
  if (kind === 'herald') {
    // Winged void flyer.
    polyPath(ctx, [-2, -20, -14, -34, -22, -30, -12, -22]);
    paint(ctx, '#5a3a8a', -22, -34, -2, -20, 0.8);
    ctx.beginPath();
    ctx.ellipse(0, -18, 9, 6, 0.2, 0, Math.PI * 2);
    paint(ctx, base, -9, -24, 9, -12, 1);
    ball(ctx, 8, -22, 4.4, 4, plate, 0.9);
    glow(ctx, 10, -22, 4, g, 1);
    for (let i = 0; i < 3; i++) curve(ctx, [-3 + i * 3, -13, -4 + i * 3, -6, -2 + i * 3, -3], shade(base, 0.1), 1.2);
    polyPath(ctx, [0, -20, 4, -38, 14, -40, 8, -26]);
    paint(ctx, '#6a4a9a', 0, -40, 14, -20, 0.8);
    glow(ctx, 0, -18, 14, g, 0.3);
    ctx.restore();
    return;
  }
  // Legs (far).
  const L = kind === 'grub' ? 0 : 3;
  for (let i = 0; i < L; i++) limb(ctx, [-6 + i * 6, -7, -9 + i * 6, -3, -10 + i * 6, -0.5], shade(base, -0.3), 1.3);
  // Body segments.
  if (kind === 'grub') {
    for (let i = 0; i < 4; i++) ball(ctx, -9 + i * 5, -4 - (i === 3 ? 2 : 0), 4.2 - i * 0.2, 4 - i * 0.3, i % 2 ? base : shade(base, 0.08), 0.9);
    ball(ctx, 8, -7, 4, 4, plate, 0.9);
    flat(ctx, [10, -5, 14, -3, 10, -2], '#e8e0f0', 0.6);
    glow(ctx, 9, -8, 3, g, 1);
  } else {
    ctx.beginPath();
    ctx.ellipse(-6, -9, 9, 6, -0.2, 0, Math.PI * 2);
    paint(ctx, base, -15, -15, 3, -3, 1);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(-10 + i * 4, -12 + i * 0.5, 3, 4, -0.3, Math.PI, 0);
      ctx.strokeStyle = rgba(plate, 0.9);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(4, -12, 6, 5, -0.4, 0, Math.PI * 2);
    paint(ctx, plate, -2, -17, 10, -7, 1);
    if (kind === 'riftherald') {
      ball(ctx, 0, -14, 4, 4, '#2a1a3a', 0.6);
      glow(ctx, 0, -14, 6, '#c88aff', 0.9);
      ball(ctx, 0, -14, 1.8, 1.8, '#ffffff', 0);
    }
    // Head with mandibles.
    ball(ctx, 11, -14, 4.2, 3.8, shade(plate, -0.1), 0.9);
    curve(ctx, [13, -12, 18, -11, 17, -8], '#e8e0f0', 1.2);
    curve(ctx, [13, -16, 18, -18, 19, -14], '#e8e0f0', 1.2);
    glow(ctx, 12.5, -15, 3, g, 1);
    if (kind === 'hunter' || kind === 'queen' || kind === 'voidling') {
      // Scythe forelimbs.
      limb(ctx, [6, -12, 12, -22, 20, -20], shade(plate, 0.1), 2);
      flat(ctx, [20, -20, 23, -13, 18, -19], '#e8e0f0', 0.6);
    }
    if (kind === 'queen') {
      for (let i = 0; i < 4; i++) flat(ctx, [-2 + i * 3.5, -16, i * 3.5, -26 - (i % 2) * 4, 2 + i * 3.5, -16], plate, 0.7);
      glow(ctx, -6, -9, 12, g, 0.35);
    }
    if (kind === 'burrower') {
      ctx.beginPath();
      ctx.ellipse(-2, -1, 16, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(90,70,50,0.8)';
      ctx.fill();
      for (let i = 0; i < 5; i++) ball(ctx, -14 + i * 7, -1.5 - (i % 2), 2, 1.4, '#8a7050', 0.5);
    }
  }
  for (let i = 0; i < L; i++) limb(ctx, [-4 + i * 6, -6, -2 + i * 6, -3, -1 + i * 6, -0.5], shade(base, 0.05), 1.5);
  ctx.restore();
}

// ------------------------------------------------------------------ blobs, crabs, spirits

export function blob(k: K, kind: 'gromp' | 'spawn' | 'feaster'): void {
  const { ctx } = k;
  if (kind === 'gromp') {
    limb(ctx, [-8, -6, -12, -2, -10, -0.5], '#4a7a3a', 3.4);
    ball(ctx, 0, -10, 13, 10, '#5a8a3a', 1);
    for (const [x, y] of [[-6, -14], [-2, -17], [-9, -8], [3, -13]]) ball(ctx, x, y, 1.8, 1.4, '#c8a84a', 0.4);
    ball(ctx, 6, -19, 4, 3.8, '#6a9a4a', 0.9);
    ball(ctx, 7, -19.5, 2, 2, '#ffe86a', 0.6);
    ctx.fillStyle = '#141010';
    ctx.fillRect(7.4, -20.5, 0.9, 2);
    curve(ctx, [3, -9, 9, -8, 13, -10], '#2a3a1a', 0.9, false);
    limb(ctx, [8, -4, 12, -2, 14, -0.5], '#5a8a3a', 3);
    return;
  }
  if (kind === 'spawn') {
    glow(ctx, 0, -12, 20, '#c44aff', 0.3);
    ball(ctx, 0, -12, 13, 11, '#3d2a5e', 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      curve(ctx, [Math.cos(a) * 9, -12 + Math.sin(a) * 8, Math.cos(a) * 15, -10 + Math.sin(a) * 12, Math.cos(a + 0.4) * 17, -4 + Math.sin(a) * 10], '#5a3a8a', 1.8);
    }
    for (const [x, y, r] of [[3, -15, 3], [-4, -10, 2], [6, -8, 1.6], [-2, -18, 1.4]]) {
      ball(ctx, x, y, r, r, '#f2e6ff', 0.6);
      ball(ctx, x + r * 0.2, y, r * 0.45, r * 0.45, '#c44aff', 0);
    }
    return;
  }
  // Vile feaster: carrion bat-thing.
  polyPath(ctx, [-2, -22, -16, -34, -24, -28, -18, -22, -22, -16, -8, -16]);
  paint(ctx, '#1e2a26', -24, -34, 0, -16, 0.9);
  ball(ctx, 0, -20, 8, 6, '#3a4a42', 1);
  ball(ctx, 7, -22, 4, 3.6, '#a8d8c0', 0.9);
  ctx.fillStyle = '#141010';
  ctx.fillRect(8, -21, 3.6, 1.6);
  glow(ctx, 9, -23.5, 2.6, '#3ddc97', 1);
  for (let i = 0; i < 3; i++) curve(ctx, [-2 + i * 3, -15, -3 + i * 3, -9, -1 + i * 3, -5], '#2a3a32', 1);
  polyPath(ctx, [0, -22, 6, -40, 18, -38, 10, -24]);
  paint(ctx, '#2a3a34', 0, -40, 18, -22, 0.9);
  glow(ctx, 0, -20, 14, '#3ddc97', 0.25);
}

export function crab(k: K, kind: 'scuttle' | 'brackern'): void {
  const { ctx } = k;
  if (kind === 'scuttle') {
    for (let i = 0; i < 3; i++) limb(ctx, [-6 + i * 4, -6, -10 + i * 4, -3, -11 + i * 4, -0.5], '#3a6a7a', 1.3);
    ctx.beginPath();
    ctx.ellipse(0, -7, 11, 6.5, 0, Math.PI, 0);
    ctx.quadraticCurveTo(0, -3, -11, -7);
    paint(ctx, '#4a9aa8', -11, -14, 11, -3, 1);
    ctx.beginPath();
    ctx.ellipse(-2, -11, 4, 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220,250,250,0.6)';
    ctx.fill();
    for (const x of [4, 7]) {
      limb(ctx, [x, -11, x + 0.5, -16], '#3a6a7a', 0.9);
      ball(ctx, x + 0.5, -16.5, 1.4, 1.4, '#f2f0e0', 0.5);
    }
    for (let i = 0; i < 3; i++) limb(ctx, [-4 + i * 4, -6, -1 + i * 4, -3, 0 + i * 4, -0.5], '#4a8a9a', 1.4);
    glow(ctx, 0, -9, 10, '#7ae0ff', 0.25);
    return;
  }
  // Brackern: giant crystal scorpion.
  limb(ctx, [-8, -8, -14, -14, -16, -24, -10, -30], '#6a3a8a', 3.4);
  flat(ctx, [-10, -30, -6, -36, -8, -28], '#c88aff', 0.7);
  glow(ctx, -8, -32, 5, '#c88aff', 0.8);
  for (let i = 0; i < 3; i++) limb(ctx, [-6 + i * 5, -7, -10 + i * 5, -3, -11 + i * 5, -0.5], '#4a2a6a', 1.6);
  ctx.beginPath();
  ctx.ellipse(0, -8, 12, 6, 0, 0, Math.PI * 2);
  paint(ctx, '#5a3a7a', -12, -14, 12, -2, 1);
  for (let i = 0; i < 4; i++) {
    flat(ctx, [-8 + i * 5, -12, -6 + i * 5, -19 - (i % 2) * 3, -4 + i * 5, -12], i % 2 ? '#d8a8ff' : '#b07ae8', 0.6);
  }
  limb(ctx, [8, -8, 14, -10, 18, -6], '#5a3a7a', 2.6);
  polyPath(ctx, [17, -9, 23, -11, 22, -5, 18, -4]);
  paint(ctx, '#6a4a8a', 17, -11, 23, -4, 0.8);
  for (let i = 0; i < 3; i++) limb(ctx, [-4 + i * 5, -6, -1 + i * 5, -3, 0 + i * 5, -0.5], '#5a3a7a', 1.7);
}

export function spirit(k: K, kind: 'bandlewood' | 'fae'): void {
  const { ctx } = k;
  if (kind === 'fae') {
    human(k, { s: 0.75, wings: 'butterfly', wingColor: '#ff9ae8', top: '#7a3a9a', robe: '#9a4ab8', head: 'wildhair', hair: '#ffb0f0', skin: '#c8a8e8', ears: 'yordle', bigHead: 1.3, weapon: 'wand', glow: '#ff7ae0', hover: 6, aura: '#ff7ae0' });
    return;
  }
  // Bandlewood spirit: walking tree with glowing face.
  glow(ctx, 0, -24, 26, '#ff7ae0', 0.25);
  limb(ctx, [-4, -14, -8, -6, -12, -1], '#5a3a2a', 4);
  limb(ctx, [4, -14, 7, -6, 10, -1], '#6a4a32', 4.4);
  polyPath(ctx, [-7, -12, -9, -32, -4, -38, 5, -38, 9, -30, 7, -12]);
  paint(ctx, '#6a4a32', -9, -38, 9, -12, 1);
  for (let i = 0; i < 3; i++) curve(ctx, [-5 + i * 4, -14, -4 + i * 4, -24, -6 + i * 4, -34], '#4a3020', 0.8, false);
  glow(ctx, 3, -28, 3, '#ffe86a', 1);
  glow(ctx, -1, -28, 3, '#ffe86a', 1);
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.ellipse(1, -23, 2.4, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [x, y, r, c] of [[-8, -42, 9, '#4aa86a'], [6, -44, 10, '#3a9a8a'], [-1, -50, 9, '#7ac85a'], [10, -36, 6, '#ff9ae8']] as const) ball(ctx, x, y, r, r * 0.85, c, 0.9);
  for (const [x, y] of [[-6, -46], [4, -50], [9, -41], [-2, -40]]) glow(ctx, x, y, 3, '#ff7ae0', 0.9);
  limb(ctx, [6, -30, 12, -24, 14, -16], '#6a4a32', 3.2);
  limb(ctx, [-6, -30, -12, -24, -13, -17], '#5a3a2a', 3);
}
