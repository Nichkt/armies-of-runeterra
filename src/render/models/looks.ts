/** Per-unit model choices. Each entry draws one unit at the feet origin, facing right. */
import type { Shape, UnitDef } from '../../core/types';
import { beast, bird, blob, brute, bug, crab, dragon, rider, serpent, spirit } from './creatures';
import { human, yordle, type K } from './kit';
import { ballista, colossus, golem, mech, ship, sidekick } from './machines';

export type Draw = (k: K) => void;

const L: Record<string, Draw> = {
  // ---------------------------------------------------------------- neutral
  warlord: (k) => human(k, { armor: 2, tabard: true, cape: true, head: 'crown', hair: '#4a3020', weapon: 'greatsword', metal: '#c8ccd2', plume: false, top: '#5a5a62', bulk: 1.1 }),
  raptor: (k) => bird(k, '#c8402a', '#f2c03a', 0.9),
  'murk-wolf': (k) => beast(k, 'murkwolf'),
  'scuttle-crab': (k) => crab(k, 'scuttle'),
  krug: (k) => brute(k, 'krug'),
  gromp: (k) => blob(k, 'gromp'),
  'rift-herald': (k) => bug(k, 'riftherald'),
  'elemental-drake': (k) => dragon(k, 'elemental', '#c8502a', 0.95),
  'baron-nashor': (k) => serpent(k, 'baron', 1.25),

  // ---------------------------------------------------------------- bandle
  'yordle-scout': (k) => yordle(k, { head: 'bare', hair: '#f2e6d0', top: '#4ab8a8', weapon: 'dagger', sash: true }),
  'bandle-gunner': (k) => yordle(k, { head: 'goggles', top: '#d98a2e', weapon: 'rifle', metal: '#8a7a5a', tabard: true }),
  'poro-rider': (k) => rider(k, 'poro', { ears: 'yordle', bigHead: 1.4, s: 0.7, head: 'furhood', weapon: 'spear', top: '#d98a2e' }),
  'megling-tinkerer': (k) => {
    sidekick(k, 'gears');
    yordle(k, { head: 'goggles', top: '#6a4a30', weapon: 'wrench', pack: 'gears', tabard: true });
  },
  'glider-squadron': (k) => {
    const { ctx } = k;
    ctx.save();
    ctx.translate(0, -6);
    yordle(k, { head: 'goggles', top: '#4ab8a8', weapon: 'none', sash: true });
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-14, -30);
    ctx.quadraticCurveTo(0, -38, 14, -30);
    ctx.lineTo(0, -27);
    ctx.closePath();
    ctx.fillStyle = k.team;
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,12,8,0.82)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  },
  'yordle-hexer': (k) => yordle(k, { head: 'wizard', helm: '#6a3a9a', robe: '#5a2a7a', top: '#5a2a7a', weapon: 'staff', glow: '#ff7ae0', hair: '#f2e6d0' }),
  'fae-trickster': (k) => spirit(k, 'fae'),
  'bombardier-balloon': (k) => ship(k, 'balloon'),
  'primal-yordle': (k) => brute(k, 'primal'),
  'hextech-mech-yordle': (k) => mech(k, 'mechyordle', { ears: 'yordle', bigHead: 1.4, head: 'goggles' }),
  'bandlewood-spirit': (k) => spirit(k, 'bandlewood'),

  // ---------------------------------------------------------------- bilgewater
  deckhand: (k) => human(k, { head: 'bandana', top: '#e8e0d0', legs: '#4a5a7a', weapon: 'sword', sash: true }),
  harpoonist: (k) => human(k, { head: 'bare', top: '#5a4a3a', weapon: 'harpoon', sash: true, hair: '#2a1a12' }),
  gunslinger: (k) => human(k, { head: 'tricorn', top: '#7a2b24', weapon: 'pistol', off: 'pistol', cape: true, sash: true }),
  'powder-monkey': (k) => human(k, { s: 0.85, head: 'bandana', top: '#a89a7a', weapon: 'grenade', pack: 'powder' }),
  'buhru-shaman': (k) => human(k, { head: 'bald', helm: '#3ad0c0', skin: '#8a5a3a', robe: '#2a8a80', top: '#2a8a80', weapon: 'staff', glow: '#3ad0c0', sash: true }),
  'bounty-hunter': (k) => human(k, { head: 'tricorn', helm: '#7a2b24', hair: '#a8302a', top: '#3a2a2a', weapon: 'sword', off: 'pistol', armor: 1, sash: true }),
  'serpent-hunter': (k) => human(k, { head: 'beard', hair: '#4a3020', top: '#3a5a6a', armor: 1, weapon: 'harpoon', off: 'buckler', tabard: true, bulk: 1.1 }),
  'jaull-fish-rider': (k) => rider(k, 'fish', { head: 'bandana', weapon: 'harpoon', top: '#e8e0d0' }),
  'cannon-barge': (k) => ship(k, 'barge'),
  'dread-corsair': (k) => ship(k, 'corsair'),
  'sea-serpent': (k) => serpent(k, 'sea', 1.25),

  // ---------------------------------------------------------------- demacia
  militia: (k) => human(k, { head: 'helm', armor: 1, top: '#8a7a5a', weapon: 'spear', tabard: true }),
  ranger: (k) => human(k, { head: 'hood', helm: '#3a5a3a', top: '#4a6a3a', weapon: 'bow', pack: 'quiver', cape: '#3a5a3a' }),
  'dauntless-vanguard': (k) => human(k, { head: 'greathelm', armor: 2, top: '#cfd6de', weapon: 'sword', off: 'kite', tabard: true }),
  mageseeker: (k) => human(k, { head: 'hood', helm: '#2a3a5a', eyes: '#9fd8ff', top: '#2a3a5a', armor: 1, weapon: 'sword', metal: '#e8e4d8', glow: '#9fd8ff', cape: true, off: 'buckler' }),
  'silverwing-diver': (k) => bird(k, '#e8eef4', '#e2c065', 0.75),
  'petricite-warden': (k) => golem(k, 'petricite', 0.95),
  'lightshield-lancer': (k) => rider(k, 'warhorse', { head: 'winged', armor: 2, weapon: 'lance', tabard: true, off: 'kite' }),
  'cavalry-knight': (k) => rider(k, 'horse', { head: 'greathelm', armor: 2, weapon: 'sword', tabard: true, cape: true }),
  battlesmith: (k) => human(k, { head: 'beard', hair: '#c8a06a', armor: 2, top: '#8a6a4a', weapon: 'hammer', off: 'round', bulk: 1.15, tabard: true }),
  'silverwing-raptor': (k) => bird(k, '#f2f6fa', '#e2c065', 1.15, { head: 'winged', armor: 2, weapon: 'spear', tabard: true }),
  'sentinel-colossus': (k) => colossus(k, 'sentinel'),

  // ---------------------------------------------------------------- freljord
  'avarosan-trapper': (k) => human(k, { head: 'furhood', top: '#6a5040', weapon: 'bow', pack: 'quiver', sash: true }),
  'winters-claw-raider': (k) => human(k, { head: 'horned', hair: '#a8302a', top: '#6a4a32', armor: 1, weapon: 'axe', off: 'round', bulk: 1.05 }),
  drakehound: (k) => beast(k, 'drake'),
  frostcaller: (k) => human(k, { head: 'hood', helm: '#cfe6f3', top: '#4f6a8c', robe: '#6a8ab0', weapon: 'staff', glow: '#8fe0ff', eyes: '#8fe0ff', aura: '#8fe0ff' }),
  'iceborn-legion': (k) => human(k, { head: 'helm', helm: '#a8d0e8', armor: 2, metal: '#a8d0e8', top: '#6a8ab0', weapon: 'spear', off: 'tower' }),
  'troll-brute': (k) => brute(k, 'troll'),
  'elnuk-rider': (k) => rider(k, 'elnuk', { head: 'furhood', weapon: 'spear', top: '#6a5040', off: 'round' }),
  'ursine-warrior': (k) => brute(k, 'ursine'),
  yeti: (k) => brute(k, 'yeti'),
  'ice-golem': (k) => golem(k, 'ice', 1.05),
  'frost-drake': (k) => dragon(k, 'frost', '#8fb8d8', 1),

  // ---------------------------------------------------------------- icathia
  'icathian-rebel': (k) => human(k, { head: 'hood', helm: '#5a4a3a', top: '#6a5a4a', weapon: 'spear', off: 'buckler', sash: true }),
  voidling: (k) => bug(k, 'voidling'),
  'void-grub': (k) => bug(k, 'grub'),
  'kohari-mage': (k) => human(k, { head: 'mitre', helm: '#d9b04a', robe: '#3d2a5e', top: '#3d2a5e', weapon: 'orb', glow: '#c44aff', aura: '#c44aff' }),
  'xersai-burrower': (k) => bug(k, 'burrower'),
  riftwalker: (k) => human(k, { head: 'veil', helm: '#2a1a3a', hair: '#c44aff', eyes: '#c44aff', top: '#2a1a3a', weapon: 'daggers', glow: '#c44aff', aura: '#7a2aff' }),
  'void-hunter': (k) => bug(k, 'hunter'),
  'unspeakable-spawn': (k) => blob(k, 'spawn'),
  'icathian-siege-priest': (k) => human(k, { head: 'mitre', helm: '#d9b04a', robe: '#5a3a7a', top: '#5a3a7a', armor: 1, weapon: 'sunstaff', bulk: 1.1, cape: true }),
  'void-herald': (k) => bug(k, 'herald'),
  'xersai-queen': (k) => bug(k, 'queen'),

  // ---------------------------------------------------------------- ionia
  'kinkou-initiate': (k) => human(k, { head: 'ninja', top: '#1e1e28', legs: '#1e1e28', weapon: 'dagger', sash: true }),
  'navori-brawler': (k) => human(k, { head: 'topknot', top: '#b83a5a', weapon: 'fist', metal: '#d8c8a8', sash: true, bulk: 1.08 }),
  'ionian-archer': (k) => human(k, { head: 'kasa', top: '#2fa89a', weapon: 'bow', pack: 'quiver', sash: true }),
  'spirit-fox': (k) => beast(k, 'fox'),
  'shadow-order-assassin': (k) => human(k, { head: 'ninja', helm: '#3a1010', eyes: '#ff3a3a', top: '#2a1414', legs: '#1a0a0a', weapon: 'claws', glow: '#ff3a3a', cape: '#3a1010' }),
  'placidium-monk': (k) => human(k, { head: 'bald', helm: '#e2c065', robe: '#d98a2e', top: '#d98a2e', weapon: 'staff', glow: '#ffd75a', sash: true }),
  'wuju-master': (k) => human(k, { head: 'goggles', helm: '#9eff3a', hair: '#2a2a22', top: '#6a5a3a', weapon: 'katana', sash: true }),
  'lotus-mage': (k) => human(k, { head: 'topknot', hair: '#e8b0c8', top: '#e87aa0', robe: '#f2a8c4', weapon: 'orb', glow: '#ff9ae8', aura: '#ff9ae8' }),
  'spirit-walker': (k) => human(k, { head: 'oni', top: '#4a6a8a', robe: '#6a8ab0', ghost: '#9fd8ff', weapon: 'glaive', glow: '#9fd8ff', hover: 3, aura: '#9fd8ff' }),
  'vastayan-chimera': (k) => beast(k, 'chimera'),
  'spirit-dragon': (k) => dragon(k, 'spirit', '#8fd8e8', 1.05),

  // ---------------------------------------------------------------- noxus
  legionnaire: (k) => human(k, { head: 'spiked', armor: 2, top: '#8a1c1c', weapon: 'sword', off: 'tower', metal: '#5a5962' }),
  'trifarian-archer': (k) => human(k, { head: 'helm', armor: 1, top: '#5a1c1c', weapon: 'crossbow', tabard: true }),
  'reckless-trifarian': (k) => human(k, { head: 'mohawk', helm: '#a8302a', hair: '#2a2220', armor: 1, top: '#5a3a2a', weapon: 'greataxe', bulk: 1.1, sash: true }),
  'crimson-disciple': (k) => human(k, { head: 'hood', helm: '#6a1010', eyes: '#ff3a3a', top: '#6a1010', robe: '#4a0a0a', weapon: 'dagger', glow: '#ff3a3a' }),
  'noxian-drakehound': (k) => beast(k, 'drake', '#5a3a3a'),
  'black-rose-mage': (k) => human(k, { head: 'veil', helm: '#1a1420', hair: '#4a2a5a', eyes: '#c44aff', top: '#1a1420', robe: '#2a1a2a', weapon: 'orb', glow: '#a04aff' }),
  'basilisk-rider': (k) => rider(k, 'basilisk', { head: 'spiked', armor: 2, weapon: 'spear', top: '#8a1c1c' }),
  'minotaur-reaver': (k) => brute(k, 'minotaur'),
  'siege-ballista': (k) => ballista(k),
  'crimson-hemomancer': (k) => human(k, { head: 'hood', helm: '#8a1010', eyes: '#ff3a3a', top: '#8a1c1c', robe: '#6a0a0a', weapon: 'staff', glow: '#ff2a2a', aura: '#ff2a2a', cape: true }),
  'darkin-herald': (k) => colossus(k, 'darkin'),

  // ---------------------------------------------------------------- piltover
  enforcer: (k) => human(k, { head: 'cap', helm: '#2a4a7a', top: '#2a4a7a', armor: 1, weapon: 'mace', metal: '#3a3a3a', off: 'buckler' }),
  'clockwork-sentry': (k) => mech(k, 'sentry'),
  'sheriffs-marksman': (k) => human(k, { head: 'tophat', helm: '#3a2a3a', hair: '#6a2a3a', top: '#7a2a4a', weapon: 'rifle', metal: '#5a5a62', glow: '#4ad0ff', cape: true }),
  'hextech-gunner': (k) => human(k, { head: 'goggles', top: '#2a4a7a', armor: 1, weapon: 'cannonarm', tabard: true, bulk: 1.05 }),
  'hex-drone': (k) => mech(k, 'drone'),
  'academy-arcanist': (k) => human(k, { head: 'bare', hair: '#6a4a2a', top: '#2a4a7a', robe: '#2a4a7a', weapon: 'staff', glow: '#4ad0ff', sash: true }),
  engineer: (k) => {
    sidekick(k, 'turret');
    human(k, { head: 'goggles', top: '#8a6a3a', weapon: 'wrench', pack: 'gears' });
  },
  'hextech-walker': (k) => mech(k, 'walker', { head: 'goggles' }),
  airship: (k) => ship(k, 'airship'),
  'hextech-golem': (k) => golem(k, 'hextech', 1.05),
  'hexcore-titan': (k) => mech(k, 'titan'),

  // ---------------------------------------------------------------- shadow isles
  mistwalker: (k) => human(k, { head: 'hood', helm: '#2a3a34', eyes: '#3ddc97', top: '#26332f', ghost: '#3ddc97', weapon: 'dagger', hover: 2 }),
  skeleton: (k) => human(k, { skeleton: true, eyes: '#3ddc97', weapon: 'sword', off: 'round', metal: '#7a8a84' }),
  ghoul: (k) => brute(k, 'ghoul'),
  shade: (k) => human(k, { head: 'hood', helm: '#1a2622', eyes: '#3ddc97', top: '#1a2622', ghost: '#3ddc97', weapon: 'claws', glow: '#3ddc97', hover: 6, aura: '#3ddc97' }),
  'mist-banshee': (k) => human(k, { head: 'veil', helm: '#2a4a40', hair: '#cfeee0', eyes: '#3ddc97', skin: '#a8d8c0', top: '#2a4a40', ghost: '#3ddc97', weapon: 'none', hover: 4, aura: '#3ddc97' }),
  'spectral-rider': (k) => rider(k, 'spectral', { head: 'spiked', helm: '#3a4a44', eyes: '#3ddc97', armor: 2, metal: '#4f5f5c', top: '#26332f', weapon: 'lance' }),
  'harrowing-revenant': (k) => human(k, { head: 'skull', eyes: '#3ddc97', top: '#26332f', robe: '#26332f', weapon: 'scythe', glow: '#3ddc97', cape: '#1a2622' }),
  'dread-knight': (k) => human(k, { head: 'hornhelm', helm: '#3a4a44', eyes: '#3ddc97', armor: 3, metal: '#4f5f5c', top: '#26332f', weapon: 'greatsword', glow: '#3ddc97', cape: true, bulk: 1.1 }),
  chainwarden: (k) => human(k, { head: 'hood', helm: '#1a2a26', eyes: '#3ddc97', top: '#1a2a26', robe: '#26332f', weapon: 'lantern', glow: '#3ddc97', hover: 3, ghost: '#3ddc97', bulk: 1.1 }),
  'vile-feaster': (k) => blob(k, 'feaster'),
  'ruined-wraith': (k) => colossus(k, 'wraith'),

  // ---------------------------------------------------------------- shurima
  'desert-skirmisher': (k) => human(k, { head: 'veil', helm: '#d8c8a0', hair: '#d8c8a0', top: '#d8c8a0', weapon: 'spear', off: 'buckler', sash: true }),
  'sand-soldier': (k) => human(k, { head: 'guardhelm', helm: '#c8a060', eyes: '#ffd75a', armor: 1, top: '#c8a060', weapon: 'spear', off: 'round', metal: '#d9a93a', aura: '#e8c070' }),
  'baccai-mystic': (k) => human(k, { head: 'hood', helm: '#ece0c4', top: '#ece0c4', robe: '#d8c8a0', weapon: 'staff', glow: '#ffd75a', sash: true }),
  'sun-disc-priest': (k) => human(k, { head: 'nemes', helm: '#2a7ea8', robe: '#ece0c4', top: '#ece0c4', weapon: 'sunstaff', sash: true }),
  'ruin-runner': (k) => rider(k, 'scarab', { head: 'nemes', weapon: 'glaive', top: '#ece0c4' }),
  'emperors-guard': (k) => human(k, { head: 'guardhelm', helm: '#d9a93a', armor: 2, metal: '#d9a93a', top: '#2a7ea8', weapon: 'spear', off: 'tower', tabard: true }),
  brackern: (k) => crab(k, 'brackern'),
  'sand-wraith': (k) => human(k, { head: 'veil', helm: '#a8946a', hair: '#e8d8a8', eyes: '#ffd75a', top: '#a8946a', ghost: '#e8c070', weapon: 'claws', hover: 4, aura: '#e8c070' }),
  'baccai-shaman': (k) => human(k, { head: 'nemes', helm: '#8a5a3a', robe: '#a86a3a', top: '#a86a3a', weapon: 'staff', glow: '#3ad0c0', aura: '#3ad0c0', cape: true }),
  'sun-colossus': (k) => golem(k, 'sun', 1.2),
  'ascended-warrior': (k) => colossus(k, 'ascended'),

  // ---------------------------------------------------------------- zaun
  chempunk: (k) => human(k, { head: 'mohawk', top: '#3f4a3c', weapon: 'club', sash: true }),
  'shimmer-addict': (k) => human(k, { head: 'wildhair', hair: '#7a3a9a', eyes: '#d080ff', skin: '#b8a0b0', top: '#4a3a4a', weapon: 'claws', glow: '#d080ff', aura: '#a04aff' }),
  grenadier: (k) => human(k, { head: 'gasmask', top: '#5a5a42', weapon: 'grenade', pack: 'tank', armor: 1 }),
  'augmented-brawler': (k) => brute(k, 'brawler'),
  gearwright: (k) => human(k, { head: 'goggles', helm: '#9eff3a', top: '#6a5a3a', weapon: 'wrench', pack: 'gears', sash: true }),
  'firelight-glider': (k) => {
    const { ctx } = k;
    ctx.save();
    ctx.translate(0, -4);
    human(k, { head: 'bare', hair: '#2a2a2a', top: '#a8302a', weapon: 'sword', sash: true });
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, -3, 12, 2.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5a4a3a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,12,8,0.82)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,170,60,0.85)';
    ctx.beginPath();
    ctx.ellipse(-12, -3, 3, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  'chem-baron-enforcer': (k) => human(k, { head: 'gasmask', top: '#3a3a2a', armor: 2, metal: '#6c6a5a', weapon: 'blunderbuss', pack: 'tank', bulk: 1.15, cape: true }),
  'mutated-beast': (k) => beast(k, 'mutant'),
  'chemtech-tank': (k) => mech(k, 'chemtank'),
  'sump-leviathan': (k) => serpent(k, 'chem', 1.2),
  'chemtech-juggernaut': (k) => mech(k, 'juggernaut'),
};

const BY_SHAPE: Record<Shape, Draw> = {
  soldier: (k) => human(k, { head: 'helm', armor: 1, weapon: 'sword', off: 'round', tabard: true }),
  archer: (k) => human(k, { head: 'hood', weapon: 'bow', pack: 'quiver' }),
  mage: (k) => human(k, { head: 'hood', robe: k.st.cloth, weapon: 'staff' }),
  rider: (k) => rider(k, 'horse', { head: 'helm', armor: 1, weapon: 'spear', tabard: true }),
  beast: (k) => beast(k, 'wolf'),
  bird: (k) => bird(k, '#a0a0a8', '#e2c065', 0.9),
  dragon: (k) => dragon(k, 'elemental', '#7a5a8a'),
  serpent: (k) => serpent(k, 'sea'),
  golem: (k) => golem(k, 'krug'),
  machine: (k) => mech(k, 'walker'),
  ghost: (k) => human(k, { head: 'hood', ghost: k.st.glow, eyes: k.st.glow, hover: 4 }),
  bug: (k) => bug(k, 'hunter'),
  ship: (k) => ship(k, 'barge'),
  colossus: (k) => colossus(k, 'sentinel'),
  yordle: (k) => yordle(k, { head: 'bare', weapon: 'dagger' }),
  cannon: (k) => ballista(k),
  blob: (k) => blob(k, 'gromp'),
  crab: (k) => crab(k, 'scuttle'),
  commander: (k) => human(k, { armor: 2, tabard: true, cape: true, weapon: 'greatsword' }),
};

export function lookFor(def: UnitDef): Draw {
  return L[bareId(def)] ?? BY_SHAPE[def.shape] ?? BY_SHAPE.soldier;
}

function bareId(def: UnitDef): string {
  return def.id.startsWith(`${def.region}-`) ? def.id.slice(def.region.length + 1) : def.id;
}

export function hasLook(def: UnitDef): boolean {
  return bareId(def) in L;
}
