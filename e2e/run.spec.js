import { expect, test } from '@playwright/test';
import { dealerCode, settleDeal } from './helpers.js';

async function join(page, name, path = '/') {
  await page.goto(path);
  await page.getByTestId('name-input').fill(name);
  await page.getByRole('button', { name: 'Avatar 🐼' }).click();
  await page.getByTestId('join-btn').click();
  await expect(page.getByTestId('player-name')).toHaveText(name);
}

async function unlock(page, code, pick = 0) {
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill(code);
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page, pick);
}

async function noHorizontalScroll(page) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
}

const cardOf = (page, n) => page.getByTestId(`slot-${n}`).getAttribute('data-card');

test('join, unlock all five stations, duplicate guard, showdown', async ({ page }) => {
  await join(page, 'Grandpa Joe');
  await expect(page.getByTestId('tab-tip')).toContainText('gardez cette page ouverte');
  await noHorizontalScroll(page);

  await unlock(page, 'snacks');
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await expect(page.locator('[data-testid="slot-1"] .card-inner.is-flipped')).toHaveCount(1);

  // duplicate
  await unlock(page, 'SNACKS');
  await expect(page.getByTestId('unlock-msg')).toContainText('Déjà récoltée');
  // wrong
  await page.getByTestId('code-input').fill('BANANA');
  await page.getByTestId('unlock-submit').click();
  await expect(page.getByTestId('unlock-msg')).toContainText('ce n’est pas ça');
  await page.keyboard.press('Escape');

  await unlock(page, 'Photos');
  await unlock(page, 'couch');
  // dealer via tile → PIN mode
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('station-tile-4').click();
  await expect(page.getByTestId('unlock-modal')).toContainText('meilleure blague');
  await page.getByTestId('code-input').fill('1955');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
  await noHorizontalScroll(page);
  await unlock(page, '2026');

  await expect(page.getByTestId('card-count')).toHaveText('5 / 5 cartes');
  // the showdown waits for the player: a button appears at 5/5
  await expect(page.getByTestId('showdown')).toHaveCount(0);
  await page.getByTestId('to-showdown').click();
  await expect(page.getByTestId('showdown')).toBeVisible({ timeout: 6000 });
  const score = Number(await page.getByTestId('showdown-score').textContent());
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(9999);
  await expect(page.getByTestId('showdown-title')).not.toBeEmpty();
  await noHorizontalScroll(page);
  await page.getByTestId('celebrate').click();
  await page.getByTestId('close-showdown').click();

  // progress survives a reload
  await page.waitForFunction(() => !(history.state && history.state.pokerRunOverlay));
  await page.reload();
  await expect(page.getByTestId('card-count')).toHaveText('5 / 5 cartes');
  const cards = await Promise.all([1, 2, 3, 4, 5].map((n) => cardOf(page, n)));
  expect(new Set(cards).size).toBe(5);
});

test('?code= QR link auto-unlocks and strips the URL', async ({ page }) => {
  await join(page, 'Aunt May');
  await page.goto('/?code=PHOTOS');
  await settleDeal(page);
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes', { timeout: 4000 });
  expect(await cardOf(page, 2)).not.toBe('');
  expect(page.url()).not.toContain('code=');
});

test('code scanned before joining is applied after joining', async ({ page }) => {
  await page.goto('/?code=couch');
  await expect(page.getByText(/Code trouvé.*COUCH/)).toBeVisible();
  await page.getByTestId('name-input').fill('Cousin Vinny');
  await page.getByTestId('join-btn').click();
  await settleDeal(page);
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes', { timeout: 4000 });
  expect(await cardOf(page, 3)).not.toBe('');
});

test('two-phone trade handshake', async ({ browser }, testInfo) => {
  const ctxA = await browser.newContext({ ...testInfo.project.use });
  const ctxB = await browser.newContext({ ...testInfo.project.use });
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  await join(a, 'Alice');
  await join(b, 'Bobby');
  for (const p of [a, b]) {
    await unlock(p, 'SNACKS');
    await unlock(p, 'PHOTOS');
    await expect(p.getByTestId('trade-badge')).toHaveText('2');
  }
  const a1 = await cardOf(a, 1);
  const b2 = await cardOf(b, 2);

  await a.getByTestId('trade-btn').click();
  await a.getByTestId('offer-btn').click();
  await a.getByTestId('offer-pick-1').click();
  await a.getByTestId('create-offer').click();
  const offer = await a.getByTestId('offer-code').textContent();
  expect(offer).toMatch(/^[2-9TJQKA][SHDC]-\d$/);

  await b.getByTestId('trade-btn').click();
  await b.getByTestId('accept-btn').click();
  await b.getByTestId('type-offer').click();
  await b.getByTestId('offer-partner').fill('alice');
  await b.getByTestId('offer-input').fill(offer.toLowerCase());
  await expect(b.getByTestId('offered-name')).toBeVisible();
  await b.getByTestId('accept-next').click();
  await b.getByTestId('accept-pick-2').click();
  await b.getByTestId('confirm-swap').click();
  const ret = await b.getByTestId('return-code').textContent();
  await b.getByTestId('trade-done').click();
  await expect.poll(() => cardOf(b, 2)).toBe(a1);

  await a.getByTestId('type-return').click();

  await a.getByTestId('return-partner').fill('Bobby');
  await a.getByTestId('return-input').fill(ret.replace('-', ' '));
  await a.getByTestId('complete-swap').click();
  await expect.poll(() => cardOf(a, 1)).toBe(b2);
  await a.getByTestId('trade-close').click();
  // two trades per player by default: one left each
  await expect(a.getByTestId('trade-badge')).toHaveText('1');
  await expect(b.getByTestId('trade-badge')).toHaveText('1');
  await noHorizontalScroll(a);
  await ctxA.close();
  await ctxB.close();
});

test('backup in one browser, restore in another', async ({ browser }, testInfo) => {
  const c1 = await browser.newContext({ ...testInfo.project.use });
  const c2 = await browser.newContext({ ...testInfo.project.use });
  const p1 = await c1.newPage();
  const p2 = await c2.newPage();
  await join(p1, 'Nana');
  await unlock(p1, 'SNACKS');
  await unlock(p1, '2026');
  const before = await Promise.all([1, 2, 3, 4, 5].map((n) => cardOf(p1, n)));
  await p1.getByTestId('menu-btn').click();
  const save = await p1.getByTestId('save-string').inputValue();
  expect(save).toMatch(/^PR1-/);

  await join(p2, 'Someone Else');
  await p2.getByTestId('menu-btn').click();
  await p2.getByTestId('tab-restore').click();
  await p2.getByTestId('restore-input').fill(save);
  await p2.getByTestId('check-restore').click();
  await p2.getByTestId('confirm-restore').click();
  await expect(p2.getByTestId('player-name')).toHaveText('Nana');
  const after = await Promise.all([1, 2, 3, 4, 5].map((n) => cardOf(p2, n)));
  expect(after).toEqual(before);
  await c1.close();
  await c2.close();
});

test('host panel, custom words travel via link, print view', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('host-gear').click();
  await page.getByTestId('host-pin').fill('1234');
  await page.getByTestId('host-enter').click();
  await expect(page.getByText('NIP incorrect.')).toBeVisible();
  await page.getByTestId('host-pin').fill('0000');
  await page.getByTestId('host-enter').click();
  await page.getByTestId('host-word-1').fill('PIZZA');
  await page.getByTestId('host-save').click();
  await page.getByTestId('print-clues').click();
  await expect(page.getByTestId('print-view')).toContainText('PIZZA');
  await expect(page.locator('[data-testid="print-view"] svg[aria-label="QR code"]')).toHaveCount(4);
  await noHorizontalScroll(page);
  const html = await page.getByTestId('print-view').innerText();
  const link = html.match(/https?:\/\/\S+\?g=\S+/)[0];

  // A different phone opens the join link → picks up PIZZA
  const ctx = await page.context().browser().newContext();
  const other = await ctx.newPage();
  await other.goto(link);
  await other.getByTestId('name-input').fill('Uncle Bob');
  await other.getByTestId('join-btn').click();
  await unlock(other, 'pizza');
  await expect(other.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await ctx.close();
});

test('hand rankings cheat sheet shows all 10 hands', async ({ page }) => {
  await join(page, 'Kiddo');
  await page.getByTestId('rankings-btn').click();
  const modal = page.getByTestId('rankings-modal');
  for (const n of ['Quinte flush royale', 'Quinte flush', 'Carré', 'Full', 'Couleur', 'Quinte', 'Brelan', 'Double paire', 'Paire', 'Carte haute'])
    await expect(modal.getByText(n, { exact: true })).toBeVisible();
  await noHorizontalScroll(page);
});
