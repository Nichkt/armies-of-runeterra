/** 3D humanoid kit: bodies, armour, headgear, weapons. Feet at origin, facing +X, ~38 units tall. */
import * as THREE from 'three';
import { ball, bone, box, cone, cyl, dome, ghostly, glowBall, group, halo, lathe, limb, mix, shade, slab, torus, type V3 } from './base';
import type { H, Head, K, Off, Pack, Weapon, Wing } from './style';

export const BONE = '#ddd6bf';
export const WOOD = '#7a5432';
const DARK = '#1a1410';

export interface Rig {
  root: THREE.Group;
  handR: V3;
  handL: V3;
  head: V3;
}

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// ------------------------------------------------------------------ head

function hair(g: THREE.Group, R: number, col: string, style: H['hairdo']): void {
  dome(g, R * 1.07, col, [-0.25, 0.15, 0], [1, 0.95, 1], undefined, [0, 0, 0.32], 0.55);
  switch (style) {
    case 'long':
      box(g, 2.2, R * 2.1, R * 2, col, [-R * 0.7, -R * 0.55, 0], [0, 0, 0.1]);
      break;
    case 'flow':
      slab(g, [[0, 0], [-R * 0.9, -R * 0.5], [-R * 2.2, -R * 2.6], [-R * 0.6, -R * 1.9]], R * 1.8, col, [-R * 0.4, R * 0.3, 0]);
      break;
    case 'pony':
      limb(g, [-R * 0.9, R * 0.4, 0], [-R * 1.9, -R * 1.4, 0], 1.3, 0.6, col);
      break;
    case 'twin':
      for (const z of [-1, 1]) {
        limb(g, [-R * 0.5, 0, z * R * 0.8], [-R * 0.9, -R * 3.4, z * R * 1.25], 1.1, 0.9, col);
        limb(g, [-R * 0.9, -R * 3.4, z * R * 1.25], [-R * 0.6, -R * 6.2, z * R * 1.1], 0.9, 0.5, col);
      }
      break;
    case 'spiky':
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 1.4 - 0.2;
        cone(g, 1.2, 3.4, col, [-Math.cos(a) * R * 0.6, R * 0.8, Math.sin(a) * R * 0.7 - R * 0.35], [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.6 + 0.3]);
      }
      break;
    case 'bun':
      ball(g, R * 0.45, col, [-R * 0.55, R * 1.05, 0], undefined, 0);
      break;
    default:
  }
}

function eyes(g: THREE.Group, R: number, glow?: string, y = 0.15): void {
  for (const z of [-1, 1]) {
    if (glow) glowBall(g, 0.55, glow, [R * 0.88, R * y, z * R * 0.36]);
    else box(g, 0.5, 0.75, 0.7, DARK, [R * 0.9, R * y, z * R * 0.36]);
  }
}

function headgear(g: THREE.Group, R: number, h: Head, c: { metal: string; helm: string; hair: string; team: string; accent: string; skin: string; eyes?: string; plume: boolean }): void {
  const M = c.metal;
  const plume = () => {
    if (c.plume) limb(g, [-0.3, R * 1.25, 0], [-R * 1.2, R * 1.9, 0], 1.0, 1.6, c.team);
  };
  switch (h) {
    case 'bare':
    case 'beard':
      hair(g, R, c.hair, undefined);
      if (h === 'beard') {
        cone(g, R * 0.75, R * 1.3, c.hair, [R * 0.45, -R * 0.95, 0], [Math.PI, 0, 0.25], 6);
        box(g, 1, 0.8, R * 1.2, c.hair, [R * 0.95, -R * 0.25, 0]);
      }
      break;
    case 'bald':
      if (c.helm !== c.metal) torus(g, R * 0.96, 0.4, c.helm, [0, R * 0.35, 0], [Math.PI / 2, 0, 0], undefined, 'shiny');
      break;
    case 'greathelm':
    case 'hornhelm':
      cyl(g, R * 1.06, R * 1.1, R * 2.3, M, [0, R * 0.1, 0], undefined, 8, 'metal');
      dome(g, R * 1.06, M, [0, R * 1.25, 0], [1, 0.5, 1], 'metal');
      box(g, 0.5, 0.6, R * 1.5, DARK, [R * 1.06, R * 0.2, 0]);
      box(g, 0.5, R * 1.3, 0.6, shade(M, -0.2), [R * 1.08, -R * 0.35, 0]);
      if (c.eyes) eyes(g, R * 1.06, c.eyes, 0.2);
      if (h === 'hornhelm') {
        for (const z of [-1, 1]) {
          limb(g, [0, R * 0.9, z * R], [-R * 0.3, R * 1.7, z * R * 1.9], 1.1, 0.7, BONE);
          limb(g, [-R * 0.3, R * 1.7, z * R * 1.9], [R * 0.4, R * 2.6, z * R * 2.1], 0.7, 0.15, BONE);
        }
      }
      plume();
      break;
    case 'helm':
    case 'winged':
    case 'spiked':
    case 'horned':
      dome(g, R * 1.1, h === 'helm' && c.helm !== c.metal ? c.helm : M, [0, R * 0.05, 0], [1, 1.05, 1], 'metal', undefined, 0.55);
      torus(g, R * 1.08, 0.45, shade(M, -0.15), [0, R * 0.1, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
      box(g, 0.6, R * 1.1, 0.8, shade(M, -0.1), [R * 1.05, -R * 0.25, 0], undefined, 'metal');
      if (h === 'winged') {
        for (const z of [-1, 1]) slab(g, [[0, 0], [-2.4, 3.6], [-4.8, 4.4], [-3, 1.2], [-4.6, 1.6], [-1.6, -0.6]], 0.4, c.accent, [-0.4, R * 0.5, z * R * 1.0], [z * 0.35, 0, 0], 'metal');
      } else if (h === 'spiked') {
        cone(g, 1.0, R * 1.2, M, [0, R * 1.55, 0], undefined, 5, 'metal');
        for (const z of [-1, 1]) box(g, R * 0.9, R * 1.0, 0.5, shade(M, -0.1), [R * 0.35, -R * 0.45, z * R * 1.0], undefined, 'metal');
      } else if (h === 'horned') {
        for (const z of [-1, 1]) {
          limb(g, [0, R * 0.6, z * R * 0.9], [R * 0.2, R * 1.2, z * R * 1.8], 0.9, 0.6, BONE);
          limb(g, [R * 0.2, R * 1.2, z * R * 1.8], [R * 0.7, R * 2.1, z * R * 1.9], 0.6, 0.12, BONE);
        }
      }
      plume();
      break;
    case 'furhood':
      dome(g, R * 1.2, c.helm, [-0.2, 0, 0], [1, 1.05, 1.05], undefined, [0, 0, 0.2], 0.62);
      torus(g, R * 1.08, 1.0, shade(c.helm, 0.15), [R * 0.1, -R * 0.05, 0], [0, Math.PI / 2, 0.25]);
      break;
    case 'nemes':
      dome(g, R * 1.12, c.helm, [0, 0.1, 0], [1, 1.05, 1.05], undefined, undefined, 0.55);
      torus(g, R * 1.1, 0.5, c.accent, [0, R * 0.15, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
      for (const z of [-1, 1]) slab(g, [[0, 0], [R * 1.2, 0], [R * 1.5, -R * 2.4], [-R * 0.2, -R * 2.0]], 0.6, c.helm, [-R * 0.6, R * 0.2, z * R * 1.05]);
      box(g, R * 1.2, R * 1.8, R * 1.6, shade(c.helm, -0.2), [-R * 0.7, -R * 0.6, 0]);
      cone(g, 0.8, 2.2, c.accent, [R * 1.05, R * 0.8, 0], [0, 0, -0.3], 5, 'metal');
      break;
    case 'guardhelm':
      dome(g, R * 1.12, c.helm, [0, 0.05, 0], [1.05, 1.05, 1], 'metal', undefined, 0.6);
      slab(g, [[0, 0], [R * 1.4, R * 0.2], [R * 0.6, R * 2.2], [-R * 1.2, R * 1.6], [-R * 1.4, 0]], 0.9, c.helm, [0, R * 0.6, 0], undefined, 'metal');
      box(g, 0.6, R * 0.6, R * 1.6, DARK, [R * 1.05, R * 0.1, 0]);
      if (c.eyes) eyes(g, R * 1.1, c.eyes, 0.1);
      break;
    case 'kasa':
      hair(g, R, c.hair, undefined);
      cone(g, R * 2.1, R * 0.9, c.helm === c.metal ? '#c8a86a' : c.helm, [0, R * 1.05, 0], undefined, 10);
      break;
    case 'topknot':
      hair(g, R, c.hair, undefined);
      ball(g, R * 0.42, c.hair, [-R * 0.25, R * 1.25, 0], undefined, 0);
      torus(g, R * 0.25, 0.25, c.team, [-R * 0.25, R * 1.0, 0], [Math.PI / 2, 0, 0]);
      break;
    case 'ninja':
    case 'veil':
      dome(g, R * 1.08, c.helm, [0, 0, 0], [1, 1.05, 1], undefined, undefined, 0.62);
      ball(g, R * 1.04, c.helm, [-0.1, -R * 0.15, 0], [1, 0.9, 1], 1);
      box(g, 0.8, R * 0.42, R * 1.5, h === 'ninja' ? c.skin : shade(c.skin, -0.1), [R * 0.72, R * 0.18, 0]);
      eyes(g, R * 1.02, c.eyes, 0.18);
      if (h === 'veil') {
        slab(g, [[0, 0], [R * 0.5, 0], [R * 0.2, -R * 3], [-R * 2.2, -R * 2.8]], R * 2, c.helm, [-R * 0.2, R * 0.1, 0]);
        if (c.hair !== c.helm) box(g, 1.2, R * 2.6, R * 1.6, c.hair, [-R * 1, -R * 0.9, 0]);
      } else limb(g, [-R * 0.8, R * 0.2, 0], [-R * 2.2, -R * 0.6, 0.4], 0.5, 0.3, c.team);
      return;
    case 'cap':
      dome(g, R * 1.08, c.helm, [0, 0.2, 0], undefined, undefined, undefined, 0.5);
      box(g, R * 1.1, 0.4, R * 1.3, shade(c.helm, -0.25), [R * 1.0, R * 0.2, 0]);
      cyl(g, 0.6, 0.6, 0.6, c.accent, [R * 0.95, R * 0.7, 0], [0, 0, Math.PI / 2], 6, 'metal');
      break;
    case 'tophat':
      hair(g, R, c.hair, 'long');
      cyl(g, R * 1.5, R * 1.5, 0.5, c.helm, [0, R * 0.85, 0], undefined, 10);
      cyl(g, R * 0.85, R * 0.8, R * 1.6, c.helm, [0, R * 1.7, 0], undefined, 8);
      cyl(g, R * 0.86, R * 0.86, 0.6, c.team, [0, R * 1.15, 0], undefined, 8);
      break;
    case 'goggles':
      hair(g, R, c.hair, undefined);
      torus(g, R * 1.02, 0.35, '#3a2a1e', [0, R * 0.35, 0], [Math.PI / 2, 0, 0]);
      for (const z of [-1, 1]) {
        cyl(g, 1.05, 1.05, 1.1, '#5a4a32', [R * 0.82, R * 0.45, z * R * 0.42], [0, 0, Math.PI / 2], 8, 'metal');
        cyl(g, 0.75, 0.75, 0.3, c.helm === c.metal ? '#ffcf5a' : c.helm, [R * 1.38, R * 0.45, z * R * 0.42], [0, 0, Math.PI / 2], 8, 'glow');
      }
      break;
    case 'gasmask':
      dome(g, R * 1.1, '#3a3a2e', [0, 0, 0], undefined, undefined, undefined, 0.6);
      ball(g, R * 0.95, '#4a4a3a', [R * 0.2, -R * 0.2, 0], [1, 0.9, 1]);
      cyl(g, 1.2, 1.5, 2.2, '#2a2a22', [R * 1.1, -R * 0.4, 0], [0, 0, Math.PI / 2], 7, 'metal');
      for (const z of [-1, 1]) {
        cyl(g, 0.9, 0.9, 1.8, '#6a6a5a', [R * 0.9, -R * 0.6, z * R * 0.8], [0, 0, Math.PI / 2 + 0.3], 7, 'metal');
        glowBall(g, 0.6, c.eyes ?? '#8fd12a', [R * 0.95, R * 0.25, z * R * 0.4]);
      }
      return;
    case 'mohawk':
      slab(g, [[-R * 1.1, 0], [-R * 0.6, R * 0.9], [R * 0.2, R * 1.3], [R * 0.8, R * 0.8], [R * 0.6, 0]], 1.1, c.helm === c.metal ? c.hair : c.helm, [0, R * 0.55, 0]);
      break;
    case 'skull':
      return;
    case 'hood':
      dome(g, R * 1.22, c.helm, [-0.3, 0, 0], [1.05, 1.15, 1.05], undefined, [0, 0, 0.25], 0.62);
      cone(g, R * 0.6, R * 1.6, c.helm, [-R * 1.1, R * 0.8, 0], [0, 0, 1.2], 5);
      slab(g, [[0, 0], [R * 0.8, -R * 0.2], [R * 0.3, -R * 1.9], [-R * 1.6, -R * 2.2]], R * 2.3, shade(c.helm, -0.08), [-R * 0.35, 0, 0]);
      if (c.eyes) {
        ball(g, R * 0.92, '#0e0c0e', [R * 0.25, -R * 0.1, 0], [0.8, 0.9, 0.9], 0);
        eyes(g, R * 1.05, c.eyes, 0.05);
      }
      break;
    case 'tricorn':
      hair(g, R, c.hair, 'pony');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        slab(g, [[0, -R * 0.7], [R * 1.9, 0], [0, R * 0.7]], 0.6, c.helm === c.metal ? '#2a1a14' : c.helm, [Math.cos(a) * 0.3, R * 0.85, Math.sin(a) * 0.3], [Math.PI / 2, 0, 0], undefined, [1, 1, 1]).rotation.set(Math.PI / 2, 0, a);
      }
      dome(g, R * 1.02, c.helm === c.metal ? '#2a1a14' : c.helm, [0, R * 0.6, 0], [1, 0.9, 1]);
      torus(g, R * 1.0, 0.25, c.accent, [0, R * 0.75, 0], [Math.PI / 2, 0, 0]);
      break;
    case 'bandana':
      hair(g, R, c.hair, undefined);
      dome(g, R * 1.1, c.helm === c.metal ? c.team : c.helm, [0, 0.4, 0], [1, 0.85, 1], undefined, undefined, 0.5);
      limb(g, [-R, R * 0.5, 0], [-R * 1.9, -R * 0.4, 0.6], 0.5, 0.3, c.helm === c.metal ? c.team : c.helm);
      break;
    case 'crown':
      hair(g, R, c.hair, undefined);
      cyl(g, R * 0.95, R * 0.9, R * 0.5, c.accent, [0, R * 0.85, 0], undefined, 8, 'metal');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        cone(g, 0.6, 1.8, c.accent, [Math.cos(a) * R * 0.9, R * 1.4, Math.sin(a) * R * 0.9], undefined, 4, 'metal');
      }
      glowBall(g, 0.5, c.team, [R * 0.95, R * 0.9, 0]);
      break;
    case 'falcon':
      dome(g, R * 1.15, c.helm, [0, 0, 0], undefined, 'metal', undefined, 0.6);
      cone(g, 1.1, R * 1.4, c.accent, [R * 1.3, R * 0.2, 0], [0, 0, -Math.PI / 2], 4, 'metal');
      for (const z of [-1, 1]) slab(g, [[0, 0], [-R * 1.8, R * 1.4], [-R * 1.2, 0]], 0.4, c.helm, [-R * 0.2, R * 0.4, z * R]);
      break;
    case 'oni':
      hair(g, R, c.hair, 'spiky');
      box(g, 1.0, R * 1.7, R * 1.6, '#b8302a', [R * 0.9, -R * 0.1, 0]);
      box(g, 0.4, 0.5, R * 1.2, '#f2e6d0', [R * 1.42, -R * 0.55, 0]);
      for (const z of [-1, 1]) cone(g, 0.6, 2.2, '#f2e6d0', [R * 0.9, R * 0.95, z * R * 0.55], [z * -0.3, 0, 0], 5);
      eyes(g, R * 1.15, c.eyes ?? '#ffd75a', 0.2);
      return;
    case 'wizard':
      hair(g, R, c.hair, 'long');
      cyl(g, R * 1.9, R * 1.9, 0.5, c.helm, [0, R * 0.75, 0], undefined, 10);
      limb(g, [0, R * 0.7, 0], [-R * 0.6, R * 2.6, 0], R * 1.0, R * 0.55, c.helm, 8);
      cone(g, R * 0.55, R * 1.3, c.helm, [-R * 1.15, R * 3.1, 0], [0, 0, 0.9], 8);
      break;
    case 'mitre':
      hair(g, R, c.hair, undefined);
      lathe(g, [[R * 0.98, 0], [R * 1.12, R * 1.2], [R * 0.9, R * 2.1], [0.01, R * 2.5]], c.helm, [0, R * 0.45, 0], 4, 'metal', [1, 1, 0.7]);
      glowBall(g, 0.7, c.helm === '#d9b04a' ? '#c44aff' : c.accent, [R * 0.95, R * 1.4, 0]);
      break;
    case 'wildhair':
      hair(g, R, c.hair, 'spiky');
      for (let i = 0; i < 5; i++) cone(g, 1.4, 4, c.hair, [-R * 0.7, R * (0.6 - i * 0.35), (i % 2 ? 1 : -1) * R * 0.8], [0, 0, 1.6 + i * 0.1], 4);
      break;
  }
  if (h !== 'greathelm' && h !== 'hornhelm' && h !== 'guardhelm' && h !== 'hood') eyes(g, R, c.eyes);
}

// ------------------------------------------------------------------ weapons

function blade(g: THREE.Object3D, len: number, w: number, col: string, base: number, curve = 0): void {
  const pts: [number, number][] = [[-w / 2, base], [w / 2, base], [w / 2 + curve, base + len * 0.8], [curve * 1.6, base + len], [-w / 2 + curve, base + len * 0.85]];
  slab(g, pts, 0.45, col, [0, 0, 0], undefined, 'metal');
}

function weapon(r: Rig, w: Weapon, o: { metal: string; glow: string; team: string; accent: string; leather: string; bulk: number; scale: number }): void {
  if (w === 'none' || w === 'fist') return;
  const hand = r.handR;
  const at = (rot: V3, pos: V3 = hand) => group(r.root, pos, rot, [o.scale, o.scale, o.scale]);
  const M = o.metal;
  switch (w) {
    case 'sword': {
      const g = at([0, 0, -0.55]);
      limb(g, [0, -1.6, 0], [0, 1.4, 0], 0.55, 0.55, o.leather);
      box(g, 0.9, 0.8, 4, o.accent, [0, 1.6, 0], undefined, 'metal');
      blade(g, 12, 1.8, M, 2);
      ball(g, 0.75, o.accent, [0, -2, 0], undefined, 0, 'metal');
      break;
    }
    case 'greatsword': {
      const g = at([0, 0, -0.35]);
      limb(g, [0, -4, 0], [0, 1.4, 0], 0.6, 0.6, o.leather);
      box(g, 1.2, 1.0, 6.5, o.accent, [0, 1.8, 0], undefined, 'metal');
      blade(g, 20, 3, M, 2.2);
      box(g, 0.3, 16, 0.6, shade(M, -0.25), [0, 11, 0.12], undefined, 'metal');
      break;
    }
    case 'katana': {
      const g = at([0, 0, -0.9]);
      limb(g, [0, -3, 0], [0, 1.2, 0], 0.55, 0.55, '#2a1a24');
      cyl(g, 1.3, 1.3, 0.4, o.accent, [0, 1.4, 0], undefined, 8, 'metal');
      blade(g, 17, 1.2, M, 1.6, 1.4);
      break;
    }
    case 'dagger':
    case 'daggers': {
      const g = at([0, 0, -1.2]);
      limb(g, [0, -1, 0], [0, 1, 0], 0.5, 0.5, o.leather);
      box(g, 0.6, 0.5, 2.4, o.accent, [0, 1.1, 0]);
      blade(g, 6, 1.4, M, 1.3);
      if (w === 'daggers') {
        const h = at([0, 0, -1.4], r.handL);
        limb(h, [0, -1, 0], [0, 1, 0], 0.5, 0.5, o.leather);
        blade(h, 6, 1.4, M, 1.3);
      }
      break;
    }
    case 'claws': {
      const g = at([0, 0, -1.4]);
      for (const z of [-0.8, 0, 0.8]) slab(g, [[-0.4, 0], [0.4, 0], [1.4, 5], [0.4, 6.5]], 0.3, M, [0, 0.5, z], undefined, 'metal');
      if (o.glow) glowBall(g, 0.9, o.glow, [0.6, 5, 0]);
      break;
    }
    case 'spear':
    case 'harpoon':
    case 'glaive':
    case 'banner': {
      const g = at([0, 0, -0.18]);
      limb(g, [0, -15, 0], [0, 20, 0], 0.55, 0.5, w === 'glaive' ? o.accent : WOOD, 5, w === 'glaive' ? 'metal' : undefined);
      if (w === 'spear') cone(g, 1.1, 5, M, [0, 22.5, 0], undefined, 4, 'metal');
      if (w === 'harpoon') {
        cone(g, 1.0, 4.5, M, [0, 22.2, 0], undefined, 4, 'metal');
        for (const s of [-1, 1]) limb(g, [0, 20.5, 0], [s * 1.6, 19, 0], 0.35, 0.15, M, 4, 'metal');
        torus(g, 1.2, 0.2, '#c8b89a', [0.6, 4, 0], [0, 0, 0]);
      }
      if (w === 'glaive') slab(g, [[-1, 0], [1.2, 0], [1.6, 6], [0, 10], [-0.6, 5]], 0.45, M, [0, 19.5, 0], undefined, 'metal');
      if (w === 'banner') {
        slab(g, [[0, 0], [9, 0], [9, -10], [4.5, -8], [0, -10]], 0.3, o.team, [0.5, 19.5, 0]);
        cone(g, 0.8, 2, o.accent, [0, 21, 0], undefined, 5, 'metal');
      }
      break;
    }
    case 'lance': {
      const g = at([0, 0, -1.25], add(hand, [0, 2, 0]));
      limb(g, [0, -6, 0], [0, 4, 0], 0.7, 0.7, WOOD);
      cone(g, 2.2, 3, o.accent, [0, 4.5, 0], [Math.PI, 0, 0], 8, 'metal');
      cone(g, 1.6, 22, M, [0, 17, 0], undefined, 8, 'metal');
      slab(g, [[0, 0], [5, -0.5], [5, -4], [0, -3]], 0.2, o.team, [0.4, 11, 0]);
      break;
    }
    case 'axe':
    case 'greataxe': {
      const big = w === 'greataxe';
      const g = at([0, 0, big ? -0.25 : -0.5]);
      limb(g, [0, -3, 0], [0, big ? 19 : 12, 0], 0.55, 0.5, WOOD);
      const top = big ? 16 : 10;
      slab(g, [[0, -2.5], [4.5, -4.5], [5.5, 0], [4.5, 4.5], [0, 2.5]], 0.5, M, [0.3, top, 0], undefined, 'metal');
      if (big) slab(g, [[0, -2.5], [-4.5, -4.5], [-5.5, 0], [-4.5, 4.5], [0, 2.5]], 0.5, M, [-0.3, top, 0], undefined, 'metal');
      break;
    }
    case 'hammer':
    case 'mace':
    case 'club': {
      const g = at([0, 0, -0.5]);
      limb(g, [0, -2.5, 0], [0, 11, 0], 0.55, w === 'club' ? 1.6 : 0.5, w === 'club' ? WOOD : WOOD);
      if (w === 'hammer') {
        box(g, 7, 3.6, 3.6, M, [0, 12, 0], undefined, 'metal');
        box(g, 7.4, 0.8, 3.8, o.accent, [0, 12, 0], undefined, 'metal');
      } else if (w === 'mace') {
        ball(g, 2.2, M, [0, 12, 0], undefined, 0, 'metal');
        for (let i = 0; i < 6; i++) cone(g, 0.6, 1.8, M, [Math.cos(i) * 2.2, 12 + Math.sin(i * 2) * 1.5, Math.sin(i) * 2.2], [Math.sin(i), 0, Math.cos(i)], 4, 'metal');
      } else for (let i = 0; i < 4; i++) cone(g, 0.3, 1.4, '#9a9a9a', [Math.cos(i * 1.6) * 1.4, 8 + i, Math.sin(i * 1.6) * 1.4], [0, 0, i % 2 ? 1.6 : -1.6], 4, 'metal');
      break;
    }
    case 'scythe': {
      const g = at([0, 0, -0.15]);
      limb(g, [0, -14, 0], [0, 19, 0], 0.55, 0.5, '#3a3a36');
      slab(g, [[0, 0], [-2, 2.5], [-12, 0], [-16, -6], [-8, -2], [0, -2]], 0.4, o.glow ? mix(M, o.glow, 0.25) : M, [0.5, 19.5, 0], undefined, 'metal');
      if (o.glow) glowBall(g, 0.9, o.glow, [0, 19, 0]);
      break;
    }
    case 'staff':
    case 'sunstaff':
    case 'wand': {
      const short = w === 'wand';
      const g = at([0, 0, short ? -0.9 : -0.12]);
      limb(g, [0, short ? -1 : -15, 0], [0, short ? 7 : 17, 0], 0.55, 0.5, w === 'sunstaff' ? o.accent : WOOD, 5, w === 'sunstaff' ? 'metal' : undefined);
      const tip: V3 = [0, short ? 8 : 19, 0];
      if (w === 'sunstaff') {
        torus(g, 3.2, 0.6, o.accent, tip, [0, 0, 0], undefined, 'metal');
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          cone(g, 0.5, 1.8, o.accent, [tip[0] + Math.cos(a) * 4.3, tip[1] + Math.sin(a) * 4.3, 0], [0, 0, a - Math.PI / 2], 4, 'metal');
        }
        glowBall(g, 1.6, o.glow || '#ffd75a', tip);
      } else {
        if (!short) for (const s of [-1, 1]) limb(g, [0, 16.5, 0], [s * 1.6, 19.5, 0], 0.4, 0.3, WOOD);
        glowBall(g, short ? 1.0 : 1.5, o.glow || o.accent, tip);
      }
      break;
    }
    case 'orb': {
      glowBall(r.root, 2.2, o.glow || o.accent, add(hand, [1, 4, 0]));
      torus(r.root, 3.2, 0.25, o.glow || o.accent, add(hand, [1, 4, 0]), [1.2, 0.4, 0], undefined, 'glow');
      break;
    }
    case 'pistol': {
      const g = at([0, 0, -Math.PI / 2 + 0.15]);
      box(g, 1.1, 2.6, 1.2, WOOD, [0, -0.4, 0], [0, 0, 0.5]);
      cyl(g, 0.55, 0.6, 6, M, [0, 3, 0], undefined, 6, 'metal');
      break;
    }
    case 'rifle':
    case 'blunderbuss':
    case 'crossbow': {
      const g = group(r.root, add(hand, [1, 2.2, -1.2]), [0, 0, -Math.PI / 2 + 0.06]);
      box(g, 1.4, 9, 1.4, WOOD, [0, -2, 0]);
      box(g, 1.6, 3, 1.5, WOOD, [-0.6, -7, 0]);
      if (w === 'crossbow') {
        box(g, 0.8, 4, 0.8, WOOD, [0, 4, 0]);
        torus(g, 5, 0.35, shade(WOOD, -0.2), [0, 4, 0], [Math.PI / 2, 0, Math.PI], Math.PI * 0.8);
      } else if (w === 'rifle') {
        cyl(g, 0.5, 0.5, 13, M, [0, 6, 0], undefined, 6, 'metal');
        cyl(g, 0.9, 0.9, 3.5, shade(M, -0.2), [0.9, 1, 0], undefined, 6, 'metal');
        if (o.glow) glowBall(g, 0.6, o.glow, [0.9, 3, 0]);
      } else {
        lathe(g, [[0.6, 0], [0.7, 6], [1.9, 9]], M, [0, 2, 0], 7, 'metal');
      }
      break;
    }
    case 'cannonarm': {
      const g = group(r.root, add(hand, [0, 0.8, 0.6]), [0, 0, -Math.PI / 2 + 0.05]);
      cyl(g, 2.0, 2.4, 9, M, [0, 2, 0], undefined, 8, 'metal');
      torus(g, 2.2, 0.45, o.accent, [0, 5.8, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
      glowBall(g, 1.3, o.glow || '#4ad0ff', [0, 6.8, 0]);
      break;
    }
    case 'wrench': {
      const g = at([0, 0, -0.5]);
      limb(g, [0, -2, 0], [0, 9, 0], 0.6, 0.6, M, 6, 'metal');
      slab(g, [[-2.2, 0], [2.2, 0], [2.2, 4], [0.9, 4], [0.9, 1.6], [-0.9, 1.6], [-0.9, 4], [-2.2, 4]], 1.0, M, [0, 9, 0], undefined, 'metal');
      break;
    }
    case 'lantern': {
      limb(r.root, hand, add(hand, [3.5, -6, 0]), 0.3, 0.3, '#5a6a64', 4, 'metal');
      const p = add(hand, [3.8, -9, 0]);
      lathe(r.root, [[0.01, 3], [1.6, 2.4], [2.2, 0], [1.6, -2.4], [0.01, -3]], '#3a4a44', p, 6, 'metal');
      glowBall(r.root, 1.7, o.glow || '#3ddc97', p);
      torus(r.root, 1, 0.25, '#5a6a64', add(p, [0, 3.4, 0]), undefined, undefined, 'metal');
      break;
    }
    case 'grenade': {
      ball(r.root, 1.9, '#3a3a32', add(hand, [0.6, 1.8, 0]), undefined, 1, 'metal');
      glowBall(r.root, 0.6, o.glow || '#ff9a3a', add(hand, [0.8, 4.1, 0]));
      break;
    }
    case 'bow': {
      const g = group(r.root, r.handL);
      torus(g, 10, 0.5, WOOD, [-6, 0, 0], [0, 0, -Math.PI * 0.32], Math.PI * 0.64);
      limb(g, [-3.2, 9.4, 0], [-3.2, -9.4, 0], 0.12, 0.12, '#e8e0d0');
      break;
    }
  }
}

function shield(r: Rig, off: Off, o: { metal: string; team: string; accent: string; glow: string }): void {
  if (off === 'none') return;
  const p = add(r.handL, [1.2, 0, 0]);
  const face = (g: THREE.Object3D) => g;
  switch (off) {
    case 'kite': {
      const g = face(group(r.root, p, [0, Math.PI / 2 - 0.5, 0]));
      slab(g, [[-4, 5], [4, 5], [4.2, 0], [0, -8], [-4.2, 0]], 0.9, o.metal, [0, 0, 0], undefined, 'metal');
      slab(g, [[-3.2, 4.2], [3.2, 4.2], [3.4, 0], [0, -6.8], [-3.4, 0]], 0.9, o.team, [0, 0, 0.25]);
      box(g, 0.9, 9, 0.6, o.accent, [0, -0.5, 0.65], undefined, 'metal');
      box(g, 6, 0.9, 0.6, o.accent, [0, 2, 0.65], undefined, 'metal');
      break;
    }
    case 'tower': {
      const g = face(group(r.root, add(p, [0, -1, 0]), [0, Math.PI / 2 - 0.45, 0]));
      box(g, 9, 16, 1.2, o.metal, [0, 0, 0], undefined, 'metal');
      box(g, 7, 14, 1.2, o.team, [0, 0, 0.3]);
      box(g, 2, 2, 1.4, o.accent, [0, 2, 0.5], undefined, 'metal');
      break;
    }
    case 'round':
    case 'buckler': {
      const rr = off === 'round' ? 5 : 3;
      const g = face(group(r.root, p, [0, Math.PI / 2 - 0.5, 0]));
      cyl(g, rr, rr, 1, o.metal, [0, 0, 0], [Math.PI / 2, 0, 0], 10, 'metal');
      cyl(g, rr * 0.8, rr * 0.8, 1, o.team, [0, 0, 0.2], [Math.PI / 2, 0, 0], 10);
      ball(g, rr * 0.28, o.accent, [0, 0, 0.8], undefined, 0, 'metal');
      break;
    }
    case 'pistol': {
      const g = group(r.root, r.handL, [0, 0, -Math.PI / 2 + 0.2]);
      box(g, 1.1, 2.6, 1.2, WOOD, [0, -0.4, 0], [0, 0, 0.5]);
      cyl(g, 0.55, 0.6, 6, o.metal, [0, 3, 0], undefined, 6, 'metal');
      break;
    }
    case 'orb':
      glowBall(r.root, 1.8, o.glow, add(r.handL, [1, 3, 0]));
      break;
  }
}

// ------------------------------------------------------------------ extras

export function wings(g: THREE.Object3D, kind: Wing, color: string, at: V3, scale = 1): void {
  for (const z of [-1, 1]) {
    const w = group(g, [at[0], at[1], at[2] + z * 2], [z * 0.5, z * -0.5, 0], [scale, scale, scale]);
    w.rotation.set(-z * 0.6, 0, 0.25);
    const pts: [number, number][] =
      kind === 'bat' || kind === 'void'
        ? [[0, 0], [-4, 8], [-12, 14], [-10, 6], [-14, 4], [-9, 0], [-11, -4], [-4, -2]]
        : kind === 'butterfly'
          ? [[0, 0], [-6, 10], [-11, 8], [-8, 1], [-10, -6], [-4, -5]]
          : [[0, 0], [-3, 9], [-14, 15], [-12, 9], [-15, 7], [-11, 3], [-13, 0], [-6, -1]];
    const kindMat = kind === 'light' ? 'glow' : undefined;
    const s = slab(w, pts, 0.5, color, [0, 0, 0], [Math.PI / 2, 0, 0], kindMat);
    s.rotation.set(Math.PI / 2 - z * 0.0, 0, 0);
    s.scale.set(1, z, 1);
  }
}

function pack(r: Rig, p: Pack, o: { metal: string; leather: string; glow: string; bulk: number }): void {
  const b = o.bulk;
  if (p === 'quiver') {
    cyl(r.root, 1.4, 1.2, 9, o.leather, [-3.6, 24, -1.5], [0.35, 0, 0.3], 6);
    for (let i = 0; i < 3; i++) limb(r.root, [-4.2 - i * 0.3, 28, -2.4 + i * 0.7], [-5.2 - i * 0.3, 31, -3.3 + i * 0.7], 0.3, 0.6, '#e8e0d0');
  } else if (p === 'tank') {
    for (const z of [-1.6, 1.6]) {
      cyl(r.root, 1.8, 1.8, 9, '#4a5a3a', [-4.2 * b, 23, z * b], undefined, 8, 'metal');
      glowBall(r.root, 0.8, o.glow, [-4.2 * b, 28, z * b]);
    }
    limb(r.root, [-4.2 * b, 19, 1.6], [3, 17, 4], 0.4, 0.4, '#3a3a2e');
  } else if (p === 'gears') {
    box(r.root, 3.2, 7, 6 * b, o.leather, [-4.2, 23, 0]);
    torus(r.root, 2.4, 0.8, o.metal, [-5.6, 27, 0], [0, Math.PI / 2, 0], undefined, 'metal');
    cyl(r.root, 0.4, 0.4, 7, o.metal, [-5, 29, 1.5], [0.3, 0, 0], 4, 'metal');
  } else {
    cyl(r.root, 2.6, 2.6, 5, '#6a4a2a', [-4.4, 22, 0], [Math.PI / 2, 0, 0], 8);
    torus(r.root, 2.65, 0.3, '#3a3a3a', [-4.4, 22, 1.5], undefined, undefined, 'metal');
    torus(r.root, 2.65, 0.3, '#3a3a3a', [-4.4, 22, -1.5], undefined, undefined, 'metal');
  }
}

// ------------------------------------------------------------------ the figure

/** A standing (or seated) humanoid. Returns attachment points for extras. */
export function human(k: K, o: H): Rig {
  const make = () => figure(k, o);
  return o.ghost ? ghostly(o.ghost, 0.78, make) : make();
}

function figure(k: K, o: H): Rig {
  const st = k.st;
  const s = o.s ?? 1;
  const b = o.bulk ?? 1;
  const armor = o.armor ?? 0;
  const skin = o.skin ?? st.skin;
  const top = o.top ?? st.cloth;
  const legsCol = o.legs ?? shade(st.leather, 0.12);
  const boots = o.boots ?? st.leather;
  const metal = o.metal ?? st.metal;
  const arms = o.arms ?? (armor >= 2 ? metal : top);
  const helm = o.helm ?? metal;
  const hairCol = o.hair ?? st.hair;
  const glow = o.glow ?? '';
  const seated = !!o.seated;
  const root = group(k.g, [0, o.hover ?? 0, 0], undefined, [s, s, s]);
  const rig: Rig = { root, handR: [5.2, 18.6, 5 * b], handL: [5, 19.2, -3.8 * b], head: [0.4, 32.6, 0] };
  const bk = o.weapon === 'bow';
  const gun = o.weapon === 'rifle' || o.weapon === 'crossbow' || o.weapon === 'blunderbuss';
  if (bk) {
    rig.handL = [8.5, 24.5, -1.5];
    rig.handR = [0.5, 25, 3.6];
  } else if (gun) {
    rig.handR = [3.2, 20.5, 3.6];
    rig.handL = [8, 21.5, 0.6];
  }

  if (o.aura) halo(root, 11, o.aura, 0.4, 0.5);

  // ---- legs
  if (o.skeleton) {
    for (const z of [-1, 1]) {
      bone(root, [0, 16, z * 2.3], [z * 0.6 + 0.5, 8.5, z * 2.4], 0.8, 0.9, BONE);
      bone(root, [z * 0.6 + 0.5, 8.5, z * 2.4], [z * 1.2 + 0.5, 1.2, z * 2.5], 0.7, 0.7, BONE);
      box(root, 3.6, 1.2, 1.8, BONE, [z * 1.2 + 1.3, 0.7, z * 2.5]);
    }
  } else if (o.ghost) {
    lathe(root, [[0.1, 1], [2.6, 5], [4.4, 11], [4.4 * b, 17]], top, [0, 0, 0], 7, undefined, [0.85, 1, 1]);
    for (let i = 0; i < 3; i++) limb(root, [-1 - i, 6, (i - 1) * 2], [-4 - i * 2, 2 + i, (i - 1) * 3.5], 1.2, 0.2, top);
  } else if (o.robe || o.skirt) {
    const c = o.robe ?? o.skirt!;
    lathe(root, [[6.8 * b, 0.2], [6.0 * b, 4], [4.6 * b, 12], [3.9 * b, 17.5]], c, [0, 0, 0], 8, undefined, [0.82, 1, 1]);
    torus(root, 6.7 * b, 0.45, st.accent, [0, 0.6, 0], [Math.PI / 2, 0, 0], undefined, 'shiny').scale.set(0.82, 1, 1);
    for (const z of [-1, 1]) box(root, 3.4, 1.6, 2.4, boots, [2.8, 0.8, z * 2.2]);
  } else if (seated) {
    for (const z of [-1, 1]) {
      bone(root, [0, 16, z * 2.6], [4.5, 15, z * 5.6], 2.2, 1.9, legsCol);
      bone(root, [4.5, 15, z * 5.6], [3.6, 8, z * 6.2], 1.8, 1.5, armor >= 2 ? metal : boots, armor >= 2 ? 'metal' : undefined);
      box(root, 4, 2, 2.4, boots, [4.6, 7.4, z * 6.2]);
    }
  } else {
    const legs: [V3, V3, V3][] = [
      [[0, 16, -2.5 * b], [-0.4, 8.6, -2.6 * b], [-1.6, 1.3, -2.7 * b]],
      [[0, 16, 2.5 * b], [1.5, 8.6, 2.6 * b], [2.3, 1.3, 2.7 * b]],
    ];
    for (const [hip, knee, foot] of legs) {
      bone(root, hip, knee, 2.2 * b, 1.9 * b, legsCol);
      bone(root, knee, foot, 1.85 * b, 1.4 * b, armor >= 2 ? metal : legsCol, armor >= 2 ? 'metal' : undefined);
      box(root, 4.6, 2.4, 2.8 * b, boots, [foot[0] + 0.9, 1.2, foot[2]]);
      if (armor >= 2) ball(root, 1.5 * b, metal, knee, [1.1, 0.9, 1], 0, 'metal');
    }
  }

  // ---- torso
  if (o.skeleton) {
    limb(root, [0, 16, 0], [0, 28, 0], 0.8, 0.8, BONE);
    for (let i = 0; i < 4; i++) torus(root, 3.2 - i * 0.25, 0.4, BONE, [0, 26 - i * 2.2, 0], [Math.PI / 2, 0, 0], Math.PI * 1.6).scale.set(0.75, 1, b);
    box(root, 3, 2.4, 6.4, BONE, [0, 16.5, 0]);
  } else {
    box(root, 4.6, 3, 7.2 * b, o.robe ?? legsCol, [0, 16.8, 0]);
    cyl(root, 4.7, 3.8, 11.2, top, [0, 22.6, 0], undefined, 8, undefined, [0.74, 1, b]);
    if (armor >= 2) {
      cyl(root, 4.95, 4.1, 7.6, metal, [0.15, 24, 0], undefined, 8, 'metal', [0.76, 1, b]);
      box(root, 0.6, 5, 0.8, shade(metal, 0.25), [3.7, 24.5, 0], undefined, 'metal');
    }
    const belt = o.tabard || o.sash || o.cape ? st.leather : k.team;
    cyl(root, 3.95, 3.95, 1.5, belt, [0, 17.9, 0], undefined, 8, undefined, [0.78, 1, b]);
    box(root, 0.7, 1.4, 1.5, st.accent, [3.05, 17.9, 0], undefined, 'metal');
    if (o.tabard) {
      box(root, 0.5, 13, 4.6 * b, k.team, [3.65 * 0.95, 19.5, 0], [0, 0, 0.05]);
      box(root, 0.55, 13, 0.6, st.accent, [3.7 * 0.95, 19.5, 0], [0, 0, 0.05], 'shiny');
      box(root, 0.5, 9, 4.6 * b, shade(k.team, -0.2), [-3.3, 18.5, 0], [0, 0, -0.05]);
    }
    if (o.sash) {
      limb(root, [2.8, 27, -3.4 * b], [3.4, 18.5, 3.6 * b], 0.75, 0.75, k.team, 4);
      limb(root, [-2.8, 27, -3.4 * b], [-3.2, 18.5, 3.6 * b], 0.75, 0.75, k.team, 4);
      limb(root, [3.4, 18.2, 3.6 * b], [3.4, 13.5, 4.4 * b], 0.7, 0.4, k.team, 4);
    }
  }

  // ---- cape
  if (o.cape) {
    const c = typeof o.cape === 'string' ? o.cape : k.team;
    const cg = group(root, [-3.2, 0, 0], [0, 0, -0.1]);
    slab(cg, [[-4.6 * b, 28], [4.6 * b, 28], [6.2 * b, seated ? 14 : 5], [3, seated ? 13 : 3.5], [0, seated ? 14 : 5], [-3, seated ? 13 : 3.5], [-6.2 * b, seated ? 14 : 5]], 0.7, c, [0, 0, 0], [0, Math.PI / 2, 0]);
    torus(root, 2.4 * b, 0.6, st.accent, [0.8, 27.6, 0], [Math.PI / 2, 0, 0], Math.PI, 'metal');
  }

  // ---- pack
  if (o.pack) pack(rig, o.pack, { metal, leather: st.leather, glow: glow || st.glow, bulk: b });
  if (o.wings) wings(root, o.wings, o.wingColor ?? st.accent, [-3.5, 25, 0]);
  if (o.tail) {
    const n = o.ears === 'fox' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * 2.2;
      limb(root, [-3, 16, z], [-8, 13 + i, z * 1.6], 1.6, 2.4, o.tail);
      limb(root, [-8, 13 + i, z * 1.6], [-11, 18 + i * 1.5, z * 2], 2.4, 0.7, o.tail);
      ball(root, 1.2, '#f8f4ee', [-11, 18 + i * 1.5, z * 2], undefined, 0);
    }
  }

  // ---- arms
  const sh = (z: number): V3 => [0, 26.6, z * 4.9 * b];
  const armCol = o.skeleton ? BONE : arms;
  const armKind = armor >= 2 && !o.skeleton ? 'metal' : undefined;
  const arm = (z: number, hand: V3) => {
    const s0 = sh(z);
    const elbow: V3 = [(s0[0] + hand[0]) / 2 - 1.2, (s0[1] + hand[1]) / 2 - 1.2, z * Math.max(Math.abs(hand[2]), 5.4 * b) * 1.02];
    bone(root, s0, elbow, 1.65 * b, 1.4 * b, armCol, armKind);
    bone(root, elbow, hand, 1.4 * b, 1.15 * b, armCol, armKind);
    if (o.gauntlets) {
      box(root, 4.4, 4.2, 4.2, o.gauntlets, add(hand, [0.6, 0, 0]), [0, 0, -0.2], 'metal');
      glowBall(root, 0.9, glow || st.glow, add(hand, [2.9, 0, 0]));
    } else ball(root, 1.35, o.skeleton ? BONE : armor >= 2 ? shade(metal, -0.1) : skin, hand, undefined, 0, armor >= 2 ? 'metal' : undefined);
  };
  arm(1, rig.handR);
  arm(-1, rig.handL);
  if (armor >= 1 && !o.skeleton) {
    for (const z of [-1, 1]) {
      dome(root, 2.7 * b, metal, add(sh(z), [0, 0.3, 0]), [1.1, 0.8, 1], 'metal');
      if (armor >= 3) cone(root, 0.8, 3, metal, add(sh(z), [0, 2.2, z * 0.6]), [z * 0.4, 0, 0], 5, 'metal');
    }
  }

  // ---- head
  const bh = o.bigHead ?? 1;
  const R = 3.6 * bh;
  const hp: V3 = [0.4, 29.6 + R * 0.85, 0];
  rig.head = hp;
  if (!o.skeleton) cyl(root, 1.4, 1.6, 2.2, skin, [0.2, 29.2, 0], undefined, 6);
  const hg = group(root, hp);
  if (o.head === 'skull' || o.skeleton) {
    ball(hg, R * 0.95, BONE, [0, 0, 0], [1, 1.05, 0.9], 1);
    box(hg, R * 0.8, R * 0.6, R * 1.3, BONE, [R * 0.3, -R * 0.8, 0]);
    for (const z of [-1, 1]) {
      ball(hg, R * 0.3, '#0e0c0a', [R * 0.72, R * 0.05, z * R * 0.36], undefined, 0);
      if (o.eyes) glowBall(hg, 0.55, o.eyes, [R * 0.85, R * 0.05, z * R * 0.36]);
    }
    if (o.head === 'skull') dome(hg, R * 1.3, top, [-0.4, -0.2, 0], [1, 1.1, 1.05], undefined, [0, 0, 0.3], 0.6);
  } else {
    ball(hg, R, skin, [0, 0, 0], [1, 1.08, 0.95], 1);
    box(hg, 0.9, 1.1, 0.9, shade(skin, -0.12), [R * 0.98, -R * 0.12, 0]);
    if (o.mustache) for (const z of [-1, 1]) limb(hg, [R * 0.95, -R * 0.35, 0], [R * 0.6, -R * 0.75, z * R * 0.85], 0.8, 0.35, hairCol);
    if (o.ears) {
      for (const z of [-1, 1]) {
        if (o.ears === 'yordle') slab(hg, [[0, 0], [-R * 0.6, R * 0.45], [-R * 2.1, R * 0.1], [-R * 0.6, -R * 0.4]], 0.5, skin, [0, R * 0.25, z * R * 0.85], [z * -0.4, 0, 0.15]);
        else cone(hg, R * 0.32, R * 0.9, hairCol, [-R * 0.1, R * 1.05, z * R * 0.55], [z * -0.35, 0, 0], 4);
      }
    }
    if (o.hairdo && o.head !== 'bare') hair(hg, R, hairCol, o.hairdo);
    headgear(hg, R, o.head ?? 'bare', { metal, helm, hair: hairCol, team: k.team, accent: st.accent, skin, eyes: o.eyes, plume: o.plume ?? armor >= 2 });
    if (o.hairdo && o.head === 'bare') hair(hg, R, hairCol, o.hairdo);
  }

  // ---- gear
  const ws = o.weaponScale ?? 1;
  weapon(rig, o.weapon ?? 'none', { metal, glow, team: k.team, accent: st.accent, leather: st.leather, bulk: b, scale: ws });
  shield(rig, o.off ?? 'none', { metal, team: k.team, accent: st.accent, glow: glow || st.glow });
  if (glow && (o.weapon === 'none' || !o.weapon) && !o.gauntlets) glowBall(root, 1.3, glow, add(rig.handR, [0.8, 1.5, 0]));
  return rig;
}

/** Yordles: half-height, big heads and ears. */
export function yordle(k: K, o: H): Rig {
  return human(k, { ears: 'yordle', bigHead: 1.45, ...o, s: (o.s ?? 1) * 0.62 });
}
