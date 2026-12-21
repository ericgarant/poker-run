import { expect, test } from '@playwright/test';
import { dealTwo, encodeSave, keepFromDeal, newPlayer, tradeReceipt, hostPin } from '../src/game.js';

const played = (name, n = 3) => {
  let p = newPlayer(name, '🦊');
  for (let i = 0; i < n; i++) {
    const d = dealTwo(p);
    p = keepFromDeal({ ...p, deckPos: d.deckPos, deal: { station: i, cards: d.cards } }, 0);
  }
  return p;
};

test('host check: a trade the partner never made is flagged and kept out of the reveal', async ({ page }) => {
  // Alice claims she swapped her first card for the ace of spades with Bobby; Bobby's phone has no such trade.
  const alice = played('Alice', 5);
  const gave = alice.slots[0];
  const fake = { ...alice, slots: ['AS', ...alice.slots.slice(1)], given: [gave], trades: [{ role: 'A', partner: 'Bobby', gave, got: 'AS', receipt: tradeReceipt(gave, 'AS') }] };
  const bobby = played('Bobby', 5);
  await page.goto('/');
  await page.getByTestId('host-gear').click();
  await page.getByTestId('host-pin').fill(hostPin());
  await page.getByTestId('host-enter').click();
  await page.getByTestId('check-hands').click();
  for (const p of [fake, bobby]) {
    await page.getByTestId('check-input').fill(encodeSave(p));
    await page.getByTestId('check-add').click();
  }
  const rows = page.getByTestId('check-row');
  await expect(rows).toHaveCount(2);
  const aliceRow = rows.filter({ hasText: 'Alice' });
  await expect(aliceRow.getByTestId('check-trade-orphan')).toBeVisible();
  await expect(aliceRow).toContainText('Échange à vérifier');
  // the honest hand ranks first, and only it is revealed
  await expect(rows.first()).toContainText('Bobby');
  await page.getByTestId('reveal-btn').click();
  await expect(page.getByTestId('reveal-skipped')).toContainText('Alice');
});

test('the host scans the big compact QR from the showdown screen', async ({ browser }, testInfo) => {
  const P = await browser.newContext({ ...testInfo.project.use });
  const page = await P.newPage();
  await page.goto('/');
  await page.evaluate((v) => localStorage.setItem('pokerrun.player.v1', JSON.stringify(v)), { ...played('Grand-maman Rose', 5), showdownSeen: true });
  await page.reload();
  await page.getByTestId('showdown-btn').click();
  await page.getByTestId('toggle-proof').click();
  const qr = page.getByTestId('hand-proof');
  await expect(qr).toBeVisible();
  // big: most of the phone's width
  const box = await qr.boundingBox();
  const vw = page.viewportSize().width;
  expect(box.width).toBeGreaterThan(vw * 0.75);
  const code = await qr.getAttribute('data-code');
  expect(code).toMatch(/^POKERRUN-HAND:PH1\./);
  await page.getByTestId('close-hand-proof').click();
  await expect(page.getByTestId('hand-proof-screen')).toHaveCount(0);
  await expect(page.getByTestId('showdown')).toBeVisible(); // Back to the showdown, not out of it

  const H = await browser.newContext({ ...testInfo.project.use });
  const h = await H.newPage();
  await h.goto('/');
  await h.getByTestId('host-gear').click();
  await h.getByTestId('host-pin').fill(hostPin());
  await h.getByTestId('host-enter').click();
  await h.getByTestId('check-hands').click();
  await h.getByTestId('check-input').fill(code);
  await h.getByTestId('check-add').click();
  await expect(h.getByTestId('check-row')).toContainText('Grand-maman Rose');
  await expect(h.getByTestId('check-row')).toContainText('Cartes vérifiées');
  await P.close();
  await H.close();
});
