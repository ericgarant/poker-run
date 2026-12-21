import { expect, test } from '@playwright/test';
import { hostPin } from '../src/game.js';
import { settleDeal } from './helpers.js';

async function join(page, name = 'Tester') {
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

test('phone Back button closes a sheet instead of leaving the game', async ({ page }) => {
  await join(page);
  await page.getByTestId('enter-code-btn').click();
  await expect(page.getByTestId('unlock-modal')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('unlock-modal')).toHaveCount(0);
  await expect(page.getByTestId('player-name')).toBeVisible();
});

test('the dock stays on screen while scrolling and the page behind a sheet is locked', async ({ page, browserName }) => {
  await join(page);
  await page.evaluate(() => window.scrollTo(0, 400));
  const { bottom, h } = await page.locator('nav.dock').evaluate((d) => ({ bottom: d.getBoundingClientRect().bottom, h: window.innerHeight }));
  expect(bottom).toBeLessThanOrEqual(h + 1);
  await page.getByTestId('menu-btn').click();
  const before = await page.evaluate(() => window.scrollY);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
  if (browserName === 'webkit') return; // mobile WebKit has no wheel events in Playwright; the overflow lock above is what iOS honours
  // A user scroll over the dimmed backdrop must not move the page behind the sheet.
  await page.mouse.move(50, 60);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('dialogs take focus, Escape closes them, focus returns', async ({ page }) => {
  await join(page);
  await page.getByTestId('rankings-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('rankings-modal')).toBeVisible();
  expect(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('rankings-modal')).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement.getAttribute('data-testid'))).toBe('rankings-btn');

  await page.getByTestId('showdown-btn').click();
  await expect(page.getByTestId('showdown')).toHaveAttribute('role', 'dialog');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('showdown')).toHaveCount(0);
});

test('every visible control is at least 44×44 on the main screens', async ({ page }) => {
  const small = async () => {
    await page.waitForTimeout(350); // let the sheet's pop-in animation finish
    return page.evaluate(() =>
      [...document.querySelectorAll('button, a[href], input, textarea, [role="button"]')]
        .filter((el) => el.offsetParent !== null && !el.closest('[data-testid="print-view"]'))
        .map((el) => ({ id: el.getAttribute('data-testid') || el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
        .map(({ id, r }) => `${id} ${Math.round(r.width)}×${Math.round(r.height)}`)
    );
  };
  await page.goto('/');
  expect(await small()).toEqual([]);
  await page.getByTestId('name-input').fill('Tester');
  await page.getByTestId('join-btn').click();
  expect(await small()).toEqual([]);
  await page.getByTestId('enter-code-btn').click();
  expect(await small()).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByTestId('menu-btn').click();
  expect(await small()).toEqual([]);
});

test('wrong dealer PIN gets a PIN-specific message; toasts sit at the top', async ({ page }) => {
  await join(page);
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('station-tile-4').click();
  await page.getByTestId('code-input').fill('0001');
  await page.getByTestId('unlock-submit').click();
  await expect(page.getByTestId('unlock-msg')).toContainText('Redemandez-le au croupier secret');
  await page.keyboard.press('Escape');
  await unlock(page, 'SNACKS');
  const toast = page.getByTestId('toast');
  await expect(toast).toBeVisible({ timeout: 3000 });
  const top = await toast.evaluate((t) => t.getBoundingClientRect().top);
  expect(top).toBeLessThan(80);
});

test('closing a sheet with X leaves no dead Back presses', async ({ page }) => {
  await join(page);
  const len0 = await page.evaluate(() => history.length);
  for (let i = 0; i < 3; i++) {
    await page.getByTestId('rankings-btn').click();
    await expect(page.getByTestId('rankings-modal')).toBeVisible();
    await page.getByTestId('rankings-modal').getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(page.getByTestId('rankings-modal')).toHaveCount(0);
  }
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => history.state && history.state.pokerRunOverlay)).toBeFalsy();
  // Opening the scanner then jumping straight to the code sheet still lets Back close the code sheet.
  await page.getByTestId('scan-btn').click();
  await page.getByTestId('scanner-type').click();
  await expect(page.getByTestId('unlock-modal')).toBeVisible();
  await page.waitForTimeout(500);
  await page.goBack();
  await expect(page.getByTestId('unlock-modal')).toHaveCount(0);
  await expect(page.getByTestId('player-name')).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBeGreaterThanOrEqual(len0);
});

test('printed clue cards are in French only', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByTestId('join-btn')).toContainText('Rejoindre la partie');
  await expect(page.getByTestId('lang-fr')).toHaveCount(0);
  // no "find my hand" and no Secret Dealer mode on the welcome screen
  await expect(page.getByTestId('welcome-restore')).toHaveCount(0);
  await expect(page.getByTestId('welcome-dealer')).toHaveCount(0);
  await page.getByTestId('host-gear').click();
  await page.getByTestId('host-pin').fill(hostPin());
  await page.getByTestId('host-enter').click();
  await expect(page.getByTestId('dealer-mode-personal')).toHaveCount(0); // one PIN per dealer, for everyone
  await page.getByTestId('print-clues').click();
  const sheet = page.getByTestId('print-view');
  await expect(sheet).toContainText('bol de collations');
  await expect(sheet).not.toContainText('Check the snack bowl');
  await expect(sheet).not.toContainText('Secret word');
});
