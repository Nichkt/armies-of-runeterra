import { devices, expect, test, type Page } from '@playwright/test';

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
  // Music toggle on the title screen is remembered.
  await page.getByTestId('music-toggle').click();
  await expect(page.getByTestId('music-toggle')).toContainText('Music off');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aor.settings') ?? '{}').music)).toBe(false);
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

  // The board turns freely with [ and ] (no rotate buttons), and stays at the angle it was left at.
  await expect(page.getByTestId('rotate-right')).toHaveCount(0);
  const view = () =>
    page.evaluate(() => {
      const r = (window as unknown as { aor: { game: { renderer: { rotation: number; tilt: number } } } }).aor.game.renderer;
      return { rotation: r.rotation, tilt: r.tilt };
    });
  await page.keyboard.press(']');
  await expect.poll(async () => (await view()).rotation).toBeCloseTo(0.5);
  await page.waitForTimeout(400);
  expect((await view()).rotation).toBeCloseTo(0.5);
  await page.keyboard.press('[');
  await expect.poll(async () => (await view()).rotation).toBeCloseTo(0);
  // The camera can be raised all the way to a straight top-down view.
  for (let i = 0; i < 9; i++) await page.getByTestId('tilt-up').click();
  await expect(page.getByTestId('tilt')).toHaveText('90°');
  await page.evaluate(() => (window as unknown as { aor: { game: { renderer: { setTilt: (v: number, x?: number, y?: number, now?: boolean) => void } } } }).aor.game.renderer.setTilt(0.5, undefined, undefined, true));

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
  // 2 champions + 11 units per region.
  await expect(page.locator('.codex-unit')).toHaveCount(13);
  await page.getByRole('button', { name: /The Jungle/ }).click();
  await expect(page.locator('.codex-unit')).toHaveCount(8);
});

test.describe('phone', () => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { defaultBrowserType, ...iphone } = devices['iPhone 13'];
  test.use(iphone);

  test('mobile layout: tap to move, info sheet, tilt, and muting the gold warning', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.getByTestId('skirmish').click();
    await page.getByTestId('start').click();
    await expect(page.getByTestId('board')).toBeVisible();
    // Everything fits: no sideways scrolling, and the turn controls sit on screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await expect(page.getByTestId('end-turn')).toBeInViewport();
    await expect(page.getByTestId('menu')).toBeInViewport();

    // The champion is auto-selected; tap one of its blue tiles to move there.
    const spot = await page.evaluate(() => {
      const g = (window as unknown as { aor: { game: any } }).aor.game;
      const r = g.renderer;
      const w = g.gameState.width;
      const sel = r.highlights.selected;
      const k = [...r.highlights.move].find((k: number) => k % w !== sel.x || Math.floor(k / w) !== sel.y) as number;
      const t = r.tileToScreen({ x: k % w, y: Math.floor(k / w) });
      const rect = r.canvas.getBoundingClientRect();
      return { x: rect.left + t.x + t.size / 2, y: rect.top + t.y + (t.size * r.tilt) / 2 };
    });
    await page.touchscreen.tap(spot.x, spot.y);
    await expect(page.getByTestId('wait')).toBeVisible();
    await page.getByTestId('wait').tap();

    // Details live in a bottom sheet.
    await expect(page.locator('.side')).toBeHidden();
    await page.getByTestId('info-toggle').tap();
    await expect(page.locator('.side')).toBeVisible();
    await page.getByTestId('info-toggle').tap();

    // The camera can be pitched.
    const tilt = () => page.evaluate(() => (window as unknown as { aor: { game: any } }).aor.game.renderer.tilt as number);
    const t0 = await tilt();
    await page.getByTestId('tilt-up').tap();
    expect(await tilt()).toBeGreaterThan(t0);

    // Mute the unspent-gold warning; it stays quiet for the rest of the game.
    const setGold = () => page.evaluate(() => ((window as unknown as { aor: { game: DebugGame } }).aor.game.gameState.players[0].mana = 100));
    await setGold();
    await page.getByTestId('end-turn').tap();
    await expect(page.getByTestId('end-turn-warning')).toContainText('You still have 100 gold');
    await page.getByTestId('mute-gold').check();
    await page.getByTestId('confirm-end').tap();
    await expect.poll(async () => { const g = await game(page); return g.round === 2 && g.current === 0; }, { timeout: 30_000 }).toBe(true);
    await setGold();
    for (const u of (await game(page)).units.filter((u) => u.owner === 0)) {
      await page.evaluate((id) => {
        const g = (window as unknown as { aor: { game: DebugGame } }).aor.game.gameState;
        g.units.find((x) => x.id === id)!.acted = true;
      }, u.id);
    }
    await page.evaluate(() => (window as unknown as { aor: { game: any } }).aor.game.refresh());
    await page.getByTestId('end-turn').tap();
    await expect(page.getByTestId('end-turn-warning')).toHaveCount(0);
    await expect.poll(async () => (await game(page)).current, { timeout: 30_000 }).not.toBe(0);
    expect(errors).toEqual([]);
  });
});
