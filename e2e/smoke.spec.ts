import { expect, test, type Page } from '@playwright/test';

interface DebugGame {
  gameState: {
    current: number;
    round: number;
    width: number;
    units: { id: number; owner: number; x: number; y: number; defId: string; acted: boolean }[];
    structures: { x: number; y: number; kind: string; owner: number | null }[];
    players: { mana: number }[];
  };
  clickTile(p: { x: number; y: number }): void;
}

const game = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as { aor: { game: DebugGame } }).aor.game.gameState;
    return JSON.parse(JSON.stringify(g)) as DebugGame['gameState'];
  });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('title screen shows menu and fan disclaimer', async ({ page }) => {
  await expect(page.getByRole('heading', { name: /Armies of Runeterra/ })).toBeVisible();
  await expect(page.getByTestId('skirmish')).toBeVisible();
  await expect(page.getByText(/isn't endorsed by Riot Games/).first()).toBeVisible();
});

test('skirmish: pick a champion, act with it, summon at a Nexus, end turn, AI plays', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByTestId('skirmish').click();
  // Champion select: lock in the second champion of the first region.
  await page.getByTestId('champ-0').click();
  await expect(page.getByTestId('champ-select')).toBeVisible();
  const picked = await page.locator('.champ-tile').nth(1).getAttribute('data-champ');
  await page.locator('.champ-tile').nth(1).click();
  await page.getByTestId('lock-in').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('board')).toBeVisible();
  // Seat 0 may be Piltover, whose passive adds +2 gold at the start of each turn.
  await expect(page.getByTestId('mana')).toContainText(/6[02]/);

  // The board angle can be turned with the buttons or keys, and is remembered.
  await expect(page.getByTestId('compass')).toHaveText('0°');
  await page.getByTestId('rotate-right').click();
  await expect(page.getByTestId('compass')).toHaveText('90°');
  await page.keyboard.press(']');
  await expect(page.getByTestId('compass')).toHaveText('180°');
  await page.getByTestId('rotate-left').click();
  await page.getByTestId('rotate-left').click();
  await expect(page.getByTestId('compass')).toHaveText('0°');

  // The ready-units counter starts with the lone champion, which is auto-selected; act in place.
  await expect(page.getByTestId('ready-units')).toHaveText('Ready units: 1');
  let s = await game(page);
  const warlord = s.units.find((u) => u.owner === 0)!;
  expect(warlord.defId).toBe(picked);
  await page.evaluate((p) => (window as unknown as { aor: { game: DebugGame } }).aor.game.clickTile(p), { x: warlord.x, y: warlord.y });
  await expect(page.getByTestId('wait')).toBeVisible();
  await page.getByTestId('wait').click();
  await expect.poll(async () => (await game(page)).units.find((u) => u.id === warlord.id)!.acted).toBe(true);
  await expect(page.getByTestId('ready-units')).toHaveText('Ready units: 0');

  // Every player starts owning their nearest Nexus; top up mana to summon on turn one.
  expect((await game(page)).structures.some((x) => x.kind === 'nexus' && x.owner === 0)).toBe(true);
  await page.evaluate(() => {
    (window as unknown as { aor: { game: DebugGame } }).aor.game.gameState.players[0].mana = 100;
  });
  await page.getByTestId('summon').click();
  await expect(page.getByTestId('summon-panel')).toBeVisible();
  await page.locator('.summon-card:not(.disabled)').first().click();
  s = await game(page);
  const nexus = s.structures.find((x) => x.kind === 'nexus' && x.owner === 0)!;
  const before = s.units.length;
  const occupied = new Set(s.units.map((u) => `${u.x},${u.y}`));
  const tile = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
    .map(([dx, dy]) => ({ x: nexus.x + dx, y: nexus.y + dy }))
    .find((t) => !occupied.has(`${t.x},${t.y}`))!;
  await page.evaluate((p) => (window as unknown as { aor: { game: DebugGame } }).aor.game.clickTile(p), tile);
  await expect.poll(async () => (await game(page)).units.length).toBe(before + 1);

  // Ending the turn with gold that could still summon something warns first; "Back to summon" reopens the shop.
  await page.evaluate(() => {
    (window as unknown as { aor: { game: DebugGame } }).aor.game.gameState.players[0].mana = 100;
  });
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('end-turn-warning')).toContainText('You still have 100 gold');
  await page.getByTestId('warn-summon').click();
  await expect(page.getByTestId('summon-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('summon-panel')).toHaveCount(0);
  expect((await game(page)).round).toBe(1);

  // Ignore the warning; the AI takes its turn and control returns to the human in round 2.
  await page.getByTestId('end-turn').click();
  await page.getByTestId('confirm-end').click();
  await expect.poll(async () => { const g = await game(page); return g.round === 2 && g.current === 0; }, { timeout: 30_000 }).toBe(true);
  await expect(page.getByText('Round 2/')).toBeVisible();
  expect(errors).toEqual([]);
});

test('tutorial coaches the first moves; undo, shop and minimap work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByTestId('tutorial').click();
  await expect(page.getByTestId('coach')).toContainText('Welcome');
  await expect(page.getByTestId('minimap')).toBeVisible();
  await page.getByTestId('coach-next').click();
  // The champion is auto-selected at turn start, so the coach skips straight to giving orders.
  await expect(page.getByTestId('coach')).toContainText('Move and give orders');

  const s = await game(page);
  const champ = s.units.find((u) => u.owner === 0)!;
  const dest = await page.evaluate(() => {
    const g = (window as unknown as { aor: { game: { renderer: { highlights: { move: Set<number> } }; gameState: DebugGame['gameState'] } } }).aor.game;
    const w = g.gameState.width;
    const me = g.gameState.units.find((u) => u.owner === 0)!;
    const k = [...g.renderer.highlights.move].find((i) => i !== me.y * w + me.x)!;
    return { x: k % w, y: Math.floor(k / w) };
  });
  const click = (p: { x: number; y: number }) => page.evaluate((q) => (window as unknown as { aor: { game: DebugGame } }).aor.game.clickTile(q), p);
  await click(dest);
  await expect(page.getByTestId('wait')).toBeVisible();
  await page.getByTestId('wait').click();
  await expect.poll(async () => (await game(page)).units.find((u) => u.id === champ.id)!.x).toBe(dest.x);
  await expect(page.getByTestId('coach')).not.toContainText('Move and give orders');

  // Plain moves can be taken back.
  await expect(page.getByTestId('undo')).toBeEnabled();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => {
    const u = (await game(page)).units.find((x) => x.id === champ.id)!;
    return `${u.x},${u.y},${u.acted}`;
  }).toBe(`${champ.x},${champ.y},false`);

  await page.getByTestId('shop').click();
  await expect(page.getByTestId('shop-panel')).toBeVisible();
  await expect(page.locator('.item-card')).toHaveCount(12);
  expect(errors).toEqual([]);
});

test('campaign briefing starts the first mission', async ({ page }) => {
  await page.getByTestId('campaign').click();
  await page.locator('[data-mission="m1-bandle"]').click();
  await expect(page.getByText('Capture every village.').first()).toBeVisible();
  await page.getByTestId('begin-mission').click();
  await expect(page.getByTestId('board')).toBeVisible();
  await expect(page.locator('[data-mission="m2-bilgewater"]')).toHaveCount(0);
});

test('codex lists every unit of a region', async ({ page }) => {
  await page.getByTestId('codex').click();
  // 3 champions + 11 units per region.
  await expect(page.locator('.codex-unit')).toHaveCount(14);
  await page.getByRole('button', { name: /The Jungle/ }).click();
  await expect(page.locator('.codex-unit')).toHaveCount(8);
});
