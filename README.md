# Armies of Runeterra

A fan-made, turn-based strategy game in the style of FunOrb's *Armies of Gielinor*, re-themed with the regions of Runeterra. Each Summoner locks in a **champion** from their region, claims **Turrets**, **Inhibitors** and **Nexuses**, earns gold, and summons units from one or two chosen regions plus the jungle.

*Command a nation, summon an army, march on the world.*

Regions: Bandle City, Bilgewater, Demacia, The Freljord, Icathia, Ionia, Noxus, Piltover, the Shadow Isles, Shurima, Zaun. Each region has 11 units (tiers 1–11). The **Wilds of Runeterra** add 8 neutral monsters, ending with Baron Nashor.

## Run it

```sh
npm install
npm run dev        # play at http://localhost:5173
npm run build      # typecheck + production build into dist/
npm test           # unit tests (vitest)
npm run test:e2e   # Playwright smoke tests (builds and previews on port 4174)
```

## Modes

- **Skirmish:** 2–8 seats on any map, each set to Human (hot-seat), AI Easy, Normal or Hard, or Closed. Each seat picks 1 or 2 regions. You can also set the VP target and turn limit.
- **Campaign:** 11 linked missions, from *A Shard in the Bandlewood* to *The Last Rune*. Missions unlock in order and progress is saved in your browser.
- **Codex:** every unit, ability and terrain type.
- The game autosaves; use **Continue** to resume. You can also save to a manual slot from the in-game menu.

## Rules in brief

- **Turn:** collect mana from your structures (halved if an enemy unit stands on one), then move and act with each unit, summon units at your Nexuses, and end your turn.
- **Champions:** in champ select, each player picks one of the two champions from their regions (22 in all). Each champion has a signature kit and an **ultimate** (R) with a cooldown. Ultimates hit hard and look it: a charge-up, a full-screen splash, shockwaves and screen shake. Many have extra effects: **stun** (the target loses its next turn and can't counter-attack), **shield** (absorbs damage until your next turn), **drain** (heal for the damage dealt), **reset** (a kill refunds the cooldown), poison, line beams (Lux, Azir) and multi-target volleys (Ahri). Every champion has its own cinematic ultimate: the screen darkens and letterboxes, then e.g. Garen's sword falls from the sky, Jinx's rocket arcs across the map and Thresh's box springs shut.
- **Start:** every player begins with their champion and owns the closest Nexus within 6 tiles, so they can summon from turn one.
- **Capturing:** champions capture structures instantly. Regular units can capture too, but it takes three turns: the structure falls at the start of your second turn after the capture begins, if the unit is still standing on it (a pennant and a ring that fills by thirds mark it). If your champion falls, you can summon them again.
- **Second champion:** once a region's mastery ladder is complete (level 11 for a single region, 10 with two), that region's other champion can be summoned as a second champion, one at a time. Items stay on your main champion.
- **Plants:** Honeyfruit (heal), Blast Cones (damage adjacent enemies) and Scryer's Blooms (shield and vision) are used by any unit that ends its move on them, and they regrow after 4 rounds. They can be switched off in setup.
- **Allegiance:** each region starts at level 2. Summoning a unit of your current top tier raises that region's level and unlocks stronger units. Rival regions (for example Demacia and Noxus, or Piltover and Zaun) lose some allegiance when you favour the other. A **single-region** army can reach level 11 and summon its final unit; a two-region army caps at 10.
- **Combat:** damage depends on attack against defense, the attacker's remaining HP, and terrain cover. Defenders strike back if they're in range. Abilities include Flying, Ranged, Magic, Stealth, Undying, Spell Shield, Splash, Lifesteal, Mend, Charge and First Strike.
- **Turrets fire:** every Turret you own fires once at the start of your turn. It hits the nearest enemy within 2 tiles that it has line of sight to, for 3 damage. Units hidden in brush or by stealth are hit only when adjacent.
- **Items:** buy up to 3 items for your champion from the Shop (B). The champion must be at or next to a Nexus you own, or dead. Items are kept through death.
- **Ranks:** units earn XP by fighting and rank up at 3, 7 and 12 XP. Each rank gives +10% attack and +0.5 armour.
- **Region passives:** each region gives a bonus, for example Piltover +2 income, Zaun poison, Bilgewater bounties and Demacia formations.
- **Jungle (optional):** neutral camps fight back when attacked. Killing the Drake gives 60 gold and a stacking attack bonus. Baron Nashor is a 40 HP monster whose lair covers 2×2 tiles; slaying him grants Hand of Baron (+20% attack, +1 armour for your whole army) for the rest of the game, or 100 gold if you already have it. Camps only heal once no summoner unit is within 3 tiles, and the Rift Herald joins you and can Demolish structures.
- **Fog of war (optional):** vision is shared within a team, and forests act as brush. Mountains block ranged line of sight except for flyers.
- **Undo:** Ctrl+Z takes back plain moves that revealed nothing new.
- **Random maps** and 5 extra themes (including Bandle and Icathia), with weather, a day/night cycle, a minimap, ult splash art, synthesized sound effects and an announcer voice (all toggleable in the menu). A **Tutorial** on the title screen walks through the basics.
- **Victory:** eliminate every rival, reach the map's VP target, or hold the most VP when the turn limit runs out.

## Controls

| Key | Action |
| --- | --- |
| Left-click | Select, move, attack or capture |
| Right-click | With a unit selected, move or attack there directly (Civ style) |
| Esc | Cancel; also closes dialogs |
| Space | Skip this unit and jump to the next one that hasn't acted |
| Tab | Select the next ready unit |
| Enter | Ready units: highlight units that haven't acted |
| F | Fortify the selected unit (fits the map if none is selected) |
| W | Wait after moving (otherwise pans up) |
| C | Capture after moving onto a structure (instant for champions, 3 turns for other units) |
| R | Cast your champion's ultimate |
| S | Summon menu |
| E | End turn (warns if units are idle or your gold could still summon something) |
| [ / Q, ] | Turn the board 45° left or right |
| Arrows / A / D, mouse drag | Pan |
| + / −, mouse wheel | Zoom |
| Middle-drag, right-drag or Shift+drag | Turn the map (left/right) and tilt it (up/down), like Google Maps. The camera stays at whatever angle you leave it |
| Page Up / Page Down, Shift+wheel | Tilt the camera between a low, side-on view (about 17°) and a fully top-down view (90°) |
| Home | Fit the map to the screen |
| B | Item shop |
| X | Demolish (Rift Herald) |
| Ctrl+Z | Undo the last move |
| M | Toggle the minimap |

Civ-style cues: the selected unit's reachable tiles, the path with the MP left, the attack range from where it stands after moving, a threat view that shows enemy reach, and a combat preview of damage dealt and taken. The top-right controls zoom, tilt and fit the board. The end-turn gold warning has a "don't warn me again this game" box.

### Phones and tablets

On narrow or short screens the game switches to a compact layout. The board fills the screen, the main buttons sit in a bar along the bottom, unit and match details open from **Info** as a bottom sheet, and the minimap is collapsed until you tap its button. Each of your turns starts zoomed in on your champion.

- **Tap** to select, move or capture.
- **Attacks and ultimates take two taps:** the first shows the damage forecast and the second confirms.
- **Drag one finger** to pan.
- **Pinch** to zoom.
- **Twist two fingers** to turn the map.
- **Swipe two fingers up or down** to tilt the camera.

## Project layout

```
src/core     pure, serializable game logic (state, pathfinding, combat, economy, victory)
src/data     regions, units, terrain, maps, campaign missions
src/ai       heuristic AI (easy / normal / hard)
src/render   isometric canvas renderer (iso.ts, terrain.ts, renderer.ts) and shaded unit models (models/*, sprites.ts)
src/ui       screens, HUD, dialogs, local storage
tests/       vitest unit tests
e2e/         Playwright smoke tests
```

The graphics follow *Armies of Gielinor*'s look: a raised isometric board floating over a starfield, with a carved stone rim, plus low-poly 3D unit and building models (built with Three.js and pre-rendered into isometric sprites) with team rings. Every model is redesigned for Runeterra: Demacian knights in silver and blue, Noxian legionnaires, Piltover hextech golems, Zaunite chem-tanks, Shurima's sun colossi, Freljord drakes and Baron Nashor. Every unit has an attack animation that matches its weapon: blades lunge and slash, hammers smash with a screen shake, archers loose arrows, gunners fire bullets and cannonballs, mages cast bolts and beams, beasts bite and claw, and dragons breathe. All art is drawn procedurally in code, and the game uses no Riot Games assets. Models, terrain, trees, rocks and the nebula sky all go through an oil-paint (Kuwahara) filter, and a faint canvas weave sits on top, so the whole board looks hand-painted.

## Audio credits

**Music:** twenty tracks from [Riot Games Music, *Sessions: Diana*](https://www.youtube.com/watch?v=mtv8WkYyK0s), part of Riot's [Creator-Safe](https://www.riotgames.com/en/riot-music-creator-safe-guidelines) collection: *Elysian* and *Last Time* (Laxcity), *Forest Lullaby* and *Space Immersion* (BIDØ), *Hyperion's Tale.* and *Polaris.* (chromonicci), *Fragments* (Idealism), *Space Birds* and *Floral Cosmos* (Gemp), *Phases of my Life* and *Moonlight* (Sofasound), *Lunarize* and *Melt* (goosetaf), *Moonphaze* (suteki), *Knowhere* (Gill Chang), *Ever Fall* (Toyko), *Macrocosm* (Forhill), *Cosmos* (Dilip x Otxhello), *High Tide* (Kupla) and *Solar System* (Engelwood). The tracks play in shuffled order, and all of them are loudness-normalized to the same level (−16 LUFS). The music can be turned off with the ♪ button on the title screen, or in the in-game Menu, which also sets the volume.

**Sound effects:** royalty-free clips from [Pixabay](https://pixabay.com/sound-effects/) under the [Pixabay Content License](https://pixabay.com/service/license-summary/), trimmed and loudness-matched. Clicks and footsteps are still synthesized in WebAudio, and every clip falls back to a synthesized version if it can't load.

| Effect | Source | Author |
| --- | --- | --- |
| slash | [Sword Slash and Swing](https://pixabay.com/sound-effects/film-special-effects-sword-slash-and-swing-185432/) | DavidDumaisAudio |
| heavy | [Hard Heavy Impact](https://pixabay.com/sound-effects/film-special-effects-hard-heavy-impact-515256/) | DRAGON-STUDIO |
| arrow | [Arrow Swish_03](https://pixabay.com/sound-effects/film-special-effects-arrow-swish-03-306040/) | DJARTMUSIC |
| gun | [Single Pistol Gunshot 3](https://pixabay.com/sound-effects/film-special-effects-single-pistol-gunshot-3-101923/) | freesound_community |
| magic | [Spell Casting](https://pixabay.com/sound-effects/film-special-effects-spell-casting-229208/) | Universfield |
| explode | [Explosion Sound Effect](https://pixabay.com/sound-effects/film-special-effects-explosion-sound-effect-425455/) | DRAGON-STUDIO |
| hit | [Combat Impact](https://pixabay.com/sound-effects/film-special-effects-combat-impact-352458/) | Universfield |
| death | [Body fall](https://pixabay.com/sound-effects/film-special-effects-body-fall-47877/) | freesound_community |
| capture | [Game Bonus](https://pixabay.com/sound-effects/film-special-effects-game-bonus-144751/) | Universfield |
| summon | [Summoning Spell](https://pixabay.com/sound-effects/film-special-effects-summoning-spell-645293/) | Chisper |
| ult | [energy charge (2)](https://pixabay.com/sound-effects/film-special-effects-energy-charge-2-482499/) | Yodguard |
| ultImpact | [Cinematic Boom 01](https://pixabay.com/sound-effects/film-special-effects-cinematic-boom-01-414572/) | DRAGON-STUDIO |
| stun | [Stunned_02](https://pixabay.com/sound-effects/film-special-effects-stunned-02-99826/) | freesound_community |
| shield | [Sci Fi Energy Shield Activation](https://pixabay.com/sound-effects/film-special-effects-sci-fi-energy-shield-activation-566095/) | Vadim_Makes_Sound |
| turret | [Sci-Fi Weapon Laser Shot 04](https://pixabay.com/sound-effects/film-special-effects-sci-fi-weapon-laser-shot-04-316416/) | DavidDumaisAudio |
| rank | [Level Up 05](https://pixabay.com/sound-effects/film-special-effects-level-up-05-326133/) | Universfield |
| gold | [Coin Drop](https://pixabay.com/sound-effects/film-special-effects-coin-drop-229314/) | Universfield |
| turn | [New Notification 012](https://pixabay.com/sound-effects/film-special-effects-new-notification-012-363675/) | Universfield |
| heal | [Heal Sound 2](https://pixabay.com/sound-effects/film-special-effects-heal-sound-2-409138/) | freesound_gamestudio |
| poison | [Acid Bubbling](https://pixabay.com/sound-effects/film-special-effects-acid-bubbling-105397/) | freesound_community |
| demolish | [Building collapse](https://pixabay.com/sound-effects/film-special-effects-building-collapse-384812/) | ECO-ART |
| victory | [- Victory Bell Success Fanfare](https://pixabay.com/sound-effects/musical-victory-bell-success-fanfare-576275/) | Emand_Edroff |
| defeat | [Game Over Classic](https://pixabay.com/sound-effects/musical-game-over-classic-206486/) | Audley_Fergine |

## Disclaimer

Armies of Runeterra is a non-commercial fan project. It isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc. The gameplay is inspired by *Armies of Gielinor* by Jagex, and this project isn't affiliated with Jagex.
