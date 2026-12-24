import { describe, expect, it } from 'vitest';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import {
  DEFAULT_CONFIG,
  gameTag,
  encodeHandCode,
  decodeHandCode,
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
  cardShort,
  codeFromScan,
  drawNext as draw,
  qrPayload,
  readQr,
  tradeReceipt,
  verifyHand,
  helloCode,
  normalizePlayer,
  packParts,
  unpackParts,
  stationPrompt,
  tr,
  matchStation,
  newPlayer,
  offerCode,
  parseOfferCode,
  parseReturnCode,
  returnCode,
  shuffledDeck,
  parseAnyScan,
  dealTwo,
  keepFromDeal,
  RULES_VERSION,
  tradeCode,
  parseTradeCode,
  confirmCode,
  isLegacyTradeCode,
  jokerSwap,
  handToNumbers,
  handFromNumbers,
  encodeHandCode,
  decodeHandCode,
  decodeAnyHand,
  base45Encode,
  base45Decode,
} from './App.jsx';

const h = (s) => s.split(' ');
/** Play station i under the current rules: deal two, keep `pick` (0 or 1), burn the other. */
const playStation = (p, i, pick = 0, salt) => {
  const d = dealTwo(p, salt);
  return keepFromDeal({ ...p, deckPos: d.deckPos, deal: { station: i, cards: d.cards } }, pick);
};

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
  it('titles every category in French', () => {
    expect(evaluate5(h('AS KS QS JS TS')).title).toBe('Quinte flush royale');
    expect(evaluate5(h('AS KS QS JS TS')).category).toBe('Quinte flush royale');
    expect(evaluate5(h('AS KS QS JS TS')).score).toBe(9999);
    expect(evaluate5(h('9H 8H 7H 6H 5H')).title).toBe('Quinte flush au 9');
    expect(evaluate5(h('7C 7D 7H 7S KD')).title).toBe('Carré de 7');
    expect(evaluate5(h('JS JH JD 4C 4S')).title).toBe('Full aux valets par les 4');
    expect(evaluate5(h('AD JD 8D 6D 2D')).title).toBe('Couleur à l’as');
    expect(evaluate5(h('TC 9D 8S 7H 6C')).title).toBe('Quinte au 10');
    expect(evaluate5(h('AC 2D 3S 4H 5C')).title).toBe('Quinte au 5');
    expect(evaluate5(h('8S 8H 8D KC 3S')).title).toBe('Brelan de 8');
    expect(evaluate5(h('AS AH AD KC 3S')).title).toBe('Brelan d’as');
    expect(evaluate5(h('KH KC 7D 7S 2H')).title).toBe('Double paire, rois et 7');
    expect(evaluate5(h('QS QD 9C 5H 3D')).title).toBe('Paire de dames');
    expect(evaluate5(h('AH JC 8D 5S 2C')).title).toBe('Carte haute\u202F: as');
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
    expect(describeHand([]).title).toBe('Aucune carte');
    expect(describeHand(['QS', null, 'QD']).title).toBe('Paire de dames');
    expect(describeHand(h('KS KD 7C 7H')).title).toBe('Double paire, rois et 7');
    expect(describeHand(h('8S 8D 8C')).title).toBe('Brelan de 8');
    expect(describeHand(h('2H 9H JH KH')).title).toBe('Presque une couleur (4 cartes)');
    expect(describeHand(h('5S 6D 7C 8H')).title).toBe('Presque une quinte (2 façons)');
    expect(describeHand(h('2H 9H JH')).title).toBe('3 cartes de même couleur');
    expect(describeHand(h('QS 4D')).title).toBe('Carte haute\u202F: dame');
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
    expect(matchStation(' vin ', DEFAULT_CONFIG)).toBe(0);
    expect(matchStation('Etabli', DEFAULT_CONFIG)).toBe(1);
    expect(matchStation('royal', DEFAULT_CONFIG)).toBe(2);
    // one shared PIN per dealer (default)
    expect(matchStation('1955', DEFAULT_CONFIG)).toBe(3);
    expect(matchStation('2026', DEFAULT_CONFIG)).toBe(4);
    // an old setting asking for personal dealer codes is ignored: the shared PIN still works
    expect(matchStation('1955', { ...DEFAULT_CONFIG, dealerMode: 'personal' })).toBe(3);
    expect(matchStation('nope', DEFAULT_CONFIG)).toBe(-1);
  });
});

describe('QR scanning', () => {
  it('extracts station codes from scanned text', () => {
    expect(codeFromScan('https://ericgarant.github.io/poker-run/?code=VIN')).toEqual({ code: 'VIN', g: null });
    expect(codeFromScan('https://x.test/?code=etabli&g=abc')).toEqual({ code: 'ETABLI', g: 'abc' });
    expect(codeFromScan('https://x.test/?g=abc')).toEqual({ code: null, g: 'abc' });
    expect(codeFromScan('https://example.com/menu')).toBeNull();
    expect(codeFromScan(' royal ')).toEqual({ code: 'ROYAL', g: null });
    expect(codeFromScan('1955')).toEqual({ code: '1955', g: null });
    expect(codeFromScan('WIFI:S:home;T:WPA;P:secret;;')).toBeNull();
    expect(codeFromScan('')).toBeNull();
  });

  it('decodes a printed clue-card QR with jsQR (the iOS path)', () => {
    const url = 'https://ericgarant.github.io/poker-run/?code=VIN&g=' + encodeConfig({ ...DEFAULT_CONFIG, words: ['PIZZA', 'TACOS', 'BEANS'] });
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
    expect(r.code).toBe('VIN');
    expect(decodeConfig(r.g).words).toEqual(['PIZZA', 'TACOS', 'BEANS']);
  });
});

describe('français', () => {
  it('names cards the French way', () => {
    expect(cardName('QH')).toBe('Dame de cœur');
    expect(cardName('AS')).toBe('As de pique');
    expect(cardName('TD')).toBe('10 de carreau');
    expect(cardShort('KH')).toBe('R♥');
    expect(cardShort('JC')).toBe('V♣');
    expect(cardShort('TS')).toBe('10♠');
  });
  it('has a text for every key and applies French typography', () => {
    for (const [key, s] of Object.entries(_STRINGS)) expect(typeof s === 'string' && s.length > 0, key).toBe(true);
    expect(tr('cardsCount', { n: 2 })).toBe('2 / 5 cartes');
    // narrow no-break space before ? ! : and inside « »
    expect(tr('foundCode', { code: 'X' })).toBe('Code trouvé\u202F: X 👍');
  });
  it('shows the default clues in French, maps old English defaults, keeps custom ones as typed', () => {
    expect(stationPrompt(DEFAULT_CONFIG, 3)).toContain('croupier secret');
    const legacy = { ...DEFAULT_CONFIG, prompts: [...DEFAULT_CONFIG.prompts.slice(0, 3), 'Find the Secret Dealer and tell them your best joke for the PIN 🤡', DEFAULT_CONFIG.prompts[4]] };
    expect(stationPrompt(legacy, 3)).toContain('croupier secret');
    const custom = { ...DEFAULT_CONFIG, prompts: [...DEFAULT_CONFIG.prompts.slice(0, 3), 'Chante une chanson', DEFAULT_CONFIG.prompts[4]] };
    expect(stationPrompt(custom, 3)).toBe('Chante une chanson');
  });
});

describe('fair play', () => {
  it('builds matching receipts and reads its own QR payloads', () => {
    expect(tradeReceipt('QC', '9H')).toMatch(/^[0-9A-Z]{4}$/);
    expect(tradeReceipt('QC', '9H')).not.toBe(tradeReceipt('9H', 'QC'));
    expect(readQr('offer', qrPayload('offer', 'QC5'))).toBe('QC5');
    expect(readQr('return', qrPayload('offer', 'QC5'))).toBeNull();
    expect(readQr('hand', 'PR1-abc-XY')).toBe('PR1-abc-XY');
    expect(readQr('offer', 'https://example.com')).toBeNull();
  });
  it('verifies genuine hands and catches edited ones', () => {
    // genuine: 5 stations, each deals two and keeps one
    let p = newPlayer('Zoé', '🦊');
    for (let i = 0; i < 5; i++) p = playStation(p, i, i % 2);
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

describe('game tag: a hand knows its code de brassage', () => {
  const dealtIn = (salt) => {
    let p = newPlayer('Testeur', '🦊', salt);
    for (let i = 0; i < 5; i++) p = playStation(p, i, 0, salt);
    return p;
  };
  it('a hand from another game is reported as such, not as wrong cards', () => {
    const p = dealtIn('NOEL-2026');
    expect(verifyHand(p, 'NOEL-2026').ok).toBe(true);
    expect(verifyHand(p, 'FETE-2027')).toEqual({ ok: false, problems: ['game'] });
  });
  it('the compact hand code carries the tag', () => {
    const p = dealtIn('NOEL-2026');
    const d = decodeHandCode(encodeHandCode(p)).player;
    expect(d.game).toBe(gameTag('NOEL-2026'));
    expect(verifyHand(d, 'NOEL-2026').ok).toBe(true);
    expect(verifyHand(d, 'FETE-2027').problems).toEqual(['game']);
  });
  it('the hand code carries the player id, with or without a tag', () => {
    const p = { ...dealtIn('NOEL-2026'), id: 4242 };
    const d = decodeHandCode(encodeHandCode(p)).player;
    expect(d.id).toBe(4242);
    expect(d.game).toBe(gameTag('NOEL-2026'));
    const { salt, ...noSalt } = p;
    const e = decodeHandCode(encodeHandCode(noSalt)).player;
    expect(e.id).toBe(4242);
    expect(e.game).toBeUndefined();
    expect(verifyHand(e, salt).ok).toBe(true);
  });
  it('a hand without a tag (older app) still decodes and is checked card by card', () => {
    let p = newPlayer('Ancien', '🦊');
    delete p.id;
    for (let i = 0; i < 5; i++) p = playStation(p, i, 0);
    const d = decodeHandCode(encodeHandCode(p)).player;
    expect(d.game).toBeUndefined();
    expect(verifyHand(d).ok).toBe(true);
    expect(verifyHand(d, 'FETE-2027').problems).toContain('cards');
  });
});

describe('social: multiple trades, Meet & Greet joker', () => {
  const dealt = (name, n = 5) => {
    let p = newPlayer(name, '🦊');
    for (let i = 0; i < n; i++) p = playStation(p, i, 0);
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
  const outsider = (p, skip = []) => fullDeck().find((c) => !p.slots.includes(c) && !(p.given || []).includes(c) && !(p.burned || []).includes(c) && !skip.includes(c));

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
    expect(old.trade).toEqual({}); // the old-protocol return step is dropped: the swap was already recorded
    expect(unpackParts(packParts('QC5', 'Mamie | Rose'))).toEqual(['QC5', 'Mamie | Rose']);
  });
});

describe('main scanner', () => {
  it('tells stations, hellos and trade codes apart', () => {
    expect(parseAnyScan('https://x.test/poker-run/?code=ROYAL')).toMatchObject({ kind: 'station', code: 'ROYAL' });
    expect(parseAnyScan('VIN')).toMatchObject({ kind: 'station', code: 'VIN' });
    expect(parseAnyScan(qrPayload('hello', packParts('AB12', '🦊', 'Léo')))).toEqual({ kind: 'hello', value: packParts('AB12', '🦊', 'Léo') });
    expect(parseAnyScan(qrPayload('offer', packParts('KH3', 'Léo')))).toMatchObject({ kind: 'offer' });
    expect(parseAnyScan(qrPayload('return', packParts('2C7', 'Mia')))).toMatchObject({ kind: 'return' });
    expect(parseAnyScan('https://example.com/other')).toBe(null);
  });
});

describe('deal two, keep one (rules 2)', () => {
  it('deals the next two cards of your own deck and burns the one you leave', () => {
    const p0 = newPlayer('Mia', '🦊');
    expect(p0.rules).toBe(RULES_VERSION);
    const deck = shuffledDeck('Mia');
    const d = dealTwo(p0);
    expect(d.cards).toEqual(deck.slice(0, 2));
    expect(d.deckPos).toBe(2);
    const p1 = playStation(p0, 3, 1); // a Secret Dealer: took the hidden card
    expect(p1.slots[3]).toBe(deck[1]);
    expect(p1.burned).toEqual([deck[0]]);
    expect(p1.deal).toBe(null);
    // the next station continues after both cards
    expect(dealTwo(p1).cards).toEqual(deck.slice(2, 4));
  });
  it('flags a hand that burned too few or too many cards', () => {
    let p = newPlayer('Noé', '🐼');
    for (let i = 0; i < 5; i++) p = playStation(p, i, 1);
    expect(verifyHand(p).ok).toBe(true);
    // keeping both cards of a deal (no burn) is caught
    expect(verifyHand({ ...p, burned: p.burned.slice(1) }).ok).toBe(false);
    // digging deeper: extra burns to fish for better cards
    const extra = shuffledDeck('Noé')[10];
    const dig = { ...p, burned: [...p.burned, extra], deckPos: 11 };
    expect(verifyHand(dig).problems).toContain('burn');
  });
  it('keeps an open deal in the save code, so reloading cannot re-deal', () => {
    let p = playStation(newPlayer('Léo', '🐸'), 0, 0);
    const d = dealTwo(p);
    p = { ...p, deckPos: d.deckPos, deal: { station: 1, cards: d.cards } };
    const back = decodeSave(encodeSave(p)).player;
    expect(back.deal).toEqual({ station: 1, cards: d.cards });
    expect(back.rules).toBe(RULES_VERSION);
    expect(back.burned).toEqual(p.burned);
    expect(verifyHand(back).ok).toBe(true);
  });
  it('still accepts hands played under the old one-card rules', () => {
    let p = { ...newPlayer('Ancien', '🦊'), rules: 1 };
    for (let i = 0; i < 5; i++) {
      const r = draw(p);
      p = { ...p, slots: p.slots.map((c, k) => (k === i ? r.card : c)), deckPos: r.deckPos };
    }
    expect(verifyHand(p).ok).toBe(true);
    expect(decodeSave(encodeSave(p)).player.rules).toBe(1);
  });
});

describe('open trades: offer → answer → confirm', () => {
  it('uses digit codes that carry the card and bind the answer to the offer', () => {
    const o = tradeCode('offer', 'KH');
    expect(o).toMatch(/^\d{3}$/);
    expect(parseTradeCode('offer', o)).toBe('KH');
    expect(parseTradeCode('offer', `${o.slice(0, 2)} ${o[2]}`)).toBe('KH');
    expect(parseTradeCode('offer', o.slice(0, 2) + ((+o[2] + 1) % 10))).toBe(null);
    const a = tradeCode('answer', '2C', 'KH');
    expect(a).toMatch(/^\d{4}$/);
    expect(parseTradeCode('answer', a, 'KH')).toBe('2C');
    // an answer meant for a different offer is refused (2 check digits: at most a rare clash)
    const clashes = fullDeck().filter((x) => x !== 'KH' && parseTradeCode('answer', a, x) === '2C').length;
    expect(clashes).toBeLessThanOrEqual(3);
    expect(confirmCode('KH', '2C')).toMatch(/^\d{4}$/);
    expect(confirmCode('KH', '2C')).not.toBe(confirmCode('2C', 'KH'));
  });
  it('recognises codes from older versions so the app can say "update"', () => {
    expect(isLegacyTradeCode('KS-7')).toBe(true);
    expect(isLegacyTradeCode('074')).toBe(false);
    expect(parseAnyScan(qrPayload('return', packParts('2C7', 'Mia')))).toMatchObject({ kind: 'return' });
    expect(parseAnyScan(qrPayload('answer', packParts('1234', 'Mia')))).toMatchObject({ kind: 'answer' });
    expect(parseAnyScan(qrPayload('confirm', packParts('1234', 'Mia')))).toMatchObject({ kind: 'confirm' });
  });
  it('Joker swaps one card for the next of your deck, once', () => {
    let p = newPlayer('Lou', '🦊');
    for (let i = 0; i < 5; i++) p = playStation(p, i, 0);
    p = { ...p, met: ['Max', 'Zoé', 'Noah'].map((n) => ({ n, a: '🙂', c: helloCode(n) })) };
    const q = jokerSwap(p, 2);
    expect(q.discarded).toEqual([p.slots[2]]);
    expect(q.slots[2]).not.toBe(p.slots[2]);
    expect(verifyHand(q).ok).toBe(true);
    expect(jokerSwap(q, 1)).toBe(null);
  });
});

describe('review fixes', () => {
  it('keeps the trade confirmation in the save code', () => {
    let p = newPlayer('Ana', '🦊');
    for (let i = 0; i < 2; i++) p = playStation(p, i, 0);
    p = { ...p, trade: { confirm: { partner: 'Ben', gave: 'KH', got: '2C', receipt: tradeReceipt('KH', '2C'), code: confirmCode('KH', '2C') } } };
    expect(decodeSave(encodeSave(p)).player.trade.confirm.code).toBe(confirmCode('KH', '2C'));
  });
  it('the Joker refuses a card that sits in an open offer or answer', () => {
    let p = newPlayer('Lou', '🦊');
    for (let i = 0; i < 3; i++) p = playStation(p, i, 0);
    p = { ...p, met: ['Max', 'Zoé', 'Noah'].map((n) => ({ n, a: '🙂', c: helloCode(n) })) };
    expect(jokerSwap({ ...p, trade: { offer: { card: p.slots[1], slot: 1 } } }, 1)).toBe(null);
    expect(jokerSwap({ ...p, trade: { pending: { card: p.slots[2], slot: 2, offered: 'AS', partner: 'Max' } } }, 2)).toBe(null);
    expect(jokerSwap({ ...p, trade: { offer: { card: p.slots[1], slot: 1 } } }, 0)).not.toBe(null);
  });
});

describe('strings table', () => {
  it('has no key defined twice (the second one would silently win)', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('./strings.js', import.meta.url), 'utf8');
    const keys = [...src.matchAll(/^ {2}([A-Za-z0-9_]+):/gm)].map((m) => m[1]);
    const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
    expect(dupes).toEqual([]);
  });
});

describe('card clashes in trades', () => {
  it('packs the offerer\'s other cards as card numbers', () => {
    expect(handToNumbers(['AS', null, 'KH'])).toMatch(/^\d{4}$/);
    expect(handFromNumbers(handToNumbers(['AS', 'KH', '2C']))).toEqual(['AS', 'KH', '2C']);
    expect(handFromNumbers('')).toEqual([]);
    expect(handFromNumbers(undefined)).toEqual([]);
  });
});

describe('compact hand code for the host QR', () => {
  /** A busy end-of-party hand: 5 cards, 5 burned, 2 trades, 3 hellos, a Joker. */
  const busyHand = () => {
    let p = newPlayer('Grand-maman Rose', '🦊');
    for (let i = 0; i < 5; i++) p = playStation(p, i, i % 2);
    const out = fullDeck().filter((c) => !p.slots.includes(c) && !p.burned.includes(c));
    p = {
      ...p,
      slots: [out[0], out[1], ...p.slots.slice(2)],
      given: [p.slots[0], p.slots[1]],
      trades: [
        { role: 'A', partner: 'Bobby Tremblay', gave: p.slots[0], got: out[0], receipt: tradeReceipt(p.slots[0], out[0]) },
        { role: 'B', partner: 'Tante Lise', gave: p.slots[1], got: out[1], receipt: tradeReceipt(out[1], p.slots[1]) },
      ],
      met: ['Max', 'Zoé', 'Noah'].map((n) => ({ n, a: '🐼', c: helloCode(n) })),
    };
    return jokerSwap(p, 4);
  };
  it('base45 round-trips any bytes', () => {
    for (const bytes of [[], [0], [255], [0, 0], [255, 255], [1, 2, 3, 250, 251, 7, 9]]) {
      expect([...base45Decode(base45Encode(Uint8Array.from(bytes)))]).toEqual(bytes);
    }
    expect(base45Decode('abc')).toBe(null);
  });
  it('carries everything the host check verifies, in about a third of the save code', () => {
    const p = busyHand();
    const code = encodeHandCode(p);
    expect(code).toMatch(/^PH1\.[0-9A-Z $%*+\-./:]+$/);
    expect(code.length).toBeLessThan(encodeSave(p).length / 2);
    const back = decodeHandCode(code).player;
    expect(back.name).toBe('Grand-maman Rose');
    expect(back.avatar).toBe('🦊');
    expect(back.slots).toEqual(p.slots);
    expect(back.burned).toEqual(p.burned);
    expect(back.discarded).toEqual(p.discarded);
    expect(back.trades.map((x) => x.receipt)).toEqual(p.trades.map((x) => x.receipt));
    expect(verifyHand(back)).toEqual(verifyHand(p));
    expect(verifyHand(back).ok).toBe(true);
    // a changed character is rejected
    const bad = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    expect(decodeHandCode(bad)).toBe(null);
    // the host still accepts full save codes too
    expect(decodeAnyHand(encodeSave(p)).player.name).toBe('Grand-maman Rose');
    expect(readQr('hand', qrPayload('hand', code))).toBe(code);
  });
  it('makes a QR that decodes even at 3 pixels per dot', () => {
    const text = qrPayload('hand', encodeHandCode(busyHand()));
    const qr = qrcode(0, 'M');
    qr.addData(text, 'Alphanumeric');
    qr.make();
    const n = qr.getModuleCount();
    expect(n).toBeLessThanOrEqual(53); // the old save-code QR was 89 dots across
    const px = 3;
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
    expect(hit && hit.data).toBe(text);
    expect(verifyHand(decodeAnyHand(readQr('hand', hit.data)).player).ok).toBe(true);
  });
});

describe('secret words of older versions', () => {
  it('upgrades the old default words, keeps custom ones', async () => {
    const { upgradeWords } = await import('./game.js');
    expect(upgradeWords(['SNACKS', 'PHOTOS', 'COUCH'])).toEqual(['VIN', 'ETABLI', 'ROYAL']);
    expect(upgradeWords(['PIZZA', 'PHOTOS', 'COUCH'])).toEqual(['PIZZA', 'PHOTOS', 'COUCH']);
  });
});

describe('circular house hunt', () => {
  it('starts players at different house stations and goes round the circle, then the dealers', async () => {
    const { houseStart, nextStationIndex } = await import('./game.js');
    const starts = new Set(Array.from({ length: 30 }, (_, k) => houseStart({ id: 'p' + k })));
    expect(starts).toEqual(new Set([0, 1, 2]));
    const p = { id: 'p1', slots: [null, null, null, null, null] };
    const s = houseStart(p);
    expect(nextStationIndex(p)).toBe(s);
    p.slots[s] = 'AS';
    expect(nextStationIndex(p)).toBe((s + 1) % 3);
    p.slots[(s + 1) % 3] = 'KS';
    expect(nextStationIndex(p)).toBe((s + 2) % 3);
    p.slots[(s + 2) % 3] = 'QS';
    expect(nextStationIndex(p)).toBe(3);
    p.slots[3] = 'JS';
    p.slots[4] = 'TS';
    expect(nextStationIndex(p)).toBe(-1);
  });
});
