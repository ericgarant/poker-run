import { expect, test } from '@playwright/test';
import { helloCodeOf, settleDeal } from './helpers.js';

async function join(page, name) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('join-btn').click();
  await expect(page.getByTestId('player-name')).toHaveText(name);
}
async function unlock(page, code) {
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill(code);
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pokerrun.player.v1')));
/** Pretend three hellos happened (each code is genuine), then reload. */
async function earnJoker(page) {
  const met = ['Max', 'Zoé', 'Noah'].map((n) => ({ n, a: '🐼', c: helloCodeOf(n) }));
  await page.evaluate((m) => {
    const p = JSON.parse(localStorage.getItem('pokerrun.player.v1'));
    localStorage.setItem('pokerrun.player.v1', JSON.stringify({ ...p, met: m }));
  }, met);
  await page.waitForFunction(() => !(history.state && history.state.pokerRunOverlay));
  await page.reload();
}

test('offer a card from its close-up, or by swiping it up', async ({ page }) => {
  await join(page, 'Mia');
  await unlock(page, 'SNACKS');
  await unlock(page, 'PHOTOS');
  // close-up → Offrir en échange: the trade opens with that card picked
  await page.getByTestId('fan-card-2').click();
  await page.getByTestId('zoom-offer').click();
  await expect(page.getByTestId('trade-pick')).toBeVisible();
  await expect(page.getByTestId('offer-pick-2')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('trade-modal')).toHaveCount(0);

  // swipe a card up out of the hand
  const card = page.getByTestId('fan-card-1');
  const b = await card.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 100, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId('trade-pick')).toBeVisible();
  await expect(page.getByTestId('offer-pick-1')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('card-zoom')).toHaveCount(0);
});

test('the Joker: tap it, then tap the card to throw away', async ({ page }) => {
  await join(page, 'Léa');
  for (const c of ['SNACKS', 'PHOTOS', 'COUCH']) await unlock(page, c);
  await expect(page.getByTestId('joker-card')).toHaveCount(0);
  await earnJoker(page);
  await expect(page.getByTestId('joker-card')).toBeVisible();
  const before = await saved(page);
  await page.getByTestId('joker-card').click();
  await expect(page.getByTestId('joker-pick-cancel')).toBeVisible();
  await page.getByTestId('fan-card-3').click();
  await expect(page.getByTestId('joker-confirm-modal')).toBeVisible();
  await page.getByTestId('joker-confirm').click();
  await expect(page.getByTestId('joker-confirm-modal')).toHaveCount(0);
  const after = await saved(page);
  expect(after.discarded).toEqual([before.slots[2]]);
  expect(after.slots[2]).not.toBe(before.slots[2]);
  await expect(page.getByTestId('joker-card')).toHaveCount(0);
  await expect(page.getByTestId('hello-badge')).toHaveText('✓');
});

test('the Joker can be dragged onto a card, or used from a card close-up', async ({ page }) => {
  await join(page, 'Noah');
  for (const c of ['SNACKS', 'PHOTOS']) await unlock(page, c);
  await earnJoker(page);
  // close-up offers the Joker too (then cancel)
  await page.getByTestId('fan-card-1').click();
  await page.getByTestId('zoom-joker').click();
  await expect(page.getByTestId('joker-confirm-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  // drag the Joker onto the second card
  const j = await page.getByTestId('joker-card').boundingBox();
  const t = await page.getByTestId('fan-card-2').boundingBox();
  await page.mouse.move(j.x + j.width / 2, j.y + j.height / 2);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 3, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId('joker-confirm-modal')).toBeVisible();
  const before = await saved(page);
  await page.getByTestId('joker-confirm').click();
  expect((await saved(page)).discarded).toEqual([before.slots[1]]);
});
