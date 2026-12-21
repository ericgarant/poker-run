import { expect, test } from '@playwright/test';
import { hostPin } from '../src/game.js';
import { settleDeal, handCodeOf } from './helpers.js';

async function phone(browser, testInfo, name) {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('join-btn').click();
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill('SNACKS');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page, 0);
  return { ctx, page };
}

test('the host check flags two players with the same name; a rescan replaces, and one hand can be removed', async ({ browser }, testInfo) => {
  const A = await phone(browser, testInfo, 'Marie');
  const B = await phone(browser, testInfo, 'marie'); // same name for the game: capitals don't count
  const codeA = await handCodeOf(A.page);
  const codeB = await handCodeOf(B.page);

  const H = await browser.newContext({ ...testInfo.project.use });
  const h = await H.newPage();
  await h.goto('/');
  await h.getByTestId('host-gear').click();
  await h.getByTestId('host-pin').fill(hostPin());
  await h.getByTestId('host-enter').click();
  await h.getByTestId('check-hands').click();
  const add = async (code) => {
    await h.getByTestId('check-input').fill(code);
    await h.getByTestId('check-add').click();
  };
  await add(codeA);
  await add(codeA); // the same phone scanned again: still one row
  await expect(h.getByTestId('check-row')).toHaveCount(1);
  await expect(h.getByTestId('check-samename')).toHaveCount(0);

  await add(codeB);
  await expect(h.getByTestId('check-row')).toHaveCount(2);
  await expect(h.getByTestId('check-samename')).toHaveCount(2);
  await expect(h.getByTestId('check-verdict').first()).toHaveText(/Nom en double/);

  await h.getByTestId('check-remove').first().click();
  await expect(h.getByTestId('check-row')).toHaveCount(1);
  await expect(h.getByTestId('check-samename')).toHaveCount(0);
  for (const c of [A, B]) await c.ctx.close();
  await H.close();
});
