import { expect, test } from '@playwright/test';
import { dealTwo, encodeSave, keepFromDeal, newPlayer, tradeReceipt } from '../src/game.js';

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
  await page.getByTestId('host-pin').fill('0000');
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
