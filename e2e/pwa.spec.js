import { expect, test } from '@playwright/test';
import { settleDeal } from './helpers.js';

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
  await expect(sheet).toContainText('bouton doré Scanner');
});

test('install sheet: on iPhone, a player who already has cards is told to keep playing in the browser', async ({ page, browserName }) => {
  await join(page, 'Mover');
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill('COUCH');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
  await page.getByTestId('menu-btn').click();
  await page.getByTestId('settings-install').click();
  const sheet = page.getByTestId('install-sheet');
  await expect(sheet).toBeVisible();
  if (browserName === 'webkit') await expect(sheet.getByTestId('install-have-cards')).toContainText('continuez plutôt dans ce navigateur');
  else await expect(sheet.getByTestId('install-have-cards')).toHaveCount(0);
  await expect(sheet.getByTestId('save-string')).toHaveCount(0);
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
