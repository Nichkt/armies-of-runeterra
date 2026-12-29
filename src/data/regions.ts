import type { PlayableRegionId, RegionId } from '../core/types';

export interface RegionDef {
  id: RegionId;
  name: string;
  motto: string;
  lore: string;
  primary: string;
  secondary: string;
  glyph: string;
}

export const REGIONS: Record<RegionId, RegionDef> = {
  bandle: {
    id: 'bandle',
    name: 'Bandle City',
    motto: 'Whimsy is a weapon.',
    lore: 'A hidden realm of yordles that exists half in the spirit realm. Its armies are small, quick and full of tricks, and they march with a lot of hextech borrowed from Piltover.',
    primary: '#7ec850',
    secondary: '#f2d16b',
    glyph: '✿',
  },
  bilgewater: {
    id: 'bilgewater',
    name: 'Bilgewater',
    motto: 'Everything has a price.',
    lore: 'A lawless port city in the Serpent Isles. Its fighters are pirates, bounty hunters and serpent hunters who worship the Bearded Lady, Nagakabouros. They hit hard and do well near water.',
    primary: '#2a9d8f',
    secondary: '#e76f51',
    glyph: '⚓',
  },
  demacia: {
    id: 'demacia',
    name: 'Demacia',
    motto: 'Strength through unity.',
    lore: 'A proud kingdom of knights walled in petricite, a stone that dampens magic. Demacian soldiers are disciplined and heavily armoured, and they shrug off spells. They are sworn enemies of Noxus.',
    primary: '#e8e4d8',
    secondary: '#3a6ea5',
    glyph: '⛨',
  },
  freljord: {
    id: 'freljord',
    name: 'The Freljord',
    motto: 'Only the strong survive the cold.',
    lore: 'A frozen land of feuding tribes: the Avarosan, the Winter\'s Claw and the Frostguard. Its warriors are tough and patient, and they bring trolls, yetis and Iceborn champions to the fight.',
    primary: '#a8dadc',
    secondary: '#457b9d',
    glyph: '❄',
  },
  icathia: {
    id: 'icathia',
    name: 'Icathia',
    motto: 'The Void hungers.',
    lore: 'A fallen Shuriman province whose rebels opened the way to the Void. Its armies are made of ancient Kohari mages and creatures that burrow up from beneath the sand. They are the bitter rivals of Shurima.',
    primary: '#7b2cbf',
    secondary: '#ff4d6d',
    glyph: '◉',
  },
  ionia: {
    id: 'ionia',
    name: 'Ionia',
    motto: 'Balance in all things.',
    lore: 'The First Lands, where magic and nature are intertwined. Kinkou ninjas, Navori monks and vastayan allies fight with grace and stealth. Many of them still bear the scars of the Noxian invasion.',
    primary: '#f4a3b4',
    secondary: '#6a994e',
    glyph: '❀',
  },
  noxus: {
    id: 'noxus',
    name: 'Noxus',
    motto: 'Strength above all.',
    lore: 'An expansionist empire that judges people by their ability, not their birth. Its Trifarian legions, blood mages and war beasts are relentless, and they make enemies of Demacia and Ionia alike.',
    primary: '#b0252a',
    secondary: '#2b2b2b',
    glyph: '✠',
  },
  piltover: {
    id: 'piltover',
    name: 'Piltover',
    motto: 'Progress through invention.',
    lore: 'The City of Progress, where hextech was invented. Its enforcers, academy arcanists and clockwork machines fight with precision firepower. Piltover is locked in a feud with its own undercity, Zaun.',
    primary: '#d4a24c',
    secondary: '#2f5d8a',
    glyph: '⚙',
  },
  shadow: {
    id: 'shadow',
    name: 'The Shadow Isles',
    motto: 'Death is only the beginning.',
    lore: 'Once the Blessed Isles, cursed by the Ruination into a land of Black Mist. Its undead soldiers refuse to stay down, and the living of every nation fear them.',
    primary: '#3ddc97',
    secondary: '#1b2f2f',
    glyph: '☠',
  },
  shurima: {
    id: 'shurima',
    name: 'Shurima',
    motto: 'The Sun Disc rises again.',
    lore: 'A desert empire risen from the sands. Ascended warriors, Baccai mystics and soldiers summoned from the sand fight under the Sun Disc. Shurima remembers well how Icathia betrayed it.',
    primary: '#e9c46a',
    secondary: '#c9862b',
    glyph: '☀',
  },
  zaun: {
    id: 'zaun',
    name: 'Zaun',
    motto: 'Freedom has a toxic aftertaste.',
    lore: 'The undercity beneath Piltover, choked by chemtech fumes. Chem-barons field augmented brawlers and shimmer-fuelled mutants, and they shrug off the sludge that poisons everyone else.',
    primary: '#9acd32',
    secondary: '#4b3a26',
    glyph: '⚗',
  },
  neutral: {
    id: 'neutral',
    name: 'Wilds of Runeterra',
    motto: 'The jungle answers to no crown.',
    lore: 'Monsters of the wilds, from murk wolves and krugs up to the mighty Baron Nashor. Any warlord with enough allegiance to any region can call them.',
    primary: '#8d7b68',
    secondary: '#c7a27c',
    glyph: '✦',
  },
};

export const PLAYABLE_REGIONS: PlayableRegionId[] = [
  'bandle',
  'bilgewater',
  'demacia',
  'freljord',
  'icathia',
  'ionia',
  'noxus',
  'piltover',
  'shadow',
  'shurima',
  'zaun',
];

/** Major rivals lose 2 allegiance points (half a level) when you gain a level with the other. */
export const MAJOR_RIVALS: [PlayableRegionId, PlayableRegionId][] = [
  ['demacia', 'noxus'],
  ['ionia', 'noxus'],
  ['piltover', 'zaun'],
  ['shurima', 'icathia'],
];

/** Every living nation mistrusts the Shadow Isles: gaining a level with it costs 1 point (a quarter level) with every other picked region, and vice versa. */
export const MINOR_RIVAL_OF_ALL: PlayableRegionId = 'shadow';

export function rivalPenalty(gained: PlayableRegionId, other: PlayableRegionId): number {
  if (gained === other) return 0;
  for (const [a, b] of MAJOR_RIVALS) {
    if ((a === gained && b === other) || (b === gained && a === other)) return 2;
  }
  if (gained === MINOR_RIVAL_OF_ALL || other === MINOR_RIVAL_OF_ALL) return 1;
  return 0;
}

/** Every region's units (and champion) share a passive. Piltover and Bilgewater pay the summoner. */
export const REGION_PASSIVES: Record<PlayableRegionId, { name: string; text: string }> = {
  bandle: { name: 'Yordle Trails', text: 'Forest costs only 1 movement.' },
  bilgewater: { name: 'Bounty', text: 'Each kill pays the summoner 5 gold.' },
  demacia: { name: 'Formation', text: '+2 armour while next to an ally.' },
  freljord: { name: 'Iceborn', text: 'Ice costs 1 movement and gives +2 armour.' },
  icathia: { name: 'Void Hunger', text: '+20% damage against wounded targets.' },
  ionia: { name: 'Spirit Bloom', text: 'Heals 1 HP at the start of each turn.' },
  noxus: { name: 'Bloodlust', text: '+25% attack while at half HP or less.' },
  piltover: { name: 'Hextech Commerce', text: 'The summoner earns +2 gold per owned structure.' },
  shadow: { name: 'Harrowing', text: 'Heals 2 HP after slaying a unit.' },
  shurima: { name: 'Sun Disc', text: 'Sand costs 1 movement; +1 armour and +15% attack on sand.' },
  zaun: { name: 'Chem Poison', text: 'Attacks poison: 1 damage at the start of the next 2 turns (never lethal).' },
};

export const PLAYER_COLORS = ['#2f80ed', '#eb5757', '#27ae60', '#f2c94c', '#9b51e0', '#f2994a', '#56ccf2', '#e0e0e0'];
