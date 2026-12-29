/** 3D League structures: Nexus, Turret (village) and Inhibitor (hexgate). Origin = tile centre. */
import type * as THREE from 'three';
import { ball, box, cone, cyl, group, lathe, shade, torus, type V3 } from './base';

export const GOLD = '#c9a54e';
const NEUTRAL = '#a8b0b8';

/** Height (model units) of each structure's glowing core, for 2D glow overlays. */
export const CORE_Y = { nexus: 36, village: 52, hexgate: 22 } as const;

function crystal(p: THREE.Object3D, c: string, at: V3, r: number, h: number): void {
  cone(p, r, h, shade(c, 0.25), [at[0], at[1] + h / 2, at[2]], undefined, 4, 'shiny');
  cone(p, r, h * 0.8, shade(c, -0.15), [at[0], at[1] - h * 0.4, at[2]], [Math.PI, 0, 0], 4, 'shiny');
  ball(p, r * 0.55, shade(c, 0.6), at, undefined, 0, 'glow');
}

export function nexusModel(g: THREE.Group, owner: string | null, stone: string): void {
  const c = owner ?? NEUTRAL;
  const dark = shade(stone, -0.35);
  // Two-tier hex platform with gold trim and team-coloured rune slots.
  cyl(g, 15, 16.5, 3, dark, [0, 1.5, 0], undefined, 6);
  cyl(g, 15.3, 15.3, 0.8, GOLD, [0, 3.2, 0], undefined, 6, 'metal');
  cyl(g, 11, 13, 3.5, stone, [0, 5.3, 0], undefined, 6);
  cyl(g, 8.5, 8.5, 0.6, shade(c, -0.2), [0, 7.2, 0], undefined, 6, 'glow');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    box(g, 2.2, 0.6, 1.2, shade(c, 0.2), [Math.cos(a) * 14.4, 2.2, Math.sin(a) * 14.4], [0, -a, 0], 'glow');
  }
  // Curved stone-and-gold claws cradling the core.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = group(g, [Math.cos(a) * 9.5, 6, Math.sin(a) * 9.5], [0, -a, 0]);
    box(arm, 3.6, 12, 3, stone, [0, 6, 0], [0, 0, 0.18]);
    box(arm, 3, 10, 2.6, shade(stone, 0.1), [-1.3, 16.5, 0], [0, 0, 0.5]);
    cone(arm, 1.6, 6, GOLD, [-4.2, 23, 0], [0, 0, 0.9], 4, 'metal');
    box(arm, 3.8, 0.9, 3.2, GOLD, [0.4, 11.5, 0], [0, 0, 0.18], 'metal');
  }
  // Floating core crystal and a ring.
  crystal(g, c, [0, CORE_Y.nexus, 0], 6, 13);
  torus(g, 9, 0.7, GOLD, [0, CORE_Y.nexus - 4, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    crystal(g, c, [Math.cos(a) * 9, CORE_Y.nexus - 4, Math.sin(a) * 9], 1.4, 3);
  }
}

export function turretModel(g: THREE.Group, owner: string | null, stone: string): void {
  const c = owner ?? NEUTRAL;
  const dark = shade(stone, -0.3);
  // Square stepped footing.
  box(g, 22, 3, 22, dark, [0, 1.5, 0], [0, Math.PI / 4, 0]);
  box(g, 17, 4, 17, stone, [0, 5, 0], [0, Math.PI / 4, 0]);
  // Tapered tower shaft with gold bands.
  cyl(g, 4.6, 7.2, 26, stone, [0, 20, 0], undefined, 6);
  for (const y of [9.5, 20, 31]) cyl(g, y > 25 ? 5.2 : 7, y > 25 ? 5.2 : 7, 1.4, GOLD, [0, y, 0], undefined, 6, 'metal');
  // Shoulder plates.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sh = group(g, [Math.cos(a) * 6.5, 33, Math.sin(a) * 6.5], [0, -a, 0]);
    box(sh, 5, 3, 4, shade(stone, 0.12), [0, 0, 0], [0, 0, -0.4]);
    cone(sh, 1.5, 7, GOLD, [2.2, 4, 0], [0, 0, -0.5], 4, 'metal');
  }
  cyl(g, 6.5, 5, 4, shade(stone, -0.1), [0, 36, 0], undefined, 6);
  // Crystal cage on top.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    box(g, 1.2, 14, 1.2, GOLD, [Math.cos(a) * 4.5, 45, Math.sin(a) * 4.5], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2], 'metal');
  }
  crystal(g, c, [0, CORE_Y.village, 0], 3.6, 8);
  cone(g, 3, 5, GOLD, [0, 61, 0], undefined, 6, 'metal');
  // Team banners on the shaft.
  box(g, 0.5, 9, 4, c, [7.4, 15, 0], [0, 0, 0.13]);
  box(g, 4, 9, 0.5, c, [0, 15, 7.4], [-0.13, 0, 0]);
}

export function inhibitorModel(g: THREE.Group, owner: string | null, stone: string): void {
  const c = owner ?? NEUTRAL;
  // Round stepped dais.
  lathe(g, [[0, 0], [15, 0], [15, 2.5], [12.5, 3], [12, 5.5], [0, 5.5]], shade(stone, -0.15), [0, 0, 0], 10);
  cyl(g, 12.3, 12.3, 0.7, GOLD, [0, 5.6, 0], undefined, 10, 'metal');
  cyl(g, 8, 8, 0.4, shade(c, -0.1), [0, 6, 0], undefined, 10, 'glow');
  // Four stone ribs arching over the core.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rib = group(g, [Math.cos(a) * 10, 5, Math.sin(a) * 10], [0, -a, 0]);
    box(rib, 2.6, 14, 2.6, stone, [0.6, 7, 0], [0, 0, 0.25]);
    box(rib, 2.2, 8, 2.2, shade(stone, 0.12), [-1.8, 16, 0], [0, 0, 0.8]);
    box(rib, 2.8, 0.8, 2.8, GOLD, [0.2, 9, 0], [0, 0, 0.25], 'metal');
  }
  // Glowing orb core in a gold ring.
  ball(g, 5.5, shade(c, 0.35), [0, CORE_Y.hexgate, 0], undefined, 1, 'glow');
  torus(g, 7.5, 0.6, GOLD, [0, CORE_Y.hexgate, 0], [Math.PI / 2, 0, 0.3], undefined, 'metal');
}
