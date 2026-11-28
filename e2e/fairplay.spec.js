import { expect, test } from '@playwright/test';
import { dealerCode, openTrade, settleDeal } from './helpers.js';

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
const cardOf = (page, n) => page.getByTestId(`slot-${n}`).getAttribute('data-card');

// Personal dealer codes are optional now: turn them on the way a host's saved settings would.
const personalMode = () => localStorage.setItem('pokerrun.config.v1', JSON.stringify({ dealerMode: 'personal', v: 2 }));

test('dealer codes are personal (when the host turns them on): master PIN and other players’ codes fail', async ({ browser }, testInfo) => {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  await ctx.addInitScript(personalMode);
  const dealer = await ctx.newPage();
  // A dealer who isn't playing opens Dealer mode from the welcome screen
  await dealer.goto('/');
  await dealer.getByTestId('welcome-dealer').click();
  await dealer.getByTestId('dealer-pin').fill('1955');
  await dealer.getByTestId('dealer-enter').click();
  await dealer.getByTestId('dealer-player').fill('pépère gaston');
  const code = await dealer.getByTestId('dealer-code').textContent();
  expect(code).toBe(dealerCode(0, 'Pépère Gaston'));

  const ctx2 = await browser.newContext({ ...testInfo.project.use });
  await ctx2.addInitScript(personalMode);
  const p = await ctx2.newPage();
  await join(p, 'Pépère Gaston');
  await p.getByTestId('enter-code-btn').click();
  await p.getByTestId('station-tile-4').click();
  await expect(p.getByTestId('dealer-badge')).toContainText('Pépère Gaston');
  await p.getByTestId('code-input').fill('1955');
  await p.getByTestId('unlock-submit').click();
  await expect(p.getByTestId('unlock-msg')).toContainText('code personnel');
  await p.getByTestId('code-input').fill(dealerCode(0, 'Mamie')); // someone else's code
  await p.getByTestId('unlock-submit').click();
  await expect(p.getByTestId('unlock-msg')).toContainText('Ce NIP n’est pas bon');
  await p.getByTestId('code-input').fill(code);
  await p.getByTestId('unlock-submit').click();
  await settleDeal(p);
  await expect(p.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await ctx.close();
  await ctx2.close();
});

test('open trade: both phones see both cards, nothing moves until A accepts; a refusal changes nothing', async ({ browser }, testInfo) => {
  const ctxA = await browser.newContext({ ...testInfo.project.use });
  const ctxB = await browser.newContext({ ...testInfo.project.use });
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  await join(a, 'Alice');
  await join(b, 'Bobby');
  for (const p of [a, b]) {
    await unlock(p, 'SNACKS');
    await unlock(p, 'PHOTOS');
  }
  const slots = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('pokerrun.player.v1')).slots);
  const a0 = await slots(a);
  const b0 = await slots(b);

  await a.getByTestId('trade-btn').click();
  await a.getByTestId('offer-btn').click();
  await a.getByTestId('offer-pick-1').click();
  await expect(a.getByTestId('trade-preview')).toContainText('Sans cette carte');
  await a.getByTestId('create-offer').click();
  await expect(a.getByTestId('offer-qr')).toBeVisible();
  const offer = (await a.getByTestId('offer-code').textContent()).replace(/\s/g, '');

  await b.getByTestId('trade-btn').click();
  await b.getByTestId('type-offer').click();
  await b.getByTestId('offer-name').fill('Alice');
  await b.getByTestId('offer-input').fill(offer);
  await b.getByTestId('offer-submit').click();
  // B sees exactly what is offered before choosing
  await expect(b.getByTestId('incoming-card')).toHaveAttribute('data-card', a0[0]);
  await b.getByTestId('answer-pick-2').click();
  await expect(b.getByTestId('trade-preview')).toContainText('Si vous faites cet échange');
  await b.getByTestId('answer-send').click();
  await expect(b.getByTestId('answer-qr')).toBeVisible();
  const answer = (await b.getByTestId('answer-code').textContent()).replace(/\s/g, '');
  expect(await slots(b)).toEqual(b0); // B's phone hasn't moved anything

  await a.getByTestId('type-answer').click();
  await a.getByTestId('answer-name').fill('Bobby');
  await a.getByTestId('answer-input').fill(answer);
  await a.getByTestId('answer-submit').click();
  await expect(a.getByTestId('trade-decide')).toBeVisible();
  await expect(a.getByTestId('trade-preview')).toBeVisible();
  expect(await slots(a)).toEqual(a0); // nor A's
  // A refuses: nothing changes on either phone, and A's offer stays open
  await a.getByTestId('trade-decline').click();
  await expect(a.getByTestId('trade-offering')).toBeVisible();
  expect(await slots(a)).toEqual(a0);
  await b.getByTestId('cancel-answer').click();
  await b.getByTestId('cancel-answer').click();
  expect(await slots(b)).toEqual(b0);
  expect((await b.evaluate(() => JSON.parse(localStorage.getItem('pokerrun.player.v1')).trades)).length).toBe(0);

  // a wrong confirmation is refused
  await b.getByTestId('type-offer').click();
  await b.getByTestId('offer-name').fill('Alice');
  await b.getByTestId('offer-input').fill(offer);
  await b.getByTestId('offer-submit').click();
  await b.getByTestId('answer-pick-2').click();
  await b.getByTestId('answer-send').click();
  await b.getByTestId('type-confirm').click();
  await b.getByTestId('confirm-input').fill('0000');
  await b.getByTestId('confirm-submit').click();
  await expect(b.getByTestId('trade-error')).toContainText('ne correspond pas');
  await ctxA.close();
  await ctxB.close();
});

test('host check verifies genuine hands, flags edited ones, matches trades and ranks', async ({ browser }, testInfo) => {
  const mk = async (name) => {
    const ctx = await browser.newContext({ ...testInfo.project.use });
    const p = await ctx.newPage();
    await join(p, name);
    return { ctx, p };
  };
  const A = await mk('Alice');
  const B = await mk('Bobby');
  for (const p of [A.p, B.p]) {
    for (const c of ['SNACKS', 'PHOTOS', 'COUCH']) await unlock(p, c);
  }
  // trade A slot 1 <-> B slot 1
  await openTrade(A.p, 'Alice', B.p, 'Bobby', 1, 1);

  // their hand codes (what the showdown QR carries)
  const handCode = async (p) => {
    await p.getByTestId('menu-btn').click();
    const v = await p.getByTestId('save-string').inputValue();
    await p.keyboard.press('Escape');
    return v;
  };
  const codeA = await handCode(A.p);
  const codeB = await handCode(B.p);
  await expect(A.p.getByTestId('showdown-btn')).toBeVisible();
  await A.p.getByTestId('showdown-btn').click();
  await A.p.getByTestId('toggle-proof').click(); // the host QR sits behind a button
  await expect(A.p.getByTestId('hand-proof')).toBeVisible();

  // a cheater: edits their saved hand to hold cards they never drew
  const C = await mk('Cheater');
  await unlock(C.p, 'SNACKS');
  await C.p.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('pokerrun.player.v1'));
    p.slots = ['AS', 'KS', 'QS', 'JS', 'TS'];
    localStorage.setItem('pokerrun.player.v1', JSON.stringify(p));
  });
  await C.p.waitForFunction(() => !(history.state && history.state.pokerRunOverlay));
  await C.p.reload();
  const codeC = await handCode(C.p);

  // host checks everyone
  const H = await browser.newContext({ ...testInfo.project.use });
  const h = await H.newPage();
  await h.goto('/');
  await h.getByTestId('host-gear').click();
  await h.getByTestId('host-pin').fill('0000');
  await h.getByTestId('host-enter').click();
  await h.getByTestId('check-hands').click();
  for (const code of [codeA, codeC]) {
    await h.getByTestId('check-input').fill(code);
    await h.getByTestId('check-add').click();
  }
  const rows = h.getByTestId('check-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ has: h.getByText('Alice', { exact: true }) })).toContainText('Cartes vérifiées');
  await expect(rows.filter({ has: h.getByText('Alice', { exact: true }) })).toContainText('scannez cette personne pour jumeler');
  await expect(rows.filter({ has: h.getByText('Cheater', { exact: true }) })).toContainText('Les cartes ne concordent pas');
  await h.getByTestId('check-input').fill(codeB);
  await h.getByTestId('check-add').click();
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ has: h.getByText('Alice', { exact: true }) })).toContainText('Échange jumelé avec Bobby');
  await expect(rows.filter({ has: h.getByText('Bobby', { exact: true }) })).toContainText('Échange jumelé avec Alice');
  // the edited royal flush must not be ranked first
  await expect(rows.first()).not.toContainText('Cheater');
  for (const x of [A, B, C]) await x.ctx.close();
  await H.close();
});

test('rejoining under a new name is flagged to the host', async ({ page, browser }, testInfo) => {
  await join(page, 'Maxime');
  await page.getByTestId('menu-btn').click();
  await page.getByText('Quitter la partie sur ce téléphone').click();
  await page.getByText('Oui, effacer ma main ici').click();
  await page.getByTestId('name-input').fill('Maxime2');
  await page.getByTestId('join-btn').click();
  await unlock(page, 'SNACKS');
  await page.getByTestId('menu-btn').click();
  const code = await page.getByTestId('save-string').inputValue();
  const H = await browser.newContext({ ...testInfo.project.use });
  const h = await H.newPage();
  await h.goto('/');
  await h.getByTestId('host-gear').click();
  await h.getByTestId('host-pin').fill('0000');
  await h.getByTestId('host-enter').click();
  await h.getByTestId('check-hands').click();
  await h.getByTestId('check-input').fill(code);
  await h.getByTestId('check-add').click();
  await expect(h.getByTestId('check-row')).toContainText('Inscrit 2 fois');
  await H.close();
});

test('Back closes the scanner on top of the trade sheet, not both', async ({ page }) => {
  await join(page, 'Stacky');
  await unlock(page, 'SNACKS');
  await unlock(page, 'PHOTOS');
  await page.getByTestId('trade-btn').click();
  await page.getByTestId('scan-offer').click();
  await expect(page.getByTestId('trade-scanner')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('trade-scanner')).toHaveCount(0);
  await expect(page.getByTestId('trade-modal')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('trade-modal')).toHaveCount(0);
  await expect(page.getByTestId('player-name')).toBeVisible();
});

test('dealers use one shared PIN by default (no phone needed)', async ({ page }) => {
  await join(page, 'Default Dan');
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('station-tile-4').click();
  await expect(page.getByTestId('dealer-badge')).toHaveCount(0);
  await page.getByTestId('code-input').fill('1955');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes');
});

test('settings saved while personal codes were the default switch back to the shared PIN', async ({ browser }, testInfo) => {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  await ctx.addInitScript(() => localStorage.setItem('pokerrun.config.v1', JSON.stringify({ dealerMode: 'personal', words: ['SNACKS', 'PHOTOS', 'COUCH'] })));
  const page = await ctx.newPage();
  await join(page, 'Old Phone');
  await page.getByTestId('enter-code-btn').click();
  await page.getByTestId('code-input').fill('2026');
  await page.getByTestId('unlock-submit').click();
  await settleDeal(page);
  await expect(page.getByTestId('card-count')).toHaveText('1 / 5 cartes');
  await ctx.close();
});
