/** Champion models: hand-built from the kit with signature silhouettes (hats, weapons, mounts). */
import { ball, bone, box, cone, cyl, dome, ghostly, glowBall, group, halo, limb, slab, torus, type V3 } from './base';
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

const LOOKS: Record<string, Draw> = {
  // ---------------------------------------------------------------- Bandle City
  teemo: (k) => {
    const r = yordle(k, { s: C, head: 'bare', skin: '#c89a6a', hair: '#c89a6a', top: '#4a7a3a', legs: '#4a7a3a', weapon: 'none', pack: 'quiver', sash: true });
    const h = at(k, r, r.head);
    // The scout cap with its goggles and a feather.
    dome(h, 5.6, '#4a7a3a', [0, 1.2, 0], [1.05, 0.9, 1.05], undefined, undefined, 0.5);
    box(h, 7, 0.6, 7.4, '#3a6a2e', [0.6, 1.4, 0]);
    for (const z of [-1, 1]) cyl(h, 1.2, 1.2, 1.2, '#c8b080', [4.6, 2.4, z * 1.8], [0, 0, Math.PI / 2], 8, 'metal');
    limb(h, [-3, 4, 2], [-6.5, 7.5, 3], 0.5, 0.2, '#e8402a');
    // Scout pack with a rolled bedroll and a bag of spare mushrooms.
    box(r.root, 3.4, 5, 5, '#6a4a30', [-4.2, 13, 0]);
    cyl(r.root, 1.2, 1.2, 6, '#c8b080', [-4.2, 16.2, 0], [Math.PI / 2, 0, 0], 8);
    // Blowgun with a dart.
    limb(r.root, r.handR, add(r.handR, [9, 4, -1]), 0.5, 0.5, '#8a6a3a', 6);
    torus(r.root, 0.6, 0.2, '#d9b04a', add(r.handR, [4.5, 2, -0.5]), [0, 0, Math.PI / 2 + 0.4], undefined, 'metal');
    // Noxious mushrooms by his feet.
    for (const [x, z, sc] of [[6, -6, 1], [-6, 7, 0.75]] as const) {
      cyl(k.g, 1 * sc, 1.2 * sc, 3 * sc, '#f2e6d0', [x, 1.5 * sc, z], undefined, 6);
      dome(k.g, 3 * sc, '#8a4ab0', [x, 3 * sc, z]);
      for (const d of [-1, 1]) ball(k.g, 0.5 * sc, '#f2e6a0', [x + 1, 4.8 * sc, z + d * sc], undefined, 0);
    }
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

  // ---------------------------------------------------------------- Bilgewater
  'miss-fortune': (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#c8302a', hairdo: 'long', skin: '#e8c39e', top: '#7a2b24', legs: '#2a1a1a', boots: '#2a1a14', weapon: 'pistol', off: 'pistol', sash: true });
    const h = at(k, r, r.head);
    // Wide-brimmed captain's hat with a white plume.
    cyl(h, 6.4, 6.4, 0.6, '#5a1a18', [0, 3.4, 0], [0, 0, 0.12], 12);
    cyl(h, 3.2, 3.8, 3.6, '#7a2b24', [-0.4, 5.4, 0], undefined, 10);
    torus(h, 3.7, 0.35, '#d9b04a', [-0.4, 4, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
    limb(h, [-2, 6, 2.8], [-8, 9, 4], 1.1, 0.2, '#f2f0ea');
    // Long coat tails.
    slab(r.root, [[0, 0], [5, 0], [6, -14], [0, -13]], 0.4, '#5a1a18', [-2.6, 20, 0], [0, Math.PI / 2, 0]);
    // Smoke from both barrels.
    for (const hand of [r.handR, r.handL]) ball(r.root, 1.1, '#e8e4dc', add(hand, [7, 1.4, 0]), undefined, 0, 'glow');
  },
  gangplank: (k) => {
    const r = human(k, { s: C, head: 'tricorn', helm: '#2a1a14', hair: '#e8e0d0', mustache: true, skin: '#d6ab86', top: '#6a1a1a', legs: '#2a2a3a', weapon: 'sword', off: 'pistol', cape: '#3a1010', bulk: 1.1, armor: 1, metal: '#8a8a86' });
    // A powder keg at his feet, an orange in hand.
    cyl(k.g, 3, 3, 5, '#7a5432', [7, 2.5, -7], undefined, 8);
    torus(k.g, 3.05, 0.35, '#3a3a3a', [7, 4, -7], [Math.PI / 2, 0, 0], undefined, 'metal');
    ball(k.g, 0.9, '#ffffff', [7, 5.6, -7], undefined, 0);
    ball(r.root, 1.3, '#ff9a2a', add(r.handL, [0.8, 1.2, 0]), undefined, 0);
  },

  // ---------------------------------------------------------------- Demacia
  garen: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#3a2a1a', skin: '#e8c39e', armor: 3, metal: '#cfd6de', top: '#2f5ea8', weapon: 'greatsword', weaponScale: 1.3, tabard: true, cape: true, bulk: 1.25 });
    // Massive Demacian pauldrons with gold trim and a winged crest.
    for (const z of [-1, 1]) {
      dome(r.root, 4.2, '#cfd6de', [0, 28.5, z * 6.6], [1.1, 0.8, 1], 'metal');
      torus(r.root, 4.1, 0.45, '#e2c065', [0, 28.2, z * 6.6], [Math.PI / 2, 0, 0], undefined, 'metal');
    }
    slab(r.root, [[0, 0], [2.4, 2], [3, 0.4], [1.6, -1.6]], 0.5, '#e2c065', [3.6, 23, 0], [0, -Math.PI / 2, 0], 'metal');
    // Judgment: a spinning blur around his feet.
    torus(k.g, 11, 0.45, '#e8eef4', [0, 7, 0], [Math.PI / 2 - 0.15, 0, 0], Math.PI * 1.3, 'glow');
  },
  lux: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#f2d880', hairdo: 'pony', skin: '#f2d0b0', top: '#e8eef4', skirt: '#2f5ea8', armor: 1, metal: '#e2c065', weapon: 'none', glow: '#fff6a0', aura: '#fff6a0' });
    const h = at(k, r, r.head);
    // Gold circlet.
    torus(h, 3.6, 0.35, '#e2c065', [0, 2.6, 0], [Math.PI / 2, 0, 0.12], undefined, 'metal');
    glowBall(h, 0.6, '#9fd8ff', [3.6, 2.9, 0]);
    // The Prismatic Wand: gold shaft crowned with a radiant crystal.
    const w = group(r.root, r.handR, [0, 0, -0.25]);
    limb(w, [0, -4, 0], [0, 14, 0], 0.5, 0.6, '#e2c065', 6, 'metal');
    torus(w, 2.2, 0.4, '#e2c065', [0, 16, 0], [0, Math.PI / 2, 0], undefined, 'metal');
    glowBall(w, 1.5, '#fff6a0', [0, 16, 0]);
    for (let i = 0; i < 4; i++) cone(w, 0.35, 2.6, '#fff6a0', [Math.cos(i * 1.57) * 3, 16 + Math.sin(i * 1.57) * 3, 0], [0, 0, i * 1.57 - Math.PI / 2], 4, 'glow');
    for (let i = 0; i < 3; i++) glowBall(r.root, 0.8, '#fff6a0', [Math.cos(i * 2.1) * 7, 24 + i * 3, Math.sin(i * 2.1) * 7]);
  },

  // ---------------------------------------------------------------- the Freljord
  ashe: (k) => {
    const r = human(k, { s: C, head: 'hood', helm: '#2f5a8c', hair: '#f2f0ea', skin: '#ecccae', top: '#2f5a8c', skirt: '#4f6a8c', weapon: 'none', pack: 'quiver', cape: '#2f5a8c', glow: '#8fe0ff' });
    // White fur mantle.
    torus(r.root, 5.2, 1.6, '#f2f0ea', [0, 28, 0], [Math.PI / 2, 0, 0], undefined, 'matte');
    // Avarosan bow of True Ice, drawn with a crystal arrow.
    const b = group(r.root, r.handL, [0, 0, 0]);
    for (const s of [-1, 1]) {
      bone(b, [0, 0, 0], [-1.6, s * 7, 0], 0.6, 0.4, '#bfeeff', 'shiny');
      bone(b, [-1.6, s * 7, 0], [0.4, s * 11, 0], 0.4, 0.25, '#bfeeff', 'shiny');
      cone(b, 0.6, 2.2, '#e8fbff', [0.6, s * 11.6, 0], [0, 0, s > 0 ? 0 : Math.PI], 4, 'glow');
    }
    limb(b, [0.4, 11, 0], [-6, 0, 0], 0.12, 0.12, '#e8fbff', 4, 'glow');
    limb(b, [0.4, -11, 0], [-6, 0, 0], 0.12, 0.12, '#e8fbff', 4, 'glow');
    limb(b, [-6, 0, 0], [5, 0, 0], 0.3, 0.3, '#bfeeff', 4, 'glow');
    cone(b, 0.9, 2.6, '#8fe0ff', [6.2, 0, 0], [0, 0, -Math.PI / 2], 4, 'glow');
    glowBall(b, 0.9, '#8fe0ff', [0, 0, 0]);
  },
  sejuani: (k) => {
    rider(k, 'boar', { s: C * 0.95, head: 'horned', metal: '#8d98a4', hair: '#e8e0d0', top: '#4a5a6a', armor: 2, weapon: 'mace', glow: '#8fe0ff', cape: '#6a4a32' });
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
    const r = human(k, { s: C, head: 'bare', hair: '#2a2228', hairdo: 'pony', skin: '#e0b890', top: '#3a5a8a', legs: '#2a2a3a', armor: 1, metal: '#8a8a90', weapon: 'katana', weaponScale: 1.15, sash: true });
    // One heavy pauldron on the right shoulder, bare left arm.
    dome(r.root, 4, '#6a6a72', [0, 28.5, 6.6], [1.1, 0.9, 1], 'metal');
    for (let i = 0; i < 3; i++) box(r.root, 5, 0.8, 4.6, '#4a4a52', [0, 26.6 - i * 1.4, 7.2], [0.35, 0, 0], 'metal');
    // Wind-wrapped scabbard at the hip, and a short wild mane.
    limb(r.root, [-1, 15, -4], [-8, 9, -5], 0.7, 0.6, '#2a2a3a', 6);
    // Steel Tempest swirls.
    torus(r.root, 9, 0.4, '#cfeef8', [0, 4, 0], [Math.PI / 2 - 0.3, 0, 0], Math.PI * 1.4, 'glow');
    torus(r.root, 6, 0.3, '#cfeef8', [2, 10, 0], [Math.PI / 2 - 0.5, 0.3, 0], Math.PI * 1.2, 'glow');
    torus(r.root, 3.5, 0.25, '#cfeef8', [3, 15, 0], [Math.PI / 2 - 0.7, 0.4, 0], Math.PI * 1.1, 'glow');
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

  // ---------------------------------------------------------------- Noxus
  darius: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#2a2220', skin: '#d6ab86', armor: 3, metal: '#4a4a52', top: '#8a1c1c', weapon: 'none', cape: '#5a0a0a', bulk: 1.3, mustache: false });
    // Spiked Noxian pauldrons.
    for (const z of [-1, 1]) {
      dome(r.root, 4.4, '#3a3a42', [0, 28.5, z * 6.8], [1.1, 0.85, 1], 'metal');
      for (let i = 0; i < 3; i++) cone(r.root, 0.8, 3.6, '#8a8a92', [-1.6 + i * 1.6, 31.5, z * 7.4], [z * 0.5, 0, 0], 4, 'metal');
    }
    // The great axe Noxus: a long haft with a huge crescent blade.
    const g = group(r.root, r.handR, [0, 0, -0.2]);
    limb(g, [0, -10, 0], [0, 22, 0], 0.7, 0.7, '#3a2a22', 6);
    slab(g, [[0, 0], [7, -4], [10, 3], [8, 10], [3, 12], [0, 8]], 0.8, '#5a5962', [0.4, 12, -0.4], undefined, 'metal');
    slab(g, [[7, -4], [10, 3], [8, 10], [9, 3]], 0.9, '#c8ccd2', [0.4, 12, -0.45], undefined, 'metal');
    cone(g, 1, 4, '#5a5962', [0, 24, 0], undefined, 4, 'metal');
    slab(g, [[0, 0], [-3, 1.6], [-3.6, -1.6]], 0.7, '#5a5962', [-0.4, 16, -0.35], undefined, 'metal');
  },
  katarina: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#c8302a', hairdo: 'long', skin: '#ecccae', top: '#1a1a1e', legs: '#1a1a1e', armor: 1, metal: '#5a5962', weapon: 'daggers', sash: true });
    // Leather harness with a bandolier of throwing knives.
    for (let i = 0; i < 5; i++) slab(r.root, [[-0.25, 0], [0.25, 0], [0, 3]], 0.25, '#c8ccd2', [2.4, 18 + i * 1.5, -3 + i * 1.5], [0, 0, 0.2], 'metal');
    box(r.root, 1, 1.4, 1, '#8a1c1c', [3.1, 27, 3]);
    // Death Lotus: a halo of spinning blades.
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      slab(k.g, [[-0.35, 0], [0.35, 0], [0, 4.5]], 0.25, '#c8ccd2', [Math.cos(a) * 10, 14, Math.sin(a) * 10], [Math.PI / 2, 0, a], 'metal');
    }
    torus(k.g, 10, 0.25, '#ff3a3a', [0, 14, 0], [Math.PI / 2, 0, 0], Math.PI * 1.6, 'glow');
  },

  // ---------------------------------------------------------------- Piltover
  caitlyn: (k) => {
    const r = human(k, { s: C, head: 'tophat', helm: '#5a2a7a', hair: '#2a1a24', hairdo: 'long', skin: '#ecccae', top: '#5a2a7a', legs: '#2a2a3a', boots: '#2a1a14', weapon: 'none', metal: '#c9a75a', glow: '#4ad0ff' });
    // Hextech sniper rifle, longer than she is tall, with a scope.
    const g = group(r.root, add(r.handR, [0, 1, 0]), [0, 0, -Math.PI / 2 + 0.25]);
    limb(g, [0, -6, 0], [0, 22, 0], 0.55, 0.45, '#3a3a42', 6, 'metal');
    box(g, 1.8, 8, 1.6, '#6a3a22', [0, -6, 0]);
    box(g, 1.2, 3, 1.4, '#c9a75a', [-0.4, 18, 0], undefined, 'metal');
    cyl(g, 0.8, 0.8, 6, '#c9a75a', [1.6, 6, 0], undefined, 8, 'metal');
    glowBall(g, 0.6, '#4ad0ff', [1.6, 9.2, 0]);
    // Yordle snap trap by her feet.
    torus(k.g, 2.6, 0.5, '#c9a75a', [7, 0.6, 6], [Math.PI / 2, 0, 0], undefined, 'metal');
    glowBall(k.g, 0.6, '#4ad0ff', [7, 1, 6]);
  },
  vi: (k) => {
    human(k, { s: C, head: 'goggles', helm: '#ff7ab0', hair: '#ff6aa8', hairdo: 'short', skin: '#ecccae', top: '#c8302a', legs: '#2a2a3a', armor: 1, metal: '#c9a75a', weapon: 'fist', gauntlets: '#c9a75a', glow: '#4ad0ff', bulk: 1.1 });
  },

  // ---------------------------------------------------------------- the Shadow Isles
  thresh: (k) => {
    ghostly('#3ddc97', 0.88, () => {
      const r = human(k, { s: C * 1.05, head: 'skull', eyes: '#3ddc97', top: '#1a2622', robe: '#26332f', armor: 2, metal: '#4f5f5c', weapon: 'lantern', glow: '#3ddc97', hover: 2, bulk: 1.1 });
      // Iron collar spikes.
      for (let i = 0; i < 5; i++) cone(r.root, 0.7, 3.6, '#4f5f5c', [-2 + Math.cos(i * 1.2), 31, -4 + i * 2], [0, 0, 0.4], 4, 'metal');
      // The hook and a long chain looping to the ground.
      const pts: V3[] = [add(r.handL, [0, 0, 0]), [8, 10, -8], [12, 2, -6], [16, 1, 0]];
      for (let i = 0; i < pts.length - 1; i++) limb(r.root, pts[i], pts[i + 1], 0.35, 0.35, '#7a8a84', 4, 'metal');
      slab(r.root, [[0, 0], [3, 3], [1, 6], [-2, 5], [0, 3]], 0.6, '#a8b8b0', [16, 1, 0], [-Math.PI / 2, 0, 0], 'metal');
    });
    for (let i = 0; i < 3; i++) glowBall(k.g, 0.6, '#3ddc97', [Math.cos(i * 2) * 8, 18 + i * 5, Math.sin(i * 2) * 8]);
  },
  hecarim: (k) => {
    rider(k, 'centaur', { s: C, head: 'hornhelm', eyes: '#3ddc97', armor: 3, metal: '#4f5f5c', top: '#26332f', weapon: 'glaive', glow: '#3ddc97' });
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
    const r = human(k, { s: C * 1.15, head: 'bald', skin: '#8a6a4a', top: '#d9a93a', robe: '#ece0c4', armor: 2, metal: '#d9a93a', weapon: 'glaive', weaponScale: 1.2, glow: '#c44aff', bulk: 1.25, eyes: '#c44aff' });
    // The jackal head with tall ears and a gold-and-lapis headdress.
    const h = at(k, r, r.head);
    cone(h, 2.2, 6.5, '#8a6a4a', [5.4, -0.6, 0], [0, 0, -Math.PI / 2], 6);
    ball(h, 0.8, '#141010', [8.8, -0.6, 0], undefined, 0);
    for (const z of [-1, 1]) {
      cone(h, 1.5, 6, '#6a4a32', [-0.5, 6, z * 2.2], [z * -0.2, 0, -0.1], 4);
      slab(h, [[0, 0], [2.4, 0], [3, -8], [-0.6, -8]], 0.4, '#2a3a6a', [-2.6, 2, z * 3.6], [0, z * 0.3, 0]);
    }
    torus(h, 3.9, 0.45, '#d9a93a', [0, 2, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
    // Siphoning Strike: a glow on the glaive.
    glowBall(r.root, 1.4, '#c44aff', add(r.handR, [0, 20, 0]));
  },

  // ---------------------------------------------------------------- Zaun
  jinx: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#3a7ad8', hairdo: 'twin', skin: '#f2d8d0', top: '#2a2a3a', legs: '#c8302a', boots: '#1a1a1e', weapon: 'none', sash: true });
    // Two braids long enough to reach her knees.
    for (const z of [-1, 1]) {
      const pts: V3[] = [[-2, 34, z * 3], [-4, 26, z * 4.6], [-3, 18, z * 5], [-5, 11, z * 4.4]];
      for (let i = 0; i < pts.length - 1; i++) bone(r.root, pts[i], pts[i + 1], 1.1 - i * 0.2, 0.9 - i * 0.2, '#3a7ad8');
    }
    // Fishbones, the shark-mouthed rocket launcher.
    const g = group(r.root, add(r.handR, [-2, 8, 0]), [0, 0, -Math.PI / 2 + 0.1]);
    cyl(g, 2.8, 2.8, 16, '#4a8a6a', [0, 2, 0], undefined, 8, 'metal');
    cone(g, 3.6, 4, '#4a8a6a', [0, 12, 0], undefined, 8, 'metal');
    for (let i = 0; i < 5; i++) cone(g, 0.4, 1.4, '#ffffff', [2.2, 9.4, -1.6 + i * 0.8], [0, 0, Math.PI / 2], 4);
    for (const z of [-1, 1]) ball(g, 0.7, '#ff4a6a', [1.6, 11, z * 2.2], undefined, 0);
    slab(g, [[0, 0], [3, -3], [3, 2]], 0.5, '#ff6ab0', [0, -6, 2.6]);
    // Pow-Pow slung at the hip, and Zapper in her belt.
    const m = group(r.root, [1, 14, -5], [0, 0, -0.3]);
    for (let i = 0; i < 3; i++) cyl(m, 0.6, 0.6, 8, '#ff6ab0', [Math.cos(i * 2.1) * 1, 4, Math.sin(i * 2.1) * 1], [0, 0, -Math.PI / 2], 6, 'metal');
    box(m, 3, 3, 3, '#3a3a42', [0, 0, 0], undefined, 'metal');
  },
  ekko: (k) => {
    const r = human(k, { s: C, head: 'bare', hair: '#f2f0ea', hairdo: 'spiky', skin: '#8a5a3a', top: '#2a6a6a', legs: '#3a3a3a', weapon: 'club', glow: '#4ae8d8', sash: true });
    // The Z-Drive on his back.
    box(r.root, 3, 6, 5, '#4a4a4a', [-4.2, 24, 0], undefined, 'metal');
    torus(r.root, 2, 0.4, '#d9b04a', [-5.8, 24, 0], [0, Math.PI / 2, 0], undefined, 'metal');
    glowBall(r.root, 1.4, '#4ae8d8', [-5.8, 24, 0]);
    // Chronobreak: a time ring and an after-image a step behind him.
    torus(k.g, 9, 0.35, '#4ae8d8', [0, 0.5, 0], [Math.PI / 2, 0, 0], undefined, 'glow');
    for (let i = 0; i < 12; i++) box(k.g, 0.3, 0.3, 1.6, '#4ae8d8', [Math.cos((i * Math.PI) / 6) * 9, 0.6, Math.sin((i * Math.PI) / 6) * 9], [0, -(i * Math.PI) / 6, 0], 'glow');
    ghostly('#4ae8d8', 0.25, () => {
      const echo = group(k.g, [-8, 0, -7]);
      human({ ...k, g: echo }, { s: C, head: 'bare', hair: '#f2f0ea', hairdo: 'spiky', skin: '#8a5a3a', top: '#2a6a6a', weapon: 'club' });
    });
  },
};

/** Every champion stands on a faint gold ring so they read as heroes on a crowded board. */
export const CHAMPION_LOOKS: Record<string, Draw> = Object.fromEntries(
  Object.entries(LOOKS).map(([id, draw]) => [id, (k: K) => {
    torus(k.g, 10.5, 0.35, '#c8aa6e', [0, 0.3, 0], [Math.PI / 2, 0, 0], undefined, 'metal');
    draw(k);
  }]),
);
