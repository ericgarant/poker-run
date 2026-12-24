/* Pure game logic for Poker Run: decks, hand evaluation, codes, saves and the host check.
 * No React and no browser APIs here, so the unit tests can import it directly. */

/* Default station names and clues. Host customisations are shown exactly as typed. */
const DEFAULT_NAMES = ['Cave à vin', 'Établi', 'Chambre des maîtres', 'Croupier secret 1', 'Croupier secret 2'];
const DEFAULT_PROMPTS = [
  'Descends là où la lumière se fait rare et où le temps fait son œuvre. C’est ici que dorment les grands crus, allongés dans le silence et la fraîcheur.',
  'J’encaisse les coups de marteau sans jamais me plaindre, et je garde précieusement vis, clous et tournevis. C’est sur ou sous mon plateau que se cache la suite.',
  'Je porte un titre royal, mais je n’ai ni couronne ni château. C’est entre les oreillers douillets et les couvertures bien bordées que se cache ta prochaine piste.',
  'Trouvez le croupier secret et racontez-lui votre meilleure blague pour obtenir son NIP 🤡',
  'Trouvez le croupier secret nº 2 et faites-lui un compliment (ou un high five !) pour obtenir son NIP ✋',
];
/* Defaults of older versions, so a host config saved back then still shows the current clues. */
const OLD_FRENCH_PROMPTS = [
  'Où se cachent les trésors croustillants ? Regardez près du bol de collations !',
  'Cherchez là où les souvenirs de famille sont accrochés au mur.',
  'Jetez un œil là où tout le monde fait la sieste le dimanche.',
];
const LEGACY_PROMPTS = [
  'Where do the crunchy treasures hide? Check the snack bowl!',
  'Look where the family memories hang on the wall.',
  'Peek where everyone naps on a lazy Sunday.',
  'Find the Secret Dealer and tell them your best joke for the PIN 🤡',
  'Find Secret Dealer #2 and give them a compliment (or a high-five!) for the PIN ✋',
];
/** French typography: narrow no-break space before ? ! : ; » and after «. */
export function frTypo(s) {
  return String(s).replace(/ (?=[?!:;»])/g, '\u202F').replace(/« /g, '«\u202F');
}
export function stationName(i) {
  return DEFAULT_NAMES[i];
}
/** Undo display-only typography (narrow no-break spaces) so stored text compares cleanly. */
export function plainText(t) {
  return String(t).replace(/\u202F/g, ' ');
}
export function isDefaultPrompt(cfg, i) {
  const p = plainText(cfg.prompts[i]);
  return p === DEFAULT_PROMPTS[i] || p === LEGACY_PROMPTS[i] || p === OLD_FRENCH_PROMPTS[i];
}
/** A station clue: the default one, unless the host wrote their own. */
export function stationPrompt(cfg, i) {
  return frTypo(isDefaultPrompt(cfg, i) ? DEFAULT_PROMPTS[i] : cfg.prompts[i]);
}

/* =====================================================================
 * 1. PURE GAME LOGIC (exported for unit tests)
 * ===================================================================== */

export const SUITS = ['S', 'H', 'D', 'C'];
const RANK_CHARS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_FROM_CHAR = Object.fromEntries(RANK_CHARS.map((c, i) => [c, i + 2]));
const RANK_WORD = { 14: 'as', 13: 'roi', 12: 'dame', 11: 'valet' };
const RANK_PLURAL = { 14: 'as', 13: 'rois', 12: 'dames', 11: 'valets' };
const SUIT_NAME = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
/* Letters printed on French cards: R(oi), D(ame), V(alet), A(s). */
const FACE_LETTER = { 14: 'A', 13: 'R', 12: 'D', 11: 'V', 10: '10' };

export const DEFAULT_SALT = 'FAMILY-POKER-2026';

export const DEFAULT_CONFIG = {
  words: ['VIN', 'ETABLI', 'ROYAL'],
  pins: ['1955', '2026'],
  names: DEFAULT_NAMES,
  prompts: DEFAULT_PROMPTS,
  salt: DEFAULT_SALT,
  baseUrl: '',
  tradeLimit: 2, // trades per player, each with a different partner
};

/* Secret words of older versions: a config still carrying all three gets the current ones. */
const OLD_WORDS = ['SNACKS', 'PHOTOS', 'COUCH'];
export function upgradeWords(w) {
  return Array.isArray(w) && w.length === 3 && w.every((x, i) => String(x).toUpperCase() === OLD_WORDS[i]) ? [...DEFAULT_CONFIG.words] : w;
}

/** The house station a player starts the hunt at (0–2), spread across players so they don't all crowd the same spot.
 * Fixed per player, so it never moves between visits. */
export function houseStart(player) {
  return cyrb128('start:' + (player.id || player.name || ''))[0] % 3;
}
/** The next station to look for: the house stations in a circle from the player's start, then the two dealers. -1 when done. */
export function nextStationIndex(player) {
  const s = houseStart(player);
  const order = [s, (s + 1) % 3, (s + 2) % 3, 3, 4];
  const i = order.find((k) => !player.slots[k]);
  return i === undefined ? -1 : i;
}

export function cyrb128(str) {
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

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeName(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function fullDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANK_CHARS) d.push(r + s);
  return d;
}

/** Deterministic, fair Fisher–Yates shuffle seeded by player name + salt. */
export function shuffledDeck(name, salt = DEFAULT_SALT) {
  const rand = mulberry32(cyrb128(normalizeName(name) + '|' + salt)[0]);
  const deck = fullDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Host PIN: 1000 + the day of the year on the phone's date (Dec. 21, 2026 → day 355 → 1355). */
export function hostPin(date = new Date()) {
  const day = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(date.getFullYear(), 0, 1)) / 86400000) + 1;
  return String(1000 + day);
}

/** A short fingerprint of the code de brassage. A hand carries it, so the host can tell a hand
 * dealt for another game (an older code) from a hand with wrong cards. */
export function gameTag(salt = DEFAULT_SALT) {
  return cyrb128('GAME|' + salt)[1] & 0xffff;
}

/** Rules of this version of the game: 2 = each station deals two cards and the player keeps one.
 * Saved hands carry it, so the host's phone can tell when someone plays an older copy. */
export const RULES_VERSION = 2;

/** Draw the next card from the player's own deck that they don't hold, never gave away and didn't burn. */
export function drawNext(player, salt = DEFAULT_SALT) {
  const deck = shuffledDeck(player.name, salt);
  let pos = player.deckPos || 0;
  const pending = player.deal && Array.isArray(player.deal.cards) ? player.deal.cards : [];
  const held = new Set([...(player.slots || []).filter(Boolean), ...(player.given || []), ...(player.discarded || []), ...(player.burned || []), ...pending]);
  while (pos < deck.length) {
    const c = deck[pos++];
    if (!held.has(c)) return { card: c, deckPos: pos };
  }
  return { card: null, deckPos: pos };
}

/**
 * A station deals the next two cards of the player's own deck. At a house station both come face down;
 * at a Secret Dealer the first is shown and the second stays hidden until the player chooses.
 */
export function dealTwo(player, salt = DEFAULT_SALT) {
  const a = drawNext(player, salt);
  if (!a.card) return { cards: [], deckPos: a.deckPos };
  const b = drawNext({ ...player, deckPos: a.deckPos, burned: [...(player.burned || []), a.card] }, salt);
  return { cards: b.card ? [a.card, b.card] : [a.card], deckPos: b.deckPos };
}

/** Keep one of the two dealt cards for station `deal.station`; the other is burned. */
export function keepFromDeal(player, pick) {
  const d = player.deal;
  if (!d || !d.cards || !d.cards[pick]) return player;
  const kept = d.cards[pick];
  const other = d.cards.filter((_, i) => i !== pick);
  return {
    ...player,
    slots: player.slots.map((c, i) => (i === d.station ? kept : c)),
    burned: [...(player.burned || []), ...other],
    deal: null,
  };
}

export function parseCard(id) {
  return { r: RANK_FROM_CHAR[id[0]], s: id[1] };
}
/** The rank as printed on a French card face: A, R, D, V, 10…2. */
export function rankLabel(r) {
  return FACE_LETTER[r] || String(r);
}
function rankWord(r) {
  return RANK_WORD[r] || String(r);
}
function rankPlural(r) {
  return RANK_PLURAL[r] || String(r);
}
/** "de rois" / "d’as" / "de 8". */
function deRank(r) {
  const p = rankPlural(r);
  return /^[aeiou]/i.test(p) ? `d’${p}` : `de ${p}`;
}
/** "à l’as" / "au roi" / "au 10". */
function auRank(r) {
  const w = rankWord(r);
  return /^[aeiou]/i.test(w) ? `à l’${w}` : `au ${w}`;
}
/** "Dame de cœur". */
export function cardName(id) {
  const { r, s } = parseCard(id);
  const n = `${rankWord(r)} de ${SUIT_NAME[s]}`;
  return n.charAt(0).toUpperCase() + n.slice(1);
}
/** "la dame de cœur", "l’as de pique", "le 9 de trèfle". */
export function cardWithArticle(id) {
  const { r } = parseCard(id);
  const n = cardName(id).toLowerCase();
  return r === 14 ? `l’${n}` : r === 12 ? `la ${n}` : `le ${n}`;
}
/** Short label for a card in running text: "R♥", "10♠". */
export function cardShort(id) {
  const { r, s } = parseCard(id);
  return rankLabel(r) + { S: '♠', H: '♥', D: '♦', C: '♣' }[s];
}

export const CATEGORY_NAMES = ['Carte haute', 'Paire', 'Double paire', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush', 'Quinte flush royale'];
export function categoryName(cat) {
  return CATEGORY_NAMES[cat];
}

/** Localised names for made hands and draws (also used for 1–4 card hands). */
function madeTitle(kind, a, b) {
  switch (kind) {
    case 'royal':
      return 'Quinte flush royale';
    case 'sflush':
      return `Quinte flush ${auRank(a)}`;
    case 'quads':
      return `Carré ${deRank(a)}`;
    case 'full':
      return `Full aux ${rankPlural(a)} par les ${rankPlural(b)}`;
    case 'flush':
      return `Couleur ${auRank(a)}`;
    case 'straight':
      return `Quinte ${auRank(a)}`;
    case 'trips':
      return `Brelan ${deRank(a)}`;
    case 'twopair':
      return `Double paire, ${rankPlural(a)} et ${rankPlural(b)}`;
    case 'pair':
      return `Paire ${deRank(a)}`;
    case 'high':
      return `Carte haute\u202F: ${rankWord(a)}`;
    case 'none':
      return 'Aucune carte';
    case 'flush4':
      return 'Presque une couleur (4 cartes)';
    case 'oesd':
      return 'Presque une quinte (2 façons)';
    case 'sdraw':
      return 'Presque une quinte';
    case 'flush3':
      return '3 cartes de même couleur';
    default:
      return '';
  }
}

function groupRanks(ranks) {
  const counts = {};
  for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
  return Object.entries(counts)
    .map(([r, n]) => ({ r: +r, n }))
    .sort((a, b) => b.n - a.n || b.r - a.r);
}

function straightHigh(ranks) {
  const u = [...new Set(ranks)].sort((a, b) => b - a);
  if (u.length !== 5) return 0;
  if (u[0] - u[4] === 4) return u[0];
  if (u.join(',') === '14,5,4,3,2') return 5;
  return 0;
}

/** Category + tiebreak key from 5 ranks and a flush flag. */
export function evalRanks(ranks, isFlush) {
  const g = groupRanks(ranks);
  const sh = straightHigh(ranks);
  const desc = [...ranks].sort((a, b) => b - a);
  if (sh && isFlush) return { cat: 8, key: [8, sh] };
  if (g[0].n === 4) return { cat: 7, key: [7, g[0].r, g[1].r] };
  if (g[0].n === 3 && g[1].n === 2) return { cat: 6, key: [6, g[0].r, g[1].r] };
  if (isFlush) return { cat: 5, key: [5, ...desc] };
  if (sh) return { cat: 4, key: [4, sh] };
  if (g[0].n === 3) return { cat: 3, key: [3, g[0].r, g[1].r, g[2].r] };
  if (g[0].n === 2 && g[1].n === 2) return { cat: 2, key: [2, g[0].r, g[1].r, g[2].r] };
  if (g[0].n === 2) return { cat: 1, key: [1, g[0].r, g[1].r, g[2].r, g[3].r] };
  return { cat: 0, key: [0, ...desc] };
}

function keyNum(key) {
  const k = [...key];
  while (k.length < 6) k.push(0);
  return k.reduce((n, x) => n * 15 + x, 0);
}

/** Every distinct 5-card hand class, ordered weakest → strongest (7,462 classes). */
const CLASS_INDEX = (() => {
  const keys = new Set();
  for (let a = 2; a <= 14; a++)
    for (let b = a; b <= 14; b++)
      for (let c = b; c <= 14; c++)
        for (let d = c; d <= 14; d++)
          for (let e = d; e <= 14; e++) {
            if (a === e) continue; // five of a kind is impossible
            const ranks = [a, b, c, d, e];
            keys.add(keyNum(evalRanks(ranks, false).key));
            if (a < b && b < c && c < d && d < e) keys.add(keyNum(evalRanks(ranks, true).key));
          }
  const sorted = [...keys].sort((x, y) => x - y);
  return { map: new Map(sorted.map((k, i) => [k, i])), count: sorted.length };
})();
export const HAND_CLASS_COUNT = CLASS_INDEX.count;

const CAT_KIND = ['high', 'pair', 'twopair', 'trips', 'straight', 'flush', 'full', 'quads', 'sflush', 'royal'];
function titleFor(cat, key) {
  return madeTitle(CAT_KIND[cat], key[1], key[2]);
}

/** Official evaluation of a complete 5-card hand. Score 0–9999, unique per hand class. */
export function evaluate5(ids) {
  const cards = ids.map(parseCard);
  const isFlush = cards.every((c) => c.s === cards[0].s);
  const { cat, key } = evalRanks(cards.map((c) => c.r), isFlush);
  const idx = CLASS_INDEX.map.get(keyNum(key));
  const score = Math.floor((idx * 9999) / (CLASS_INDEX.count - 1));
  const displayCat = cat === 8 && key[1] === 14 ? 9 : cat;
  return { cat: displayCat, title: titleFor(displayCat, key), score, category: categoryName(displayCat) };
}

/** Live label for 0–5 cards, e.g. "Pair of Queens" or "4-Card Flush Draw". */
export function describeHand(ids) {
  const cards = ids.filter(Boolean);
  const T = (kind, a, b) => madeTitle(kind, a, b);
  if (cards.length === 0) return { title: T('none'), cat: -1, made: false };
  if (cards.length === 5) {
    const e = evaluate5(cards);
    return { title: e.title, cat: e.cat, made: e.cat >= 1, score: e.score };
  }
  const parsed = cards.map(parseCard);
  const ranks = parsed.map((c) => c.r);
  const g = groupRanks(ranks);
  if (g[0].n === 4) return { title: T('quads', g[0].r), cat: 7, made: true };
  if (g[0].n === 3) return { title: T('trips', g[0].r), cat: 3, made: true };
  if (g[0].n === 2 && g[1] && g[1].n === 2)
    return { title: T('twopair', g[0].r, g[1].r), cat: 2, made: true };
  if (g[0].n === 2) return { title: T('pair', g[0].r), cat: 1, made: true };
  const sameSuit = parsed.every((c) => c.s === parsed[0].s);
  if (cards.length === 4 && sameSuit) return { title: T('flush4'), cat: 0, made: false };
  if (cards.length === 4) {
    const u = [...ranks].sort((a, b) => b - a);
    const span = u[0] - u[3];
    if (span === 3 && u[0] < 14 && u[3] > 2) return { title: T('oesd'), cat: 0, made: false };
    const low = u.map((r) => (r === 14 ? 1 : r)).sort((a, b) => b - a);
    if (span <= 4 || low[0] - low[3] <= 4) return { title: T('sdraw'), cat: 0, made: false };
  }
  if (cards.length === 3 && sameSuit) return { title: T('flush3'), cat: 0, made: false };
  return { title: T('high', Math.max(...ranks)), cat: 0, made: false };
}

/** Medal for a complete hand: bronze (high card, pair), silver (two pair, trips), gold (straight, flush, full house), diamond (quads and better). */
export function medalFor(cat) {
  return cat >= 7 ? 'diamond' : cat >= 4 ? 'gold' : cat >= 2 ? 'silver' : 'bronze';
}

/** Which cards make up the hand (for gold highlights). */
export function keyCards(ids) {
  const cards = ids.filter(Boolean);
  if (cards.length === 5) {
    const { cat } = evaluate5(cards);
    if ([4, 5, 6, 8, 9].includes(cat)) return new Set(cards);
  }
  const g = groupRanks(cards.map((c) => parseCard(c).r)).filter((x) => x.n >= 2).map((x) => x.r);
  return new Set(cards.filter((c) => g.includes(parseCard(c).r)));
}

/* ---------- Trade codes: rank + suit + check digit ---------- */

function checkDigit(str) {
  return cyrb128(str)[1] % 10;
}
export function offerCode(card) {
  return card + checkDigit('OFFER|' + card);
}
export function returnCode(returnCard, offeredCard) {
  return returnCard + checkDigit('RETURN|' + returnCard + '|' + offeredCard);
}
export function formatCode(code) {
  return code ? `${code.slice(0, 2)}-${code.slice(2)}` : '';
}
/** Normalise what a player typed: case, dashes, spaces, "10" → T, suit symbols. */
export function normalizeCodeInput(input) {
  return String(input || '')
    .toUpperCase()
    .replace(/♠|♤/g, 'S')
    .replace(/♥|♡/g, 'H')
    .replace(/♦|♢/g, 'D')
    .replace(/♣|♧/g, 'C')
    .replace(/[\s\-_.·]/g, '')
    .replace(/^10/, 'T')
    .replace(/^0/, 'T');
}
function splitCode(input) {
  const s = normalizeCodeInput(input);
  if (!/^[2-9TJQKA][SHDC][0-9]$/.test(s)) return null;
  return { card: s.slice(0, 2), digit: +s[2] };
}
export function parseOfferCode(input) {
  const p = splitCode(input);
  if (!p || checkDigit('OFFER|' + p.card) !== p.digit) return null;
  return p.card;
}
export function parseReturnCode(input, offeredCard) {
  const p = splitCode(input);
  if (!p || checkDigit('RETURN|' + p.card + '|' + offeredCard) !== p.digit) return null;
  return p.card;
}

/* ---------- Open trades (rules 2): offer → answer → confirm ----------
 * 1. A offers card X: code = X's number (01–52) + a check digit.
 * 2. B sees X and answers with card Y: code bound to X. Nothing has moved yet.
 * 3. A sees Y and accepts (A's phone swaps) and shows a 4-digit confirmation; B enters it (B's phone swaps).
 * Codes are digits only, so they work the same on every phone. */

/** Version stamp added to trade and hello QR codes (older apps didn't send one). */
export const CODE_VERSION = 'v2';
const DECK_ORDER = fullDeck();
function cardNumber(card) {
  return String(DECK_ORDER.indexOf(card) + 1).padStart(2, '0');
}
/** Offer codes: card number + 1 check digit (3 digits). Answers: card number + 2 digits bound to the offer (4 digits). */
function tradeCheck(kind, card, bind) {
  const h = cyrb128(`${kind.toUpperCase()}|${card}|${bind}`)[1];
  return kind === 'answer' ? String(h % 100).padStart(2, '0') : String(h % 10);
}
export function tradeCode(kind, card, bind = '') {
  return cardNumber(card) + tradeCheck(kind, card, bind);
}
export function parseTradeCode(kind, input, bind = '') {
  const s = String(input || '').replace(/\D/g, '');
  if (s.length !== (kind === 'answer' ? 4 : 3)) return null;
  const card = DECK_ORDER[Number(s.slice(0, 2)) - 1];
  if (!card) return null;
  return tradeCheck(kind, card, bind) === s.slice(2) ? card : null;
}
/** The offerer's other cards travel in the offer QR as card numbers ("0715…"), so the partner's
 * phone can grey out cards the offerer already holds. */
export function handToNumbers(cards) {
  return cards.filter(Boolean).map(cardNumber).join('');
}
export function handFromNumbers(str) {
  return (String(str || '').match(/\d{2}/g) || []).map((n) => DECK_ORDER[Number(n) - 1]).filter(Boolean);
}
export function confirmCode(offered, answered) {
  return String(cyrb128(`CONFIRM|${offered}|${answered}`)[2] % 10000).padStart(4, '0');
}
/** A code from an older version of the app (card letters, e.g. "KS-7"). */
export function isLegacyTradeCode(input) {
  return /^[2-9TJQKA][SHDC][-\s]?\d$/i.test(String(input || '').trim());
}
/** "074" → "07 4", "0731" → "07 31": the card number, then the check. */
export function formatTradeCode(code) {
  return code && code.length >= 3 ? `${code.slice(0, 2)} ${code.slice(2)}` : code || '';
}

/* ---------- Base64url helpers (UTF-8 safe) ---------- */

function bytesToB64u(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64uToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ---------- Host config sharing (?g=) ---------- */

const XOR_KEY = 'POKER-RUN';
function xorBytes(bytes) {
  return bytes.map((b, i) => b ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
}
export function isCustomConfig(cfg) {
  return (
    cfg.words.join('|') !== DEFAULT_CONFIG.words.join('|') ||
    cfg.pins.join('|') !== DEFAULT_CONFIG.pins.join('|') ||
    cfg.salt !== DEFAULT_CONFIG.salt ||
    (cfg.tradeLimit || 2) !== DEFAULT_CONFIG.tradeLimit ||
    cfg.prompts[3] !== DEFAULT_CONFIG.prompts[3] ||
    cfg.prompts[4] !== DEFAULT_CONFIG.prompts[4]
  );
}
export function encodeConfig(cfg) {
  const o = { w: cfg.words, p: cfg.pins, s: cfg.salt };
  if ((cfg.tradeLimit || 2) !== 2) o.t = cfg.tradeLimit;
  if (cfg.prompts[3] !== DEFAULT_CONFIG.prompts[3] || cfg.prompts[4] !== DEFAULT_CONFIG.prompts[4])
    o.d = [cfg.prompts[3], cfg.prompts[4]];
  return bytesToB64u(xorBytes(new TextEncoder().encode(JSON.stringify(o))));
}
export function decodeConfig(str, base = DEFAULT_CONFIG) {
  try {
    const o = JSON.parse(new TextDecoder().decode(xorBytes(b64uToBytes(str))));
    if (!Array.isArray(o.w) || o.w.length !== 3 || !Array.isArray(o.p) || o.p.length !== 2) return null;
    if (!o.w.every((w) => typeof w === 'string' && w.trim())) return null;
    if (!o.p.every((p) => /^\d{4}$/.test(p))) return null;
    const prompts = [...base.prompts];
    if (Array.isArray(o.d) && o.d.length === 2) {
      prompts[3] = String(o.d[0]);
      prompts[4] = String(o.d[1]);
    }
    return { words: upgradeWords(o.w.map(String)), pins: o.p.map(String), salt: String(o.s || DEFAULT_SALT), prompts, tradeLimit: [1, 2, 3].includes(o.t) ? o.t : 2 };
  } catch {
    return null;
  }
}

/* ---------- Station matching ---------- */

export function normalizeWord(s) {
  return String(s || '').trim().toUpperCase().replace(/\s+/g, '');
}
/** Returns station index 0–4, or -1 for no match. Each Secret Dealer has one PIN, the same for every player. */
export function matchStation(input, cfg) {
  const w = normalizeWord(input);
  if (!w) return -1;
  for (let i = 0; i < 3; i++) if (w === normalizeWord(cfg.words[i])) return i;
  if (/^\d{4}$/.test(w)) for (let j = 0; j < 2; j++) if (w === cfg.pins[j]) return 3 + j;
  return -1;
}

/** Turn a scanned QR payload into { code, g }: a game URL (?code=&g=) or a bare word/PIN. */
export function codeFromScan(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) {
    try {
      const u = new URL(t);
      const code = u.searchParams.get('code');
      const g = u.searchParams.get('g');
      if (code) return { code: normalizeWord(code), g: g || null };
      if (g) return { code: null, g };
    } catch {
      /* not a URL after all */
    }
    return null;
  }
  const w = normalizeWord(t);
  return /^[A-Z0-9]{2,16}$/.test(w) ? { code: w, g: null } : null;
}

/* ---------- Fair play: dealer codes, trade receipts, QR payloads, hand check ---------- */

/** Name as the dealer might type it: case, spaces and accents don't matter ("Pépère" = "pepere"). */
export function dealerName(name) {
  return normalizeName(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
/** Short code both trading phones show; the host matches them in pairs. */
export function tradeReceipt(offeredCard, returnedCard) {
  return cyrb128(`RECEIPT|${offeredCard}|${returnedCard}`)[0].toString(36).toUpperCase().padStart(4, '0').slice(-4);
}

const QR_PREFIX = {
  offer: 'POKERRUN-OFFER:',
  answer: 'POKERRUN-ANSWER:',
  confirm: 'POKERRUN-CONFIRM:',
  return: 'POKERRUN-RETURN:', // older versions only: recognised so we can say "update the app"
  hand: 'POKERRUN-HAND:',
  hello: 'POKERRUN-HELLO:',
};
export function qrPayload(kind, value) {
  return QR_PREFIX[kind] + value;
}
/** "code|name" pieces used in trade and hello QR codes. */
export function packParts(...parts) {
  return parts.map((x) => encodeURIComponent(String(x ?? ''))).join('|');
}
export function unpackParts(value) {
  return String(value || '')
    .split('|')
    .map((x) => {
      try {
        return decodeURIComponent(x);
      } catch {
        return x;
      }
    });
}
/** Read one of our QR payloads; returns the value or null. Also accepts a bare value for codes. */
export function readQr(kind, text) {
  const t = String(text || '').trim();
  if (t.startsWith(QR_PREFIX[kind])) return t.slice(QR_PREFIX[kind].length);
  if (kind === 'hand' && (/^PR1-/i.test(t) || /^PH1\./.test(t))) return t;
  if (kind === 'offer' && /^\d{2}[-\s]?\d$/.test(t)) return t;
  if (kind === 'answer' && /^\d{2}[-\s]?\d{2}$/.test(t)) return t;
  if (kind === 'confirm' && /^\d{4}$/.test(t)) return t;
  if ((kind === 'offer' || kind === 'return') && isLegacyTradeCode(t)) return t;
  return null;
}

/** Hello code a player shows at Meet & Greet; proves you actually met them (host can re-check it). */
export function helloCode(name, salt = DEFAULT_SALT) {
  return cyrb128(`HELLO|${dealerName(name)}|${salt}`)[2].toString(36).toUpperCase().padStart(4, '0').slice(-4);
}
export const HELLOS_FOR_JOKER = 3;

/** Bring older saved hands (single `trade` object) up to the multi-trade shape. */
export function normalizePlayer(p) {
  if (!p) return p;
  const out = { given: [], deckPos: 0, discarded: [], met: [], joker: null, burned: [], deal: null, rules: 1, ...p };
  const legacy = out.trade || {};
  if (!Array.isArray(out.trades) || (!out.trades.length && legacy.used && legacy.got)) {
    const t = legacy;
    out.trades = t.used && t.got ? [{ role: t.role || 'A', partner: t.partner || '', gave: t.gave, got: t.got, receipt: t.receipt || tradeReceipt(t.role === 'B' ? t.got : t.gave, t.role === 'B' ? t.gave : t.got) }] : [];
    out.trade = t.offer ? { offer: t.offer } : t.used && t.role === 'B' && t.returnCode && !t.bDone ? { pending: { returnCode: t.returnCode, receipt: t.receipt, gave: t.gave, got: t.got, slot: t.slot, partner: '' } } : {};
  }
  if (!out.trade || typeof out.trade !== 'object') out.trade = {};
  // An old-protocol "pending" (B had already swapped and only had to show a return code): nothing left to do.
  if (out.trade.pending && out.trade.pending.returnCode) out.trade = {};
  return out;
}

/**
 * Recompute a hand from the player's own shuffled deck. Every card the player ever held
 * (hand + traded away + discarded with the Joker) must come from their deck in draw order,
 * or from a trade. Also checks the number of trades, distinct partners and Meet & Greet codes.
 */
export function verifyHand(p0, salt = DEFAULT_SALT, tradeLimit = 2) {
  const p = normalizePlayer(p0);
  // Dealt for another game: its cards come from another shuffle, so checking them says nothing.
  const tag = p.salt ? gameTag(p.salt) : p.game;
  if (tag != null && tag !== gameTag(salt)) return { ok: false, problems: ['game'] };
  const problems = [];
  const deck = shuffledDeck(p.name, salt);
  const pos = Number(p.deckPos) || 0;
  if (pos < 0 || pos > 52) problems.push('deck');
  const early = new Set(deck.slice(0, pos));
  const slots = (p.slots || []).filter(Boolean);
  const pending = p.deal && Array.isArray(p.deal.cards) ? p.deal.cards : [];
  const holdings = [...slots, ...(p.given || []), ...(p.discarded || []), ...(p.burned || []), ...pending];
  const count = (arr) => arr.reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map());
  const held = count(holdings);
  const received = count(p.trades.map((t) => t.got));
  for (const [c, n] of held) if (n > (early.has(c) ? 1 : 0) + (received.get(c) || 0)) problems.push('cards');
  for (const c of early) if (!held.has(c)) problems.push('cards'); // a card drawn from the deck that vanished
  if (new Set(slots).size !== slots.length) problems.push('cards');
  if ((p.given || []).length !== p.trades.length) problems.push('cards');
  if (p.trades.length > tradeLimit) problems.push('trades');
  const partners = p.trades.map((t) => dealerName(t.partner || '')).filter(Boolean);
  if (new Set(partners).size !== partners.length) problems.push('partners');
  const met = p.met || [];
  const metNames = met.map((m) => dealerName(m.n));
  if (met.some((m) => m.c !== helloCode(m.n, salt)) || new Set(metNames).size !== metNames.length || metNames.includes(dealerName(p.name)))
    problems.push('met');
  if ((p.discarded || []).length > 1 || ((p.discarded || []).length && met.length < HELLOS_FOR_JOKER)) problems.push('joker');
  // Rules 2: every station burned exactly one card (so nobody can dig deeper into their deck).
  if ((p.rules || 1) >= 2 && (p.burned || []).length !== slots.length) problems.push('burn');
  if ((p.rules || 1) < 2 && (p.burned || []).length) problems.push('burn');
  return { ok: problems.length === 0, problems: [...new Set(problems)] };
}

/** Joker: throw away the card in `slot` and draw the next card of your own deck (once). */
export function jokerSwap(player, slot, salt = DEFAULT_SALT) {
  const card = player.slots[slot];
  if (!card || (player.discarded || []).length) return null;
  // A card in an open offer or answer can't be thrown away.
  const t = player.trade || {};
  if ((t.offer && t.offer.slot === slot) || (t.pending && t.pending.slot === slot)) return null;
  const tmp = { ...player, slots: player.slots.map((c, i) => (i === slot ? null : c)), discarded: [...(player.discarded || []), card] };
  const { card: fresh, deckPos } = drawNext(tmp, salt);
  if (!fresh) return null;
  return { ...player, slots: player.slots.map((c, i) => (i === slot ? fresh : c)), deckPos, discarded: [...(player.discarded || []), card], joker: { swapped: card, got: fresh } };
}

/* ---------- Compact hand code for the host's scanner ----------
 * The showdown QR only needs what the host check verifies. It is packed as bytes and written in
 * base45, which QR codes store in their dense alphanumeric mode: about a third of the old save code,
 * so the QR has far fewer, bigger dots. Format: "PH1." + base45(bytes + 2 checksum bytes). */

const B45 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
export function base45Encode(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 2) {
    if (i + 1 < bytes.length) {
      let x = bytes[i] * 256 + bytes[i + 1];
      const c = x % 45;
      x = (x - c) / 45;
      const d = x % 45;
      const e = (x - d) / 45;
      out += B45[c] + B45[d] + B45[e];
    } else {
      const x = bytes[i];
      out += B45[x % 45] + B45[Math.floor(x / 45)];
    }
  }
  return out;
}
export function base45Decode(str) {
  const v = [...String(str)].map((ch) => B45.indexOf(ch));
  if (v.some((n) => n < 0)) return null;
  const out = [];
  for (let i = 0; i < v.length; i += 3) {
    if (i + 2 < v.length) {
      const x = v[i] + v[i + 1] * 45 + v[i + 2] * 2025;
      if (x > 65535) return null;
      out.push(x >> 8, x & 255);
    } else if (i + 1 < v.length) {
      const x = v[i] + v[i + 1] * 45;
      if (x > 255) return null;
      out.push(x);
    } else return null;
  }
  return Uint8Array.from(out);
}

const NO_CARD = 255;
function cardByte(c) {
  const i = DECK_ORDER.indexOf(c);
  return i < 0 ? NO_CARD : i;
}
export function encodeHandCode(player) {
  const p = normalizePlayer(player);
  const b = [];
  const te = new TextEncoder();
  const str = (s) => {
    const u = te.encode(String(s || '')).slice(0, 255);
    b.push(u.length, ...u);
  };
  const cards = (arr) => {
    b.push(arr.length, ...arr.map(cardByte));
  };
  const tag = p.salt ? gameTag(p.salt) : p.game;
  // Version 3: a flags byte, then the game tag (bit 1) and the player's random id (bit 2).
  // Version 2 carried only the tag; a hand with neither keeps version 1.
  const id = Number.isInteger(p.id) ? p.id & 0xffff : null;
  if (id != null) {
    b.push(3, (tag != null ? 1 : 0) | 2);
    if (tag != null) b.push((tag >>> 8) & 255, tag & 255);
    b.push((id >>> 8) & 255, id & 255);
  } else if (tag != null) b.push(2, (tag >>> 8) & 255, tag & 255);
  else b.push(1);
  b.push(p.rules || 1, Math.min(255, p.joinNo || 1), Math.min(255, Number(p.deckPos) || 0));
  str(p.name);
  str(p.avatar);
  b.push(...p.slots.map((c) => (c ? cardByte(c) : NO_CARD)));
  cards(p.given || []);
  cards(p.discarded || []);
  cards(p.burned || []);
  const trades = p.trades || [];
  b.push(trades.length);
  for (const t of trades) {
    b.push(t.role === 'B' ? 1 : 0, cardByte(t.gave), cardByte(t.got));
    str(t.partner);
  }
  const met = p.met || [];
  b.push(met.length);
  for (const m of met) {
    str(m.n);
    str(m.c);
  }
  const d = p.deal && Array.isArray(p.deal.cards) ? p.deal : null;
  b.push(d ? d.station : NO_CARD);
  cards(d ? d.cards : []);
  const h = cyrb128('HAND|' + b.join(','))[0];
  b.push((h >>> 8) & 255, h & 255);
  return 'PH1.' + base45Encode(Uint8Array.from(b));
}
export function decodeHandCode(code) {
  const m = String(code || '').trim().match(/^PH1\.([0-9A-Z $%*+\-./:]+)$/);
  if (!m) return null;
  const all = base45Decode(m[1]);
  if (!all || all.length < 12) return null;
  const b = [...all.slice(0, -2)];
  const h = cyrb128('HAND|' + b.join(','))[0];
  if (all[all.length - 2] !== ((h >>> 8) & 255) || all[all.length - 1] !== (h & 255)) return null;
  try {
    let i = 0;
    const td = new TextDecoder();
    const byte = () => {
      if (i >= b.length) throw new Error('short');
      return b[i++];
    };
    const str = () => {
      const n = byte();
      if (i + n > b.length) throw new Error('short');
      const s = td.decode(Uint8Array.from(b.slice(i, i + n)));
      i += n;
      return s;
    };
    const card = () => {
      const x = byte();
      if (x === NO_CARD) return null;
      if (!DECK_ORDER[x]) throw new Error('card');
      return DECK_ORDER[x];
    };
    const cards = () => Array.from({ length: byte() }, card).filter(Boolean);
    const version = byte();
    if (version < 1 || version > 3) return null;
    const flags = version === 3 ? byte() : version === 2 ? 1 : 0;
    const game = flags & 1 ? byte() * 256 + byte() : undefined;
    const id = flags & 2 ? byte() * 256 + byte() : undefined;
    const rules = byte();
    const joinNo = byte();
    const deckPos = byte();
    const name = str();
    const avatar = str() || '🙂';
    const slots = Array.from({ length: 5 }, card);
    const given = cards();
    const discarded = cards();
    const burned = cards();
    const trades = Array.from({ length: byte() }, () => {
      const role = byte() === 1 ? 'B' : 'A';
      const gave = card();
      const got = card();
      const partner = str();
      return { role, partner, gave, got, receipt: role === 'A' ? tradeReceipt(gave, got) : tradeReceipt(got, gave) };
    });
    const met = Array.from({ length: byte() }, () => ({ n: str(), a: '🙂', c: str() }));
    const station = byte();
    const dealCards = cards();
    if (!name) return null;
    const player = normalizePlayer({
      name,
      avatar,
      slots,
      deckPos,
      given,
      discarded,
      burned,
      trades,
      met,
      rules,
      joinNo,
      ...(game !== undefined ? { game } : {}),
      ...(id !== undefined ? { id } : {}),
      trade: {},
      deal: station !== NO_CARD && dealCards.length ? { station, cards: dealCards } : null,
      showdownSeen: slots.every(Boolean),
    });
    return { player, config: null };
  } catch {
    return null;
  }
}
/** The host check reads the compact showdown code or a full save code (PR1-…). */
export function decodeAnyHand(code) {
  const s = String(code || '').trim();
  return /^PH1\./.test(s) ? decodeHandCode(s) : decodeSave(s);
}

/* ---------- Backup / restore save string ---------- */

function chk(str) {
  return (cyrb128('SAVE|' + str)[2] % 1296).toString(36).toUpperCase().padStart(2, '0');
}
/** A random id for one player on one phone, so the host can tell two players with the same name apart. */
export function newPlayerId() {
  return 1 + Math.floor(Math.random() * 0xfffe);
}

export function newPlayer(name, avatar, salt) {
  return {
    id: newPlayerId(),
    ...(salt ? { salt } : {}),
    name: String(name).trim().slice(0, 24),
    avatar,
    slots: [null, null, null, null, null],
    deckPos: 0,
    given: [],
    trade: {},
    trades: [],
    met: [],
    discarded: [],
    burned: [],
    deal: null,
    rules: RULES_VERSION,
    showdownSeen: false,
  };
}
function compactTrade(t) {
  if (!t) return {};
  if (t.offer) return { offer: t.offer };
  if (t.pending) return { pending: { ...t.pending, before: undefined } };
  if (t.confirm) return { confirm: t.confirm };
  return {};
}
export function encodeSave(player, cfg) {
  const o = {
    v: 1,
    n: player.name,
    a: player.avatar,
    s: player.slots.map((c) => c || '--').join(''),
    p: player.deckPos,
    g: (player.given || []).join(''),
    t: compactTrade(player.trade),
    x: player.trades || [],
  };
  if ((player.discarded || []).length) o.d = player.discarded.join('');
  o.r = player.rules || 1;
  if ((player.burned || []).length) o.b = player.burned.join('');
  if (player.deal && player.deal.cards) o.k = { s: player.deal.station, c: player.deal.cards.join('') };
  if ((player.met || []).length) o.m = player.met;
  if (player.joinNo > 1) o.j = player.joinNo;
  if (cfg && isCustomConfig(cfg)) o.c = encodeConfig(cfg);
  const body = bytesToB64u(new TextEncoder().encode(JSON.stringify(o)));
  return `PR1-${body}-${chk(body)}`;
}
export function decodeSave(str) {
  const m = String(str || '').replace(/\s+/g, '').match(/^PR1-([A-Za-z0-9_-]+)-([A-Z0-9]{2})$/i);
  if (!m || chk(m[1]) !== m[2].toUpperCase()) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(b64uToBytes(m[1])));
    if (o.v !== 1 || typeof o.n !== 'string' || typeof o.s !== 'string' || o.s.length !== 10) return null;
    const valid = new Set(fullDeck());
    const slots = [];
    for (let i = 0; i < 5; i++) {
      const c = o.s.slice(i * 2, i * 2 + 2);
      if (c === '--') slots.push(null);
      else if (valid.has(c)) slots.push(c);
      else return null;
    }
    const given = (o.g || '').match(/.{2}/g) || [];
    const player = {
      name: o.n,
      avatar: o.a || '🙂',
      slots,
      deckPos: Number(o.p) || 0,
      given: given.filter((c) => valid.has(c)),
      trade: o.t && typeof o.t === 'object' ? o.t : {},
      showdownSeen: slots.every(Boolean),
      joinNo: Number(o.j) || 1,
      discarded: ((o.d || '').match(/.{2}/g) || []).filter((c) => valid.has(c)),
      met: Array.isArray(o.m) ? o.m.filter((m) => m && typeof m.n === 'string') : [],
      rules: Number(o.r) || 1,
      burned: ((o.b || '').match(/.{2}/g) || []).filter((c) => valid.has(c)),
      deal:
        o.k && typeof o.k === 'object' && Number.isInteger(o.k.s) && o.k.s >= 0 && o.k.s < 5
          ? { station: o.k.s, cards: (String(o.k.c || '').match(/.{2}/g) || []).filter((c) => valid.has(c)) }
          : null,
    };
    if (Array.isArray(o.x)) player.trades = o.x.filter((t) => t && valid.has(t.got) && valid.has(t.gave));
    return { player: normalizePlayer(player), config: o.c ? decodeConfig(o.c) : null };
  } catch {
    return null;
  }
}
