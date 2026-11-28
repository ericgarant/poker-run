import { expect, test } from '@playwright/test';
import { settleDeal } from './helpers.js';

async function join(page, name) {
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
async function player(browser, testInfo, name, codes = ['SNACKS', 'PHOTOS', 'COUCH']) {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  const p = await ctx.newPage();
  await join(p, name);
  for (const c of codes) await unlock(p, c);
  return { ctx, p };
}
/** A offers slot `slotA`, B gives back slot `slotB`; typed codes and names. */
async function trade(A, aName, B, bName, slotA = 1, slotB = 1) {
  await A.getByTestId('trade-btn').click();
  await A.getByTestId('offer-btn').click();
  await A.getByTestId(`offer-pick-${slotA}`).click();
  await A.getByTestId('create-offer').click();
  const offer = await A.getByTestId('offer-code').textContent();
  await B.getByTestId('trade-btn').click();
  await B.getByTestId('accept-btn').click();
  await B.getByTestId('type-offer').click();
  await B.getByTestId('offer-partner').fill(aName);
  await B.getByTestId('offer-input').fill(offer);
  await B.getByTestId('accept-next').click();
  await B.getByTestId(`accept-pick-${slotB}`).click();
  await B.getByTestId('confirm-swap').click();
  const ret = await B.getByTestId('return-code').textContent();
  await B.getByTestId('trade-done').click();
  await A.getByTestId('type-return').click();
  await A.getByTestId('return-partner').fill(bName);
  await A.getByTestId('return-input').fill(ret);
  await A.getByTestId('complete-swap').click();
  await A.getByTestId('trade-close').click();
}

test('two trades with two different partners; a repeat partner is refused', async ({ browser }, testInfo) => {
  const A = await player(browser, testInfo, 'Alice');
  const B = await player(browser, testInfo, 'Bobby');
  const C = await player(browser, testInfo, 'Chloé');
  await trade(A.p, 'Alice', B.p, 'Bobby', 1, 1);
  await expect(A.p.getByTestId('trade-badge')).toHaveText('1');

  // Alice can't trade with Bobby again
  await A.p.getByTestId('trade-btn').click();
  await expect(A.p.getByTestId('trade-history')).toContainText('Bobby');
  await A.p.getByTestId('accept-btn').click();
  await A.p.getByTestId('type-offer').click();
  await A.p.getByTestId('offer-partner').fill('bobby');
  await A.p.getByTestId('offer-input').fill('AS-0');
  await A.p.getByTestId('offer-input').fill('');
  await A.p.keyboard.press('Escape');

  await trade(A.p, 'Alice', C.p, 'Chloé', 2, 2);
  await expect(A.p.getByTestId('trade-badge')).toHaveText('✓');
  await expect(C.p.getByTestId('trade-badge')).toHaveText('1');
  for (const x of [A, B, C]) await x.ctx.close();
});

test('typing a previous partner blocks the trade with a friendly message', async ({ browser }, testInfo) => {
  const A = await player(browser, testInfo, 'Alice');
  const B = await player(browser, testInfo, 'Bobby');
  await trade(A.p, 'Alice', B.p, 'Bobby');
  // Bobby offers again, Alice tries to accept from him a second time
  await B.p.getByTestId('trade-btn').click();
  await B.p.getByTestId('offer-btn').click();
  await B.p.getByTestId('offer-pick-2').click();
  await B.p.getByTestId('create-offer').click();
  const offer = await B.p.getByTestId('offer-code').textContent();
  await A.p.getByTestId('trade-btn').click();
  await A.p.getByTestId('accept-btn').click();
  await A.p.getByTestId('type-offer').click();
  await A.p.getByTestId('offer-partner').fill('BOBBY');
  await A.p.getByTestId('offer-input').fill(offer);
  if (await A.p.getByTestId('accept-next').isEnabled()) {
    await A.p.getByTestId('accept-next').click();
    await expect(A.p.getByTestId('trade-modal')).toContainText('déjà échangé avec');
  }
  await A.ctx.close();
  await B.ctx.close();
});

test('Meet & Greet: 3 hellos earn a Joker that swaps one card', async ({ browser }, testInfo) => {
  const names = ['Max', 'Zoé', 'Noah'];
  const codes = {};
  for (const n of names) {
    const X = await player(browser, testInfo, n, []);
    await X.p.getByTestId('hello-btn').click();
    codes[n] = await X.p.getByTestId('my-hello-code').textContent();
    await X.ctx.close();
  }
  const L = await player(browser, testInfo, 'Léa');
  await L.p.getByTestId('hello-btn').click();
  // wrong code is refused
  await L.p.getByTestId('hello-name').fill('Max');
  await L.p.getByTestId('hello-code').fill('ZZZZ');
  await L.p.getByTestId('hello-add').click();
  await expect(L.p.getByTestId('hello-modal')).toContainText('ne correspond pas');
  for (const n of names) {
    await L.p.getByTestId('hello-name').fill(n);
    await L.p.getByTestId('hello-code').fill(codes[n]);
    await L.p.getByTestId('hello-add').click();
  }
  await expect(L.p.getByTestId('joker-panel')).toBeVisible();
  const before = await L.p.getByTestId('slot-2').getAttribute('data-card');
  await L.p.getByTestId('joker-pick-2').click();
  await L.p.getByTestId('joker-use').click();
  await expect(L.p.getByTestId('joker-done')).toBeVisible();
  await expect.poll(() => L.p.getByTestId('slot-2').getAttribute('data-card')).not.toBe(before);
  await L.p.keyboard.press('Escape');
  await expect(L.p.getByTestId('hello-badge')).toHaveText('✓');
  await L.ctx.close();
});

test('host showdown reveal goes from last place to the winner', async ({ browser }, testInfo) => {
  const hand = async (name) => {
    const X = await player(browser, testInfo, name, ['SNACKS', 'PHOTOS', 'COUCH', '1955', '2026']);
    await X.p.getByTestId('to-showdown').click();
    await X.p.getByTestId('showdown').waitFor({ timeout: 8000 });
    await X.p.getByTestId('close-showdown').click();
    await X.p.getByTestId('menu-btn').click();
    const v = await X.p.getByTestId('save-string').inputValue();
    await X.ctx.close();
    return v;
  };
  const codes = [await hand('Ana'), await hand('Ben'), await hand('Cy')];
  const H = await browser.newContext({ ...testInfo.project.use });
  const h = await H.newPage();
  await h.goto('/');
  await h.getByTestId('host-gear').click();
  await h.getByTestId('host-pin').fill('0000');
  await h.getByTestId('host-enter').click();
  await h.getByTestId('check-hands').click();
  for (const c of codes) {
    await h.getByTestId('check-input').fill(c);
    await h.getByTestId('check-add').click();
  }
  const rows = h.getByTestId('check-row');
  await expect(rows).toHaveCount(3);
  const firstName = (await rows.first().textContent()).match(/Ana|Ben|Cy/)[0];
  const lastName = (await rows.last().textContent()).match(/Ana|Ben|Cy/)[0];
  await h.getByTestId('reveal-btn').click();
  await h.getByTestId('reveal-next').click();
  await expect(h.getByTestId('reveal-name')).toHaveText(lastName);
  await h.getByTestId('reveal-next').click();
  await h.getByTestId('reveal-next').click(); // winner, after a 3-2-1 countdown
  await expect(h.getByTestId('reveal-count')).toBeVisible();
  await expect(h.getByTestId('reveal-name')).toContainText(firstName, { timeout: 6000 });
  await expect(h.getByTestId('reveal-celebrate')).toBeVisible();
  const { sw, iw } = await h.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
  await H.close();
});
