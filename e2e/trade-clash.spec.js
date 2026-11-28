import { expect, test } from '@playwright/test';
import { CODE_VERSION, handToNumbers, newPlayer, packParts, qrPayload, tradeCode } from '../src/game.js';

/** A phone whose player holds exactly these cards (each player has their own deck, so two hands can share a card). */
async function phone(browser, testInfo, name, avatar, slots) {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  const page = await ctx.newPage();
  await page.goto('/');
  const p = { ...newPlayer(name, avatar), slots: [...slots, ...Array(5 - slots.length).fill(null)], deckPos: 10 };
  await page.evaluate((v) => localStorage.setItem('pokerrun.player.v1', JSON.stringify(v)), p);
  await page.reload();
  await expect(page.getByTestId('player-name')).toHaveText(name);
  return { ctx, page };
}
async function offer(page, slot) {
  await page.getByTestId('trade-btn').click();
  await page.getByTestId('offer-btn').click();
  await page.getByTestId(`offer-pick-${slot}`).click();
  await page.getByTestId('create-offer').click();
  return (await page.getByTestId('offer-code').textContent()).replace(/\s/g, '');
}
/** What the offer QR carries: code, name, avatar, version, the offerer's other cards. */
const offerQr = (card, name, avatar, others) => qrPayload('offer', packParts(tradeCode('offer', card), name, avatar, CODE_VERSION, handToNumbers(others)));

test('the partner already has the offered card: a clear message, and the offerer swaps the card in one tap', async ({ browser }, testInfo) => {
  const A = await phone(browser, testInfo, 'Mia', '🦊', ['KH', '2C', '9D']);
  const B = await phone(browser, testInfo, 'Léo', '🐸', ['KH', '5S', '2C']);
  await offer(A.page, 1); // the king of hearts, which Léo also holds
  expect(await B.page.evaluate((t) => window.__pokerRunScan(t), offerQr('KH', 'Mia', '🦊', ['2C', '9D']))).toBe(true);
  await expect(B.page.getByTestId('trade-notice')).toContainText('Vous avez déjà le roi de cœur');
  await expect(B.page.getByTestId('trade-notice')).toContainText('Mia');

  // Mia offers another card without cancelling
  await A.page.getByTestId('change-offer').click();
  await A.page.getByTestId('offer-pick-3').click();
  await A.page.getByTestId('create-offer').click();
  await expect(A.page.getByTestId('trade-offering')).toContainText('9 de carreau');

  // Léo scans the new offer: his cards that Mia already holds are greyed out
  await B.page.evaluate((t) => window.__pokerRunScan(t), offerQr('9D', 'Mia', '🦊', ['KH', '2C']));
  await expect(B.page.getByTestId('incoming-card')).toHaveAttribute('data-card', '9D');
  for (const n of [1, 3]) {
    await expect(B.page.getByTestId(`answer-pick-${n}`)).toBeDisabled();
    await expect(B.page.getByTestId(`answer-pick-${n}`)).toHaveAttribute('data-blocked', '1');
  }
  await expect(B.page.getByTestId('answer-pick-1')).toContainText('En double');
  await expect(B.page.getByTestId('they-have-help')).toContainText('Mia les a déjà');
  await expect(B.page.getByTestId('answer-pick-2')).toBeEnabled();
  await B.page.getByTestId('answer-pick-2').click();
  await B.page.getByTestId('answer-send').click();
  await expect(B.page.getByTestId('trade-waiting')).toBeVisible();
  await A.ctx.close();
  await B.ctx.close();
});

test('typed answer with a card the offerer already holds: the partner proposes another card without rescanning', async ({ browser }, testInfo) => {
  const A = await phone(browser, testInfo, 'Mia', '🦊', ['KH', '2C', '9D']);
  const B = await phone(browser, testInfo, 'Léo', '🐸', ['QS', '2C', '7H']);
  const code = await offer(A.page, 1);
  await B.page.getByTestId('trade-btn').click();
  await B.page.getByTestId('type-offer').click();
  await B.page.getByTestId('offer-name').fill('Mia');
  await B.page.getByTestId('offer-input').fill(code);
  await B.page.getByTestId('offer-submit').click();
  // typed codes can't carry Mia's hand, so Léo can pick the 2♣ that Mia also holds
  await B.page.getByTestId('answer-pick-2').click();
  await B.page.getByTestId('answer-send').click();
  const clash = (await B.page.getByTestId('answer-code').textContent()).replace(/\s/g, '');

  await A.page.getByTestId('type-answer').click();
  await A.page.getByTestId('answer-name').fill('Léo');
  await A.page.getByTestId('answer-input').fill(clash);
  await A.page.getByTestId('answer-submit').click();
  await expect(A.page.getByTestId('trade-notice')).toContainText('Vous avez déjà le 2 de trèfle');
  await expect(A.page.getByTestId('trade-offering')).toBeVisible(); // Mia's offer stays open

  // Léo goes back to choosing, same offer
  await B.page.getByTestId('change-answer').click();
  await expect(B.page.getByTestId('incoming-card')).toHaveAttribute('data-card', 'KH');
  await B.page.getByTestId('answer-pick-1').click();
  await B.page.getByTestId('answer-send').click();
  const answer = (await B.page.getByTestId('answer-code').textContent()).replace(/\s/g, '');
  await A.page.getByTestId('type-answer').click();
  await A.page.getByTestId('answer-name').fill('Léo');
  await A.page.getByTestId('answer-input').fill(answer);
  await A.page.getByTestId('answer-submit').click();
  await expect(A.page.getByTestId('trade-decide')).toBeVisible();
  await A.ctx.close();
  await B.ctx.close();
});
