/** Champion models: hand-built from the kit with signature silhouettes (hats, weapons, mounts). */
import * as THREE from 'three';
import { ball, bone, box, cone, cyl, dome, ghostly, glowBall, group, halo, limb, shade, slab, torus, type V3 } from './base';
import { rider } from './creatures';
import { human, yordle, type Rig } from './kit';
import type { K } from './style';

type Draw = (k: K) => void;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** Champions stand a head taller than the troops they lead. */
const C = 1.12;

function at(_k: K, r: Rig, p: V3) {
  return group(r.root, p);
}

export const CHAMPION_LOOKS: Record<string, Draw> = {
  // ---------------------------------------------------------------- Bandle City
  teemo: (k) => {
    const r = yordle(k, { s: C, head: 'bare', skin: '#c89a6a', hair: '#c89a6a', top: '#4a7a3a', legs: '#4a7a3a', weapon: 'none', pack: 'quiver', sash: true });
    const h = at(k, r, r.head);
    // The scout cap with its goggles and a feather.
    dome(h, 5.6, '#4a7a3a', [0, 1.2, 0], [1.05, 0.9, 1.05], undefined, undefined, 0.5);
    box(h, 7, 0.6, 7.4, '#3a6a2e', [0.6, 1.4, 0]);
    for (const z of [-1, 1]) cyl(h, 1.2, 1.2, 1.2, '#c8b080', [4.6, 2.4, z * 1.8], [0, 0, Math.PI / 2], 8, 'metal');
    limb(h, [-3, 4, 2], [-6.5, 7.5, 3], 0.5, 0.2, '#e8402a');
    // Blowgun.
    limb(r.root, r.handR, add(r.handR, [9, 4, -1]), 0.45, 0.45, '#8a6a3a');
    // A mushroom by his feet.
    cyl(k.g, 1, 1.2, 3, '#f2e6d0', [6, 1.5, -6], undefined, 6);
    dome(k.g, 3, '#8a4ab0', [6, 3, -6]);
    for (const z of [-1, 1]) ball(k.g, 0.5, '#f2e6a0', [7, 4.8, -6 + z], undefined, 0);
  },
  tristana: (k) => {
    const r = yordle(k, { s: C, head: 'goggles', helm: '#ffcf5a', skin: '#e8b07a', hair: '#f2f0ea', hairdo: 'pony', top: '#4a6aa8', legs: '#6a4a30', weapon: 'none', sash: true });
    // Boomer: a cannon longer than she is tall, slung on the right shoulder.
    const g = group(r.root, add(r.handR, [-1, 7, 0]), [0, 0, -Math.PI / 2 + 0.12]);
    cyl(g, 2.4, 3, 20, '#3a3a3e', [0, 3, 0], undefined, 8, 'metal');
    torus(g, 2.9, 0.6, '#d9b04a', [0, 12.5, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
    torus(g, 3.1, 0.6, '#d9b04a', [0, -5.5, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
    cone(g, 2.4, 3, '#2a2a2e', [0, 14.6, 0], [Math.PI, 0, 0], 8, 'metal');
    box(g, 2, 3, 2.4, k.team, [2.4, 1, 0]);
  },
  lulu: (k) => {
    const r = yordle(k, { s: C, head: 'wizard', helm: '#5a2a9a', hair: '#c88ae8', hairdo: 'long', skin: '#b08ae0', top: '#5a2a9a', skirt: '#7a3ab0', weapon: 'staff', glow: '#ff7ae0' });
    // Pix, her faerie companion.
    glowBall(k.g, 1.4, '#ff9ae8', [-6, 26, 5]);
    for (const z of [-1, 1]) slab(k.g, [[0, 0], [-2, 3], [-3, 0]], 0.2, '#ffe0f8', [-6.5, 26.5, 5 + z * 0.6], [z * 0.8, 0, 0], 'glow');
    halo(r.root, 9, '#ff7ae0', 0.4, 0.35);
  },

  // ---------------------------------------------------------------- Bilgewater
  'miss-fortune': (k) => {
    const r = human(k, { s: C, head: 'tricorn', helm: '#7a2b24', hair: '#c8302a', hairdo: 'long', skin: '#e8c39e', top: '#7a2b24', legs: '#2a1a1a', boots: '#2a1a14', weapon: 'pistol', off: 'pistol', sash: true });
    slab(r.root, [[0, 0], [5, 0], [6, -14], [0, -13]], 0.4, '#5a1a18', [-2.6, 20, 0], [0, Math.PI / 2, 0]);
  },
  gangplank: (k) => {
    const r = human(k, { s: C, head: 'tricorn', helm: '#2a1a14', hair: '#e8e0d0', mustache: true, skin: '#d6ab86', top: '#6a1a1a', legs: '#2a2a3a', weapon: 'sword', off: 'pistol', cape: '#3a1010', bulk: 1.1, armor: 1, metal: '#8a8a86' });
    // A powder keg at his feet, an orange in hand.
    cyl(k.g, 3, 3, 5, '#7a5432', [7, 2.5, -7], undefined, 8);
    torus(k.g, 3.05, 0.35, '#3a3a3a', [7, 4, -7], [Math.PI / 2, 0, 0], undefined, 'metal');
    ball(k.g, 0.9, '#ffffff', [7, 5.6, -7], undefined, 0);
    ball(r.root, 1.3, '#ff9a2a', add(r.handL, [0.8, 1.2, 0]), undefined, 0);
  },
  illaoi: (k) => {
    const r = human(k, { s: C, head: 'bald', helm: '#d9b04a', hair: '#1a1410', hairdo: 'long', skin: '#8a5a3a', top: '#2a8a80', legs: '#3a6a5a', weapon: 'none', sash: true, bulk: 1.15 });
    // Her golden idol, and a tentacle of Nagakabouros rising beside her.
    const idol = group(r.root, add(r.handR, [1.5, 2, 0]));
    box(idol, 5, 5, 4, '#d9b04a', [0, 0, 0], undefined, 'metal');
    glowBall(idol, 1, '#3ad0c0', [2.6, 1, 0]);
    const pts: V3[] = [[-10, 0, -8], [-11, 8, -9], [-8, 16, -8], [-10, 24, -6], [-7, 30, -5]];
    for (let i = 0; i < pts.length - 1; i++) bone(k.g, pts[i], pts[i + 1], 2.6 - i * 0.5, 2.2 - i * 0.5, '#2a8a80', 'shiny');
    halo(k.g, 12, '#3ad0c0', 0.4, 0.35);
  },

  // ---------------------------------------------------------------- Demacia
  garen: (k) => {
    human(k, { s: C, head: 'bare', hair: '#3a2a1a', skin: '#e8c39e', armor: 3, metal: '#cfd6de', top: '#2f5ea8', weapon: 'greatsword', weaponScale: 1.15, tabard: true, cape: true, bulk: 1.2 });
  },
  lux: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#f2d880', hairdo: 'pony', skin: '#f2d0b0', top: '#e8eef4', skirt: '#2f5ea8', armor: 1, metal: '#e2c065', weapon: 'wand', glow: '#fff6a0', aura: '#fff6a0' });
    for (let i = 0; i < 3; i++) glowBall(r.root, 0.8, '#fff6a0', [Math.cos(i * 2.1) * 7, 24 + i * 3, Math.sin(i * 2.1) * 7]);
  },
  'jarvan-iv': (k) => {
    const r = human(k, { s: C, head: 'crown', hair: '#2a2016', skin: '#e8c39e', armor: 3, metal: '#e2c065', top: '#2f5ea8', weapon: 'banner', tabard: true, cape: true, bulk: 1.12 });
    cone(r.root, 1.2, 4, '#e2c065', add(r.handR, [-0.3, 20, 0]), undefined, 4, 'metal');
  },

  // ---------------------------------------------------------------- the Freljord
  ashe: (k) => {
    const r = human(k, { s: C, head: 'hood', helm: '#2f5a8c', hair: '#f2f0ea', skin: '#ecccae', top: '#2f5a8c', skirt: '#4f6a8c', weapon: 'bow', pack: 'quiver', cape: '#2f5a8c', glow: '#8fe0ff' });
    glowBall(r.root, 0.9, '#8fe0ff', add(r.handR, [6, 0, -3]));
    limb(r.root, r.handR, add(r.handR, [8, -0.5, -4]), 0.25, 0.25, '#bfeeff', 4, 'glow');
  },
  sejuani: (k) => {
    rider(k, 'boar', { s: C * 0.95, head: 'horned', metal: '#8d98a4', hair: '#e8e0d0', top: '#4a5a6a', armor: 2, weapon: 'mace', glow: '#8fe0ff', cape: '#6a4a32' });
  },
  braum: (k) => {
    const r = human(k, { s: C, head: 'bald', hair: '#2a1a12', mustache: true, skin: '#e8c39e', top: '#a8302a', legs: '#4a3a2a', weapon: 'none', bulk: 1.35 });
    // The vault door.
    const d = group(r.root, add(r.handL, [3, 1, 2]), [0, Math.PI / 2 - 0.55, 0]);
    box(d, 13, 17, 2, '#8d98a4', [0, 0, 0], undefined, 'metal');
    torus(d, 4, 0.8, '#5a6470', [0, 0, 1.2], undefined, undefined, 'metal');
    for (let i = 0; i < 4; i++) box(d, 0.6, 9, 0.6, '#5a6470', [0, 0, 1.6], [0, 0, (i * Math.PI) / 4], 'metal');
    for (const y of [-6, 6]) box(d, 13.4, 1.2, 2.4, '#5a6470', [0, y, 0], undefined, 'metal');
    box(r.root, 2, 2, 8, k.team, [3, 18, 0]);
  },

  // ---------------------------------------------------------------- Icathia / the Void
  kaisa: (k) => {
    const r = human(k, { s: C, head: 'veil', helm: '#3d2a5e', hair: '#1a1420', skin: '#d6ab86', eyes: '#ff4aff', top: '#3d2a5e', legs: '#2a1a3a', boots: '#7a4aba', armor: 2, metal: '#5a3a8a', weapon: 'none', glow: '#ff4aff' });
    // Shoulder launchers of the living suit.
    for (const z of [-1, 1]) {
      const p = group(r.root, [-1, 28, z * 6]);
      box(p, 4, 3, 3, '#5a3a8a', [0, 0, 0], [0, 0, 0.4], 'metal');
      for (let i = 0; i < 3; i++) glowBall(p, 0.5, '#ff4aff', [1.6, 1 - i * 0.9, 0]);
    }
    for (let i = 0; i < 4; i++) glowBall(r.root, 0.9, '#ff4aff', [6 + Math.cos(i) * 3, 22 + i * 2, 4 + Math.sin(i) * 3]);
  },
  malzahar: (k) => {
    const r = human(k, { s: C, head: 'hood', helm: '#5a2a8a', eyes: '#ff4aff', top: '#5a2a8a', robe: '#3d2a5e', weapon: 'orb', glow: '#ff4aff', hover: 4, aura: '#c44aff' });
    // A voidling familiar.
    ball(k.g, 2.6, '#3d2a5e', [-8, 16, 6], undefined, 1, 'shiny');
    glowBall(k.g, 0.8, '#ff4aff', [-6, 16.5, 6]);
    torus(r.root, 6, 0.4, '#d9b04a', [0, 28, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
  },
  chogath: (k) => {
    const g = group(k.g, [0, 0, 0], undefined, [1.25, 1.25, 1.25]);
    const body = '#4a2a6a';
    for (const z of [-1, 1]) {
      bone(g, [-2, 14, z * 5], [1, 7, z * 6.5], 3.2, 2.6, body);
      bone(g, [1, 7, z * 6.5], [0, 1, z * 6.5], 2.6, 2.2, body);
      for (const d of [-1, 0, 1]) cone(g, 0.6, 2.4, '#e8d8f2', [2.4, 0.6, z * 6.5 + d], [0, 0, -Math.PI / 2], 4);
    }
    ball(g, 1, body, [0, 19, 0], [9, 9.5, 8.5], 1, 'shiny');
    ball(g, 1, '#8a6aa8', [4, 16, 0], [5.6, 6.6, 6.4], 1, 'shiny');
    for (let i = 0; i < 6; i++) cone(g, 1.4, 6, '#e8d8f2', [-6 + i * 2.2, 27 - Math.abs(i - 2.5) * 0.8, (i % 2 ? 1 : -1) * 2], [(i % 2 ? 1 : -1) * 0.3, 0, 0.5], 4, 'shiny');
    // Huge maw.
    const H = group(g, [8, 22, 0]);
    box(H, 9, 6, 9, body, [0, 2, 0], undefined, 'shiny');
    box(H, 9, 3, 8, '#2a1a3a', [0.6, -2.4, 0], [0, 0, 0.3], 'shiny');
    box(H, 0.8, 2.6, 7, '#ff3a6a', [4.4, -0.4, 0]);
    for (let i = 0; i < 4; i++) cone(H, 0.5, 2, '#f2ece0', [4.4, 0.6, -2.4 + i * 1.6], [Math.PI, 0, 0], 4);
    for (const z of [-1, 1]) glowBall(H, 0.8, '#c44aff', [4, 4, z * 2.6]);
    for (const z of [-1, 1]) {
      bone(g, [3, 25, z * 8], [9, 15, z * 11], 2.4, 2, body);
      for (const d of [-1, 0, 1]) limb(g, [9, 15, z * 11 + d], [13, 13, z * 11 + d * 1.6], 0.6, 0.1, '#e8d8f2');
    }
    halo(k.g, 16, '#c44aff', 0.4, 0.3);
  },

  // ---------------------------------------------------------------- Ionia
  yasuo: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#2a2228', hairdo: 'pony', skin: '#e0b890', top: '#3a5a8a', legs: '#2a2a3a', armor: 1, metal: '#8a8a90', weapon: 'katana', sash: true });
    torus(r.root, 9, 0.4, '#cfeef8', [0, 4, 0], [Math.PI / 2 - 0.3, 0, 0], Math.PI * 1.4, 'glow');
    torus(r.root, 6, 0.3, '#cfeef8', [2, 10, 0], [Math.PI / 2 - 0.5, 0.3, 0], Math.PI * 1.2, 'glow');
  },
  ahri: (k) => {
    human(k, { s: C, head: 'bare', ears: 'fox', hair: '#2a1a24', hairdo: 'flow', skin: '#f2d0b0', top: '#e8e0f0', skirt: '#c84a6a', weapon: 'orb', glow: '#7ae0ff', tail: '#f8f4ee', aura: '#ff9ae8' });
    // Six more tails fanned out behind the three the kit draws: nine in all.
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 2.4;
      limb(k.g, [-3.4 * C, 17 * C, z * 0.4], [-9 * C, (11 + (i % 3) * 3) * C, z * 1.3], 1.4, 2.2, '#f8f4ee');
      limb(k.g, [-9 * C, (11 + (i % 3) * 3) * C, z * 1.3], [-12 * C, (15 + (i % 3) * 4) * C, z * 1.9], 2.2, 0.5, '#f8f4ee');
    }
  },
  irelia: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#1a1a24', hairdo: 'flow', skin: '#ecc8a0', top: '#b83a5a', skirt: '#2fa89a', armor: 1, metal: '#e2c065', weapon: 'none', glow: '#ffd75a' });
    // Her floating blades fanned behind her.
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      slab(r.root, [[-0.8, 0], [0.8, 0], [0.4, 9], [0, 11], [-0.4, 9]], 0.4, '#e2c065', [-4 + Math.sin(a) * 2, 26 + Math.cos(a) * 4, Math.sin(a) * 9], [a * 0.8, 0, 0.3], 'metal');
    }
  },

  // ---------------------------------------------------------------- Noxus
  darius: (k) => {
    human(k, { s: C, head: 'bare', hair: '#2a2220', skin: '#d6ab86', armor: 3, metal: '#4a4a52', top: '#8a1c1c', weapon: 'greataxe', weaponScale: 1.2, cape: '#5a0a0a', bulk: 1.25, mustache: false });
  },
  katarina: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#c8302a', hairdo: 'long', skin: '#ecccae', top: '#1a1a1e', legs: '#1a1a1e', armor: 1, metal: '#5a5962', weapon: 'daggers', sash: true });
    for (let i = 0; i < 3; i++) slab(k.g, [[-0.3, 0], [0.3, 0], [0, 5]], 0.3, '#c8ccd2', [Math.cos(i * 2.1) * 8, 4 + i, Math.sin(i * 2.1) * 8], [0, 0, Math.PI * 0.9], 'metal');
    void r;
  },
  swain: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#3a3a3a', mustache: true, skin: '#d6ab86', top: '#1a1a1e', robe: '#2a1a1a', armor: 1, metal: '#5a1a1a', weapon: 'none', cape: '#3a0a0a', glow: '#ff2a2a', gauntlets: '#5a1a1a' });
    // His ravens.
    for (const [x, y, z] of [[-6, 34, 3], [5, 38, -4], [-2, 40, -7]] as const) {
      ball(r.root, 1.4, '#141418', [x, y, z], [1.4, 0.8, 0.9], 0);
      for (const s of [-1, 1]) slab(r.root, [[0, 0], [-3, 1.5], [-2, -0.5]], 0.2, '#141418', [x, y, z + s * 0.6], [s * 0.9, 0, 0]);
      glowBall(r.root, 0.3, '#ff2a2a', [x + 1.4, y + 0.4, z]);
    }
  },

  // ---------------------------------------------------------------- Piltover
  caitlyn: (k) => {
    human(k, { s: C, head: 'tophat', helm: '#5a2a7a', hair: '#2a1a24', skin: '#ecccae', top: '#5a2a7a', legs: '#2a2a3a', boots: '#2a1a14', weapon: 'rifle', weaponScale: 1.15, metal: '#c9a75a', glow: '#4ad0ff' });
  },
  jayce: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#3a2a1a', skin: '#e8c39e', top: '#e8e0d0', legs: '#2a3a5a', armor: 1, metal: '#c9a75a', weapon: 'none', bulk: 1.1, cape: '#2a4a7a' });
    // The Mercury Hammer.
    const g = group(r.root, r.handR, [0, 0, -0.35]);
    limb(g, [0, -3, 0], [0, 14, 0], 0.7, 0.7, '#c9a75a', 6, 'metal');
    box(g, 9, 5, 5, '#c9a75a', [0, 15.5, 0], undefined, 'metal');
    box(g, 9.4, 1.6, 5.2, '#2a4a7a', [0, 15.5, 0], undefined, 'metal');
    for (const s of [-1, 1]) glowBall(g, 1.3, '#4ad0ff', [s * 4.8, 15.5, 0]);
  },
  vi: (k) => {
    human(k, { s: C, head: 'goggles', helm: '#ff7ab0', hair: '#ff6aa8', hairdo: 'short', skin: '#ecccae', top: '#c8302a', legs: '#2a2a3a', armor: 1, metal: '#c9a75a', weapon: 'fist', gauntlets: '#c9a75a', glow: '#4ad0ff', bulk: 1.1 });
  },

  // ---------------------------------------------------------------- the Shadow Isles
  thresh: (k) => {
    ghostly('#3ddc97', 0.88, () => {
      const r = human(k, { s: C * 1.05, head: 'skull', eyes: '#3ddc97', top: '#1a2622', robe: '#26332f', armor: 2, metal: '#4f5f5c', weapon: 'lantern', glow: '#3ddc97', hover: 2, bulk: 1.1 });
      // The hook and chain over his shoulder.
      limb(r.root, r.handL, add(r.handL, [-4, 12, -2]), 0.4, 0.4, '#5a6a64', 4, 'metal');
      slab(r.root, [[0, 0], [3, 3], [1, 6], [-2, 5], [0, 3]], 0.5, '#8a9a94', add(r.handL, [-4, 12, -2]), undefined, 'metal');
    });
  },
  hecarim: (k) => {
    rider(k, 'centaur', { s: C, head: 'hornhelm', eyes: '#3ddc97', armor: 3, metal: '#4f5f5c', top: '#26332f', weapon: 'glaive', glow: '#3ddc97' });
  },
  kalista: (k) => {
    ghostly('#4ae8c8', 0.8, () => {
      human(k, { s: C, head: 'helm', helm: '#2a4a40', eyes: '#4ae8c8', hair: '#1a2a26', hairdo: 'pony', armor: 2, metal: '#4f5f5c', top: '#26332f', skirt: '#1a2622', weapon: 'spear', glow: '#4ae8c8', hover: 2, cape: '#1a2622' });
    });
    for (let i = 0; i < 3; i++) limb(k.g, [6 + i * 2, 2, -6 + i * 2], [8 + i * 2, 10, -6 + i * 2], 0.3, 0.3, '#4ae8c8', 4, 'glow');
  },

  // ---------------------------------------------------------------- Shurima
  azir: (k) => {
    const r = human(k, { s: C * 1.05, head: 'falcon', helm: '#d9a93a', eyes: '#ffd75a', skin: '#b47a4c', armor: 2, metal: '#d9a93a', top: '#2a7ea8', weapon: 'sunstaff', glow: '#ffd75a', cape: '#2a7ea8', wings: 'feather', wingColor: '#d9a93a' });
    // A sand soldier beside him.
    const s = group(k.g, [-8, 0, -9], undefined, [0.6, 0.6, 0.6]);
    human({ ...k, g: s }, { head: 'guardhelm', helm: '#c8a060', eyes: '#ffd75a', armor: 1, top: '#c8a060', skin: '#c8a060', weapon: 'spear', metal: '#d9a93a' });
    void r;
  },
  nasus: (k) => {
    const r = human(k, { s: C * 1.08, head: 'nemes', helm: '#2a3a6a', skin: '#8a6a4a', top: '#d9a93a', robe: '#ece0c4', armor: 2, metal: '#d9a93a', weapon: 'glaive', glow: '#c44aff', bulk: 1.2, eyes: '#c44aff' });
    // The jackal head.
    const h = at(k, r, r.head);
    cone(h, 2, 6, '#8a6a4a', [5.6, -1, 0], [0, 0, -Math.PI / 2], 6);
    ball(h, 0.8, '#141010', [8.6, -1, 0], undefined, 0);
    for (const z of [-1, 1]) cone(h, 1.4, 5, '#6a4a32', [-0.5, 5.5, z * 2], [z * -0.2, 0, -0.1], 4);
  },
  sivir: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#2a1a10', hairdo: 'pony', skin: '#b47a4c', top: '#ece0c4', legs: '#a86a3a', armor: 1, metal: '#d9a93a', weapon: 'none', sash: true });
    // The chakram crossblade.
    const g = group(r.root, add(r.handR, [2, 3, 1]), [0.3, 0, 0.2]);
    torus(g, 4.5, 0.8, '#d9a93a', [0, 0, 0], undefined, undefined, 'metal');
    for (let i = 0; i < 3; i++) slab(g, [[0, 0], [2, 1], [7, 0], [2, -1]], 0.4, '#e8e4d8', [0, 0, 0], [0, 0, (i * Math.PI * 2) / 3], 'metal');
  },

  // ---------------------------------------------------------------- Zaun
  jinx: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#3a7ad8', hairdo: 'twin', skin: '#f2d8d0', top: '#2a2a3a', legs: '#c8302a', boots: '#1a1a1e', weapon: 'none', sash: true });
    // Fishbones, the shark-mouthed rocket launcher.
    const g = group(r.root, add(r.handR, [-2, 8, 0]), [0, 0, -Math.PI / 2 + 0.1]);
    cyl(g, 2.8, 2.8, 16, '#4a8a6a', [0, 2, 0], undefined, 8, 'metal');
    cone(g, 3.6, 4, '#4a8a6a', [0, 12, 0], undefined, 8, 'metal');
    for (let i = 0; i < 5; i++) cone(g, 0.4, 1.4, '#ffffff', [2.2, 9.4, -1.6 + i * 0.8], [0, 0, Math.PI / 2], 4);
    for (const z of [-1, 1]) ball(g, 0.7, '#ff4a6a', [1.6, 11, z * 2.2], undefined, 0);
    slab(g, [[0, 0], [3, -3], [3, 2]], 0.5, '#ff6ab0', [0, -6, 2.6]);
  },
  ekko: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#f2f0ea', hairdo: 'spiky', skin: '#8a5a3a', top: '#2a6a6a', legs: '#3a3a3a', weapon: 'club', glow: '#4ae8d8', sash: true });
    // The Z-Drive on his back, and an after-image.
    box(r.root, 3, 6, 5, '#4a4a4a', [-4.2, 24, 0], undefined, 'metal');
    glowBall(r.root, 1.4, '#4ae8d8', [-5.8, 24, 0]);
    ghostly('#4ae8d8', 0.25, () => {
      const echo = group(k.g, [-9, 0, -8]);
      human({ ...k, g: echo }, { s: C, head: 'bare', hair: '#f2f0ea', hairdo: 'spiky', skin: '#8a5a3a', top: '#2a6a6a', weapon: 'club' });
    });
  },
  singed: (k) => {
    const r = human(k, { s: C, head: 'bald', hair: '#d8d0c0', skin: '#c8b8a0', top: '#3f4a3c', legs: '#4a3426', boots: '#2a2a22', armor: 1, metal: '#6c6a5a', weapon: 'none', pack: 'tank', glow: '#9eff3a' });
    const h = at(k, r, r.head);
    for (const z of [-1, 1]) cyl(h, 1.1, 1.1, 1.2, '#4a3a2a', [3.6, 0.8, z * 1.4], [0, 0, Math.PI / 2], 8, 'metal');
    for (const z of [-1, 1]) glowBall(h, 0.7, '#9eff3a', [4.3, 0.8, z * 1.4]);
    // The trail of poison gas.
    for (let i = 0; i < 6; i++) ball(k.g, 3 + i * 0.5, '#9eff3a', [-8 - i * 3.5, 3 + (i % 2) * 2, (i % 3) - 1], undefined, 0, 'glow').material = shadeGas(i);
  },
};

const gasMats: THREE.Material[] = [];
function shadeGas(i: number): THREE.Material {
  if (!gasMats[i]) gasMats[i] = new THREE.MeshBasicMaterial({ color: new THREE.Color(shade('#9eff3a', -i * 0.08)), transparent: true, opacity: 0.45 - i * 0.05, depthWrite: false });
  return gasMats[i];
}
