import { expect, test } from '@playwright/test';

async function join(page, name) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('join-btn').click();
  await expect(page.getByTestId('player-name')).toHaveText(name);
}
async function submit(page, code) {
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill(code);
  await page.getByTestId('unlock-submit').click();
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pokerrun.player.v1')));

test('house station: two face-down cards, look at both, keep one, the other burns', async ({ page }) => {
  await join(page, 'Mia');
  await submit(page, 'SNACKS');
  const sheet = page.getByTestId('deal-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute('data-station', '1');
  const keep = page.getByTestId('deal-keep');
  await expect(keep).toBeDisabled();
  // the deal is saved before anything is shown
  const { deal } = await saved(page);
  expect(deal.station).toBe(0);
  expect(deal.cards).toHaveLength(2);
  // tapping a face-down card reveals it; choosing needs both revealed
  await page.getByTestId('deal-card-1').click();
  await expect(page.getByTestId('deal-card-1')).toHaveAttribute('data-card', deal.cards[0]);
  await expect(keep).toBeDisabled();
  await page.getByTestId('deal-card-2').click();
  await page.getByTestId('deal-card-2').click();
  await expect(page.getByTestId('deal-card-2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('deal-preview')).toContainText('Garder');
  await keep.click();
  await expect(sheet).toHaveCount(0);
  const p = await saved(page);
  expect(p.slots[0]).toBe(deal.cards[1]);
  expect(p.burned).toEqual([deal.cards[0]]);
  expect(p.deal).toBe(null);
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes');
});

test('Secret Dealer: one card shown, one hidden until you gamble on it', async ({ page }) => {
  await join(page, 'Noé');
  await submit(page, '1955');
  const sheet = page.getByTestId('deal-sheet');
  await expect(sheet).toHaveAttribute('data-station', '4');
  const { deal } = await saved(page);
  // the first card is face up, the second stays hidden
  await expect(page.getByTestId('deal-card-1')).toHaveAttribute('data-card', deal.cards[0]);
  await expect(page.getByTestId('deal-card-2')).toHaveAttribute('data-card', '');
  await page.getByTestId('deal-card-2').click();
  await expect(page.getByTestId('deal-card-2')).toHaveAttribute('data-card', ''); // choosing doesn't peek
  await expect(page.getByTestId('deal-keep')).toHaveText('Tenter ma chance');
  await page.getByTestId('deal-keep').click();
  await expect(page.getByTestId('deal-preview')).toContainText('C’est');
  await expect(sheet).toHaveCount(0, { timeout: 5000 });
  const p = await saved(page);
  expect(p.slots[3]).toBe(deal.cards[1]);
  expect(p.burned).toEqual([deal.cards[0]]);
});

test('closing the app mid-deal brings back the very same deal', async ({ page }) => {
  await join(page, 'Léo');
  await submit(page, 'PHOTOS');
  await expect(page.getByTestId('deal-sheet')).toBeVisible();
  const { deal, deckPos } = await saved(page);
  await page.waitForFunction(() => !(history.state && history.state.pokerRunOverlay));
  await page.reload();
  await expect(page.getByTestId('deal-sheet')).toBeVisible();
  const after = await saved(page);
  expect(after.deal).toEqual(deal);
  expect(after.deckPos).toBe(deckPos);
  // and another station code can't start a second deal on top of it
  await page.getByTestId('deal-card-1').click();
  await page.getByTestId('deal-card-2').click();
  await page.getByTestId('deal-card-1').click();
  await page.getByTestId('deal-keep').click();
  await expect(page.getByTestId('deal-sheet')).toHaveCount(0);
  expect((await saved(page)).slots[1]).toBe(deal.cards[0]);
});
