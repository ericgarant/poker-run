import { expect, test } from '@playwright/test';
import { dealerCode, settleDeal } from './helpers.js';

async function join(page, name) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('join-btn').click();
  await expect(page.getByTestId('player-name')).toHaveText(name);
}

test('manifest and icons are served and valid', async ({ request }) => {
  const res = await request.get('manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.display).toBe('standalone');
  expect(m.start_url).toBe('./');
  expect(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  for (const i of m.icons) expect((await request.get(i.src)).ok()).toBe(true);
  expect((await request.get('icons/apple-touch-icon.png')).ok()).toBe(true);
  expect((await request.get('sw.js')).ok()).toBe(true);
});

test('service worker makes the game work offline, including ?code= links', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit does not run service workers; checked on a real iPhone instead.');
  await join(page, 'Offline Olly');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('/?code=SNACKS');
  await settleDeal(page);
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes', { timeout: 5000 });
  await context.setOffline(false);
});

test('install button shows the right instructions per platform', async ({ page, browserName }) => {
  await page.goto('/');
  await page.getByTestId('welcome-install').click();
  const sheet = page.getByTestId('install-sheet');
  await expect(sheet).toBeVisible();
  if (browserName === 'webkit') await expect(sheet.getByTestId('ios-steps')).toContainText('Sur l’écran d’accueil');
  else await expect(sheet.getByTestId('generic-steps')).toContainText('Installer l’application');
  await expect(sheet).toContainText('Scanner une carte');
});

test('install sheet offers the save code when the player already has cartes', async ({ page }) => {
  await join(page, 'Mover');
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill('COUCH');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
  await page.getByTestId('menu-btn').click();
  await page.getByTestId('settings-install').click();
  await expect(page.getByTestId('install-sheet').getByTestId('save-string')).toHaveValue(/^PR1-/);
});

test('a fresh install can restore a saved hand from the welcome screen', async ({ browser }, testInfo) => {
  const c1 = await browser.newContext({ ...testInfo.project.use });
  const p1 = await c1.newPage();
  await join(p1, 'Safari Sam');
  await p1.getByTestId('enter-code-btn').click();
  await p1.getByTestId('code-input').fill('1955');
  await p1.getByTestId('unlock-submit').click();
  await settleDeal(p1);
  await expect(p1.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await p1.getByTestId('menu-btn').click();
  const save = await p1.getByTestId('save-string').inputValue();

  const c2 = await browser.newContext({ ...testInfo.project.use });
  const p2 = await c2.newPage();
  await p2.goto('/');
  await p2.getByTestId('welcome-restore').click();
  await p2.getByTestId('restore-input').fill(save);
  await p2.getByTestId('check-restore').click();
  await p2.getByTestId('confirm-restore').click();
  await expect(p2.getByTestId('player-name')).toHaveText('Safari Sam');
  await expect(p2.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await c1.close();
  await c2.close();
});

test('scanner opens the camera (or explains why not) and closes cleanly', async ({ page, browserName }) => {
  await join(page, 'Scanner Sue');
  await page.getByTestId('scan-btn').click();
  await expect(page.getByTestId('scanner')).toBeVisible();
  if (browserName === 'chromium') {
    // fake camera: the video should start playing and no error should show
    await expect.poll(() => page.evaluate(() => document.querySelector('[data-testid="scanner"] video').readyState)).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId('scanner-error')).toHaveCount(0);
  }
  await page.getByTestId('scanner-type').click();
  await expect(page.getByTestId('scanner')).toHaveCount(0);
  await expect(page.getByTestId('unlock-modal')).toBeVisible();
  // camera must be released
  expect(await page.evaluate(() => {
    const v = document.querySelector('video');
    return !v || !v.srcObject;
  })).toBe(true);
});
