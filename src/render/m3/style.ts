/** Shared model styling: region palettes and the option vocabulary used by looks.ts. */
import type * as THREE from 'three';
import type { RegionId } from '../../core/types';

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

/** Build context handed to every model: add meshes to `g` (feet at origin, facing +X, Y up). */
export interface K {
  g: THREE.Group;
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
  /** Hair cut drawn under/around the headgear. */
  hairdo?: 'short' | 'long' | 'pony' | 'twin' | 'spiky' | 'bun' | 'flow';
  /** Long skirt / dress instead of trousers (keeps the legs' colour for the skirt). */
  skirt?: string;
  mustache?: boolean;
  /** Gauntlet colour (oversized fists, e.g. Vi). */
  gauntlets?: string;
  /** Extra weapon scale. */
  weaponScale?: number;
}
