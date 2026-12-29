import type { GameSetup } from '../core/game';
import type { PlayableRegionId } from '../core/types';

export interface Mission {
  id: string;
  title: string;
  region: PlayableRegionId;
  intro: string[];
  outro: string;
  objectiveText: string;
  setup: Omit<GameSetup, 'seed' | 'campaignMissionId'>;
}

const YOU = 'You';

export const CAMPAIGN_TITLE = 'The Rune Wars Reborn';
export const CAMPAIGN_BLURB =
  'Long ago the Rune Wars nearly destroyed Runeterra. Now a shard of a World Rune has surfaced, and every nation wants it. As a wandering Summoner and your champion, you must carry the shard across the world and gather allies before the Void, the Harrowing and the empires tear the world apart again.';

export const MISSIONS: Mission[] = [
  {
    id: 'm1-bandle',
    title: 'A Shard in the Bandlewood',
    region: 'bandle',
    intro: [
      'Yordles of Bandle City have found something strange in the Bandlewood: a shard of a World Rune, humming with power.',
      'Noxian scouts followed its glow through the spirit realm. The yordles have asked you, a Summoner passing through, to drive them off.',
    ],
    outro: 'The Noxians retreat. The yordles give you the shard. "It wants to go somewhere," they say. "Somewhere with a lot of water, we think."',
    objectiveText: 'Capture every village.',
    setup: {
      mapId: 'ionian-groves',
      theme: 'ionia',
      objective: { kind: 'captureAll', structure: 'village' },
      turnLimit: 35,
      players: [
        { name: YOU, kind: 'human', regions: ['bandle', 'ionia', 'demacia'] },
        { name: 'Noxian Scouts', kind: 'ai', aiLevel: 'easy', regions: ['noxus'] },
      ],
    },
  },
  {
    id: 'm2-bilgewater',
    title: "Smugglers' Tide",
    region: 'bilgewater',
    intro: [
      'The trail of the shard leads to Bilgewater, where everything can be bought, even safe passage for a World Rune.',
      'The Dread Corsair who promised you a ship has sold you out to the highest bidder. Pirates swarm the docks.',
    ],
    outro: 'With the Corsair beaten, the Buhru priests of the Bearded Lady give you passage north. They say the shard is being called toward Demacia.',
    objectiveText: 'Defeat the Dread Corsair.',
    setup: {
      mapId: 'harrowing-isles',
      theme: 'shadow',
      objective: { kind: 'defeatBoss' },
      turnLimit: 35,
      players: [
        { name: YOU, kind: 'human', regions: ['bilgewater', 'bandle', 'freljord'] },
        { name: 'Corsair Crew', kind: 'ai', aiLevel: 'normal', regions: ['bilgewater', 'zaun'] },
      ],
      startWithNexus: [1],
      armies: [{ owner: 1, boss: 'bilgewater-dread-corsair', defIds: ['bilgewater-deckhand', 'bilgewater-gunslinger'] }],
    },
  },
  {
    id: 'm3-demacia',
    title: 'The Petricite Wall',
    region: 'demacia',
    intro: [
      'Demacia does not trust magic, and it trusts you even less. But a Noxian army is marching on the border, and its generals want the shard.',
      'Hold the line beside the Dauntless Vanguard until reinforcements arrive.',
    ],
    outro: 'The Noxian assault breaks on the petricite. A grateful marshal tells you that the elders of the Freljord also know the legends of the Runes.',
    objectiveText: 'Survive for 14 rounds.',
    setup: {
      mapId: 'sun-disc-ruins',
      theme: 'demacia',
      objective: { kind: 'survive', rounds: 14 },
      turnLimit: 20,
      players: [
        { name: YOU, kind: 'human', regions: ['demacia', 'freljord', 'piltover'] },
        { name: 'Trifarian Legion', kind: 'ai', aiLevel: 'normal', regions: ['noxus'], team: 1, mana: 120 },
        { name: 'Dauntless Vanguard', kind: 'ai', aiLevel: 'normal', regions: ['demacia'], team: 0 },
        { name: 'Black Rose', kind: 'ai', aiLevel: 'normal', regions: ['noxus', 'shadow'], team: 1, mana: 80 },
      ],
      startWithNexus: [1, 3],
    },
  },
  {
    id: 'm4-freljord',
    title: 'Ice and Iron',
    region: 'freljord',
    intro: [
      'In the far north, the Avarosan and the Winter\'s Claw are at war. Both tribes believe the shard is a sign from the old gods.',
      'Only the strongest champion will get the Iceborn elders to talk. Prove yourself.',
    ],
    outro: 'The tribes bow to your strength. The elders tell of Icathia, a city that opened a door it should never have opened. "Your shard came from there," they warn.',
    objectiveText: 'Defeat every rival tribe, or reach 3000 victory points.',
    setup: {
      mapId: 'frozen-frontier',
      objective: { kind: 'standard' },
      vpTarget: 3000,
      players: [
        { name: YOU, kind: 'human', regions: ['freljord', 'demacia', 'bilgewater'] },
        { name: "Winter's Claw", kind: 'ai', aiLevel: 'normal', regions: ['freljord', 'noxus'] },
        { name: 'Frostguard', kind: 'ai', aiLevel: 'normal', regions: ['freljord', 'shadow'] },
      ],
    },
  },
  {
    id: 'm5-icathia',
    title: 'Whispers Beneath the Sand',
    region: 'icathia',
    intro: [
      'Beneath the ruins of Icathia, the Void is stirring. The shard trembles in its presence.',
      'Kohari rebels, cursed and half-mad, have offered to fight beside you, but a Void Herald leads the swarm.',
    ],
    outro: 'The Herald dissolves into black dust. Far away, though, something vast turns in its sleep. The rebels point you east, toward Ionia.',
    objectiveText: 'Defeat the Void Herald.',
    setup: {
      mapId: 'sun-disc-ruins',
      objective: { kind: 'defeatBoss' },
      turnLimit: 35,
      players: [
        { name: YOU, kind: 'human', regions: ['icathia', 'shurima', 'bandle'] },
        { name: 'The Swarm', kind: 'ai', aiLevel: 'normal', regions: ['icathia'], team: 1, mana: 80 },
        { name: 'Shuriman Remnant', kind: 'ai', aiLevel: 'easy', regions: ['shurima'], team: 0 },
      ],
      startWithNexus: [1],
      armies: [{ owner: 1, boss: 'icathia-void-herald', defIds: ['icathia-voidling', 'icathia-void-grub', 'icathia-voidling'] }],
    },
  },
  {
    id: 'm6-ionia',
    title: 'Blossoms of War',
    region: 'ionia',
    intro: [
      'Ionia still bears the scars of the Noxian invasion. The Kinkou say the shard is upsetting the balance of the spirit realm.',
      'A Noxian warband has occupied the sacred Hexgates. Take them back.',
    ],
    outro: 'The Hexgates hum with spirit light again. The Kinkou tell you the shard is a key, and that Noxus has been forging the lock.',
    objectiveText: 'Capture both Hexgates.',
    setup: {
      mapId: 'ionian-groves',
      objective: { kind: 'captureAll', structure: 'hexgate' },
      turnLimit: 35,
      players: [
        { name: YOU, kind: 'human', regions: ['ionia', 'bandle', 'shurima'] },
        { name: 'Noxian Warband', kind: 'ai', aiLevel: 'normal', regions: ['noxus', 'zaun'], mana: 100 },
      ],
      startWithNexus: [1],
    },
  },
  {
    id: 'm7-noxus',
    title: 'The Trifarian Gambit',
    region: 'noxus',
    intro: [
      'You march into Noxus itself. The Trifarian Council does not want the shard. It wants Demacia\'s Sentinel Colossus destroyed before Demacia can wake it with the shard\'s power.',
      'For now, Noxus is an ally of convenience. Strength above all.',
    ],
    outro: 'The Colossus falls. Noxus honours its bargain, but you leave knowing you have made enemies in Demacia. The Black Rose whispers that Piltover\'s inventors want the shard for a Hexcore.',
    objectiveText: 'Destroy the Sentinel Colossus.',
    setup: {
      mapId: 'fields-of-valor',
      objective: { kind: 'defeatBoss' },
      turnLimit: 35,
      players: [
        { name: YOU, kind: 'human', regions: ['noxus', 'zaun', 'shadow'] },
        { name: 'Demacian Guard', kind: 'ai', aiLevel: 'normal', regions: ['demacia', 'piltover'], mana: 80 },
      ],
      startWithNexus: [1],
      armies: [{ owner: 1, boss: 'demacia-sentinel-colossus', defIds: ['demacia-petricite-warden', 'demacia-ranger'] }],
    },
  },
  {
    id: 'm8-piltover',
    title: 'Progress Day',
    region: 'piltover',
    intro: [
      'On Progress Day, Piltover shows off its newest hextech. Below the city, the chem-barons of Zaun see a chance to seize the shard during the celebrations.',
      'Help the Sheriff and drive the barons back into the Sump.',
    ],
    outro: 'The barons are scattered. A young Zaunite inventor slips you a note: "The Shadow Isles are coming. The Harrowing is early this year."',
    objectiveText: 'Capture every Nexus.',
    setup: {
      mapId: 'sump-undercity',
      objective: { kind: 'captureAll', structure: 'nexus' },
      turnLimit: 45,
      players: [
        { name: YOU, kind: 'human', regions: ['piltover', 'demacia', 'ionia'] },
        { name: 'Chem-Baron Silco', kind: 'ai', aiLevel: 'normal', regions: ['zaun'] },
        { name: 'Sump Syndicate', kind: 'ai', aiLevel: 'normal', regions: ['zaun', 'bilgewater'] },
      ],
    },
  },
  {
    id: 'm9-shadow',
    title: 'The Harrowing',
    region: 'shadow',
    intro: [
      'The Black Mist rolls over the sea. The Harrowing has come for the shard, and the dead march in their thousands.',
      'You cannot win this fight. You can only outlast it until dawn breaks the Mist.',
    ],
    outro: 'Dawn comes and the Mist pulls back to the Shadow Isles. Among the ghosts you heard a name, Shurima, and a promise that the Sun Disc will rise.',
    objectiveText: 'Survive for 12 rounds.',
    setup: {
      mapId: 'harrowing-isles',
      objective: { kind: 'survive', rounds: 12 },
      turnLimit: 20,
      players: [
        { name: YOU, kind: 'human', regions: ['shadow', 'bilgewater', 'freljord'] },
        { name: 'The Ruined King', kind: 'ai', aiLevel: 'hard', regions: ['shadow'], team: 1, mana: 120 },
        { name: 'Mist Wraiths', kind: 'ai', aiLevel: 'normal', regions: ['shadow'], team: 1, mana: 60 },
        { name: 'Harrowed Fleet', kind: 'ai', aiLevel: 'normal', regions: ['shadow', 'bilgewater'], team: 1, mana: 60 },
      ],
      startWithNexus: [0, 1, 2, 3],
    },
  },
  {
    id: 'm10-shurima',
    title: 'Rise of the Sun Disc',
    region: 'shurima',
    intro: [
      'The Sun Disc of Shurima blazes again. Ascended warriors gather in the desert, and every faction that has hunted you is here.',
      'Whoever holds the desert will decide what happens to the shard.',
    ],
    outro: 'The sands are yours. But deep beneath them, the Void wakes. Baron Nashor has risen and is crawling toward Zaun, drawn to the shard.',
    objectiveText: 'Defeat everyone, or reach 4000 victory points.',
    setup: {
      mapId: 'sun-disc-ruins',
      objective: { kind: 'standard' },
      players: [
        { name: YOU, kind: 'human', regions: ['shurima', 'ionia', 'piltover'] },
        { name: 'Ascended Host', kind: 'ai', aiLevel: 'hard', regions: ['shurima', 'freljord'] },
        { name: 'Icathian Swarm', kind: 'ai', aiLevel: 'normal', regions: ['icathia', 'shadow'] },
        { name: 'Noxian Expedition', kind: 'ai', aiLevel: 'normal', regions: ['noxus', 'bilgewater'] },
      ],
    },
  },
  {
    id: 'm11-zaun',
    title: 'The Last Rune',
    region: 'zaun',
    intro: [
      'Baron Nashor has burst up through the Sump of Zaun with the Void at its back. Piltover and Zaun, Demacia and Noxus all stand at the edge of the undercity.',
      'For one battle, all of Runeterra fights together. Bring down the Baron and seal the shard forever.',
    ],
    outro: 'The Baron falls and the shard goes quiet, its power spent sealing the rift. The nations go back to their old feuds, but for one day they stood as one. The Rune Wars are over, for now.',
    objectiveText: 'Defeat Baron Nashor.',
    setup: {
      mapId: 'battle-for-runeterra',
      theme: 'zaun',
      objective: { kind: 'defeatBoss' },
      turnLimit: 40,
      players: [
        { name: YOU, kind: 'human', regions: ['zaun', 'piltover', 'demacia'], mana: 120 },
        { name: 'The Void', kind: 'ai', aiLevel: 'hard', regions: ['icathia'], team: 1, mana: 200 },
        { name: 'Noxian Allies', kind: 'ai', aiLevel: 'normal', regions: ['noxus'], team: 0 },
        { name: 'Void Brood', kind: 'ai', aiLevel: 'normal', regions: ['icathia', 'shadow'], team: 1, mana: 120 },
        { name: 'Ionian Allies', kind: 'ai', aiLevel: 'normal', regions: ['ionia'], team: 0 },
        { name: 'Rift Spawn', kind: 'ai', aiLevel: 'normal', regions: ['icathia'], team: 1, mana: 120 },
      ],
      startWithNexus: [1, 3, 5],
      armies: [{ owner: 1, boss: 'neutral-baron-nashor', defIds: ['icathia-xersai-burrower', 'icathia-void-hunter'] }],
    },
  },
];

export const MISSION_BY_ID: Record<string, Mission> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
