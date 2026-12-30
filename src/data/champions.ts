/** Champions: each summoner fields one, chosen from their regions; a finished ladder unlocks a second. Champions capture structures instantly. */
import type { Ability, PlayableRegionId, RegionId, Ultimate, UltKind, UnitDef } from '../core/types';
import { makeUnit, type Opts } from './unit-factory';

const CHAMPION_COST = 40;

type UltExtra = Partial<Pick<Ultimate, 'radius' | 'hits' | 'stun' | 'poison' | 'shield' | 'drain' | 'reset' | 'reap' | 'pulse'>>;

function ult(name: string, kind: UltKind, power: number, range: number, text: string, cooldown = 3, extra: UltExtra = {}): Ultimate {
  return { name, kind, power, range, cooldown, text, ...extra };
}

function champ(region: RegionId, name: string, title: string, lore: string, o: Opts & { abilities?: Ability[] }, u: Ultimate): UnitDef {
  return makeUnit(region, 0, name, 'commander', lore, { ...o, cost: CHAMPION_COST, title, ult: u, abilities: ['capture', ...(o.abilities ?? [])] });
}

/** Two champions per region. */
export const CHAMPIONS_BY_REGION: Record<PlayableRegionId, UnitDef[]> = {
  bandle: [
    champ('bandle', 'Teemo', 'the Swift Scout', 'Captain Teemo on duty! A Bandle Scout who never stops smiling, even when his mushrooms explode under your feet.',
      { shape: 'yordle', move: 1, range: [1, 2], atk: -1, abilities: ['stealth'] },
      ult('Noxious Trap', 'blast', 3, 4, 'Plants a mushroom on an enemy within 4 tiles. It bursts for 3 damage on that enemy and every enemy next to it, and poisons them all for 3 turns.', 3, { poison: 3 })),
    champ('bandle', 'Tristana', 'the Yordle Gunner', 'A fearless gunner with an oversized cannon named Boomer, and a habit of rocket-jumping into trouble.',
      { shape: 'yordle', range: [1, 3], def: -1 },
      ult('Buster Shot', 'strike', 5, 4, 'A massive cannonball hits an enemy within 4 tiles for 5 damage and knocks it flat: it is stunned and loses its next turn.', 3, { stun: true })),
  ],
  bilgewater: [
    champ('bilgewater', 'Miss Fortune', 'the Bounty Hunter', 'Captain Sarah Fortune took Bilgewater from Gangplank, one bullet at a time.',
      { range: [1, 2], abilities: ['firstStrike'] },
      ult('Bullet Time', 'blast', 3, 4, 'A storm of bullets rakes a wide area: 3 damage to an enemy within 4 tiles and every enemy within 2 tiles of it.', 4, { radius: 2 })),
    champ('bilgewater', 'Gangplank', 'the Saltwater Scourge', 'The deposed tyrant of Bilgewater, with an orange-eating habit and a ship full of powder kegs.',
      { abilities: ['splash', 'regenerate'] },
      ult('Cannon Barrage', 'blast', 4, 8, "The Dead Pool's cannons pound anywhere within 8 tiles: 4 damage to the target and every enemy next to it.", 4)),
  ],
  demacia: [
    champ('demacia', 'Garen', 'the Might of Demacia', 'The pride of the Dauntless Vanguard. DEMACIA!',
      { def: 1, abilities: ['spellShield', 'regenerate'] },
      ult('Demacian Justice', 'execute', 4, 2, 'Calls a giant sword down on an enemy within 2 tiles: 4 damage, plus 1 for every 2 HP it is missing. A kill resets the cooldown.', 3, { reset: true })),
    champ('demacia', 'Lux', 'the Lady of Luminosity', 'A Crownguard mage hiding her light in a land that fears magic.',
      { range: [1, 3], def: -1, abilities: ['magic'] },
      ult('Final Spark', 'line', 5, 6, 'A colossal beam of light fired in a straight line (row, column or diagonal) up to 6 tiles: 5 damage to every enemy it passes through.', 3)),
  ],
  freljord: [
    champ('freljord', 'Ashe', 'the Frost Archer', 'Warmother of the Avarosan, who dreams of a united Freljord.',
      { range: [1, 3], abilities: ['antiAir'] },
      ult('Enchanted Crystal Arrow', 'strike', 5, 8, 'A massive arrow of True Ice flies at an enemy within 8 tiles: 5 damage, and it is frozen solid (stunned, loses its next turn).', 4, { stun: true })),
    champ('freljord', 'Sejuani', 'Fury of the North', "Warmother of the Winter's Claw, who rides the war-boar Bristle.",
      { shape: 'rider', moveType: 'mounted', move: 1, def: 1, abilities: ['charge'] },
      ult('Glacial Prison', 'blast', 3, 4, 'Hurls a bola of True Ice at an enemy within 4 tiles. It shatters: 3 damage to it and every enemy next to it, and all of them are frozen (stunned).', 4, { stun: true })),
  ],
  icathia: [
    champ('icathia', "Kai'Sa", 'Daughter of the Void', 'Taken by the Void as a child, she survived by becoming a hunter in its living suit.',
      { range: [1, 2], move: 1, abilities: ['pierce'] },
      ult('Killer Instinct', 'strike', 5, 5, "Dashes through the dark to an enemy within 5 tiles for 5 damage, and her Void suit hardens into a 4-point shield.", 3, { shield: 4 })),
    champ('icathia', "Cho'Gath", 'the Terror of the Void', 'A creature of pure hunger. Every meal makes it bigger.',
      { def: 1, abilities: ['regenerate', 'lifesteal'] },
      ult('Feast', 'execute', 4, 1, "Devours an adjacent enemy: 4 damage, plus 1 for every 2 HP it is missing. Cho'Gath heals for all damage dealt, and a kill resets the cooldown.", 3, { drain: true, reset: true })),
  ],
  ionia: [
    champ('ionia', 'Yasuo', 'the Unforgiven', 'A swordsman framed for murder, who wields the wind itself.',
      { move: 1, abilities: ['firstStrike'] },
      ult('Last Breath', 'blast', 4, 3, 'Blinks to an enemy within 3 tiles and cuts it and every enemy next to it for 4 damage. They are left airborne (stunned).', 4, { stun: true })),
    champ('ionia', 'Ahri', 'the Nine-Tailed Fox', 'A vastayan who feeds on memories, and hunts for the truth about her own past.',
      { range: [1, 2], move: 1, abilities: ['magic', 'lifesteal'] },
      ult('Spirit Rush', 'volley', 3, 3, 'Fires essence bolts at the 3 nearest enemies within 3 tiles for 3 damage each, and Ahri heals for all damage dealt.', 3, { hits: 3, drain: true })),
  ],
  noxus: [
    champ('noxus', 'Darius', 'the Hand of Noxus', 'Noxus’s most feared general, who executes his foes in front of their armies.',
      { atk: 1, abilities: ['lifesteal'] },
      ult('Noxian Guillotine', 'execute', 5, 2, 'Leaps at an enemy within 2 tiles: 5 damage, plus 1 for every 2 HP it is missing. A kill resets the cooldown.', 3, { reset: true })),
    champ('noxus', 'Katarina', 'the Sinister Blade', 'A Du Couteau assassin. Violence solves everything.',
      { move: 1, def: -1, abilities: ['stealth'] },
      ult('Death Lotus', 'quake', 3, 2, 'A whirlwind of daggers deals 3 damage to every enemy within 2 tiles. A kill resets the cooldown.', 3, { reset: true })),
  ],
  piltover: [
    champ('piltover', 'Caitlyn', 'the Sheriff of Piltover', 'The finest peacekeeper in the City of Progress, and the best shot.',
      { range: [1, 3], abilities: ['firstStrike'] },
      ult('Ace in the Hole', 'strike', 7, 8, 'A perfectly aimed shot that deals 7 damage to an enemy within 8 tiles.', 4)),
    champ('piltover', 'Vi', 'the Piltover Enforcer', 'A former undercity brawler with a pair of giant hextech gauntlets.',
      { abilities: ['charge', 'pierce'] },
      ult('Assault and Battery', 'strike', 5, 4, 'Charges an enemy within 4 tiles and slams it for 5 damage, knocking it up (stunned). Vi is unstoppable: she gains a 3-point shield.', 3, { stun: true, shield: 3 })),
  ],
  shadow: [
    champ('shadow', 'Thresh', 'the Chain Warden', 'A sadistic jailer who collects the souls of his victims in his lantern.',
      { range: [1, 2], abilities: ['undying'] },
      ult('The Box', 'quake', 3, 2, 'Spectral walls rise around Thresh: 3 damage to every enemy within 2 tiles, and they are slowed to a halt (stunned).', 4, { stun: true })),
    champ('shadow', 'Hecarim', 'the Shadow of War', 'Once a knight of Camavor, now a hulking spectral warhorse.',
      { shape: 'rider', moveType: 'mounted', move: 2, abilities: ['charge'] },
      ult('Onslaught of Shadows', 'blast', 4, 5, 'Charges with spectral riders at an enemy within 5 tiles: 4 damage to it and every enemy next to it, and they flee in terror (stunned).', 4, { stun: true })),
  ],
  shurima: [
    champ('shurima', 'Azir', 'the Emperor of the Sands', 'The returned Ascended emperor of Shurima, who commands soldiers of sand.',
      { range: [1, 2], abilities: ['magic'] },
      ult("Emperor's Divide", 'line', 4, 4, 'A phalanx of sand soldiers charges in a straight line up to 4 tiles: 4 damage to every enemy in its path. They then guard Azir with a 3-point shield.', 3, { shield: 3 })),
    champ('shurima', 'Nasus', 'the Curator of the Sands', 'An Ascended scholar with the head of a jackal, who stacks forever.',
      { def: 1, abilities: ['lifesteal', 'regenerate'] },
      ult('Fury of the Sands', 'quake', 3, 2, 'Nasus grows into a titan of the desert: 3 damage to every enemy within 2 tiles, he heals for all damage dealt, and he gains a 4-point shield.', 4, { drain: true, shield: 4 })),
  ],
  zaun: [
    champ('zaun', 'Jinx', 'the Loose Cannon', 'A manic criminal from Zaun who lives to cause chaos.',
      { range: [1, 3], def: -1, abilities: ['splash'] },
      ult('Super Mega Death Rocket!', 'blast', 4, 12, 'A rocket that crosses the map to an enemy within 12 tiles: 4 damage to it and every enemy next to it, plus 1 for every 2 HP each one is missing.', 4, { reap: true })),
    champ('zaun', 'Ekko', 'the Boy Who Shattered Time', 'A Zaunite genius who can rewind time itself.',
      { move: 1, abilities: ['firstStrike'] },
      ult('Chronobreak', 'mend', 5, 1, 'Rewinds time: Ekko and every adjacent ally heal 5 HP, and the time bomb deals 3 damage to every adjacent enemy.', 3, { pulse: 3 })),
  ],
};

export const CHAMPIONS: UnitDef[] = Object.values(CHAMPIONS_BY_REGION).flat();

export function isChampion(def: UnitDef): boolean {
  return def.archetype === 'commander';
}

export function championsFor(regions: readonly PlayableRegionId[]): UnitDef[] {
  return regions.flatMap((r) => CHAMPIONS_BY_REGION[r] ?? []);
}

export function defaultChampion(regions: readonly PlayableRegionId[]): string {
  return championsFor(regions)[0]?.id ?? CHAMPIONS[0].id;
}
