/** Humanoid figure kit: bodies, armour, headgear, weapons. Coordinates: feet at (0,0), facing right, ~38 units tall. */
import type { RegionId } from '../../core/types';
import { ball, curve, flat, glow, limb, OUTLINE, paint, polyPath, rgba, shade, type Ctx } from '../paint';

export interface Style {
  metal: string;
  cloth: string;
  accent: string;
  skin: string;
  leather: string;
  glow: string;
  hair: string;
}

export const ST: Record<RegionId, Style> = {
  demacia: { metal: '#cfd6de', cloth: '#2f5ea8', accent: '#e2c065', skin: '#e8c39e', leather: '#6b4a2e', glow: '#9fd8ff', hair: '#6b4a2e' },
  noxus: { metal: '#5a5962', cloth: '#8a1c1c', accent: '#b89a5a', skin: '#d6ab86', leather: '#3a2a22', glow: '#ff3a3a', hair: '#2a2220' },
  freljord: { metal: '#8d98a4', cloth: '#4f6a8c', accent: '#cfe6f3', skin: '#ecccae', leather: '#6b4a2e', glow: '#8fe0ff', hair: '#c9a66b' },
  bilgewater: { metal: '#8a8a86', cloth: '#7a2b24', accent: '#d9b44a', skin: '#c89a72', leather: '#5a3a24', glow: '#3ad0c0', hair: '#2a1a12' },
  bandle: { metal: '#b8a070', cloth: '#d98a2e', accent: '#4ab8a8', skin: '#d9ad85', leather: '#6a4a30', glow: '#ff7ae0', hair: '#f2e6d0' },
  icathia: { metal: '#bfb2cf', cloth: '#3d2a5e', accent: '#d9b04a', skin: '#c8b0a0', leather: '#3a2a3a', glow: '#c44aff', hair: '#1a1420' },
  ionia: { metal: '#b8b0a0', cloth: '#b83a5a', accent: '#2fa89a', skin: '#ecc8a0', leather: '#5a3a2a', glow: '#7ae0ff', hair: '#1e1a1a' },
  piltover: { metal: '#c9a75a', cloth: '#2a4a7a', accent: '#e8c46a', skin: '#e8c39e', leather: '#5a3a24', glow: '#4ad0ff', hair: '#6a4a2a' },
  shadow: { metal: '#4f5f5c', cloth: '#26332f', accent: '#8fa89f', skin: '#a8d8c0', leather: '#2a2a26', glow: '#3ddc97', hair: '#1a2a26' },
  shurima: { metal: '#d9a93a', cloth: '#ece0c4', accent: '#2a7ea8', skin: '#b47a4c', leather: '#6a4a2a', glow: '#ffd75a', hair: '#1a1410' },
  zaun: { metal: '#6c6a5a', cloth: '#3f4a3c', accent: '#8fd12a', skin: '#d0a888', leather: '#4a3426', glow: '#9eff3a', hair: '#2a2a2a' },
  neutral: { metal: '#9a9a9a', cloth: '#6a5a4a', accent: '#c8aa6e', skin: '#e0b890', leather: '#5a3a24', glow: '#c8aa6e', hair: '#3a2a1a' },
};

export const BONE = '#ddd6bf';
export const WOOD = '#7a5432';

/** Drawing context handed to every model. */
export interface K {
  ctx: Ctx;
  team: string;
  st: Style;
}

export type Head =
  | 'bare' | 'bald' | 'greathelm' | 'winged' | 'helm' | 'spiked' | 'horned' | 'furhood' | 'nemes' | 'guardhelm'
  | 'kasa' | 'topknot' | 'ninja' | 'cap' | 'tophat' | 'goggles' | 'gasmask' | 'mohawk' | 'skull' | 'hood'
  | 'tricorn' | 'bandana' | 'crown' | 'hornhelm' | 'falcon' | 'oni' | 'veil' | 'beard' | 'wizard' | 'mitre' | 'wildhair';

export type Weapon =
  | 'none' | 'sword' | 'greatsword' | 'spear' | 'lance' | 'axe' | 'greataxe' | 'hammer' | 'mace' | 'bow' | 'crossbow'
  | 'staff' | 'sunstaff' | 'orb' | 'wand' | 'pistol' | 'rifle' | 'blunderbuss' | 'cannonarm' | 'wrench' | 'dagger'
  | 'daggers' | 'claws' | 'scythe' | 'lantern' | 'harpoon' | 'grenade' | 'katana' | 'glaive' | 'fist' | 'club' | 'banner';

export type Off = 'none' | 'kite' | 'round' | 'tower' | 'buckler' | 'pistol' | 'orb';
export type Wing = 'feather' | 'bat' | 'butterfly' | 'void' | 'light';
export type Pack = 'tank' | 'gears' | 'quiver' | 'powder';

export interface H {
  s?: number;
  skin?: string;
  top?: string;
  legs?: string;
  boots?: string;
  arms?: string;
  armor?: number;
  tabard?: boolean;
  sash?: boolean;
  cape?: boolean | string;
  robe?: string;
  head?: Head;
  helm?: string;
  hair?: string;
  weapon?: Weapon;
  off?: Off;
  metal?: string;
  glow?: string;
  wings?: Wing;
  wingColor?: string;
  ghost?: string;
  bulk?: number;
  pack?: Pack;
  eyes?: string;
  bigHead?: number;
  ears?: 'yordle' | 'fox';
  tail?: string;
  seated?: boolean;
  hover?: number;
  aura?: string;
  skeleton?: boolean;
  plume?: boolean;
}

// ------------------------------------------------------------------ helpers

function wings(ctx: Ctx, kind: Wing, color: string, scale = 1): void {
  const c = color;
  ctx.save();
  ctx.scale(scale, scale);
  const sets: [number, number][] = [[1, 0.8], [-1, 1]];
  for (const [side, sz] of sets) {
    ctx.save();
    ctx.translate(side > 0 ? 2 : -2, -26);
    ctx.scale(side > 0 ? 0.75 * sz : -sz, sz);
    const col = side > 0 ? shade(c, -0.25) : c;
    if (kind === 'feather' || kind === 'light') {
      for (let i = 0; i < 4; i++) {
        const a = -0.2 - i * 0.32;
        const L = 20 - i * 2.5;
        const ex = Math.cos(a) * L + 4;
        const ey = Math.sin(a) * L - 6;
        polyPath(ctx, [2, -1, ex - 3, ey - 3, ex + 2, ey + 2, 4, 3]);
        paint(ctx, i % 2 ? shade(col, -0.1) : col, 0, ey, ex, 3, 0.7);
      }
      if (kind === 'light') glow(ctx, 10, -12, 16, '#fff2b0', 0.35);
    } else if (kind === 'bat' || kind === 'void') {
      polyPath(ctx, [0, 0, 8, -18, 22, -20, 18, -12, 22, -4, 14, -4, 12, 4]);
      paint(ctx, col, 0, -20, 22, 4, 0.8);
      limb(ctx, [0, 0, 8, -18, 22, -20], shade(col, -0.35), 1.1);
      limb(ctx, [8, -18, 18, -12], shade(col, -0.35), 0.8);
      if (kind === 'void') glow(ctx, 14, -10, 10, '#c44aff', 0.4);
    } else {
      ctx.beginPath();
      ctx.ellipse(8, -10, 10, 7, -0.6, 0, Math.PI * 2);
      paint(ctx, col, 0, -18, 16, 0, 0.7);
      ctx.beginPath();
      ctx.ellipse(8, 2, 7, 4.5, 0.4, 0, Math.PI * 2);
      paint(ctx, shade(col, 0.15), 2, -2, 14, 6, 0.7);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(10, -12, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function pack(ctx: Ctx, kind: Pack, k: K): void {
  if (kind === 'tank') {
    for (const dx of [-7.5, -5]) {
      polyPath(ctx, [dx - 2, -18, dx - 2, -29, dx + 2, -29, dx + 2, -18]);
      paint(ctx, '#5e5a4c', dx - 2, -29, dx + 2, -18, 0.8);
      ctx.fillStyle = rgba('#9eff3a', 0.85);
      ctx.fillRect(dx - 1.2, -26, 2.4, 5);
    }
    curve(ctx, [-5, -29, -2, -33, 3, -30], '#3a3a32', 1.2);
  } else if (kind === 'gears') {
    polyPath(ctx, [-9, -17, -9, -28, -3, -28, -3, -17]);
    paint(ctx, k.st.leather, -9, -28, -3, -17, 0.8);
    ball(ctx, -8, -29, 3.2, 3.2, k.st.metal, 0.8);
    ctx.fillStyle = '#3a3226';
    ctx.beginPath();
    ctx.arc(-8, -29, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'quiver') {
    polyPath(ctx, [-7, -16, -9, -29, -5, -30, -3, -17]);
    paint(ctx, k.st.leather, -9, -30, -3, -16, 0.8);
    for (const dx of [-8, -6.5, -5]) limb(ctx, [dx, -29, dx - 0.5, -33], '#e8e0d0', 0.6, false);
  } else {
    ball(ctx, -7, -21, 4, 4.4, '#3a2a1e', 0.8);
    ctx.fillStyle = '#c8302a';
    ctx.fillRect(-9, -22, 4, 1.4);
  }
}

// ------------------------------------------------------------------ heads

function headgear(k: K, o: H, hx: number, hy: number, r: number): void {
  const { ctx } = k;
  const metal = o.helm ?? o.metal ?? k.st.metal;
  const hair = o.hair ?? k.st.hair;
  const hairCap = (col: string) => {
    ctx.beginPath();
    ctx.arc(hx - 0.3, hy - 0.4, r * 1.03, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(hx + r * 0.4, hy - r * 0.5, hx - 0.3, hy - r * 0.35);
    ctx.closePath();
    paint(ctx, col, hx - r, hy - r, hx + r, hy, 0.8);
    ctx.beginPath();
    ctx.ellipse(hx - r * 0.45, hy + 0.2, r * 0.62, r * 0.85, 0, 0, Math.PI * 2);
    paint(ctx, col, hx - r, hy - r, hx, hy + r, 0);
  };
  const dome = (col: string, cover = 0.15) => {
    ctx.beginPath();
    ctx.arc(hx, hy, r * 1.1, Math.PI * (1 - cover), Math.PI * (2 + cover));
    ctx.closePath();
    paint(ctx, col, hx - r, hy - r * 1.1, hx + r, hy + r * 0.3, 0.9);
  };
  switch (o.head ?? 'bare') {
    case 'bare':
      hairCap(hair);
      break;
    case 'wildhair':
      hairCap(hair);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.05 + i * 0.2);
        curve(ctx, [hx, hy - 1, hx + Math.cos(a) * r * 1.6, hy + Math.sin(a) * r * 1.6 - 1, hx + Math.cos(a) * r * 2.1 - 2, hy + Math.sin(a) * r * 1.9 + 1], hair, 1.6, false);
      }
      break;
    case 'bald':
      ctx.strokeStyle = o.helm ?? k.st.accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(hx, hy, r * 0.98, Math.PI * 1.0, Math.PI * 1.9);
      ctx.stroke();
      break;
    case 'beard':
      hairCap(hair);
      ctx.beginPath();
      ctx.moveTo(hx - 1, hy + 0.5);
      ctx.quadraticCurveTo(hx + r * 1.3, hy + 1, hx + r * 0.6, hy + r * 1.6);
      ctx.quadraticCurveTo(hx - 0.5, hy + r * 1.9, hx - 1, hy + 0.5);
      paint(ctx, hair, hx - 1, hy, hx + r, hy + r * 1.8, 0.8);
      break;
    case 'greathelm':
    case 'helm':
    case 'winged': {
      const full = o.head === 'greathelm';
      ball(ctx, hx, hy - 0.2, r * 1.1, r * (full ? 1.15 : 1.05), metal, 0.9);
      if (full) {
        limb(ctx, [hx + 0.5, hy - 0.3, hx + r * 1.05, hy - 0.5], '#1a1a1a', 1.1, false);
        limb(ctx, [hx + r * 0.6, hy + 0.5, hx + r * 0.6, hy + r * 0.8], '#1a1a1a', 0.6, false);
      } else {
        ctx.beginPath();
        ctx.ellipse(hx + r * 0.45, hy + r * 0.35, r * 0.6, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fillStyle = o.skin ?? k.st.skin;
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(hx + r * 0.62, hy + r * 0.12, 0.65, 0, Math.PI * 2);
        ctx.fill();
        limb(ctx, [hx + r * 0.25, hy - r * 0.3, hx + r * 0.25, hy + r * 0.6], shade(metal, -0.2), 0.9, false);
      }
      limb(ctx, [hx - r * 1.05, hy + 0.2, hx + r * 1.05, hy + 0.2], shade(metal, -0.25), 0.8, false);
      if (o.head === 'winged') {
        for (const sd of [-1, 0.6]) {
          polyPath(ctx, [hx + sd * r * 0.8, hy - r * 0.3, hx + sd * r * 1.9 - 2, hy - r * 1.9, hx + sd * r * 1.5 - 1, hy - r * 0.9, hx + sd * r * 2.1 - 2, hy - r * 1.2, hx + sd * r, hy + 0.2]);
          paint(ctx, k.st.accent, hx, hy - r * 2, hx + r, hy, 0.7);
        }
      }
      if (o.plume ?? full) {
        curve(ctx, [hx, hy - r * 1.1, hx - r * 0.8, hy - r * 1.9, hx - r * 2.2, hy - r * 1.2, hx - r * 2.6, hy + r * 0.4], k.team, 2.4);
      }
      break;
    }
    case 'spiked':
    case 'hornhelm': {
      ball(ctx, hx, hy - 0.2, r * 1.1, r * 1.15, metal, 0.9);
      limb(ctx, [hx + r * 0.2, hy - 0.2, hx + r * 1.05, hy - 0.3], '#120808', 1, false);
      limb(ctx, [hx + r * 0.75, hy - 0.2, hx + r * 0.75, hy + r * 0.9], '#120808', 0.8, false);
      if (o.eyes) glow(ctx, hx + r * 0.8, hy - 0.3, 2.5, o.eyes, 0.9);
      if (o.head === 'spiked') {
        for (const [dx, h] of [[-0.6, 1.9], [0, 2.3], [0.6, 1.8]]) {
          flat(ctx, [hx + dx * r - 1, hy - r * 0.9, hx + dx * r * 1.2, hy - r * h, hx + dx * r + 1, hy - r * 0.9], shade(metal, 0.2), 0.7);
        }
      } else {
        curve(ctx, [hx - r * 0.5, hy - r * 0.8, hx - r * 1.4, hy - r * 2, hx - r * 0.6, hy - r * 3.2], BONE, 2.2);
        curve(ctx, [hx + r * 0.5, hy - r * 0.8, hx + r * 1.3, hy - r * 2.1, hx + r * 0.8, hy - r * 3.1], shade(BONE, -0.2), 2);
      }
      break;
    }
    case 'horned':
      hairCap(hair);
      dome(metal, 0.02);
      curve(ctx, [hx - r * 0.9, hy - r * 0.3, hx - r * 1.9, hy - r * 0.9, hx - r * 1.9, hy - r * 2.1], '#e8dcc0', 2);
      curve(ctx, [hx + r * 0.8, hy - r * 0.4, hx + r * 1.7, hy - r * 1, hx + r * 1.8, hy - r * 2.1], '#c8bca0', 1.8);
      break;
    case 'furhood':
      ctx.beginPath();
      ctx.arc(hx - 0.4, hy, r * 1.3, Math.PI * 0.55, Math.PI * 2.1);
      ctx.quadraticCurveTo(hx + r * 0.2, hy - r * 0.2, hx + r * 0.2, hy + r * 1.3);
      ctx.closePath();
      paint(ctx, '#e6dccb', hx - r, hy - r * 1.3, hx + r, hy + r, 0.9);
      break;
    case 'nemes':
      ctx.beginPath();
      ctx.moveTo(hx + r * 0.6, hy - r * 0.9);
      ctx.quadraticCurveTo(hx - r * 0.3, hy - r * 1.6, hx - r * 1.1, hy - r * 0.4);
      ctx.lineTo(hx - r * 1.5, hy + r * 2.2);
      ctx.lineTo(hx - r * 0.1, hy + r * 1.6);
      ctx.lineTo(hx + r * 0.1, hy - r * 0.2);
      ctx.closePath();
      paint(ctx, o.helm ?? k.st.accent, hx - r, hy - r * 1.5, hx + r, hy + r * 2, 0.9);
      ctx.strokeStyle = k.st.metal;
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(hx - r * (0.3 + i * 0.25), hy - r * (1.1 - i * 0.1));
        ctx.lineTo(hx - r * (0.9 + i * 0.2), hy + r * (1.8 - i * 0.2));
        ctx.stroke();
      }
      limb(ctx, [hx - r * 1.1, hy - r * 0.6, hx + r * 0.8, hy - r * 0.8], k.st.metal, 1.2);
      break;
    case 'guardhelm':
      ball(ctx, hx, hy - 0.4, r * 1.08, r * 1.05, metal, 0.9);
      ctx.beginPath();
      ctx.ellipse(hx + r * 0.5, hy + r * 0.35, r * 0.55, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1a120a';
      ctx.fill();
      glow(ctx, hx + r * 0.6, hy + r * 0.1, 1.6, o.eyes ?? '#ffd75a', 0.9);
      polyPath(ctx, [hx - r * 0.6, hy - r * 0.8, hx - r * 0.2, hy - r * 2.2, hx + r * 0.3, hy - r * 2.3, hx + r * 0.1, hy - r * 0.9]);
      paint(ctx, k.st.accent, hx - r, hy - r * 2.3, hx + r, hy - r * 0.8, 0.8);
      break;
    case 'kasa':
      hairCap(hair);
      polyPath(ctx, [hx - r * 2.1, hy - r * 0.2, hx + 0.3, hy - r * 1.9, hx + r * 2.3, hy - r * 0.2, hx + 0.3, hy + r * 0.1]);
      paint(ctx, '#d6b56a', hx - r * 2, hy - r * 1.9, hx + r * 2, hy, 0.9);
      break;
    case 'topknot':
      hairCap(hair);
      ball(ctx, hx - r * 0.4, hy - r * 1.25, r * 0.5, r * 0.5, hair, 0.7);
      limb(ctx, [hx - r * 0.8, hy - r * 0.7, hx + r * 0.9, hy - r * 0.6], o.helm ?? k.st.accent, 0.9, false);
      break;
    case 'ninja':
      ball(ctx, hx, hy, r * 1.05, r * 1.05, o.helm ?? '#1e1e28', 0.9);
      ctx.fillStyle = o.skin ?? k.st.skin;
      ctx.fillRect(hx + r * 0.1, hy - r * 0.45, r * 0.95, r * 0.5);
      ctx.fillStyle = o.eyes ?? '#222';
      ctx.fillRect(hx + r * 0.5, hy - r * 0.3, r * 0.35, r * 0.22);
      curve(ctx, [hx - r, hy - r * 0.2, hx - r * 2, hy + r * 0.2, hx - r * 2.6, hy + r * 1], k.team, 1.2, false);
      break;
    case 'cap':
      hairCap(hair);
      ctx.beginPath();
      ctx.ellipse(hx - 0.2, hy - r * 0.55, r * 1.1, r * 0.7, 0, Math.PI, 0);
      ctx.closePath();
      paint(ctx, o.helm ?? k.st.cloth, hx - r, hy - r * 1.3, hx + r, hy - r * 0.5, 0.8);
      flat(ctx, [hx + r * 0.4, hy - r * 0.55, hx + r * 1.7, hy - r * 0.35, hx + r * 0.5, hy - r * 0.2], '#1a1a1a', 0.6);
      ball(ctx, hx + r * 0.3, hy - r * 0.85, 0.9, 0.9, k.st.accent, 0.4);
      break;
    case 'tophat':
      hairCap(hair);
      ctx.beginPath();
      ctx.ellipse(hx, hy - r * 0.7, r * 1.5, r * 0.45, 0, 0, Math.PI * 2);
      paint(ctx, o.helm ?? '#2a2228', hx - r, hy - r, hx + r, hy - r * 0.4, 0.8);
      polyPath(ctx, [hx - r * 0.85, hy - r * 0.75, hx - r * 0.75, hy - r * 2.6, hx + r * 0.85, hy - r * 2.6, hx + r * 0.85, hy - r * 0.75]);
      paint(ctx, o.helm ?? '#2a2228', hx - r, hy - r * 2.6, hx + r, hy - r * 0.7, 0.8);
      ctx.fillStyle = k.team;
      ctx.fillRect(hx - r * 0.82, hy - r * 1.25, r * 1.67, r * 0.35);
      break;
    case 'goggles':
      hairCap(hair);
      limb(ctx, [hx - r, hy - r * 0.35, hx + r * 0.9, hy - r * 0.45], '#3a2a1a', 1.2, false);
      ball(ctx, hx + r * 0.65, hy - r * 0.42, r * 0.42, r * 0.42, o.helm ?? '#9fe0ff', 0.7);
      break;
    case 'gasmask':
      hairCap(hair);
      ctx.beginPath();
      ctx.ellipse(hx + r * 0.55, hy + r * 0.25, r * 0.7, r * 0.75, 0, 0, Math.PI * 2);
      paint(ctx, '#4a4a40', hx, hy - r * 0.5, hx + r * 1.2, hy + r, 0.8);
      ball(ctx, hx + r * 0.65, hy - r * 0.25, r * 0.35, r * 0.32, '#9eff3a', 0.6);
      ball(ctx, hx + r * 1.1, hy + r * 0.6, r * 0.42, r * 0.42, '#6c6a5a', 0.7);
      curve(ctx, [hx + r * 0.9, hy + r * 0.9, hx - r * 0.2, hy + r * 1.8, hx - r * 1.6, hy + r * 1.4], '#3a3a32', 0.9);
      break;
    case 'mohawk':
      ctx.beginPath();
      ctx.moveTo(hx - r * 1.1, hy - r * 0.1);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1.05 + i * 0.12);
        ctx.lineTo(hx + Math.cos(a) * r * 2.1, hy + Math.sin(a) * r * 2.1);
        ctx.lineTo(hx + Math.cos(a + 0.18) * r * 1.05, hy + Math.sin(a + 0.18) * r * 1.05);
      }
      ctx.closePath();
      paint(ctx, o.helm ?? '#9eff3a', hx - r * 2, hy - r * 2, hx + r, hy, 0.7);
      break;
    case 'skull':
      break;
    case 'hood':
    case 'veil': {
      const col = o.helm ?? k.st.cloth;
      ctx.beginPath();
      ctx.moveTo(hx - r * 1.4, hy + r * 1.6);
      ctx.quadraticCurveTo(hx - r * 1.6, hy - r * 1.4, hx + r * 0.1, hy - r * 1.45);
      ctx.quadraticCurveTo(hx + r * 1.4, hy - r * 1.2, hx + r * 1.25, hy + r * 0.6);
      ctx.lineTo(hx + r * 0.2, hy + r * 1.2);
      ctx.closePath();
      paint(ctx, col, hx - r, hy - r * 1.4, hx + r, hy + r * 1.5, 0.9);
      ctx.beginPath();
      ctx.ellipse(hx + r * 0.55, hy + r * 0.15, r * 0.6, r * 0.8, 0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#0e0b0a';
      ctx.fill();
      if (o.eyes) {
        glow(ctx, hx + r * 0.7, hy - r * 0.05, 2.6, o.eyes, 0.95);
        ctx.fillStyle = shade(o.eyes, 0.5);
        ctx.fillRect(hx + r * 0.5, hy - r * 0.2, r * 0.45, r * 0.22);
      }
      if (o.head === 'veil') {
        for (let i = 0; i < 4; i++) curve(ctx, [hx - r * 0.5, hy - r, hx - r * (2 + i * 0.4), hy - r * (0.5 - i * 0.6), hx - r * (3.2 + i * 0.3), hy + r * (0.6 + i * 0.5)], o.hair ?? '#cfeee0', 1.4, false);
      }
      break;
    }
    case 'tricorn':
      hairCap(hair);
      polyPath(ctx, [hx - r * 1.9, hy - r * 0.55, hx - r * 0.6, hy - r * 1.7, hx + r * 0.7, hy - r * 1.6, hx + r * 1.9, hy - r * 0.6, hx, hy - r * 0.25]);
      paint(ctx, o.helm ?? '#2a1c16', hx - r * 1.8, hy - r * 1.8, hx + r * 1.8, hy - r * 0.2, 0.8);
      limb(ctx, [hx - r * 1.5, hy - r * 0.62, hx + r * 1.6, hy - r * 0.66], k.st.accent, 0.6, false);
      break;
    case 'bandana':
      hairCap(hair);
      ctx.beginPath();
      ctx.arc(hx, hy - 0.2, r * 1.05, Math.PI * 0.98, Math.PI * 1.95);
      ctx.closePath();
      paint(ctx, o.helm ?? k.team, hx - r, hy - r, hx + r, hy, 0.8);
      curve(ctx, [hx - r, hy - r * 0.2, hx - r * 1.9, hy + r * 0.4, hx - r * 2.1, hy + r * 1.1], o.helm ?? k.team, 1.2);
      break;
    case 'crown':
      hairCap(hair);
      polyPath(ctx, [hx - r * 0.95, hy - r * 0.6, hx - r * 1.05, hy - r * 1.7, hx - r * 0.45, hy - r * 1.15, hx, hy - r * 1.95, hx + r * 0.45, hy - r * 1.15, hx + r * 1.05, hy - r * 1.7, hx + r * 0.95, hy - r * 0.6]);
      paint(ctx, o.helm ?? '#e2c065', hx - r, hy - r * 2, hx + r, hy - r * 0.6, 0.8);
      ball(ctx, hx, hy - r * 0.95, 0.9, 0.9, k.team, 0.4);
      break;
    case 'falcon':
      ball(ctx, hx, hy, r * 1.1, r * 1.05, o.helm ?? '#d9a93a', 0.9);
      polyPath(ctx, [hx + r * 0.6, hy - r * 0.4, hx + r * 2.3, hy + r * 0.3, hx + r * 0.7, hy + r * 0.7]);
      paint(ctx, shade(o.helm ?? '#d9a93a', -0.15), hx, hy - r, hx + r * 2, hy + r, 0.8);
      glow(ctx, hx + r * 0.45, hy - r * 0.2, 2.2, o.eyes ?? '#7ae0ff', 1);
      flat(ctx, [hx - r * 0.6, hy - r * 0.8, hx - r * 1.6, hy - r * 2.4, hx - r * 0.1, hy - r], k.st.accent, 0.7);
      break;
    case 'oni':
      hairCap(hair);
      ctx.beginPath();
      ctx.ellipse(hx + r * 0.5, hy + r * 0.1, r * 0.75, r * 0.95, 0, 0, Math.PI * 2);
      paint(ctx, o.helm ?? '#e8e2d6', hx, hy - r, hx + r * 1.3, hy + r, 0.8);
      ctx.fillStyle = '#c8302a';
      ctx.fillRect(hx + r * 0.5, hy - r * 0.3, r * 0.5, r * 0.18);
      ctx.fillRect(hx + r * 0.3, hy + r * 0.45, r * 0.7, r * 0.15);
      flat(ctx, [hx, hy - r * 0.8, hx + r * 0.2, hy - r * 1.7, hx + r * 0.5, hy - r * 0.8], '#e8e2d6', 0.6);
      break;
    case 'wizard':
    case 'mitre': {
      hairCap(hair);
      const tall = o.head === 'wizard' ? 3.2 : 2.6;
      const col = o.helm ?? k.st.cloth;
      ctx.beginPath();
      ctx.ellipse(hx, hy - r * 0.6, r * (o.head === 'wizard' ? 1.8 : 1.1), r * 0.45, 0, 0, Math.PI * 2);
      paint(ctx, col, hx - r * 1.8, hy - r, hx + r * 1.8, hy - r * 0.2, 0.8);
      polyPath(ctx, o.head === 'wizard' ? [hx - r * 0.9, hy - r * 0.65, hx - r * 1.2, hy - r * tall, hx - r * 0.2, hy - r * (tall - 0.7), hx + r * 0.9, hy - r * 0.65] : [hx - r * 0.9, hy - r * 0.65, hx, hy - r * tall, hx + r * 0.9, hy - r * 0.65]);
      paint(ctx, col, hx - r, hy - r * tall, hx + r, hy - r * 0.6, 0.8);
      ball(ctx, hx, hy - r * 1.3, 0.9, 0.9, k.st.accent, 0.4);
      break;
    }
  }
}

// ------------------------------------------------------------------ weapons

function weapon(k: K, o: H, hx: number, hy: number): void {
  const { ctx } = k;
  const m = o.metal ?? k.st.metal;
  const g = o.glow ?? k.st.glow;
  switch (o.weapon ?? 'none') {
    case 'sword':
      limb(ctx, [hx, hy, hx + 3.5, hy - 13], '#e8ecf0', 1.8);
      limb(ctx, [hx - 2, hy + 0.6, hx + 2, hy - 0.6], k.st.accent, 1.2);
      break;
    case 'katana':
      curve(ctx, [hx, hy, hx + 5, hy - 8, hx + 7, hy - 15], '#eef2f6', 1.3);
      break;
    case 'greatsword':
      limb(ctx, [hx - 1, hy + 2, hx + 5, hy - 20], m === k.st.metal ? '#e2e6ea' : m, 2.8);
      limb(ctx, [hx - 3, hy + 0.8, hx + 3, hy - 0.8], k.st.accent, 1.4);
      if (o.glow) glow(ctx, hx + 3, hy - 10, 9, o.glow, 0.45);
      break;
    case 'spear':
    case 'harpoon':
    case 'glaive':
      limb(ctx, [hx - 3, hy + 10, hx + 4, hy - 22], WOOD, 1.3);
      if (o.weapon === 'glaive') {
        polyPath(ctx, [hx + 3.4, hy - 20, hx + 7, hy - 30, hx + 5.6, hy - 22]);
        paint(ctx, m, hx + 3, hy - 30, hx + 7, hy - 20, 0.7);
      } else {
        flat(ctx, [hx + 3, hy - 21, hx + 5.6, hy - 28.5, hx + 5.2, hy - 20.5], '#e8ecf0', 0.7);
        if (o.weapon === 'harpoon') {
          limb(ctx, [hx + 3.4, hy - 22, hx + 2, hy - 24], '#e8ecf0', 0.8);
          curve(ctx, [hx - 3, hy + 10, hx - 8, hy + 6, hx - 7, hy - 2], '#c8b48a', 0.6, false);
        }
      }
      break;
    case 'lance':
      limb(ctx, [hx - 7, hy + 3, hx + 22, hy - 8], shade(m, 0.1), 2.4);
      flat(ctx, [hx + 20, hy - 9.5, hx + 27, hy - 10.5, hx + 21, hy - 6], '#eef2f6', 0.7);
      polyPath(ctx, [hx - 1, hy - 3, hx + 3, hy - 1.5, hx + 3, hy + 2, hx - 1, hy + 4]);
      paint(ctx, k.team, hx - 1, hy - 3, hx + 3, hy + 4, 0.7);
      break;
    case 'axe':
    case 'greataxe': {
      const big = o.weapon === 'greataxe';
      const L = big ? 22 : 15;
      limb(ctx, [hx - 1, hy + 3, hx + 3, hy - L], WOOD, big ? 1.8 : 1.4);
      const ax = hx + 2.6;
      const ay = hy - L + 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 2);
      ctx.quadraticCurveTo(ax + (big ? 9 : 6), ay - (big ? 8 : 5), ax + (big ? 8 : 5.5), ay + (big ? 5 : 3));
      ctx.lineTo(ax, ay + 2);
      ctx.closePath();
      paint(ctx, m === k.st.metal ? '#c8ccd0' : m, ax, ay - 6, ax + 8, ay + 5, 0.8);
      if (big) {
        ctx.beginPath();
        ctx.moveTo(ax, ay - 2);
        ctx.quadraticCurveTo(ax - 7, ay - 6, ax - 6, ay + 4);
        ctx.lineTo(ax, ay + 2);
        ctx.closePath();
        paint(ctx, '#b8bcc0', ax - 7, ay - 6, ax, ay + 4, 0.8);
      }
      break;
    }
    case 'hammer':
    case 'mace':
    case 'club': {
      limb(ctx, [hx - 1, hy + 3, hx + 3, hy - 14], o.weapon === 'club' ? shade(WOOD, 0.1) : WOOD, o.weapon === 'club' ? 2.4 : 1.3);
      if (o.weapon === 'hammer') {
        polyPath(ctx, [hx - 1.5, hy - 12, hx + 7.5, hy - 14, hx + 8, hy - 18.5, hx - 1, hy - 17]);
        paint(ctx, m, hx - 1, hy - 18, hx + 8, hy - 12, 0.8);
      } else if (o.weapon === 'mace') ball(ctx, hx + 3.1, hy - 15, 2.6, 2.6, m, 0.8);
      else ball(ctx, hx + 3.4, hy - 15, 3.4, 4.2, shade(WOOD, 0.15), 0.8);
      break;
    }
    case 'bow':
      ctx.beginPath();
      ctx.arc(hx - 3, hy - 4, 10, -1.15, 1.15);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = WOOD;
      ctx.stroke();
      limb(ctx, [hx + 1.1, hy - 13.1, hx - 4, hy - 4, hx + 1.1, hy + 5.1], '#eee', 0.4, false);
      limb(ctx, [hx - 4, hy - 4, hx + 9, hy - 4], '#d8c8a8', 0.7, false);
      break;
    case 'crossbow':
      limb(ctx, [hx - 6, hy - 1, hx + 6, hy - 3], WOOD, 2);
      curve(ctx, [hx + 4, hy - 9, hx + 6.5, hy - 3, hx + 4, hy + 3], m, 1.3);
      break;
    case 'staff':
    case 'sunstaff':
      limb(ctx, [hx - 1.5, hy + 14, hx + 1.5, hy - 20], WOOD, 1.5);
      if (o.weapon === 'sunstaff') {
        ctx.beginPath();
        ctx.arc(hx + 1.6, hy - 23, 4.2, 0, Math.PI * 2);
        paint(ctx, '#e2b23a', hx - 2, hy - 27, hx + 5, hy - 19, 0.8);
        glow(ctx, hx + 1.6, hy - 23, 9, '#ffd75a', 0.65);
      } else {
        glow(ctx, hx + 1.6, hy - 22, 8, g, 0.8);
        ball(ctx, hx + 1.6, hy - 22, 2.3, 2.3, shade(g, 0.3), 0.7);
      }
      break;
    case 'orb':
      glow(ctx, hx + 3, hy - 4, 9, g, 0.9);
      ball(ctx, hx + 3, hy - 4, 2.8, 2.8, shade(g, 0.35), 0.6);
      break;
    case 'wand':
      limb(ctx, [hx, hy, hx + 4, hy - 7], '#e8dcc0', 0.9);
      glow(ctx, hx + 4.4, hy - 7.6, 5, g, 0.9);
      break;
    case 'pistol':
      limb(ctx, [hx, hy - 1, hx + 6.5, hy - 2.2], '#4a4a4a', 1.8);
      limb(ctx, [hx, hy - 1, hx - 0.5, hy + 2], WOOD, 1.3);
      break;
    case 'rifle':
    case 'blunderbuss':
      limb(ctx, [hx - 8, hy + 1, hx + 13, hy - 4], o.metal ?? '#4a4a52', 1.7);
      limb(ctx, [hx - 9, hy + 1.5, hx - 3, hy], WOOD, 2.4);
      if (o.weapon === 'blunderbuss') flat(ctx, [hx + 11, hy - 4.5, hx + 15, hy - 6.5, hx + 15.5, hy - 1.5, hx + 12, hy - 2.8], m, 0.7);
      else if (o.glow) glow(ctx, hx + 13, hy - 4, 4, o.glow, 0.8);
      break;
    case 'cannonarm':
      polyPath(ctx, [hx - 3, hy - 4, hx + 9, hy - 6, hx + 9.5, hy + 0.5, hx - 2.5, hy + 2]);
      paint(ctx, k.st.metal, hx - 3, hy - 6, hx + 9, hy + 2, 0.9);
      glow(ctx, hx + 10, hy - 2.8, 5, g, 0.95);
      ball(ctx, hx + 2, hy - 2, 1.4, 1.4, g, 0.5);
      break;
    case 'wrench':
      limb(ctx, [hx - 1, hy + 2, hx + 3, hy - 12], '#8a8a8a', 1.6);
      ctx.beginPath();
      ctx.arc(hx + 3.4, hy - 13.5, 2.8, 0.4, Math.PI * 1.8);
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#a8a8a8';
      ctx.stroke();
      break;
    case 'dagger':
    case 'daggers':
      limb(ctx, [hx, hy, hx + 5.5, hy - 3.5], '#e8ecf0', 1.2);
      if (o.weapon === 'daggers') limb(ctx, [hx - 9, hy + 1, hx - 4.5, hy + 3.5], '#e8ecf0', 1.2);
      break;
    case 'claws':
      for (const d of [-1.4, 0, 1.4]) limb(ctx, [hx, hy + d * 0.5, hx + 6, hy - 2 + d * 1.6], o.glow ?? '#e8ecf0', 0.7);
      break;
    case 'scythe':
      limb(ctx, [hx - 3, hy + 10, hx + 3, hy - 22], '#3a3a36', 1.4);
      ctx.beginPath();
      ctx.moveTo(hx + 3, hy - 22);
      ctx.quadraticCurveTo(hx + 14, hy - 22, hx + 16, hy - 12);
      ctx.quadraticCurveTo(hx + 11, hy - 19, hx + 2.6, hy - 19);
      ctx.closePath();
      paint(ctx, o.glow ? shade(o.glow, -0.2) : '#c8ccd0', hx, hy - 23, hx + 16, hy - 12, 0.8);
      break;
    case 'lantern':
      curve(ctx, [hx, hy, hx + 3, hy + 2, hx + 4, hy + 5], '#5a5a52', 0.7, false);
      polyPath(ctx, [hx + 2, hy + 5, hx + 6, hy + 5, hx + 6.5, hy + 11, hx + 1.5, hy + 11]);
      paint(ctx, '#3a4a44', hx + 1, hy + 5, hx + 7, hy + 11, 0.8);
      glow(ctx, hx + 4, hy + 8.5, 8, g, 0.95);
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = 'rgba(160,170,165,0.9)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(hx - 14 + i * 2.4, hy - 2 + Math.sin(i) * 1.5, 1.2, 0.8, i, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    case 'grenade':
      ball(ctx, hx + 2, hy - 2, 2.6, 2.6, '#4a5a3a', 0.8);
      limb(ctx, [hx + 2, hy - 4.5, hx + 3, hy - 6.5], '#8a6a3a', 0.6, false);
      glow(ctx, hx + 3, hy - 7, 3.5, '#ffb03a', 0.95);
      break;
    case 'fist':
      ball(ctx, hx + 1.5, hy - 0.5, 3.4, 3, o.metal ?? k.st.metal, 0.9);
      if (o.glow) glow(ctx, hx + 2, hy, 6, o.glow, 0.6);
      break;
    case 'banner':
      limb(ctx, [hx - 1, hy + 10, hx + 1, hy - 26], WOOD, 1.3);
      ctx.beginPath();
      ctx.moveTo(hx + 1, hy - 25);
      ctx.lineTo(hx + 11, hy - 24);
      ctx.lineTo(hx + 10, hy - 15);
      ctx.lineTo(hx + 5.5, hy - 17);
      ctx.lineTo(hx + 1, hy - 14);
      ctx.closePath();
      paint(ctx, k.team, hx, hy - 25, hx + 11, hy - 14, 0.8);
      break;
    default:
      break;
  }
}

function offhand(k: K, o: H, x: number, y: number): void {
  const { ctx } = k;
  const m = o.metal ?? k.st.metal;
  switch (o.off ?? 'none') {
    case 'kite':
      ctx.beginPath();
      ctx.moveTo(x - 4.2, y - 6);
      ctx.lineTo(x + 3.2, y - 6.5);
      ctx.quadraticCurveTo(x + 3.6, y + 3, x - 0.2, y + 8);
      ctx.quadraticCurveTo(x - 4.4, y + 3, x - 4.2, y - 6);
      paint(ctx, k.team, x - 4, y - 6, x + 3, y + 8, 1);
      ctx.strokeStyle = shade(m, 0.2);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      flat(ctx, [x - 0.4, y - 4, x + 1, y, x - 0.4, y + 4, x - 1.8, y], k.st.accent, 0.5);
      break;
    case 'round':
    case 'buckler': {
      const r = o.off === 'round' ? 5.2 : 3.2;
      ball(ctx, x, y, r * 0.85, r, o.off === 'round' ? shade(k.team, -0.1) : m, 1);
      ctx.strokeStyle = shade(m, 0.1);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.85, r, 0, 0, Math.PI * 2);
      ctx.stroke();
      ball(ctx, x + 0.4, y, 1.3, 1.3, m, 0.6);
      break;
    }
    case 'tower':
      polyPath(ctx, [x - 4.5, y - 9, x + 3.5, y - 10, x + 3.8, y + 8, x - 4.2, y + 9]);
      paint(ctx, o.metal ?? k.team, x - 4.5, y - 10, x + 4, y + 9, 1);
      ctx.fillStyle = o.metal ? k.team : k.st.accent;
      ctx.fillRect(x - 1.5, y - 6, 2.8, 12);
      ctx.fillRect(x - 3.4, y - 1.5, 6.4, 2.6);
      break;
    case 'pistol':
      limb(ctx, [x + 1, y + 2, x + 7, y + 1], '#4a4a4a', 1.6);
      break;
    case 'orb':
      glow(ctx, x - 2, y - 2, 8, o.glow ?? k.st.glow, 0.85);
      ball(ctx, x - 2, y - 2, 2.4, 2.4, shade(o.glow ?? k.st.glow, 0.35), 0.6);
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------------ body

/** Draws a humanoid. `ctx` must already be translated so the feet sit at (0,0). */
export function human(k: K, o: H): void {
  const { ctx } = k;
  const s = o.s ?? 1;
  ctx.save();
  ctx.scale(s, s);
  if (o.hover) ctx.translate(0, -o.hover);
  const bw = o.bulk ?? 1;
  const skin = o.skin ?? k.st.skin;
  const top = o.top ?? k.st.cloth;
  const legs = o.legs ?? shade(k.st.leather, -0.1);
  const arms = o.arms ?? (o.armor && o.armor >= 2 ? o.metal ?? k.st.metal : top);
  const bone = o.skeleton;
  const r = 4.6 * (o.bigHead ?? 1);
  const hx = 0.8;
  const hy = -33 - (r - 4.6) * 0.8;
  if (o.aura) glow(ctx, 0, -20, 22, o.aura, 0.45);
  if (o.wings) wings(ctx, o.wings, o.wingColor ?? '#f2f2f2', 1);
  if (o.cape) {
    const capeCol = typeof o.cape === 'string' ? o.cape : k.team;
    polyPath(ctx, [-3.8 * bw, -28, -8.5 * bw, -8, -6 * bw, -3, -2.5, -5, 0, -26]);
    paint(ctx, shade(capeCol, -0.2), -9, -28, 0, -3, 0.9);
  }
  if (o.tail) curve(ctx, [-3, -16, -10, -14, -13, -20, -11, -25], o.tail, 3.4);
  if (o.pack) pack(ctx, o.pack, k);
  // Back arm.
  limb(ctx, [-3.6 * bw, -26, -5.8 * bw, -21, -4.6 * bw, -16.5], shade(bone ? BONE : arms, -0.3), bone ? 1.4 : 3);
  if (!bone) ball(ctx, -4.6 * bw, -16.5, 1.5, 1.5, shade(skin, -0.25), 0.6);
  // Legs / robe / ghost tail.
  if (o.ghost) {
    ctx.beginPath();
    ctx.moveTo(-4.6 * bw, -17);
    ctx.quadraticCurveTo(-7, -8, -10, -3);
    ctx.quadraticCurveTo(-6, -5, -4, -1);
    ctx.quadraticCurveTo(-2, -5, 1, -2);
    ctx.quadraticCurveTo(3, -8, 4.8 * bw, -17);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -17, 0, -1);
    g.addColorStop(0, rgba(o.robe ?? top, 0.95));
    g.addColorStop(1, rgba(o.ghost, 0));
    ctx.fillStyle = g;
    ctx.fill();
    glow(ctx, -3, -6, 9, o.ghost, 0.35);
  } else if (o.robe) {
    polyPath(ctx, [-4.8 * bw, -19, 5 * bw, -19, 7 * bw, -1.2, 2, 0.4, -3, 0, -7 * bw, -1.4]);
    paint(ctx, o.robe, -7, -19, 7, 0, 0.9);
    ctx.strokeStyle = rgba(k.st.accent, 0.9);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-6.6 * bw, -2.4);
    ctx.lineTo(6.6 * bw, -2.2);
    ctx.stroke();
  } else if (o.seated) {
    limb(ctx, [1.5, -16, 6, -15, 5, -7], legs, 3.6);
    ball(ctx, 5.6, -6.5, 2, 1.6, o.boots ?? shade(k.st.leather, -0.3), 0.7);
  } else {
    const lw = bone ? 1.4 : 3.6;
    const boot = o.boots ?? shade(k.st.leather, -0.3);
    limb(ctx, [-1.4, -16, -2.2, -8, -3, -1.5], shade(bone ? BONE : legs, -0.25), lw);
    limb(ctx, [1.6, -16, 2.6, -8, 3.2, -1.5], bone ? BONE : legs, lw);
    if (o.armor && o.armor >= 2) {
      limb(ctx, [-2.4, -9, -2.9, -3], shade(o.metal ?? k.st.metal, -0.25), 3.2);
      limb(ctx, [2.8, -9, 3.1, -3], o.metal ?? k.st.metal, 3.2);
    }
    ball(ctx, -2.4, -1, 2.3, 1.4, shade(boot, -0.2), 0.7);
    ball(ctx, 4, -1, 2.4, 1.5, boot, 0.7);
  }
  // Torso.
  if (bone) {
    limb(ctx, [0, -16, 0.4, -28], BONE, 1.4);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(0.5, -26 + i * 2.6, 3.8 - i * 0.3, 1, 0, Math.PI * 0.05, Math.PI * 0.95, true);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = BONE;
      ctx.stroke();
    }
    ball(ctx, 0, -16, 3.2, 1.6, BONE, 0.7);
  } else {
    polyPath(ctx, [-4.6 * bw, -15, -5.4 * bw, -25.5, -3.6 * bw, -28.6, 3.8 * bw, -28.6, 5.8 * bw, -25.5, 4.8 * bw, -15]);
    paint(ctx, top, -5 * bw, -29, 5 * bw, -15, 1);
    if (o.armor && o.armor >= 1) {
      ctx.strokeStyle = rgba(shade(top, 0.55), 0.6);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(1.2, -27.5);
      ctx.quadraticCurveTo(4.5 * bw, -23, 1.8, -18);
      ctx.stroke();
    }
    limb(ctx, [-4.7 * bw, -16.6, 4.9 * bw, -16.6], o.armor && o.armor >= 2 ? shade(k.st.leather, -0.2) : k.st.leather, 1.6, false);
    ball(ctx, 2.4, -16.6, 1, 0.9, k.st.accent, 0.4);
    if (o.tabard) {
      polyPath(ctx, [-1.6 * bw, -27.8, 3.6 * bw, -27.8, 4 * bw, -11.5, 1.2, -10, -1.8 * bw, -11.5]);
      paint(ctx, k.team, -2, -28, 4, -10, 0.8);
      ctx.strokeStyle = rgba(k.st.accent, 0.85);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    if (o.sash) limb(ctx, [-3.8 * bw, -27, 4.4 * bw, -17.5], k.team, 1.8);
    if (o.armor && o.armor >= 2) {
      const m = o.metal ?? k.st.metal;
      ball(ctx, -4.2 * bw, -26.6, 2.8 * bw, 2.4, shade(m, -0.15), 0.8);
      ball(ctx, 4.8 * bw, -26.6, 3.2 * bw, 2.6, m, 0.8);
    }
  }
  // Off-hand.
  offhand(k, o, -3.4 * bw, -19.5);
  // Head.
  if (!bone) limb(ctx, [0.6, -28.5, 0.8, -30], shade(skin, -0.2), 2.6, false);
  if (o.head === 'skull' || bone) {
    ball(ctx, hx, hy, r * 0.95, r, BONE, 0.9);
    ctx.fillStyle = '#141010';
    ctx.beginPath();
    ctx.ellipse(hx + r * 0.45, hy - r * 0.05, r * 0.3, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(hx + r * 0.1, hy + r * 0.55, r * 0.75, r * 0.3);
    if (o.eyes) glow(ctx, hx + r * 0.45, hy - r * 0.05, 2.6, o.eyes, 1);
  } else {
    ball(ctx, hx, hy, r, r, skin, 0.9);
    ctx.fillStyle = '#1a1210';
    ctx.beginPath();
    ctx.arc(hx + r * 0.58, hy - r * 0.08, Math.max(0.55, r * 0.13), 0, Math.PI * 2);
    ctx.fill();
    if (o.eyes && !['hood', 'veil', 'spiked', 'hornhelm', 'guardhelm', 'falcon', 'ninja'].includes(o.head ?? '')) glow(ctx, hx + r * 0.58, hy - r * 0.1, 2.4, o.eyes, 0.95);
  }
  if (o.ears === 'yordle') {
    polyPath(ctx, [hx - r * 0.6, hy - r * 0.2, hx - r * 2.3, hy - r * 1.3, hx - r * 0.3, hy - r * 0.9]);
    paint(ctx, skin, hx - r * 2.3, hy - r * 1.3, hx, hy, 0.8);
    flat(ctx, [hx - r * 0.7, hy - r * 0.45, hx - r * 1.9, hy - r * 1.15, hx - r * 0.5, hy - r * 0.8], shade(skin, -0.3));
  } else if (o.ears === 'fox') {
    flat(ctx, [hx - r * 0.6, hy - r * 0.6, hx - r * 0.3, hy - r * 2, hx + r * 0.3, hy - r * 0.9], skin, 0.8);
    flat(ctx, [hx + r * 0.1, hy - r * 0.8, hx + r * 0.6, hy - r * 2, hx + r * 0.9, hy - r * 0.6], shade(skin, -0.15), 0.8);
  }
  headgear(k, o, hx, hy, r);
  // Front arm and weapon.
  const handX = 8.2 * bw;
  const handY = -19.5;
  const twoHanded = ['bow', 'rifle', 'blunderbuss', 'crossbow', 'greatsword', 'greataxe', 'lance', 'scythe', 'glaive', 'spear', 'harpoon'].includes(o.weapon ?? '');
  if (o.weapon === 'bow') weapon(k, o, handX + 1, handY - 4);
  if (bone) limb(ctx, [4.2, -26, 6.5, -21.5, handX, handY], BONE, 1.4);
  else {
    limb(ctx, [4.2 * bw, -26, 6.6 * bw, -21.5, handX, handY], arms, 3.2);
  }
  if (o.weapon !== 'bow') weapon(k, o, handX, handY);
  if (o.weapon !== 'fist' && o.weapon !== 'cannonarm') ball(ctx, handX, handY, 1.6, 1.6, bone ? BONE : o.armor && o.armor >= 2 ? shade(o.metal ?? k.st.metal, -0.1) : skin, 0.7);
  if (twoHanded && !o.off) ball(ctx, handX - 3, handY + 1.6, 1.4, 1.4, shade(skin, -0.15), 0.6);
  ctx.restore();
}

/** Yordles: small, big-headed, big-eared. */
export function yordle(k: K, o: H): void {
  human(k, { ears: 'yordle', bigHead: 1.4, ...o, s: (o.s ?? 1) * 0.68 });
}
