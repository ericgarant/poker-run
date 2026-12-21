import { expect, test } from '@playwright/test';
import { DEFAULT_CONFIG, encodeConfig, hostPin } from '../src/game.js';
import { settleDeal, handCodeOf } from './helpers.js';

// A new party: same words and PINs, another code de brassage.
const NEW = { ...DEFAULT_CONFIG, salt: 'NOEL-2026-B' };
const link = `/?g=${encodeConfig(NEW)}`;

async function unlock(page, code) {
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill(code);
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page, 0);
}
async function hostCheck(browser, testInfo, code) {
  const H = await browser.newContext({ ...testInfo.project.use });
  const h = await H.newPage();
  await h.goto(link);
  await h.getByTestId('host-gear').click();
  await h.getByTestId('host-pin').fill(hostPin());
  await h.getByTestId('host-enter').click();
  await h.getByTestId('check-hands').click();
  await h.getByTestId('check-input').fill(code);
  await h.getByTestId('check-add').click();
  return { H, row: h.getByTestId('check-row') };
}

test('new settings with another code: the player restarts under the same name and the host accepts the hand', async ({ page, browser }, testInfo) => {
  await page.goto('/');
  await page.getByTestId('name-input').fill('Testeur');
  await page.getByTestId('join-btn').click();
  await unlock(page, 'SNACKS');
  await unlock(page, 'PHOTOS');

  await page.goto(link);
  await expect(page.getByTestId('newgame-modal')).toBeVisible();
  await page.getByTestId('newgame-restart').click();
  await expect(page.getByTestId('newgame-modal')).toHaveCount(0);
  await expect(page.getByTestId('player-name')).toHaveText('Testeur');
  await expect(page.getByTestId('card-count')).toHaveText('0 / 5 cartes');

  for (const c of ['SNACKS', 'PHOTOS', 'COUCH']) await unlock(page, c);
  const { H, row } = await hostCheck(browser, testInfo, await handCodeOf(page));
  await expect(row.getByTestId('check-verdict')).toContainText('vérifiée');
  await expect(row).not.toContainText('Inscrit');
  await H.close();
});

test('a hand kept from the old game is shown to the host as another game, not as wrong cards', async ({ page, browser }, testInfo) => {
  await page.goto('/');
  await page.getByTestId('name-input').fill('Testeur');
  await page.getByTestId('join-btn').click();
  await unlock(page, 'SNACKS');

  await page.goto(link);
  await page.getByTestId('newgame-keep').click();
  await expect(page.getByTestId('newgame-modal')).toHaveCount(0);
  await unlock(page, 'PHOTOS');
  const { H, row } = await hostCheck(browser, testInfo, await handCodeOf(page));
  await expect(row.getByTestId('check-game')).toContainText('autre partie');
  await H.close();
});

test('a player who has not drawn yet simply follows the new code', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('name-input').fill('Testeur');
  await page.getByTestId('join-btn').click();
  await page.goto(link);
  await expect(page.getByTestId('player-name')).toHaveText('Testeur');
  await expect(page.getByTestId('newgame-modal')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokerrun.player.v1')).salt)).toBe('NOEL-2026-B');
});
