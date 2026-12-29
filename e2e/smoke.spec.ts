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
  await expect(page.getByTestId('mana')).toContainText('60');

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

  // End turn; the AI takes its turn and control returns to the human in round 2.
  await page.getByTestId('end-turn').click();
  await expect.poll(async () => { const g = await game(page); return g.round === 2 && g.current === 0; }, { timeout: 30_000 }).toBe(true);
  await expect(page.getByText('Round 2/')).toBeVisible();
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
