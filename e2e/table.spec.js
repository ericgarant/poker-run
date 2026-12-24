import { expect, test } from '@playwright/test';
import { settleDeal } from './helpers.js';

async function join(page, name = 'Mamie Lise') {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('join-btn').click();
  await expect(page.getByTestId('player-name')).toHaveText(name);
}
async function unlock(page, code, pick = 0) {
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill(code);
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page, pick);
}

test('the table: station chips, next-station card, close-up card, sound switch', async ({ page }) => {
  await join(page);
  // nothing collected yet; the first station is one of the three house stations, picked per player
  await expect(page.getByTestId('trail-1')).toHaveAttribute('data-done', '0');
  await expect(page.getByTestId('next-station')).toContainText(/Station [123]/);

  await unlock(page, 'VIN');
  await expect(page.getByTestId('trail-1')).toHaveAttribute('data-done', '1');
  await expect(page.getByTestId('fan-card-1')).toBeVisible();

  // a Secret Dealer chip opens the code sheet straight on that dealer's PIN
  await page.getByTestId('trail-4').click();
  await expect(page.getByTestId('code-input')).toHaveAttribute('inputmode', 'numeric');
  await page.getByTestId('code-input').fill('1955');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
  await expect(page.getByTestId('trail-4')).toHaveAttribute('data-done', '1');

  // tap a card in the hand to see it up close
  await page.getByTestId('fan-card-1').click();
  const zoom = page.getByTestId('card-zoom');
  await expect(zoom).toBeVisible();
  await expect(zoom).toContainText('Station 1');
  await page.getByTestId('zoom-close').click();
  await expect(zoom).toHaveCount(0);

  // trading needs two cards; with two it is open
  await expect(page.getByTestId('trade-badge')).toHaveText('2');

  // the sound switch is remembered
  await page.getByTestId('menu-btn').click();
  const sw = page.getByTestId('sound-toggle');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => localStorage.getItem('pokerrun.muted'))).toBe('1');
  await page.reload();
  await page.getByTestId('menu-btn').click();
  await expect(page.getByTestId('sound-toggle')).toHaveAttribute('aria-checked', 'false');
  // the menu has no backup/restore and no Secret Dealer mode any more
  await expect(page.getByTestId('tab-backup')).toHaveCount(0);
  await expect(page.getByTestId('settings-dealer')).toHaveCount(0);
  // the host panel is reachable from the menu while playing
  await page.getByTestId('settings-host').click();
  await expect(page.getByTestId('host-pin')).toBeVisible();
});

test('the showdown waits for the player at 5/5', async ({ page }) => {
  await join(page, 'Pépère');
  for (const c of ['VIN', 'ETABLI', 'ROYAL', '1955', '2026']) await unlock(page, c);
  await expect(page.getByTestId('card-count')).toHaveText('5 / 5 cartes');
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('showdown')).toHaveCount(0);
  await page.getByTestId('to-showdown').click();
  await page.getByTestId('reveal-all').click();
  await expect(page.getByTestId('showdown-score')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('showdown-medal')).toHaveAttribute('data-medal', /bronze|silver|gold|diamond/);
  // a second visit goes straight to the result, with a replay link
  await page.getByTestId('close-showdown').click();
  await page.getByTestId('showdown-btn').click();
  await expect(page.getByTestId('showdown')).toHaveAttribute('data-phase', 'final');
  await page.getByTestId('replay-reveal').click();
  await expect(page.getByTestId('showdown')).toHaveAttribute('data-phase', 'cards');
  // tapping each card flips it; the last one starts the drumroll
  for (const el of await page.locator('[data-testid^="sd-card-"]').all()) await el.click();
  await expect(page.getByTestId('showdown')).toHaveAttribute('data-phase', /drum|final/);
  await expect(page.getByTestId('showdown')).toHaveAttribute('data-phase', 'final', { timeout: 8000 });
  // the host QR is behind a button
  await expect(page.getByTestId('hand-proof')).toHaveCount(0);
  await page.getByTestId('toggle-proof').click();
  await expect(page.getByTestId('hand-proof')).toBeVisible();
});
