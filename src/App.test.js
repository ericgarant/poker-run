import { describe, expect, it } from 'vitest';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import {
  DEFAULT_CONFIG,
  HAND_CLASS_COUNT,
  decodeConfig,
  decodeSave,
  describeHand,
  drawNext,
  encodeConfig,
  encodeSave,
  evaluate5,
  formatCode,
  fullDeck,
  _STRINGS,
  cardName,
  codeFromScan,
  dealerCode,
  drawNext as draw,
  qrPayload,
  readQr,
  tradeReceipt,
  verifyHand,
  helloCode,
  normalizePlayer,
  packParts,
  unpackParts,
  MASTER_PIN,
  stationPrompt,
  tr,
  matchStation,
  newPlayer,
  offerCode,
  parseOfferCode,
  parseReturnCode,
  returnCode,
  shuffledDeck,
} from './App.jsx';

const h = (s) => s.split(' ');

describe('deck', () => {
  it('is a deterministic permutation of 52 unique cards', () => {
    const a = shuffledDeck('Grandma Rose');
    expect(a).toHaveLength(52);
    expect(new Set(a).size).toBe(52);
    expect([...a].sort()).toEqual(fullDeck().sort());
    expect(shuffledDeck('  grandma   ROSE ')).toEqual(a);
  });
  it('differs by name and salt', () => {
    expect(shuffledDeck('Alice')).not.toEqual(shuffledDeck('Bob'));
    expect(shuffledDeck('Alice', 'X')).not.toEqual(shuffledDeck('Alice', 'Y'));
  });
  it('drawNext never repeats held or given cards', () => {
    const deck = shuffledDeck('Zed');
    const p = { ...newPlayer('Zed', '🦊'), slots: [deck[1], null, null, null, null], given: [deck[0], deck[2]] };
    const r = drawNext(p);
    expect(r.card).toBe(deck[3]);
    expect(r.deckPos).toBe(4);
  });
});

describe('evaluator', () => {
  it('has the 7,462 distinct hand classes', () => {
    expect(HAND_CLASS_COUNT).toBe(7462);
  });
  it('titles every category', () => {
    expect(evaluate5(h('AS KS QS JS TS')).title).toBe('Royal Flush');
    expect(evaluate5(h('AS KS QS JS TS')).score).toBe(9999);
    expect(evaluate5(h('9H 8H 7H 6H 5H')).title).toBe('Straight Flush, 9 high');
    expect(evaluate5(h('7C 7D 7H 7S KD')).title).toBe('Four of a Kind, 7s');
    expect(evaluate5(h('JS JH JD 4C 4S')).title).toBe('Full House, Jacks full of 4s');
    expect(evaluate5(h('AD JD 8D 6D 2D')).title).toBe('Flush, Ace high');
    expect(evaluate5(h('TC 9D 8S 7H 6C')).title).toBe('Straight, 10 high');
    expect(evaluate5(h('AC 2D 3S 4H 5C')).title).toBe('Straight, 5 high');
    expect(evaluate5(h('8S 8H 8D KC 3S')).title).toBe('Three of a Kind, 8s');
    expect(evaluate5(h('KH KC 7D 7S 2H')).title).toBe('Two Pair, Kings and 7s');
    expect(evaluate5(h('QS QD 9C 5H 3D')).title).toBe('Pair of Queens');
    expect(evaluate5(h('AH JC 8D 5S 2C')).title).toBe('Ace High');
    expect(evaluate5(h('7H 5C 4D 3S 2C')).score).toBe(0);
  });
  it('orders categories and kickers', () => {
    const order = [
      '7H 5C 4D 3S 2C',
      'AH KC QD JS 9C',
      '2H 2C 3D 4S 5C',
      'AH AC KD QS JC',
      '3H 3C 2D 2S 4C',
      'AH AC KD KS QC',
      '2H 2C 2D 3S 4C',
      'AC 2D 3S 4H 5C',
      'AH KH QH JC TD',
      '2D 3D 4D 5D 7D',
      'AD KD QD JD 9D',
      '2H 2C 2D 3S 3C',
      'AH AC AD KS KC',
      '2H 2C 2D 2S 3C',
      'AC 2C 3C 4C 5C',
      'KS QS JS TS 9S',
      'AS KS QS JS TS',
    ].map((x) => evaluate5(h(x)).score);
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
    expect(evaluate5(h('KH KC 9D 5S 3C')).score).toBeGreaterThan(evaluate5(h('KD KS 9H 5C 2D')).score);
    expect(evaluate5(h('KH KC 9D 5S 3C')).score).toBe(evaluate5(h('KD KS 9H 5C 3D')).score);
  });
});

describe('partial hands', () => {
  it('labels made hands and draws', () => {
    expect(describeHand([]).title).toBe('No cards yet');
    expect(describeHand(['QS', null, 'QD']).title).toBe('Pair of Queens');
    expect(describeHand(h('KS KD 7C 7H')).title).toBe('Two Pair, Kings and 7s');
    expect(describeHand(h('8S 8D 8C')).title).toBe('Three of a Kind, 8s');
    expect(describeHand(h('2H 9H JH KH')).title).toBe('Almost a Flush (4 cards)');
    expect(describeHand(h('5S 6D 7C 8H')).title).toBe('Almost a Straight (2 ways)');
    expect(describeHand(h('2H 9H JH')).title).toBe('3 cards of one suit');
    expect(describeHand(h('QS 4D')).title).toBe('Queen High');
  });
});

describe('trade codes', () => {
  it('round-trips offer codes and accepts friendly input', () => {
    const c = offerCode('TD');
    expect(c).toMatch(/^TD\d$/);
    expect(parseOfferCode(c)).toBe('TD');
    expect(parseOfferCode(formatCode(c).toLowerCase())).toBe('TD');
    expect(parseOfferCode('10D-' + c[2])).toBe('TD');
    expect(parseOfferCode('10♦' + c[2])).toBe('TD');
    expect(parseOfferCode('TD' + ((+c[2] + 1) % 10))).toBeNull();
    expect(parseOfferCode('ZZ1')).toBeNull();
  });
  it('binds the return code to the specific offer', () => {
    const r = returnCode('9C', 'AS');
    expect(parseReturnCode(r, 'AS')).toBe('9C');
    // A return code made for one offer only passes for another offer by check-digit chance (~1 in 10).
    const others = fullDeck().filter((o) => o !== 'AS' && o !== '9C');
    const hits = others.filter((o) => parseReturnCode(r, o) === '9C').length;
    expect(hits / others.length).toBeLessThan(0.25);
  });
});

describe('save string + config', () => {
  it('round-trips a hand and rejects tampering', () => {
    const p = { ...newPlayer('Nana 🌻', '🌻'), slots: ['AS', null, 'TD', null, '2C'], deckPos: 4, given: ['KH'], trade: { used: true, role: 'A' } };
    const s = encodeSave(p, DEFAULT_CONFIG);
    expect(s.startsWith('PR1-')).toBe(true);
    const d = decodeSave(s);
    expect(d.player.name).toBe('Nana 🌻');
    expect(d.player.slots).toEqual(p.slots);
    expect(d.player.given).toEqual(['KH']);
    expect(d.player.deckPos).toBe(4);
    expect(d.config).toBeNull();
    const bad = s.slice(0, 10) + (s[10] === 'A' ? 'B' : 'A') + s.slice(11);
    expect(decodeSave(bad)).toBeNull();
    expect(decodeSave('hello')).toBeNull();
  });
  it('carries custom config through ?g= and the save string', () => {
    const cfg = { ...DEFAULT_CONFIG, words: ['PIZZA', 'TACOS', 'BEANS'], pins: ['1111', '2222'], salt: 'XMAS' };
    const g = encodeConfig(cfg);
    const back = decodeConfig(g);
    expect(back.words).toEqual(cfg.words);
    expect(back.pins).toEqual(cfg.pins);
    expect(back.salt).toBe('XMAS');
    expect(decodeConfig('garbage')).toBeNull();
    const s = encodeSave(newPlayer('A', '🦊'), cfg);
    expect(decodeSave(s).config.words).toEqual(cfg.words);
  });
  it('matches station words case-insensitively and PINs', () => {
    expect(matchStation(' snacks ', DEFAULT_CONFIG)).toBe(0);
    expect(matchStation('Photos', DEFAULT_CONFIG)).toBe(1);
    expect(matchStation('couch', DEFAULT_CONFIG)).toBe(2);
    // one shared PIN per dealer (default)
    expect(matchStation('1955', DEFAULT_CONFIG)).toBe(3);
    expect(matchStation('2026', DEFAULT_CONFIG)).toBe(4);
    // personal dealer codes (optional): the dealer's own PIN no longer unlocks
    const personal = { ...DEFAULT_CONFIG, dealerMode: 'personal' };
    expect(matchStation('1955', personal, 'Nana')).toBe(MASTER_PIN);
    expect(matchStation(dealerCode(0, 'Nana', personal), personal, 'Nana')).toBe(3);
    expect(matchStation(dealerCode(1, 'Nana', personal), personal, 'Nana')).toBe(4);
    expect(matchStation('nope', DEFAULT_CONFIG)).toBe(-1);
  });
});

describe('QR scanning', () => {
  it('extracts station codes from scanned text', () => {
    expect(codeFromScan('https://ericgarant.github.io/poker-run/?code=SNACKS')).toEqual({ code: 'SNACKS', g: null });
    expect(codeFromScan('https://x.test/?code=photos&g=abc')).toEqual({ code: 'PHOTOS', g: 'abc' });
    expect(codeFromScan('https://x.test/?g=abc')).toEqual({ code: null, g: 'abc' });
    expect(codeFromScan('https://example.com/menu')).toBeNull();
    expect(codeFromScan(' couch ')).toEqual({ code: 'COUCH', g: null });
    expect(codeFromScan('1955')).toEqual({ code: '1955', g: null });
    expect(codeFromScan('WIFI:S:home;T:WPA;P:secret;;')).toBeNull();
    expect(codeFromScan('')).toBeNull();
  });

  it('decodes a printed clue-card QR with jsQR (the iOS path)', () => {
    const url = 'https://ericgarant.github.io/poker-run/?code=SNACKS&g=' + encodeConfig({ ...DEFAULT_CONFIG, words: ['PIZZA', 'TACOS', 'BEANS'] });
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const px = 6;
    const size = (n + 8) * px;
    const data = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (qr.isDark(r, c))
          for (let y = 0; y < px; y++)
            for (let x = 0; x < px; x++) {
              const i = (((r + 4) * px + y) * size + (c + 4) * px + x) * 4;
              data[i] = data[i + 1] = data[i + 2] = 0;
            }
    const hit = jsQR(data, size, size);
    expect(hit && hit.data).toBe(url);
    const r = codeFromScan(hit.data);
    expect(r.code).toBe('SNACKS');
    expect(decodeConfig(r.g).words).toEqual(['PIZZA', 'TACOS', 'BEANS']);
  });
});

describe('français', () => {
  const fr = (x) => evaluate5(h(x), 'fr').title;
  it('names every hand in French', () => {
    expect(fr('AS KS QS JS TS')).toBe('Quinte flush royale');
    expect(fr('9H 8H 7H 6H 5H')).toBe('Quinte flush au 9');
    expect(fr('7C 7D 7H 7S KD')).toBe('Carré de 7');
    expect(fr('JS JH JD 4C 4S')).toBe('Full aux valets par les 4');
    expect(fr('AD JD 8D 6D 2D')).toBe('Couleur à l’as');
    expect(fr('TC 9D 8S 7H 6C')).toBe('Quinte au 10');
    expect(fr('AS AH AD KC 3S')).toBe('Brelan d’as');
    expect(fr('KH KC 7D 7S 2H')).toBe('Double paire, rois et 7');
    expect(fr('QS QD 9C 5H 3D')).toBe('Paire de dames');
    expect(fr('AH JC 8D 5S 2C')).toBe('Carte haute\u202F: as');
    expect(evaluate5(h('AS KS QS JS TS'), 'fr').category).toBe('Quinte flush royale');
    // score never depends on language
    expect(evaluate5(h('JS JH JD 4C 4S'), 'fr').score).toBe(evaluate5(h('JS JH JD 4C 4S'), 'en').score);
  });
  it('labels partial hands and cards in French', () => {
    expect(describeHand([], 'fr').title).toBe('Aucune carte');
    expect(describeHand(h('2H 9H JH KH'), 'fr').title).toBe('Presque une couleur (4 cartes)');
    expect(describeHand(h('5S 6D 7C 8H'), 'fr').title).toBe('Presque une quinte (2 façons)');
    expect(describeHand(['QS', null, 'QD'], 'fr').title).toBe('Paire de dames');
    expect(cardName('QH', 'fr')).toBe('Dame de cœur');
    expect(cardName('AS', 'fr')).toBe('As de pique');
    expect(cardName('TD', 'en')).toBe('10 of Diamonds');
  });
  it('has a French string for every key, with the same placeholders', () => {
    const ph = (x) => (x.match(/\{\w+\}|\[\[\w+\]\]/g) || []).sort().join(',');
    for (const [key, [en, frStr]] of Object.entries(_STRINGS)) {
      expect(frStr, key).toBeTruthy();
      expect(ph(frStr), key).toBe(ph(en));
    }
    expect(tr('cardsCount', { n: 2 }, 'fr')).toBe('2 / 5 cartes');
    expect(tr('cardsCount', { n: 2 }, 'en')).toBe('2 / 5 cards');
    // French typography: narrow no-break space before ? ! : and inside « »
    expect(tr('foundCode', { code: 'X' }, 'fr')).toBe('Code trouvé\u202F: X 👍');
  });
  it('shows default prompts in the reader’s language but keeps custom ones as typed', () => {
    expect(stationPrompt(DEFAULT_CONFIG, 3, 'fr')).toContain('croupier secret');
    expect(stationPrompt(DEFAULT_CONFIG, 3, 'en')).toContain('Secret Dealer');
    const custom = { ...DEFAULT_CONFIG, prompts: [...DEFAULT_CONFIG.prompts.slice(0, 3), 'Chante une chanson', DEFAULT_CONFIG.prompts[4]] };
    expect(stationPrompt(custom, 3, 'en')).toBe('Chante une chanson');
  });
});

describe('fair play', () => {
  it('gives each player their own dealer code, ignoring case and accents', () => {
    const a = dealerCode(0, 'Pépère Gaston', DEFAULT_CONFIG);
    expect(a).toMatch(/^\d{4}$/);
    expect(dealerCode(0, '  pepere   GASTON ', DEFAULT_CONFIG)).toBe(a);
    expect(dealerCode(0, 'Mamie', DEFAULT_CONFIG)).not.toBe(a);
    expect(dealerCode(1, 'Pépère Gaston', DEFAULT_CONFIG)).not.toBe(a);
    expect(DEFAULT_CONFIG.pins).not.toContain(a);
    // someone else's code doesn't unlock for me
    expect(matchStation(a, { ...DEFAULT_CONFIG, dealerMode: 'personal' }, 'Mamie')).toBe(-1);
  });
  it('builds matching receipts and reads its own QR payloads', () => {
    expect(tradeReceipt('QC', '9H')).toMatch(/^[0-9A-Z]{4}$/);
    expect(tradeReceipt('QC', '9H')).not.toBe(tradeReceipt('9H', 'QC'));
    expect(readQr('offer', qrPayload('offer', 'QC5'))).toBe('QC5');
    expect(readQr('return', qrPayload('offer', 'QC5'))).toBeNull();
    expect(readQr('player', qrPayload('player', 'Nana Rose'))).toBe('Nana Rose');
    expect(readQr('hand', 'PR1-abc-XY')).toBe('PR1-abc-XY');
    expect(readQr('offer', 'https://example.com')).toBeNull();
  });
  it('verifies genuine hands and catches edited ones', () => {
    // genuine: 5 draws
    let p = newPlayer('Zoé', '🦊');
    for (let i = 0; i < 5; i++) {
      const r = draw(p);
      p = { ...p, slots: p.slots.map((c, k) => (k === i ? r.card : c)), deckPos: r.deckPos };
    }
    expect(verifyHand(p)).toEqual({ ok: true, problems: [] });
    // genuine with a trade: gave slot 0, got a card from someone else's deck
    const gave = p.slots[0];
    const got = fullDeck().find((c) => !p.slots.includes(c));
    const traded = { ...p, slots: [got, ...p.slots.slice(1)], given: [gave], trade: { used: true, role: 'A', gave, got } };
    expect(verifyHand(traded).ok).toBe(true);
    // edited: swap in a card that was never drawn
    const fake = fullDeck().find((c) => !p.slots.includes(c) && c !== got);
    expect(verifyHand({ ...p, slots: [fake, ...p.slots.slice(1)] }).ok).toBe(false);
    // edited: claim more of the deck than was drawn
    expect(verifyHand({ ...p, deckPos: 20 }).ok).toBe(false);
    // a second card given away without a recorded trade
    expect(verifyHand({ ...traded, given: [gave, p.slots[1]] }).ok).toBe(false);
    // different shuffle code -> doesn't add up
    expect(verifyHand(p, 'OTHER-SALT').ok).toBe(false);
  });
});

describe('social: multiple trades, Meet & Greet joker', () => {
  const dealt = (name, n = 5) => {
    let p = newPlayer(name, '🦊');
    for (let i = 0; i < n; i++) {
      const r = draw(p);
      p = { ...p, slots: p.slots.map((c, k) => (k === i ? r.card : c)), deckPos: r.deckPos };
    }
    return p;
  };
  const tradeIn = (p, slot, got, partner) => {
    const gave = p.slots[slot];
    return {
      ...p,
      slots: p.slots.map((c, i) => (i === slot ? got : c)),
      given: [...(p.given || []), gave],
      trades: [...(p.trades || []), { role: 'A', partner, gave, got, receipt: tradeReceipt(gave, got) }],
    };
  };
  const outsider = (p, skip = []) => fullDeck().find((c) => !p.slots.includes(c) && !(p.given || []).includes(c) && !skip.includes(c));

  it('accepts two trades with different partners, rejects a third over the limit and repeat partners', () => {
    let p = dealt('Léa');
    const x = outsider(p);
    p = tradeIn(p, 0, x, 'Max');
    const y = outsider(p, [x]);
    p = tradeIn(p, 1, y, 'Zoé');
    expect(verifyHand(p, undefined, 2)).toEqual({ ok: true, problems: [] });
    expect(verifyHand(p, undefined, 1).problems).toContain('trades');
    const same = { ...p, trades: p.trades.map((t) => ({ ...t, partner: 'Max' })) };
    expect(verifyHand(same).problems).toContain('partners');
  });
  it('allows passing on a card you received in an earlier trade', () => {
    let p = dealt('Léa');
    const x = outsider(p);
    p = tradeIn(p, 0, x, 'Max'); // received x into slot 0
    const y = outsider(p, [x]);
    p = tradeIn(p, 0, y, 'Zoé'); // now trade x away
    expect(verifyHand(p).ok).toBe(true);
  });
  it('verifies the Joker only after 3 genuine hellos', () => {
    let p = dealt('Léa');
    const met = ['Max', 'Zoé', 'Noah'].map((n) => ({ n, a: '🙂', c: helloCode(n) }));
    const swap = (q) => {
      const card = q.slots[2];
      const tmp = { ...q, slots: q.slots.map((c, i) => (i === 2 ? null : c)), discarded: [card] };
      const r = draw(tmp);
      return { ...q, slots: q.slots.map((c, i) => (i === 2 ? r.card : c)), deckPos: r.deckPos, discarded: [card] };
    };
    expect(verifyHand(swap({ ...p, met })).ok).toBe(true);
    expect(verifyHand(swap({ ...p, met: met.slice(0, 2) })).problems).toContain('joker');
    const fake = met.map((m, i) => (i === 0 ? { ...m, c: 'ZZZZ' } : m));
    expect(verifyHand({ ...p, met: fake }).problems).toContain('met');
    expect(verifyHand({ ...p, met: [...met.slice(0, 2), { n: 'Léa', a: '🙂', c: helloCode('Léa') }] }).problems).toContain('met');
  });
  it('round-trips the new fields through the hand code and upgrades old saves', () => {
    let p = dealt('Léa');
    p = tradeIn(p, 0, outsider(p), 'Max');
    p = { ...p, met: [{ n: 'Max', a: '🐼', c: helloCode('Max') }] };
    const d = decodeSave(encodeSave(p));
    expect(d.player.trades).toHaveLength(1);
    expect(d.player.trades[0].partner).toBe('Max');
    expect(d.player.met[0].n).toBe('Max');
    expect(verifyHand(d.player).ok).toBe(true);
    const old = normalizePlayer({ ...dealt('Old'), trade: { used: true, role: 'B', gave: 'AS', got: 'KD', returnCode: 'AS3', receipt: 'X' } });
    expect(old.trades).toHaveLength(1);
    expect(old.trade.pending.returnCode).toBe('AS3');
    expect(unpackParts(packParts('QC5', 'Mamie | Rose'))).toEqual(['QC5', 'Mamie | Rose']);
  });
});
