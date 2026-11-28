import { expect, test } from '@playwright/test';
import { dealerCode } from './helpers.js';

test('toggle switches the whole game to French and remembers it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('join-btn')).toContainText('Join Party');
  await page.getByTestId('lang-fr').click();
  await expect(page.getByTestId('join-btn')).toContainText('Rejoindre la partie');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.getByTestId('name-input').fill('Mamie');
  await page.getByTestId('join-btn').click();
  await expect(page.getByTestId('card-count')).toHaveText('0 / 5 cartes');
  await expect(page.getByTestId('best-hand')).toHaveText('Aucune carte');
  await expect(page.getByTestId('tab-tip')).toContainText('Astuce');

  await page.getByTestId('enter-code-btn').click();
  await expect(page.getByTestId('unlock-modal')).toContainText('Débloquer une carte');
  await page.getByTestId('code-input').fill('banane');
  await page.getByTestId('unlock-submit').click();
  await expect(page.getByTestId('unlock-msg')).toContainText('ce n’est pas ça');
  await page.getByTestId('code-input').fill('snacks');
  await page.getByTestId('unlock-submit').click();
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await expect(page.getByTestId('best-hand')).toHaveText(/Carte haute/);

  await page.waitForFunction(() => !(history.state && history.state.pokerRunOverlay));
  await page.reload();
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes');

  // and back to English from the settings menu
  await page.getByTestId('menu-btn').click();
  await page.getByTestId('settings-modal').getByTestId('lang-en').click();
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cards');
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
});

test('a French phone starts in French automatically', async ({ browser }, testInfo) => {
  const ctx = await browser.newContext({ ...testInfo.project.use, locale: 'fr-CA' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByTestId('join-btn')).toContainText('Rejoindre la partie');
  await page.getByTestId('rankings-btn').count(); // not on welcome; just ensure no crash
  await ctx.close();
});

test('French showdown and rankings at narrow widths', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang-fr').click();
  await page.getByTestId('name-input').fill('Pépère Gaston');
  await page.getByTestId('join-btn').click();
  for (const c of ['SNACKS', 'PHOTOS', 'COUCH', dealerCode(0, 'Pépère Gaston'), dealerCode(1, 'Pépère Gaston')]) {
    await page.getByTestId('enter-code-btn').click();
    await page.getByTestId('code-input').fill(c);
    await page.getByTestId('unlock-submit').click();
  }
  await expect(page.getByTestId('showdown')).toBeVisible({ timeout: 6000 });
  await expect(page.getByTestId('showdown')).toContainText('Score de la main');
  await page.getByTestId('close-showdown').click();
  await page.getByTestId('rankings-btn').click();
  for (const n of ['Quinte flush royale', 'Carré', 'Full', 'Brelan', 'Double paire', 'Carte haute'])
    await expect(page.getByTestId('rankings-modal').getByText(n, { exact: true })).toBeVisible();
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
});

test('printed clue cards carry both languages', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('host-gear').click();
  await page.getByTestId('host-pin').fill('0000');
  await page.getByTestId('host-enter').click();
  await page.getByTestId('print-clues').click();
  const sheet = page.getByTestId('print-view');
  await expect(sheet).toContainText('Secret word · Mot secret');
  await expect(sheet).toContainText('Snack Station');
  await expect(sheet).toContainText('Coin des collations');
  await expect(sheet).toContainText('racontez-lui votre meilleure blague');
  await expect(sheet).toContainText('tell them your best joke');
});
