/** 3D golems, hextech/chemtech machines, ships and colossi. Feet at origin, facing +X. */
import { ball, bone, box, cone, cyl, dome, ghostly, glowBall, group, halo, lathe, limb, shade, slab, torus, type V3 } from './base';
import { human, WOOD, yordle } from './kit';
import type { H, K } from './style';

export type GolemKind = 'petricite' | 'ice' | 'hextech' | 'sun' | 'krug';

export function golem(k: K, kind: GolemKind, size = 1): void {
  const P = {
    petricite: { stone: '#e8e4d8', trim: '#9fb8d0', core: '#9fd8ff', kind: 'matte' as const },
    ice: { stone: '#a8d0e8', trim: '#e8f6ff', core: '#8fe0ff', kind: 'shiny' as const },
    hextech: { stone: '#c9a75a', trim: '#5a4a32', core: '#4ad0ff', kind: 'metal' as const },
    sun: { stone: '#d9a93a', trim: '#2a7ea8', core: '#ffd75a', kind: 'metal' as const },
    krug: { stone: '#8a8070', trim: '#5a5040', core: '#ffb03a', kind: 'matte' as const },
  }[kind];
  const g = group(k.g, [0, 0, 0], undefined, [size, size, size]);
  const S = P.stone;
  const m = P.kind;
  // Legs: stacked blocks.
  for (const z of [-1, 1]) {
    box(g, 6, 7, 5.4, shade(S, -0.12), [0.5, 3.5, z * 4.6], [0, z * 0.08, 0], m);
    box(g, 5, 7, 4.6, shade(S, -0.05), [0, 10, z * 4.4], undefined, m);
  }
  // Torso: wide chest block with a glowing core.
  box(g, 10, 13, 15, S, [0, 21, 0], [0, 0, 0.06], m);
  box(g, 8, 4, 12, shade(S, -0.15), [0, 14, 0], undefined, m);
  box(g, 1, 5, 5, P.trim, [5.1, 22, 0], undefined, m);
  glowBall(g, 2.2, P.core, [5.6, 22, 0]);
  box(g, 1, 3, 13, k.team, [5.05, 16.5, 0]);
  // Shoulders and arms.
  for (const z of [-1, 1]) {
    box(g, 7, 6, 6, shade(S, 0.05), [0, 27, z * 10], [z * 0.15, 0, 0], m);
    box(g, 5, 9, 5, shade(S, -0.08), [1.5, 19, z * 11], [0, 0, -0.15], m);
    box(g, 6.5, 6.5, 6.5, shade(S, -0.15), [3, 11.5, z * 11], [0.2, 0.3, 0], m);
    if (kind === 'ice') cone(g, 1.4, 6, P.trim, [0, 31, z * 10], [z * 0.3, 0, 0], 5, 'shiny');
  }
  // Head.
  box(g, 6, 5, 6, shade(S, 0.08), [2, 31, 0], undefined, m);
  for (const z of [-1, 1]) glowBall(g, 0.8, P.core, [5.2, 31.5, z * 1.4]);
  if (kind === 'sun') {
    torus(g, 6, 0.8, P.stone, [-3, 33, 0], [0, Math.PI / 2, 0], undefined, 'metal');
    glowBall(g, 2.4, '#ffd75a', [-3.5, 33, 0]);
    box(g, 2, 8, 9, P.trim, [1, 35, 0]);
  }
  if (kind === 'petricite') for (const z of [-1, 1]) slab(g, [[0, 0], [-2, 4], [-5, 5], [-3, 1]], 0.5, '#e2c065', [0, 33, z * 3], [z * 0.3, 0, 0], 'metal');
  if (kind === 'hextech') {
    torus(g, 4, 0.5, '#e8c46a', [5.6, 22, 0], [0, Math.PI / 2, 0], undefined, 'metal');
    for (const z of [-1, 1]) cyl(g, 0.8, 0.8, 6, '#5a4a32', [-5, 28, z * 4], undefined, 6, 'metal');
  }
  if (kind === 'krug') for (const [x, y, z] of [[-3, 29, 4], [-4, 22, -5], [2, 27, 7]] as const) ball(g, 2.6, shade(S, -0.2), [x, y, z], undefined, 0);
  if (kind === 'ice' || kind === 'hextech') halo(g, 13, P.core, 0.4, 0.3);
}

export type MechKind = 'mechyordle' | 'sentry' | 'drone' | 'walker' | 'tank' | 'titan' | 'juggernaut' | 'chemtank' | 'turret';

const BRASS = '#c9a75a';
const IRON = '#5a5a5e';

function wheel(k: K, at: V3, r: number, w: number, col = '#3a3430'): void {
  cyl(k.g, r, r, w, col, at, [Math.PI / 2, 0, 0], 10, 'metal');
  cyl(k.g, r * 0.4, r * 0.4, w + 0.4, BRASS, at, [Math.PI / 2, 0, 0], 6, 'metal');
}

export function mech(k: K, kind: MechKind, pilot?: H): void {
  const g = k.g;
  switch (kind) {
    case 'drone': {
      const y = 18;
      lathe(g, [[0.1, -4], [3.5, -2.5], [4.5, 0], [3.5, 2.2], [0.1, 3.4]], BRASS, [0, y, 0], 8, 'metal');
      torus(g, 7, 0.6, IRON, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        cyl(g, 2.6, 2.6, 0.3, '#cfe6f3', [Math.cos(a) * 7, y + 1.2, Math.sin(a) * 7], undefined, 8, 'shiny');
      }
      glowBall(g, 1.6, '#4ad0ff', [3.6, y - 0.4, 0]);
      box(g, 0.6, 2, 3, k.team, [0, y + 3.4, 0]);
      cyl(g, 0.6, 0.6, 5, IRON, [1, y - 5, 0], [0, 0, 0.4], 6, 'metal');
      return;
    }
    case 'sentry':
    case 'turret': {
      // Clockwork sentry: a brass cylinder on stubby legs with a hextech lens.
      for (const z of [-1, 1]) {
        bone(g, [0, 10, z * 3.6], [2, 5, z * 5], 1.6, 1.3, IRON, 'metal');
        bone(g, [2, 5, z * 5], [1, 0.8, z * 5], 1.3, 1.1, IRON, 'metal');
        box(g, 4.4, 1.6, 3, '#3a3a3a', [2, 0.8, z * 5], undefined, 'metal');
      }
      cyl(g, 5.4, 5, 12, BRASS, [0, 16, 0], undefined, 8, 'metal');
      torus(g, 5.4, 0.6, IRON, [0, 13, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
      box(g, 1, 3, 9, k.team, [5, 17, 0]);
      dome(g, 5.4, shade(BRASS, -0.15), [0, 22, 0], undefined, 'metal');
      cyl(g, 1.8, 1.8, 3, IRON, [6, 23, 0], [0, 0, Math.PI / 2], 8, 'metal');
      glowBall(g, 1.3, '#4ad0ff', [7.6, 23, 0]);
      for (const z of [-1, 1]) {
        bone(g, [0, 19, z * 5.4], [4, 14, z * 7], 1.2, 1, IRON, 'metal');
        cyl(g, 0.8, 0.8, 6, IRON, [6.4, 14, z * 7], [0, 0, Math.PI / 2], 6, 'metal');
      }
      return;
    }
    case 'mechyordle':
    case 'walker':
    case 'titan': {
      const big = kind === 'titan';
      const s = big ? 1.35 : kind === 'walker' ? 1.05 : 0.9;
      const w = group(g, [0, 0, 0], undefined, [s, s, s]);
      const kw: K = { ...k, g: w };
      const hull = kind === 'mechyordle' ? '#d98a2e' : big ? '#2a4a7a' : BRASS;
      for (const z of [-1, 1]) {
        bone(w, [-1, 15, z * 5], [3, 8, z * 6], 2.2, 1.8, IRON, 'metal');
        bone(w, [3, 8, z * 6], [0, 1.6, z * 6], 1.8, 1.5, IRON, 'metal');
        box(w, 7, 2.4, 4.6, shade(hull, -0.2), [1, 1.2, z * 6], undefined, 'metal');
      }
      ball(w, 1, hull, [0, 19, 0], [8, 6.5, 8.5], 1, 'metal');
      box(w, 2, 5, 12, k.team, [5.6, 18, 0]);
      cyl(w, 7, 7, 1.2, shade(hull, -0.25), [0, 15, 0], undefined, 10, 'metal');
      for (const z of [-1, 1]) {
        bone(w, [0, 21, z * 8.5], [5, 15, z * 10], 2, 1.6, IRON, 'metal');
        if (z > 0) {
          cyl(w, 2.2, 2.6, 8, IRON, [8.5, 15, z * 10], [0, 0, Math.PI / 2], 8, 'metal');
          glowBall(w, 1.4, big ? '#4ad0ff' : '#ffb03a', [12.8, 15, z * 10]);
        } else box(w, 5, 4, 4, IRON, [6, 14, z * 10], undefined, 'metal');
      }
      if (big) {
        glowBall(w, 3, '#4ad0ff', [6, 22, 0]);
        torus(w, 3.6, 0.7, BRASS, [6.4, 22, 0], [0, Math.PI / 2, 0], undefined, 'metal');
        for (const z of [-1, 1]) cyl(w, 1.2, 1.4, 8, IRON, [-6, 27, z * 4], [0, 0, 0.3], 6, 'metal');
        box(w, 6, 5, 6, shade(hull, 0.1), [2, 28, 0], undefined, 'metal');
        for (const z of [-1, 1]) glowBall(w, 0.8, '#4ad0ff', [5.2, 28.6, z * 1.6]);
      } else {
        // Open cockpit with a pilot.
        torus(w, 6, 1, shade(hull, 0.1), [0, 24.5, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
        const up = group(w, [-0.5, 11, 0]);
        const p: H = { head: 'goggles', weapon: 'none', ...pilot, seated: true };
        if (kind === 'mechyordle') yordle({ ...kw, g: up }, { ...p, s: 0.9 });
        else human({ ...kw, g: up }, { ...p, s: 0.75 });
      }
      return;
    }
    case 'tank':
    case 'chemtank': {
      const chem = kind === 'chemtank';
      const hull = chem ? '#5a5a42' : BRASS;
      box(g, 24, 7, 14, shade(hull, -0.15), [0, 6, 0], undefined, 'metal');
      for (const z of [-1, 1]) {
        box(g, 26, 5, 3.4, '#2a2622', [0, 3, z * 8.2], undefined, 'metal');
        for (let i = 0; i < 4; i++) wheel(k, [-9 + i * 6, 3, z * 8.6], 2.4, 3.6);
      }
      box(g, 12, 6, 11, hull, [-2, 12.5, 0], undefined, 'metal');
      box(g, 1, 4, 11.2, k.team, [4.1, 12.5, 0]);
      cyl(g, 1.4, 1.6, 14, IRON, [10, 13, 0], [0, 0, -Math.PI / 2 + 0.1], 8, 'metal');
      if (chem) {
        for (const z of [-1, 1]) {
          cyl(g, 2.4, 2.4, 9, '#3a4a2a', [-8, 15, z * 3.6], undefined, 8, 'metal');
          glowBall(g, 1.8, '#9eff3a', [-8, 20, z * 3.6]);
        }
        halo(g, 15, '#9eff3a', 0.4, 0.3);
      } else glowBall(g, 1, '#4ad0ff', [17, 13.6, 0]);
      return;
    }
    case 'juggernaut': {
      // Chemtech juggernaut: a hulking armoured brute with tanks and a drill arm.
      const w = group(g, [0, 0, 0], undefined, [1.25, 1.25, 1.25]);
      for (const z of [-1, 1]) {
        bone(w, [0, 14, z * 5], [2, 7, z * 6], 3, 2.6, IRON, 'metal');
        bone(w, [2, 7, z * 6], [1, 1.5, z * 6], 2.6, 2.2, IRON, 'metal');
        box(w, 7, 3, 5.4, '#3a3a32', [2, 1.5, z * 6], undefined, 'metal');
      }
      ball(w, 1, '#5a5a42', [0, 21, 0], [8, 8.5, 9.5], 1, 'metal');
      box(w, 1.6, 6, 12, k.team, [7.4, 19, 0]);
      for (const z of [-1, 1]) {
        cyl(w, 2.4, 2.4, 10, '#3a4a2a', [-7, 25, z * 4], [0, 0, 0.2], 8, 'metal');
        glowBall(w, 1.5, '#9eff3a', [-8, 30.5, z * 4]);
        bone(w, [1, 25, z * 9], [7, 17, z * 11], 2.8, 2.4, IRON, 'metal');
      }
      cone(w, 3, 10, '#8a8a7a', [12, 17, 11], [0, 0, -Math.PI / 2], 6, 'metal');
      box(w, 6, 6, 6, '#3a3a32', [9, 14, -11], undefined, 'metal');
      box(w, 5, 4, 5.4, '#4a4a3a', [3.5, 31, 0], undefined, 'metal');
      for (const z of [-1, 1]) glowBall(w, 0.8, '#9eff3a', [6.2, 31.4, z * 1.5]);
      halo(g, 16, '#9eff3a', 0.4, 0.3);
      return;
    }
  }
}

export type ShipKind = 'balloon' | 'barge' | 'airship' | 'corsair';

function hullShape(k: K, len: number, w: number, h: number, col: string, y: number): void {
  const g = k.g;
  slab(g, [[-len / 2, h], [len / 2 + 4, h + 2], [len / 2, 0], [-len / 2 + 3, -1]], w, col, [0, y, 0]);
  box(g, len, 1, w + 0.4, shade(col, 0.2), [1, y + h + 0.2, 0]);
  for (let i = 0; i < 3; i++) box(g, len * 0.95, 0.5, w + 0.2, shade(col, -0.25), [0.5, y + 1.5 + i * (h / 3.5), 0]);
}

function sail(k: K, at: V3, w: number, h: number, col: string): void {
  limb(k.g, [at[0], at[1], at[2]], [at[0], at[1] + h + 6, at[2]], 0.7, 0.5, WOOD);
  slab(k.g, [[-w * 0.15, 0], [w * 0.15, 0], [w * 0.05, h]], w, col, [at[0] + 0.6, at[1] + 4, at[2]], [0, 0, 0]);
  box(k.g, 0.8, h, w, col, [at[0] + 0.6, at[1] + 4 + h / 2, at[2]]);
}

export function ship(k: K, kind: ShipKind): void {
  const g = k.g;
  if (kind === 'balloon') {
    const y = 26;
    ball(g, 1, k.team, [0, y, 0], [9, 10, 9], 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      limb(g, [Math.cos(a) * 9.2, y, Math.sin(a) * 9.2], [Math.cos(a) * 7, y + 6, Math.sin(a) * 7], 0.3, 0.3, '#f2e6d0');
    }
    dome(g, 9.4, '#f2e6d0', [0, y - 0.5, 0], [1, 0.25, 1], undefined, [Math.PI, 0, 0]);
    for (const z of [-1, 1]) for (const x of [-1, 1]) limb(g, [x * 6, y - 7, z * 6], [x * 3.6, y - 16, z * 3.6], 0.25, 0.25, '#3a2a1a');
    box(g, 9, 5, 9, WOOD, [0, y - 18, 0]);
    torus(g, 5.4, 0.5, '#4ab8a8', [0, y - 15.5, 0], [Math.PI / 2, 0, Math.PI / 4], undefined, 'shiny').scale.set(1, 1, 1);
    const up = group(g, [0, y - 29, 0]);
    yordle({ ...k, g: up }, { head: 'goggles', top: '#d98a2e', weapon: 'grenade', s: 0.85 });
    glowBall(g, 1.6, '#ffb03a', [0, y - 11, 0]);
    return;
  }
  if (kind === 'airship') {
    const y = 26;
    ball(g, 1, '#c9a75a', [0, y + 6, 0], [15, 6, 7], 1, 'metal');
    for (let i = -1; i <= 1; i++) torus(g, 6.8, 0.4, IRON, [i * 7, y + 6, 0], [0, Math.PI / 2, 0], undefined, 'metal').scale.set(1, 0.9, 1);
    box(g, 18, 4, 7, '#6a4a2a', [0, y - 4, 0]);
    box(g, 1, 3, 7.2, k.team, [9, y - 4, 0]);
    for (const z of [-1, 1]) limb(g, [0, y - 2, z * 3], [0, y + 2, z * 5], 0.3, 0.3, IRON);
    for (const z of [-1, 1]) {
      cyl(g, 1.4, 1.4, 3, IRON, [-14, y + 6, z * 6], [0, 0, Math.PI / 2], 6, 'metal');
      cyl(g, 3, 3, 0.3, '#cfe6f3', [-15.8, y + 6, z * 6], [0, 0, Math.PI / 2], 8, 'shiny');
    }
    glowBall(g, 1.6, '#4ad0ff', [15, y + 6, 0]);
    slab(g, [[0, 0], [-6, 6], [-7, 0]], 0.6, k.team, [-14, y + 7, 0]);
    return;
  }
  if (kind === 'barge') {
    hullShape(k, 24, 11, 6, '#5a3a24', 0);
    box(g, 6, 3, 4, IRON, [2, 9, 0], undefined, 'metal');
    cyl(g, 1.6, 2, 10, '#2a2a2a', [8, 10.5, 0], [0, 0, -Math.PI / 2 + 0.15], 8, 'metal');
    for (let i = 0; i < 3; i++) ball(g, 1.2, '#1a1a1a', [-6 + i * 2.6, 8.4, 3], undefined, 0, 'metal');
    sail(k, [-7, 7, 0], 9, 10, k.team);
    return;
  }
  // Corsair: a dread galleon with tattered sails.
  hullShape(k, 30, 12, 8, '#3a2a22', 0);
  box(g, 8, 6, 12, '#3a2a22', [-11, 11, 0]);
  for (let i = 0; i < 3; i++) for (const z of [-1, 1]) cyl(g, 0.7, 0.7, 2, '#1a1a1a', [-6 + i * 6, 5, z * 6.4], [Math.PI / 2, 0, 0], 6, 'metal');
  sail(k, [0, 8, 0], 13, 16, k.team);
  sail(k, [-9, 14, 0], 9, 9, shade(k.team, -0.3));
  slab(g, [[0, 0], [6, 0], [6, -4], [0, -4]], 0.3, '#1a1a1a', [0.5, 34, 0]);
  glowBall(g, 1, '#3ad0c0', [16, 8, 0]);
}

export function ballista(k: K): void {
  const g = k.g;
  box(g, 20, 3, 10, WOOD, [0, 4, 0]);
  for (const z of [-1, 1]) for (const x of [-7, 7]) {
    cyl(g, 3.6, 3.6, 1.4, '#4a3420', [x, 3.6, z * 5.8], [Math.PI / 2, 0, 0], 10);
    cyl(g, 1, 1, 1.8, IRON, [x, 3.6, z * 5.8], [Math.PI / 2, 0, 0], 6, 'metal');
  }
  const top = group(g, [1, 8, 0], [0, 0, 0.18]);
  box(top, 22, 2, 3, shade(WOOD, -0.1), [0, 0, 0]);
  torus(top, 9, 0.9, '#3a2a1a', [4, 0.5, 0], [Math.PI / 2, 0, Math.PI], Math.PI * 0.85);
  limb(top, [4 - 8.6, 1.5, -2.6], [-7, 1.5, 0], 0.2, 0.2, '#e8e0d0');
  limb(top, [4 - 8.6, 1.5, 2.6], [-7, 1.5, 0], 0.2, 0.2, '#e8e0d0');
  limb(top, [-6, 2, 0], [14, 2, 0], 0.6, 0.6, WOOD);
  cone(top, 1.2, 3.4, IRON, [15.4, 2, 0], [0, 0, -Math.PI / 2], 4, 'metal');
  box(g, 1, 4, 10.4, k.team, [10, 4, 0]);
  const crew = group(g, [-12, 0, 4]);
  human({ ...k, g: crew }, { s: 0.8, head: 'helm', armor: 1, top: '#5a1c1c', weapon: 'none', tabard: true });
}

export type ColossusKind = 'sentinel' | 'darkin' | 'ascended' | 'wraith';

export function colossus(k: K, kind: ColossusKind): void {
  const g = group(k.g, [0, 0, 0], undefined, [1.4, 1.4, 1.4]);
  const kk: K = { ...k, g };
  switch (kind) {
    case 'sentinel':
      human(kk, { head: 'winged', armor: 3, metal: '#e8e4d8', top: '#cfd6de', weapon: 'greatsword', off: 'kite', tabard: true, cape: true, bulk: 1.2, eyes: '#9fd8ff', aura: '#9fd8ff' });
      break;
    case 'darkin':
      human(kk, { head: 'horned', helm: '#4a1010', armor: 3, metal: '#5a1a1a', top: '#3a0a0a', skin: '#7a2a2a', eyes: '#ff2a2a', weapon: 'greatsword', glow: '#ff2a2a', wings: 'bat', wingColor: '#4a1010', bulk: 1.2, aura: '#ff2a2a', cape: true });
      break;
    case 'ascended':
      human(kk, { head: 'guardhelm', helm: '#d9a93a', armor: 2, metal: '#d9a93a', top: '#2a7ea8', skin: '#b47a4c', eyes: '#ffd75a', weapon: 'glaive', glow: '#ffd75a', wings: 'light', wingColor: '#ffe28a', bulk: 1.25, aura: '#ffd75a', tabard: true });
      break;
    case 'wraith':
      ghostly('#3ddc97', 0.8, () => {
        human(kk, { head: 'hornhelm', armor: 3, metal: '#4f5f5c', top: '#1a2622', eyes: '#3ddc97', weapon: 'scythe', glow: '#3ddc97', bulk: 1.2, aura: '#3ddc97', hover: 3, cape: '#1a2622' });
      });
      break;
  }
}

export function sidekick(k: K, what: 'turret' | 'gears' | 'poros'): void {
  const g = group(k.g, [-9, 0, -7], undefined, [0.45, 0.45, 0.45]);
  const kk: K = { ...k, g };
  if (what === 'turret') mech(kk, 'sentry');
  else if (what === 'gears') {
    torus(g, 6, 2, BRASS, [0, 8, 0], [0, 0.6, 0], undefined, 'metal');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      box(g, 2.4, 2.4, 2.4, BRASS, [Math.cos(a) * 8 * Math.cos(0.6), 8 + Math.sin(a) * 8, -Math.cos(a) * 8 * Math.sin(0.6)], undefined, 'metal');
    }
    glowBall(g, 2.4, '#4ad0ff', [0, 8, 0]);
  } else for (let i = 0; i < 2; i++) {
    const p = group(g, [i * 12, 0, i * 6]);
    ball(p, 8, '#f2f0ec', [0, 8, 0], undefined, 1);
    for (const z of [-1, 1]) ball(p, 1.5, '#141010', [7, 9.5, z * 2.6], undefined, 0);
  }
}
