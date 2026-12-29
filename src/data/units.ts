import type { Ability, Archetype, MoveType, RegionId, Shape, UnitDef } from '../core/types';

interface Profile {
  atk: [number, number];
  def: [number, number];
  move: number;
  range: [number, number];
  moveType: MoveType;
  shape: Shape;
  costMul: number;
  abilities: Ability[];
}

const PROFILES: Record<Archetype, Profile> = {
  commander: { atk: [6, 0], def: [4, 0], move: 4, range: [1, 1], moveType: 'foot', shape: 'commander', costMul: 1, abilities: ['capture'] },
  infantry: { atk: [5, 0.9], def: [2, 0.55], move: 4, range: [1, 1], moveType: 'foot', shape: 'soldier', costMul: 1, abilities: [] },
  scout: { atk: [3.5, 0.75], def: [1, 0.4], move: 6, range: [1, 1], moveType: 'foot', shape: 'soldier', costMul: 0.85, abilities: [] },
  archer: { atk: [4, 0.8], def: [1, 0.4], move: 4, range: [1, 2], moveType: 'foot', shape: 'archer', costMul: 1, abilities: [] },
  mage: { atk: [5, 1], def: [1, 0.35], move: 4, range: [1, 2], moveType: 'foot', shape: 'mage', costMul: 1.1, abilities: ['magic'] },
  support: { atk: [3, 0.5], def: [1.5, 0.45], move: 4, range: [1, 1], moveType: 'foot', shape: 'mage', costMul: 1, abilities: ['heal'] },
  cavalry: { atk: [5.5, 1], def: [2, 0.5], move: 6, range: [1, 1], moveType: 'mounted', shape: 'rider', costMul: 1.15, abilities: ['charge'] },
  tank: { atk: [4, 0.75], def: [3.5, 0.75], move: 3, range: [1, 1], moveType: 'foot', shape: 'golem', costMul: 1.1, abilities: [] },
  beast: { atk: [5, 0.95], def: [1.5, 0.5], move: 5, range: [1, 1], moveType: 'foot', shape: 'beast', costMul: 1, abilities: [] },
  flyer: { atk: [4.5, 0.85], def: [1.5, 0.45], move: 6, range: [1, 1], moveType: 'flying', shape: 'bird', costMul: 1.2, abilities: ['flying'] },
  siege: { atk: [6, 1.1], def: [1, 0.35], move: 3, range: [2, 4], moveType: 'foot', shape: 'cannon', costMul: 1.15, abilities: ['siege', 'pierce'] },
  monster: { atk: [6, 1], def: [3, 0.7], move: 4, range: [1, 1], moveType: 'foot', shape: 'beast', costMul: 1.2, abilities: [] },
  titan: { atk: [7, 1], def: [4, 0.75], move: 4, range: [1, 1], moveType: 'foot', shape: 'colossus', costMul: 1.3, abilities: [] },
};

interface Opts {
  abilities?: Ability[];
  shape?: Shape;
  moveType?: MoveType;
  move?: number;
  atk?: number;
  def?: number;
  range?: [number, number];
  statTier?: number;
  cost?: number;
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function round5(n: number): number {
  return Math.max(5, Math.round(n / 5) * 5);
}

export function makeUnit(region: RegionId, tier: number, name: string, archetype: Archetype, lore: string, o: Opts = {}): UnitDef {
  const p = PROFILES[archetype];
  const st = o.statTier ?? tier;
  const k = Math.max(0, st - 1);
  const moveType = o.moveType ?? (o.abilities?.includes('flying') ? 'flying' : p.moveType);
  const abilities = Array.from(new Set([...p.abilities, ...(o.abilities ?? []), ...(moveType === 'flying' ? (['flying'] as Ability[]) : [])]));
  return {
    id: `${region}-${slug(name)}`,
    name,
    region,
    tier,
    archetype,
    cost: o.cost ?? round5((6 + 4 * st + 0.8 * st * st) * p.costMul),
    attack: Math.max(1, Math.round(p.atk[0] + p.atk[1] * k + (o.atk ?? 0))),
    defense: Math.max(0, Math.round(p.def[0] + p.def[1] * k + (o.def ?? 0))),
    move: p.move + (o.move ?? 0),
    minRange: (o.range ?? p.range)[0],
    maxRange: (o.range ?? p.range)[1],
    moveType,
    abilities,
    shape: o.shape ?? p.shape,
    lore,
  };
}

type Row = [number, string, Archetype, string, Opts?];

function roster(region: RegionId, rows: Row[]): UnitDef[] {
  return rows.map(([tier, name, arch, lore, opts]) => makeUnit(region, tier, name, arch, lore, opts));
}

export const WARLORD: UnitDef = makeUnit('neutral', 0, 'Warlord', 'commander', 'Your champion on the field. Only a Warlord can claim a Nexus, Village or Hexgate.', {
  cost: 40,
  abilities: ['capture', 'regenerate'],
});

const BANDLE = roster('bandle', [
  [1, 'Yordle Scout', 'scout', 'Quick, curious and very hard to pin down.', { shape: 'yordle', move: 1 }],
  [2, 'Bandle Gunner', 'archer', 'Trained in the Bandle Gunner tradition. Mostly hits what it aims at.', { shape: 'yordle', range: [1, 3] }],
  [3, 'Poro Rider', 'cavalry', 'Nobody is sure who is steering, the yordle or the poro.'],
  [4, 'Megling Tinkerer', 'support', 'Patches up allies with a wrench and a lot of optimism.', { shape: 'yordle' }],
  [5, 'Glider Squadron', 'flyer', 'Yordles on leaf-gliders who drop acorn bombs on unsuspecting heads.', { abilities: ['splash'] }],
  [6, 'Yordle Hexer', 'mage', 'Its pranks turn foes into newts. Briefly.', { shape: 'yordle' }],
  [7, 'Fae Trickster', 'scout', 'Slips between the spirit realm and yours.', { shape: 'ghost', abilities: ['stealth', 'firstStrike'], atk: 2 }],
  [8, 'Bombardier Balloon', 'siege', 'A patchwork balloon full of very loud surprises.', { moveType: 'flying', shape: 'ship', abilities: ['splash'], move: 1 }],
  [9, 'Primal Yordle', 'monster', 'A tiny yordle with a very large temper.', { abilities: ['charge'], move: 1 }],
  [10, 'Hextech Mech-Yordle', 'tank', 'Borrowed hextech, a reinforced cockpit and zero brakes.', { shape: 'machine', abilities: ['pierce'], move: 1 }],
  [11, 'Bandlewood Spirit', 'titan', 'An ancient spirit of the Bandlewood, older than the yordles themselves.', { shape: 'ghost', abilities: ['magic', 'regenerate'] }],
]);

const BILGEWATER = roster('bilgewater', [
  [1, 'Deckhand', 'infantry', 'Has swabbed decks and cracked skulls in equal measure.'],
  [2, 'Harpoonist', 'archer', 'Its barbed harpoons were made for serpent hide.', { abilities: ['pierce'] }],
  [3, 'Gunslinger', 'archer', 'Shoots first and asks the price later.', { abilities: ['firstStrike'] }],
  [4, 'Powder Monkey', 'scout', 'Runs in, lights the fuse, runs out. Usually.', { abilities: ['splash'] }],
  [5, 'Buhru Shaman', 'support', 'A priest of Nagakabouros who keeps the faithful moving.', { abilities: ['regenerate'] }],
  [6, 'Bounty Hunter', 'infantry', 'If there is a price on your head, it has already spent it.', { abilities: ['charge'], atk: 2, move: 1 }],
  [7, 'Serpent Hunter', 'infantry', 'Wades out into the surf to fight the serpents of the deep.', { moveType: 'amphibious', abilities: ['pierce'] }],
  [8, 'Jaull-fish Rider', 'cavalry', 'Rides a leviathan fish through the Bilgewater surf.', { moveType: 'amphibious', shape: 'serpent' }],
  [9, 'Cannon Barge', 'siege', 'A floating gun deck that sails as easily over land as sea, somehow.', { moveType: 'amphibious', shape: 'ship', abilities: ['splash'] }],
  [10, 'Dread Corsair', 'infantry', 'A pirate captain whose crew never stays dead for long.', { abilities: ['lifesteal', 'charge'], atk: 1 }],
  [11, 'Sea Serpent', 'titan', 'An avatar of Nagakabouros, the Bearded Lady, rising from the deep.', { moveType: 'amphibious', shape: 'serpent', abilities: ['regenerate'] }],
]);

const DEMACIA = roster('demacia', [
  [1, 'Militia', 'infantry', 'Ordinary Demacians, ready to defend their homes.'],
  [2, 'Ranger', 'archer', 'A Demacian scout of the forest borders.'],
  [3, 'Dauntless Vanguard', 'infantry', 'The front line that never breaks.', { abilities: ['firstStrike'], def: 1 }],
  [4, 'Mageseeker', 'infantry', 'Hunts unregistered mages and carries petricite chains.', { abilities: ['spellShield', 'pierce'] }],
  [5, 'Silverwing Diver', 'flyer', 'Rides a juvenile silverwing raptor into the fray.', { abilities: ['charge'] }],
  [6, 'Petricite Warden', 'tank', 'A wall of petricite. Spells simply fizzle against it.', { abilities: ['spellShield'] }],
  [7, 'Lightshield Lancer', 'cavalry', 'A knight of House Lightshield with a lowered lance.', { abilities: ['firstStrike'] }],
  [8, 'Cavalry Knight', 'cavalry', 'Armoured to the teeth, steel shod and banner-proud.', { def: 1 }],
  [9, 'Battlesmith', 'support', 'Repairs armour mid-battle with petricite-forged hammers.', { abilities: ['spellShield'], def: 1 }],
  [10, 'Silverwing Raptor', 'flyer', 'A full-grown silverwing, the pride of the Demacian skies.', { abilities: ['charge', 'antiAir'] }],
  [11, 'Sentinel Colossus', 'titan', 'A winged petricite colossus that wakes when Demacia is in need.', { abilities: ['spellShield', 'firstStrike'] }],
]);

const FRELJORD = roster('freljord', [
  [1, 'Avarosan Trapper', 'archer', 'Hunts with snare and bow across the tundra.'],
  [2, "Winter's Claw Raider", 'infantry', 'Raids from the Winter’s Claw, swift and merciless.', { move: 1, abilities: ['charge'] }],
  [3, 'Drakehound', 'beast', 'A scaled hunting hound of the north.'],
  [4, 'Frostcaller', 'mage', 'Calls down hail and frost with old Freljordian songs.'],
  [5, 'Iceborn Legion', 'infantry', 'Warriors touched by True Ice who cannot feel the cold.', { def: 2 }],
  [6, 'Troll Brute', 'monster', 'A troll from the frozen peaks whose wounds knit shut.', { abilities: ['regenerate'] }],
  [7, 'Elnuk Rider', 'cavalry', 'Charges on a shaggy elnuk through snowdrifts.'],
  [8, 'Ursine Warrior', 'beast', 'A bear-folk warrior who follows the Thunder’s Claw.', { abilities: ['charge'], atk: 1 }],
  [9, 'Yeti', 'monster', 'A creature of legend. Some Freljordians swear it is real.', { abilities: ['firstStrike'] }],
  [10, 'Ice Golem', 'tank', 'Ancient ice given form by a Frostguard ritual.', { abilities: ['regenerate'] }],
  [11, 'Frost Drake', 'titan', 'An ice dragon that has slept since the age of the Watchers.', { moveType: 'flying', shape: 'dragon', abilities: ['splash'] }],
]);

const ICATHIA = roster('icathia', [
  [1, 'Icathian Rebel', 'infantry', 'Rose against Shurima and found the Void waiting.'],
  [2, 'Voidling', 'scout', 'A small Void creature that skitters and swarms.', { shape: 'bug' }],
  [3, 'Void Grub', 'beast', 'Burrows under the sand and bites from below.', { moveType: 'burrow', shape: 'bug' }],
  [4, 'Kohari Mage', 'mage', 'An Icathian mage who sends Void-touched energy at its foes.'],
  [5, "Xer'Sai Burrower", 'beast', 'A Void predator that hunts by vibration alone.', { moveType: 'burrow', shape: 'bug', abilities: ['stealth'] }],
  [6, 'Riftwalker', 'mage', 'Steps through tears in reality.', { shape: 'ghost', move: 1, abilities: ['stealth'] }],
  [7, 'Void Hunter', 'beast', 'Evolves by consuming its prey.', { shape: 'bug', abilities: ['lifesteal'] }],
  [8, 'Unspeakable Spawn', 'monster', 'It should not exist. It keeps growing back anyway.', { shape: 'blob', abilities: ['regenerate'] }],
  [9, 'Icathian Siege Priest', 'siege', 'Channels the Void through ancient Kohari lenses.', { shape: 'mage', abilities: ['magic'] }],
  [10, 'Void Herald', 'flyer', 'Its wings drip with the stuff between worlds.', { shape: 'bug', abilities: ['magic'] }],
  [11, "Xer'Sai Queen", 'titan', 'The broodmother erupts from the sands to devour all.', { moveType: 'burrow', shape: 'bug', abilities: ['lifesteal'] }],
]);

const IONIA = roster('ionia', [
  [1, 'Kinkou Initiate', 'scout', 'A young ninja of the order that keeps the balance.', { abilities: ['stealth'] }],
  [2, 'Navori Brawler', 'infantry', 'A fighter who learned in the Navori streets.', { abilities: ['firstStrike'] }],
  [3, 'Ionian Archer', 'archer', 'Shoots from the cherry blossom groves.'],
  [4, 'Spirit Fox', 'beast', 'A vastayan who is swift, elusive and enchanting.', { abilities: ['stealth'] }],
  [5, 'Shadow Order Assassin', 'scout', 'Masters the forbidden shadow arts.', { abilities: ['stealth', 'firstStrike'], atk: 3 }],
  [6, 'Placidium Monk', 'support', 'Restores balance in body and spirit.', { abilities: ['regenerate'] }],
  [7, 'Wuju Master', 'infantry', 'Practises a forgotten sword art with impossible speed.', { abilities: ['firstStrike'], atk: 2 }],
  [8, 'Lotus Mage', 'mage', 'Draws on the magic that flows through every Ionian petal.'],
  [9, 'Spirit Walker', 'mage', 'Walks in both the spirit and material realms.', { shape: 'ghost', abilities: ['regenerate'] }],
  [10, 'Vastayan Chimera', 'monster', 'An ancient vastayan bloodline, half beast and half legend.', { abilities: ['charge'], move: 1 }],
  [11, 'Spirit Dragon', 'titan', 'A great spirit dragon of the First Lands, honoured by the elders.', { moveType: 'flying', shape: 'dragon', abilities: ['magic'] }],
]);

const NOXUS = roster('noxus', [
  [1, 'Legionnaire', 'infantry', 'Noxus does not care where you came from, only that you can fight.'],
  [2, 'Trifarian Archer', 'archer', 'Volleys from the Trifarian legion blot out the sun.'],
  [3, 'Reckless Trifarian', 'infantry', 'Charges in first and dies last, or at least loudly.', { abilities: ['charge'], atk: 2, def: -1 }],
  [4, 'Crimson Disciple', 'mage', 'A blood mage who mends itself with its enemy’s blood.', { abilities: ['lifesteal'] }],
  [5, 'Noxian Drakehound', 'beast', 'Bred for war in the Noxian kennels.', { atk: 1 }],
  [6, 'Black Rose Mage', 'mage', 'A secret society of sorcerers who move through the shadows.', { abilities: ['stealth'] }],
  [7, 'Basilisk Rider', 'cavalry', 'Rides a basilisk that rages and crushes all before it.', { def: 1 }],
  [8, 'Minotaur Reaver', 'monster', 'Massive, horned and always angry.', { abilities: ['charge'] }],
  [9, 'Siege Ballista', 'siege', 'Built to bring down city walls. It also works on people.'],
  [10, 'Crimson Hemomancer', 'mage', 'A master of blood magic who drains entire ranks.', { abilities: ['lifesteal', 'splash'] }],
  [11, 'Darkin Herald', 'titan', 'A fallen Ascended, bound into a weapon and now fighting for Noxus.', { abilities: ['lifesteal', 'charge'] }],
]);

const PILTOVER = roster('piltover', [
  [1, 'Enforcer', 'infantry', 'Keeps the peace on Piltover’s polished streets.'],
  [2, 'Clockwork Sentry', 'tank', 'A brass guard that never sleeps and never blinks.', { shape: 'machine' }],
  [3, "Sheriff's Marksman", 'archer', 'A crack shot from the sheriff’s department.', { range: [1, 3] }],
  [4, 'Hextech Gunner', 'archer', 'Fires hextech rounds that punch through armour.', { abilities: ['pierce'] }],
  [5, 'Hex Drone', 'flyer', 'A tiny flying machine with an anti-air hex cannon.', { shape: 'machine', abilities: ['antiAir'] }],
  [6, 'Academy Arcanist', 'mage', 'A scholar of hextech theory turned battle mage.'],
  [7, 'Engineer', 'support', 'Fixes anything with a hex-wrench and an argument.', { shape: 'machine' }],
  [8, 'Hextech Walker', 'tank', 'A mechanical walker armed with crystal cannons.', { shape: 'machine', abilities: ['pierce'], range: [1, 2] }],
  [9, 'Airship', 'flyer', 'A Piltovan airship bristling with hexcannons.', { shape: 'ship', abilities: ['splash'] }],
  [10, 'Hextech Golem', 'monster', 'A hulking construct powered by a hex crystal.', { shape: 'golem', def: 1 }],
  [11, 'Hexcore Titan', 'titan', 'A towering machine with an unstable Hexcore at its heart.', { shape: 'machine', abilities: ['magic', 'splash'] }],
]);

const SHADOW = roster('shadow', [
  [1, 'Mistwalker', 'scout', 'A lost soul drifting in the Black Mist.', { shape: 'ghost' }],
  [2, 'Skeleton', 'infantry', 'Death was only a minor setback.', { abilities: ['undying'] }],
  [3, 'Ghoul', 'beast', 'Feeds on the living to keep itself whole.', { abilities: ['lifesteal'] }],
  [4, 'Shade', 'scout', 'A wraith that flies unseen through the mist.', { shape: 'ghost', moveType: 'flying', abilities: ['stealth'] }],
  [5, 'Mist Banshee', 'mage', 'Wails a lament that chills the blood.', { shape: 'ghost' }],
  [6, 'Spectral Rider', 'cavalry', 'Rides a phantom steed through the Harrowing.', { abilities: ['undying'] }],
  [7, 'Harrowing Revenant', 'infantry', 'Returns each Harrowing to reclaim what it lost.', { abilities: ['undying', 'lifesteal'] }],
  [8, 'Dread Knight', 'cavalry', 'A fallen knight of the Blessed Isles, now a spectral lancer.', { abilities: ['undying'], def: 1 }],
  [9, 'Chainwarden', 'support', 'Carries a lantern of trapped souls and mends the dead.', { shape: 'ghost', abilities: ['magic'], range: [1, 2] }],
  [10, 'Vile Feaster', 'monster', 'A great flying horror that feasts on the dying.', { shape: 'blob', moveType: 'flying', abilities: ['lifesteal'] }],
  [11, 'Ruined Wraith', 'titan', 'A towering wraith of the Ruination, unkillable and hungry.', { shape: 'ghost', abilities: ['undying', 'lifesteal'] }],
]);

const SHURIMA = roster('shurima', [
  [1, 'Desert Skirmisher', 'scout', 'Knows every dune between Nerimazeth and the sea.'],
  [2, 'Sand Soldier', 'infantry', 'Called up from the sand itself. It falls, and it rises again.', { abilities: ['undying'] }],
  [3, 'Baccai Mystic', 'support', 'Reads the desert stars and mends the weary.'],
  [4, 'Sun Disc Priest', 'mage', 'Channels the light of the risen Sun Disc.'],
  [5, 'Ruin Runner', 'cavalry', 'Races across the dunes on a sand-skimmer.', { moveType: 'burrow' }],
  [6, "Emperor's Guard", 'tank', 'Sworn to the Emperor of Shurima, forever.', { abilities: ['firstStrike'] }],
  [7, 'Brackern', 'monster', 'A crystal scorpion from beneath the desert.', { shape: 'crab', moveType: 'burrow', def: 1 }],
  [8, 'Sand Wraith', 'beast', 'A spirit of a soldier who fell in the Void war.', { shape: 'ghost', moveType: 'burrow', abilities: ['stealth'] }],
  [9, 'Baccai Shaman', 'mage', 'Stirs up sandstorms that scour whole regiments.', { abilities: ['splash'] }],
  [10, 'Sun Colossus', 'monster', 'A towering stone guardian of the Sun Disc.', { shape: 'colossus', abilities: ['firstStrike'] }],
  [11, 'Ascended Warrior', 'titan', 'A godlike warrior reborn by the Sun Disc.', { abilities: ['magic', 'charge'] }],
]);

const ZAUN = roster('zaun', [
  [1, 'Chempunk', 'infantry', 'A gang member from the Zaunite lanes.'],
  [2, 'Shimmer Addict', 'scout', 'Overdosed on shimmer and unable to feel pain.', { abilities: ['charge'] }],
  [3, 'Grenadier', 'archer', 'Lobs chem-bombs into crowds.', { abilities: ['splash'] }],
  [4, 'Augmented Brawler', 'infantry', 'More metal than muscle, and proud of it.', { abilities: ['firstStrike', 'regenerate'] }],
  [5, 'Gearwright', 'support', 'Patches chem-tanks and augments in the field.', { shape: 'machine' }],
  [6, 'Firelight Glider', 'flyer', 'A firelight rebel on a hoverboard.', { abilities: ['charge'] }],
  [7, 'Chem-Baron Enforcer', 'infantry', 'Muscle for hire for the chem-barons of the Sump.', { atk: 2, def: 1 }],
  [8, 'Mutated Beast', 'monster', 'Something that drank too much chem runoff.', { abilities: ['regenerate'] }],
  [9, 'Chemtech Tank', 'tank', 'A rolling tank of toxic fumes and spikes.', { shape: 'machine', abilities: ['splash'] }],
  [10, 'Sump Leviathan', 'monster', 'Lurks in the chemical lakes of the Sump.', { shape: 'serpent', moveType: 'amphibious' }],
  [11, 'Chemtech Juggernaut', 'titan', 'A walking chemtech fortress, fuelled by shimmer.', { shape: 'machine', abilities: ['splash', 'regenerate'] }],
]);

const NEUTRAL = roster('neutral', [
  [2, 'Raptor', 'flyer', 'A crimson-feathered jungle bird that comes in flocks.', { statTier: 3 }],
  [3, 'Murk Wolf', 'beast', 'Prowls in the dark corners of the jungle.', { statTier: 4 }],
  [3, 'Scuttle Crab', 'scout', 'A river crustacean that is harmless but very hard to crack.', { statTier: 3, shape: 'crab', moveType: 'amphibious', def: 3 }],
  [4, 'Krug', 'tank', 'A living rock that splits into smaller rocks.', { statTier: 5, shape: 'golem' }],
  [5, 'Gromp', 'monster', 'A giant toad. It just wants to be left alone.', { statTier: 6, shape: 'blob', abilities: ['regenerate'] }],
  [7, 'Rift Herald', 'monster', 'A Void-touched beast that charges straight through walls.', { statTier: 9, shape: 'bug', abilities: ['charge', 'pierce'] }],
  [9, 'Elemental Drake', 'titan', 'A drake infused with raw elemental power.', { statTier: 11, shape: 'dragon', moveType: 'flying' }],
  [11, 'Baron Nashor', 'titan', 'A colossal Void serpent and the most powerful creature on the field.', { statTier: 13, shape: 'serpent', abilities: ['splash', 'magic'], cost: 300 }],
]);

export const REGION_UNITS: Record<RegionId, UnitDef[]> = {
  bandle: BANDLE,
  bilgewater: BILGEWATER,
  demacia: DEMACIA,
  freljord: FRELJORD,
  icathia: ICATHIA,
  ionia: IONIA,
  noxus: NOXUS,
  piltover: PILTOVER,
  shadow: SHADOW,
  shurima: SHURIMA,
  zaun: ZAUN,
  neutral: NEUTRAL,
};

export const ALL_UNITS: UnitDef[] = [WARLORD, ...Object.values(REGION_UNITS).flat()];

export const UNIT_BY_ID: Record<string, UnitDef> = Object.fromEntries(ALL_UNITS.map((u) => [u.id, u]));

export function getDef(id: string): UnitDef {
  const d = UNIT_BY_ID[id];
  if (!d) throw new Error(`Unknown unit ${id}`);
  return d;
}

export const ABILITY_INFO: Record<Ability, { name: string; text: string }> = {
  flying: { name: 'Flying', text: 'Ignores terrain. Takes half damage from melee units that lack Anti-Air.' },
  regenerate: { name: 'Regenerate', text: 'Heals 2 HP at the start of its owner’s turn.' },
  firstStrike: { name: 'First Strike', text: 'Strikes first when attacked by a unit in its range.' },
  antiAir: { name: 'Anti-Air', text: 'Deals +50% damage to flying units.' },
  charge: { name: 'Charge', text: '+30% attack after moving 3 or more tiles this turn.' },
  stealth: { name: 'Stealth', text: 'Can only be targeted by adjacent enemies.' },
  undying: { name: 'Undying', text: 'The first time it would die, it survives with 1 HP instead.' },
  spellShield: { name: 'Spell Shield', text: 'Takes half damage from Magic attacks.' },
  splash: { name: 'Splash', text: 'Its attacks also deal half damage to enemies adjacent to the target.' },
  capture: { name: 'Capture', text: 'Can claim a Nexus, Village or Hexgate by ending its move there.' },
  heal: { name: 'Mend', text: 'Can heal an adjacent ally for 3 HP instead of attacking.' },
  lifesteal: { name: 'Lifesteal', text: 'Heals for a third of the damage it deals.' },
  magic: { name: 'Magic', text: 'Ignores terrain cover.' },
  pierce: { name: 'Pierce', text: 'Ignores half of the target’s armour.' },
  siege: { name: 'Siege', text: 'Cannot attack after moving in the same turn.' },
};
