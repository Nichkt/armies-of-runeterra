import type { Ability } from '../core/types';

export interface ItemDef {
  id: string;
  name: string;
  cost: number;
  icon: string;
  text: string;
  /** Multiplier added to attack, e.g. 0.25 = +25%. */
  attack?: number;
  defense?: number;
  move?: number;
  /** Extra max range (only for champions that already attack at range). */
  range?: number;
  ultPower?: number;
  /** HP healed at the start of each of your turns. */
  regen?: number;
  /** Damage reflected to melee attackers. */
  thorns?: number;
  abilities?: Ability[];
  /** Guardian Angel: revive once, then the item breaks. */
  revive?: boolean;
}

/** Items are bought by a summoner for their champion and kept through death. */
export const ITEMS: ItemDef[] = [
  { id: 'boots', name: 'Boots of Swiftness', cost: 20, icon: '👢', text: '+1 movement.', move: 1 },
  { id: 'banshees', name: "Banshee's Veil", cost: 25, icon: '🔮', text: 'Spell Shield: takes half damage from Magic.', abilities: ['spellShield'] },
  { id: 'randuins', name: "Randuin's Omen", cost: 30, icon: '🛡️', text: '+2 armour.', defense: 2 },
  { id: 'thornmail', name: 'Thornmail', cost: 30, icon: '🌵', text: '+1 armour. Melee attackers take 1 damage.', defense: 1, thorns: 1 },
  { id: 'warmogs', name: "Warmog's Armor", cost: 35, icon: '❤️', text: 'Heals 2 HP at the start of your turn.', regen: 2 },
  { id: 'bloodthirster', name: 'Bloodthirster', cost: 35, icon: '🩸', text: 'Lifesteal: heals for a third of the damage dealt.', abilities: ['lifesteal'] },
  { id: 'dominiks', name: "Lord Dominik's Regards", cost: 35, icon: '🏹', text: 'Pierce: ignores half of the target’s armour.', abilities: ['pierce'] },
  { id: 'rfc', name: 'Rapid Firecannon', cost: 35, icon: '🔫', text: 'Ranged champions gain +1 range. Melee champions gain +10% attack.', range: 1 },
  { id: 'zhonyas', name: "Zhonya's Hourglass", cost: 35, icon: '⌛', text: 'Stasis: the first lethal blow each life leaves the champion at 1 HP.', abilities: ['undying'] },
  { id: 'infinity-edge', name: 'Infinity Edge', cost: 40, icon: '⚔️', text: '+25% attack.', attack: 0.25 },
  { id: 'rabadons', name: "Rabadon's Deathcap", cost: 40, icon: '🎩', text: 'Your ultimate deals or heals +3.', ultPower: 3 },
  { id: 'guardian-angel', name: 'Guardian Angel', cost: 40, icon: '👼', text: 'When the champion dies it revives on the spot with 5 HP. The item then shatters.', revive: true },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

export const MAX_ITEMS = 3;
