/** Champions: each summoner fields one, chosen from their regions. Only champions can capture structures. */
import type { Ability, PlayableRegionId, RegionId, Ultimate, UltKind, UnitDef } from '../core/types';
import { makeUnit, type Opts } from './unit-factory';

const CHAMPION_COST = 40;

function ult(name: string, kind: UltKind, power: number, range: number, text: string, cooldown = 3): Ultimate {
  return { name, kind, power, range, cooldown, text };
}

function champ(region: RegionId, name: string, title: string, lore: string, o: Opts & { abilities?: Ability[] }, u: Ultimate): UnitDef {
  return makeUnit(region, 0, name, 'commander', lore, { ...o, cost: CHAMPION_COST, title, ult: u, abilities: ['capture', ...(o.abilities ?? [])] });
}

export const CHAMPIONS_BY_REGION: Record<PlayableRegionId, UnitDef[]> = {
  bandle: [
    champ('bandle', 'Teemo', 'the Swift Scout', 'Captain Teemo on duty! A Bandle Scout who never stops smiling, even when his mushrooms explode under your feet.',
      { shape: 'yordle', move: 1, range: [1, 2], atk: -1, abilities: ['stealth'] },
      ult('Noxious Trap', 'blast', 3, 3, 'Plants a mushroom on an enemy within 3 tiles. It bursts, hurting that enemy and everything next to it.')),
    champ('bandle', 'Tristana', 'the Yordle Gunner', 'A fearless gunner with an oversized cannon named Boomer, and a habit of rocket-jumping into trouble.',
      { shape: 'yordle', range: [1, 3], def: -1 },
      ult('Buster Shot', 'strike', 4, 3, 'A massive cannonball that deals 4 damage to an enemy within 3 tiles.')),
    champ('bandle', 'Lulu', 'the Fae Sorceress', 'A yordle sorceress who wanders with her faerie Pix, turning foes into adorable critters.',
      { shape: 'yordle', range: [1, 2], abilities: ['magic', 'heal'], atk: -1 },
      ult('Wild Growth', 'mend', 4, 1, 'Lulu and every ally next to her grow huge and heal 4 HP.')),
  ],
  bilgewater: [
    champ('bilgewater', 'Miss Fortune', 'the Bounty Hunter', 'Captain Sarah Fortune took Bilgewater from Gangplank, one bullet at a time.',
      { range: [1, 2], abilities: ['firstStrike'] },
      ult('Bullet Time', 'blast', 3, 3, 'A storm of bullets hits an enemy within 3 tiles and everything next to it.')),
    champ('bilgewater', 'Gangplank', 'the Saltwater Scourge', 'The deposed tyrant of Bilgewater, with an orange-eating habit and a ship full of powder kegs.',
      { abilities: ['splash', 'regenerate'] },
      ult('Cannon Barrage', 'blast', 3, 5, "The Dead Pool's cannons pound an enemy within 5 tiles and everything next to it.", 4)),
    champ('bilgewater', 'Illaoi', 'the Kraken Priestess', "Truth-bearer of Nagakabouros. Her god's tentacles test the soul of anyone who stands against her.",
      { def: 1, abilities: ['regenerate', 'lifesteal'] },
      ult('Leap of Faith', 'quake', 3, 1, 'Slams the idol down, dealing 3 damage to every adjacent enemy.')),
  ],
  demacia: [
    champ('demacia', 'Garen', 'the Might of Demacia', 'The pride of the Dauntless Vanguard. DEMACIA!',
      { def: 1, abilities: ['spellShield', 'regenerate'] },
      ult('Demacian Justice', 'execute', 3, 1, 'Calls down the might of Demacia on an adjacent enemy: 3 damage, plus 1 for every 2 HP it is missing.')),
    champ('demacia', 'Lux', 'the Lady of Luminosity', 'A Crownguard mage hiding her light in a land that fears magic.',
      { range: [1, 3], def: -1, abilities: ['magic'] },
      ult('Final Spark', 'strike', 5, 4, 'A blinding beam of light that deals 5 damage to an enemy within 4 tiles.', 4)),
    champ('demacia', 'Jarvan IV', 'the Exemplar of Demacia', 'The crown prince of Demacia, who leads from the front lines.',
      { def: 1, abilities: ['charge'] },
      ult('Cataclysm', 'quake', 3, 1, 'Leaps into battle and walls off the arena, dealing 3 damage to every adjacent enemy.')),
  ],
  freljord: [
    champ('freljord', 'Ashe', 'the Frost Archer', 'Warmother of the Avarosan, who dreams of a united Freljord.',
      { range: [1, 3], abilities: ['antiAir'] },
      ult('Enchanted Crystal Arrow', 'strike', 4, 6, 'A massive arrow of True Ice that deals 4 damage to an enemy within 6 tiles.')),
    champ('freljord', 'Sejuani', 'Fury of the North', "Warmother of the Winter's Claw, who rides the war-boar Bristle.",
      { shape: 'rider', moveType: 'mounted', move: 1, def: 1, abilities: ['charge'] },
      ult('Glacial Prison', 'blast', 3, 3, 'A bola of True Ice that shatters on an enemy within 3 tiles and everything next to it.')),
    champ('freljord', 'Braum', 'the Heart of the Freljord', 'A legendary hero with a mustache, a big heart and an even bigger door for a shield.',
      { def: 2, atk: -1, abilities: ['spellShield', 'firstStrike'] },
      ult('Glacial Fissure', 'blast', 2, 3, 'Splits the ground under an enemy within 3 tiles, hurting it and everything next to it.')),
  ],
  icathia: [
    champ('icathia', "Kai'Sa", 'Daughter of the Void', 'Taken by the Void as a child, she survived by becoming a hunter in its living suit.',
      { range: [1, 2], move: 1, abilities: ['pierce'] },
      ult('Killer Instinct', 'strike', 4, 5, 'Dashes through the dark to deal 4 damage to an enemy within 5 tiles.')),
    champ('icathia', 'Malzahar', 'the Prophet of the Void', 'A Shuriman seer who heard the Void whisper, and now preaches its coming.',
      { range: [1, 2], abilities: ['magic'] },
      ult('Nether Grasp', 'strike', 5, 2, 'Suppresses an enemy within 2 tiles in a zone of Void energy for 5 damage.', 4)),
    champ('icathia', "Cho'Gath", 'the Terror of the Void', 'A creature of pure hunger. Every meal makes it bigger.',
      { def: 1, abilities: ['regenerate', 'lifesteal'] },
      ult('Feast', 'execute', 3, 1, 'Devours an adjacent enemy: 3 damage, plus 1 for every 2 HP it is missing.')),
  ],
  ionia: [
    champ('ionia', 'Yasuo', 'the Unforgiven', 'A swordsman framed for murder, who wields the wind itself.',
      { move: 1, abilities: ['firstStrike'] },
      ult('Last Breath', 'strike', 4, 2, 'Blinks to an enemy within 2 tiles and cuts it for 4 damage.')),
    champ('ionia', 'Ahri', 'the Nine-Tailed Fox', 'A vastayan who feeds on memories, and hunts for the truth about her own past.',
      { range: [1, 2], move: 1, abilities: ['magic', 'lifesteal'] },
      ult('Spirit Rush', 'strike', 3, 3, 'Dashes forward and fires essence bolts for 3 damage at an enemy within 3 tiles.', 2)),
    champ('ionia', 'Irelia', 'the Blade Dancer', 'A dancer turned war leader, who led Ionia against the Noxian invasion.',
      { abilities: ['charge', 'firstStrike'] },
      ult("Vanguard's Edge", 'blast', 3, 3, 'Hurls her blades at an enemy within 3 tiles, cutting it and everything next to it.')),
  ],
  noxus: [
    champ('noxus', 'Darius', 'the Hand of Noxus', 'Noxus’s most feared general, who executes his foes in front of their armies.',
      { atk: 1, abilities: ['lifesteal'] },
      ult('Noxian Guillotine', 'execute', 4, 1, 'Leaps at an adjacent enemy: 4 damage, plus 1 for every 2 HP it is missing.')),
    champ('noxus', 'Katarina', 'the Sinister Blade', 'A Du Couteau assassin. Violence solves everything.',
      { move: 1, def: -1, abilities: ['stealth'] },
      ult('Death Lotus', 'quake', 3, 1, 'A whirlwind of daggers deals 3 damage to every adjacent enemy.')),
    champ('noxus', 'Swain', 'the Noxian Grand General', 'The ruler of Noxus, who sees through the eyes of his ravens.',
      { range: [1, 2], abilities: ['magic', 'lifesteal'] },
      ult('Demonic Ascension', 'quake', 3, 2, 'Unleashes the demon within, draining 3 HP from every enemy within 2 tiles.', 4)),
  ],
  piltover: [
    champ('piltover', 'Caitlyn', 'the Sheriff of Piltover', 'The finest peacekeeper in the City of Progress, and the best shot.',
      { range: [1, 3], abilities: ['firstStrike'] },
      ult('Ace in the Hole', 'strike', 5, 6, 'A perfectly aimed shot that deals 5 damage to an enemy within 6 tiles.', 4)),
    champ('piltover', 'Jayce', 'the Defender of Tomorrow', 'An inventor who fights for Piltover with a transforming hextech hammer.',
      { range: [1, 2], abilities: ['pierce'] },
      ult('Shock Blast', 'blast', 3, 4, 'A charged orb of electricity bursts on an enemy within 4 tiles and everything next to it.')),
    champ('piltover', 'Vi', 'the Piltover Enforcer', 'A former undercity brawler with a pair of giant hextech gauntlets.',
      { abilities: ['charge', 'pierce'] },
      ult('Assault and Battery', 'strike', 4, 4, 'Charges an enemy within 4 tiles and slams it for 4 damage.')),
  ],
  shadow: [
    champ('shadow', 'Thresh', 'the Chain Warden', 'A sadistic jailer who collects the souls of his victims in his lantern.',
      { range: [1, 2], abilities: ['undying'] },
      ult('The Box', 'blast', 3, 2, 'Spectral walls close around an enemy within 2 tiles, hurting it and everything next to it.')),
    champ('shadow', 'Hecarim', 'the Shadow of War', 'Once a knight of Camavor, now a hulking spectral warhorse.',
      { shape: 'rider', moveType: 'mounted', move: 2, abilities: ['charge'] },
      ult('Onslaught of Shadows', 'blast', 3, 4, 'Charges with spectral riders at an enemy within 4 tiles, trampling it and everything next to it.')),
    champ('shadow', 'Kalista', 'the Spear of Vengeance', 'A wraith of retribution bound to all who swear the oath of vengeance.',
      { range: [1, 2], move: 1, abilities: ['undying'] },
      ult('Rend', 'execute', 2, 2, 'Rips the spears from an enemy within 2 tiles: 2 damage, plus 1 for every 2 HP it is missing.', 2)),
  ],
  shurima: [
    champ('shurima', 'Azir', 'the Emperor of the Sands', 'The returned Ascended emperor of Shurima, who commands soldiers of sand.',
      { range: [1, 2], abilities: ['magic'] },
      ult("Emperor's Divide", 'blast', 3, 2, 'A wall of sand soldiers crashes into an enemy within 2 tiles and everything next to it.')),
    champ('shurima', 'Nasus', 'the Curator of the Sands', 'An Ascended scholar with the head of a jackal, who stacks forever.',
      { def: 1, abilities: ['lifesteal', 'regenerate'] },
      ult('Siphoning Strike', 'execute', 3, 1, 'An empowered strike on an adjacent enemy: 3 damage, plus 1 for every 2 HP it is missing.', 2)),
    champ('shurima', 'Sivir', 'the Battle Mistress', 'A mercenary captain with a crossblade and an eye for treasure.',
      { range: [1, 2], abilities: ['spellShield', 'splash'] },
      ult('Boomerang Blade', 'blast', 3, 3, 'Throws her crossblade at an enemy within 3 tiles, cutting it and everything next to it.')),
  ],
  zaun: [
    champ('zaun', 'Jinx', 'the Loose Cannon', 'A manic criminal from Zaun who lives to cause chaos.',
      { range: [1, 3], def: -1, abilities: ['splash'] },
      ult('Super Mega Death Rocket!', 'blast', 4, 8, 'A rocket that crosses the map and explodes on an enemy within 8 tiles and everything next to it.', 4)),
    champ('zaun', 'Ekko', 'the Boy Who Shattered Time', 'A Zaunite genius who can rewind time itself.',
      { move: 1, abilities: ['firstStrike'] },
      ult('Chronobreak', 'mend', 4, 1, 'Rewinds time, healing Ekko and every adjacent ally by 4 HP.')),
    champ('zaun', 'Singed', 'the Mad Chemist', 'A chemist whose experiments helped make Zaun what it is.',
      { def: 1, abilities: ['splash', 'regenerate'] },
      ult('Poison Trail', 'quake', 3, 1, 'A cloud of chemicals deals 3 damage to every adjacent enemy.')),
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
