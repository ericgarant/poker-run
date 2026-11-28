import { expect } from '@playwright/test';

// Mirrors cyrb128() in src/game.js (used for hello codes below).
function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/**
 * After a station code is accepted, the deal sheet opens: two cards, keep one.
 * House stations (1–3): reveal both, keep `pick`. Secret Dealers (4–5): pick 0 = the visible card.
 * Does nothing when no deal opens (wrong code, duplicate…).
 */
export async function settleDeal(page, pick = 0) {
  const sheet = page.getByTestId('deal-sheet');
  try {
    await sheet.waitFor({ timeout: 1500 });
  } catch {
    return null;
  }
  const station = Number(await sheet.getAttribute('data-station'));
  if (station <= 3) {
    for (const n of [1, 2]) {
      const c = page.getByTestId(`deal-card-${n}`);
      if (!(await c.getAttribute('data-card'))) await c.click();
    }
  }
  await page.getByTestId(`deal-card-${pick + 1}`).click();
  await page.getByTestId('deal-keep').click();
  await sheet.waitFor({ state: 'detached', timeout: 6000 });
  return station;
}

/**
 * An open trade between two phones, with typed codes and names (the QR codes carry the same data):
 * A offers its card in slot `slotA`; B answers with slot `slotB`; A sees both cards and accepts;
 * B enters A's confirmation. Returns the codes and both receipts.
 */
export async function openTrade(A, aName, B, bName, slotA = 1, slotB = 1, { accept = true } = {}) {
  await A.getByTestId('trade-btn').click();
  await A.getByTestId('offer-btn').click();
  await A.getByTestId(`offer-pick-${slotA}`).click();
  await A.getByTestId('create-offer').click();
  const offer = (await A.getByTestId('offer-code').textContent()).replace(/\s/g, '');

  await B.getByTestId('trade-btn').click();
  await B.getByTestId('type-offer').click();
  await B.getByTestId('offer-name').fill(aName);
  await B.getByTestId('offer-input').fill(offer);
  await B.getByTestId('offer-submit').click();
  await B.getByTestId(`answer-pick-${slotB}`).click();
  await B.getByTestId('answer-send').click();
  const answer = (await B.getByTestId('answer-code').textContent()).replace(/\s/g, '');

  await A.getByTestId('type-answer').click();
  await A.getByTestId('answer-name').fill(bName);
  await A.getByTestId('answer-input').fill(answer);
  await A.getByTestId('answer-submit').click();
  await A.getByTestId('trade-decide').waitFor();
  if (!accept) {
    await A.getByTestId('trade-decline').click();
    return { offer, answer };
  }
  await A.getByTestId('trade-accept').click();
  const confirm = (await A.getByTestId('confirm-code-show').textContent()).replace(/\s/g, '');
  const receiptA = await A.getByTestId('trade-receipt').textContent();

  await B.getByTestId('type-confirm').click();
  await B.getByTestId('confirm-input').fill(confirm);
  await B.getByTestId('confirm-submit').click();
  await B.getByTestId('trade-done').waitFor();
  const receiptB = await B.getByTestId('trade-receipt').textContent();
  await B.getByTestId('trade-close').click();
  await A.getByTestId('trade-confirm-done').click();
  return { offer, answer, confirm, receiptA, receiptB };
}

/** Mirrors helloCode() in src/game.js (a player's Meet & Greet code). */
export function helloCodeOf(name, salt = 'FAMILY-POKER-2026') {
  const n0 = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '');
  return cyrb128(`HELLO|${n0}|${salt}`)[2].toString(36).toUpperCase().padStart(4, '0').slice(-4);
}

/** The code a player shows the host ("Montrer à l'hôte" on the showdown screen). */
export async function handCodeOf(page) {
  await page.getByTestId('showdown-btn').click();
  const reveal = page.getByTestId('reveal-all');
  if (await reveal.isVisible().catch(() => false)) {
    await reveal.click();
    await expect(page.getByTestId('showdown')).toHaveAttribute('data-phase', 'final', { timeout: 8000 });
  }
  await page.getByTestId('toggle-proof').click();
  const code = await page.getByTestId('hand-proof').getAttribute('data-code');
  await page.getByTestId('close-hand-proof').click();
  await page.getByTestId('close-showdown').click();
  return code;
}
