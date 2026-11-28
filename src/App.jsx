import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  Copy,
  Download,
  HelpCircle,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  PartyPopper,
  Printer,
  RotateCcw,
  Save,
  ScanLine,
  Settings,
  Share,
  Share2,
  Sparkles,
  SquarePlus,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';

/* =====================================================================
 * 1. PURE GAME LOGIC (exported for unit tests)
 * ===================================================================== */

export const SUITS = ['S', 'H', 'D', 'C'];
const SUIT_NAMES = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
const RANK_CHARS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_FROM_CHAR = Object.fromEntries(RANK_CHARS.map((c, i) => [c, i + 2]));
const RANK_WORDS = { 14: 'Ace', 13: 'King', 12: 'Queen', 11: 'Jack' };

export const DEFAULT_SALT = 'FAMILY-POKER-2026';

export const DEFAULT_CONFIG = {
  words: ['SNACKS', 'PHOTOS', 'COUCH'],
  pins: ['1955', '2026'],
  names: ['Snack Station', 'Photo Wall', 'Couch Corner', 'Secret Dealer 1', 'Secret Dealer 2'],
  prompts: [
    'Where do the crunchy treasures hide? Check the snack bowl!',
    'Look where the family memories hang on the wall.',
    'Peek where everyone naps on a lazy Sunday.',
    'Find the Secret Dealer and tell them your best joke for the PIN 🤡',
    'Find Secret Dealer #2 and give them a compliment (or a high-five!) for the PIN ✋',
  ],
  salt: DEFAULT_SALT,
  baseUrl: '',
};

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

/** Draw the next card from the player's own deck that they don't hold and never gave away. */
export function drawNext(player, salt = DEFAULT_SALT) {
  const deck = shuffledDeck(player.name, salt);
  let pos = player.deckPos || 0;
  const held = new Set([...(player.slots || []).filter(Boolean), ...(player.given || [])]);
  while (pos < deck.length) {
    const c = deck[pos++];
    if (!held.has(c)) return { card: c, deckPos: pos };
  }
  return { card: null, deckPos: pos };
}

export function parseCard(id) {
  return { r: RANK_FROM_CHAR[id[0]], s: id[1] };
}
export function rankLabel(r) {
  return r === 10 ? '10' : RANK_CHARS[r - 2];
}
function rankWord(r) {
  return RANK_WORDS[r] || String(r);
}
function rankPlural(r) {
  return RANK_WORDS[r] ? RANK_WORDS[r] + 's' : `${r}s`;
}
export function cardName(id) {
  const { r, s } = parseCard(id);
  return `${rankWord(r)} of ${SUIT_NAMES[s]}`;
}

export const CATEGORY_NAMES = [
  'High Card',
  'One Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
  'Royal Flush',
];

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

function titleFor(cat, key) {
  switch (cat) {
    case 9:
      return 'Royal Flush';
    case 8:
      return `Straight Flush, ${rankWord(key[1])} high`;
    case 7:
      return `Four of a Kind, ${rankPlural(key[1])}`;
    case 6:
      return `Full House, ${rankPlural(key[1])} full of ${rankPlural(key[2])}`;
    case 5:
      return `Flush, ${rankWord(key[1])} high`;
    case 4:
      return `Straight, ${rankWord(key[1])} high`;
    case 3:
      return `Three of a Kind, ${rankPlural(key[1])}`;
    case 2:
      return `Two Pair, ${rankPlural(key[1])} and ${rankPlural(key[2])}`;
    case 1:
      return `Pair of ${rankPlural(key[1])}`;
    default:
      return `${rankWord(key[1])} High`;
  }
}

/** Official evaluation of a complete 5-card hand. Score 0–9999, unique per hand class. */
export function evaluate5(ids) {
  const cards = ids.map(parseCard);
  const isFlush = cards.every((c) => c.s === cards[0].s);
  const { cat, key } = evalRanks(cards.map((c) => c.r), isFlush);
  const idx = CLASS_INDEX.map.get(keyNum(key));
  const score = Math.floor((idx * 9999) / (CLASS_INDEX.count - 1));
  const displayCat = cat === 8 && key[1] === 14 ? 9 : cat;
  return { cat: displayCat, title: titleFor(displayCat, key), score, category: CATEGORY_NAMES[displayCat] };
}

/** Live label for 0–5 cards, e.g. "Pair of Queens" or "4-Card Flush Draw". */
export function describeHand(ids) {
  const cards = ids.filter(Boolean);
  if (cards.length === 0) return { title: 'No cards yet', cat: -1, made: false };
  if (cards.length === 5) {
    const e = evaluate5(cards);
    return { title: e.title, cat: e.cat, made: e.cat >= 1, score: e.score };
  }
  const parsed = cards.map(parseCard);
  const ranks = parsed.map((c) => c.r);
  const g = groupRanks(ranks);
  if (g[0].n === 4) return { title: `Four of a Kind, ${rankPlural(g[0].r)}`, cat: 7, made: true };
  if (g[0].n === 3) return { title: `Three of a Kind, ${rankPlural(g[0].r)}`, cat: 3, made: true };
  if (g[0].n === 2 && g[1] && g[1].n === 2)
    return { title: `Two Pair, ${rankPlural(g[0].r)} and ${rankPlural(g[1].r)}`, cat: 2, made: true };
  if (g[0].n === 2) return { title: `Pair of ${rankPlural(g[0].r)}`, cat: 1, made: true };
  const sameSuit = parsed.every((c) => c.s === parsed[0].s);
  if (cards.length === 4 && sameSuit) return { title: '4-Card Flush Draw', cat: 0, made: false };
  if (cards.length === 4) {
    const u = [...ranks].sort((a, b) => b - a);
    const span = u[0] - u[3];
    if (span === 3 && u[0] < 14 && u[3] > 2) return { title: 'Open-Ended Straight Draw', cat: 0, made: false };
    const low = u.map((r) => (r === 14 ? 1 : r)).sort((a, b) => b - a);
    if (span <= 4 || low[0] - low[3] <= 4) return { title: 'Straight Draw', cat: 0, made: false };
  }
  if (cards.length === 3 && sameSuit) return { title: '3-Card Flush Draw', cat: 0, made: false };
  return { title: `${rankWord(Math.max(...ranks))} High`, cat: 0, made: false };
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
    cfg.prompts[3] !== DEFAULT_CONFIG.prompts[3] ||
    cfg.prompts[4] !== DEFAULT_CONFIG.prompts[4]
  );
}
export function encodeConfig(cfg) {
  const o = { w: cfg.words, p: cfg.pins, s: cfg.salt };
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
    return { words: o.w.map(String), pins: o.p.map(String), salt: String(o.s || DEFAULT_SALT), prompts };
  } catch {
    return null;
  }
}

/* ---------- Station matching ---------- */

export function normalizeWord(s) {
  return String(s || '').trim().toUpperCase().replace(/\s+/g, '');
}
/** Returns station index 0–4, or -1. */
export function matchStation(input, cfg) {
  const w = normalizeWord(input);
  if (!w) return -1;
  for (let i = 0; i < 3; i++) if (w === normalizeWord(cfg.words[i])) return i;
  if (/^\d{4}$/.test(w)) {
    for (let j = 0; j < 2; j++) if (w === cfg.pins[j]) return 3 + j;
  }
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

/* ---------- Backup / restore save string ---------- */

function chk(str) {
  return (cyrb128('SAVE|' + str)[2] % 1296).toString(36).toUpperCase().padStart(2, '0');
}
export function newPlayer(name, avatar) {
  return {
    name: String(name).trim().slice(0, 24),
    avatar,
    slots: [null, null, null, null, null],
    deckPos: 0,
    given: [],
    trade: { used: false },
    showdownSeen: false,
  };
}
export function encodeSave(player, cfg) {
  const o = {
    v: 1,
    n: player.name,
    a: player.avatar,
    s: player.slots.map((c) => c || '--').join(''),
    p: player.deckPos,
    g: (player.given || []).join(''),
    t: player.trade,
  };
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
      trade: o.t && typeof o.t === 'object' ? o.t : { used: false },
      showdownSeen: slots.every(Boolean),
    };
    return { player, config: o.c ? decodeConfig(o.c) : null };
  } catch {
    return null;
  }
}

/* =====================================================================
 * 2. BROWSER HELPERS (storage, confetti bus, platform detection)
 * ===================================================================== */

const KEY_PLAYER = 'pokerrun.player.v1';
const KEY_CONFIG = 'pokerrun.config.v1';
const KEY_PENDING = 'pokerrun.pendingCode';
const KEY_BANNER = 'pokerrun.bannerHidden';

const store = (() => {
  let ok = false;
  const mem = {};
  try {
    const k = '__pr_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    ok = true;
  } catch {
    ok = false;
  }
  return {
    ok,
    get(k) {
      try {
        if (ok) return window.localStorage.getItem(k);
      } catch {
        /* fall through */
      }
      return k in mem ? mem[k] : null;
    },
    set(k, v) {
      mem[k] = v;
      try {
        if (ok) window.localStorage.setItem(k, v);
      } catch {
        /* storage full or blocked: memory copy still works */
      }
    },
    del(k) {
      delete mem[k];
      try {
        if (ok) window.localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    },
  };
})();

function sessionGet(k) {
  try {
    return window.sessionStorage.getItem(k);
  } catch {
    return null;
  }
}
function sessionSet(k, v) {
  try {
    window.sessionStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
}

function loadConfig() {
  try {
    const raw = store.get(KEY_CONFIG);
    if (raw) {
      const c = JSON.parse(raw);
      return {
        ...DEFAULT_CONFIG,
        ...c,
        names: DEFAULT_CONFIG.names,
        prompts: Array.isArray(c.prompts) && c.prompts.length === 5 ? c.prompts : DEFAULT_CONFIG.prompts,
      };
    }
  } catch {
    /* ignore corrupt config */
  }
  return { ...DEFAULT_CONFIG };
}
function loadPlayer() {
  try {
    const raw = store.get(KEY_PLAYER);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || !Array.isArray(p.slots) || p.slots.length !== 5) return null;
    return { given: [], trade: { used: false }, deckPos: 0, ...p };
  } catch {
    return null;
  }
}

function isInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|Twitter|MicroMessenger|; wv\)|GSA\/|LinkedInApp|Pinterest/i.test(ua);
}

export function isStandalone() {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch {
    return false;
  }
}
function isIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isIOSSafari() {
  const ua = navigator.userAgent || '';
  return isIOS() && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) && !isInAppBrowser();
}

/** Install state: Chrome/Android's deferred prompt (captured early in main.jsx) + installed flag. */
function useInstall() {
  const [evt, setEvt] = useState(() => (typeof window !== 'undefined' ? window.__pokerRunInstallPrompt || null : null));
  const [installed, setInstalled] = useState(isStandalone);
  useEffect(() => {
    const onBip = () => setEvt(window.__pokerRunInstallPrompt || null);
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener('pokerrun:installprompt', onBip);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('pokerrun:installprompt', onBip);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  const promptInstall = async () => {
    if (!evt) return false;
    try {
      evt.prompt();
      const choice = await evt.userChoice;
      window.__pokerRunInstallPrompt = null;
      setEvt(null);
      return choice && choice.outcome === 'accepted';
    } catch {
      return false;
    }
  };
  return { installed, canPrompt: !!evt, promptInstall };
}

const confettiListeners = new Set();
export function fireConfetti(power = 1) {
  confettiListeners.forEach((f) => f(power));
}
function buzz(ms = 40) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* unsupported (iOS) */
  }
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function defaultBaseUrl() {
  if (typeof window === 'undefined') return '';
  return window.location.origin + window.location.pathname;
}

/* =====================================================================
 * 3. VISUAL BUILDING BLOCKS
 * ===================================================================== */

const SUIT_PATHS = {
  H: 'M50 90C22 68 5 51 5 31 5 16 17 6 30 6c9 0 16 5 20 13 4-8 11-13 20-13 13 0 25 10 25 25 0 20-17 37-45 59z',
  D: 'M50 3 88 50 50 97 12 50z',
  S: 'M50 5C37 26 8 40 8 61c0 13 10 22 22 22 7 0 13-3 17-8-1 9-5 15-12 20h30c-7-5-11-11-12-20 4 5 10 8 17 8 12 0 22-9 22-22C92 40 63 26 50 5z',
};

export function SuitIcon({ suit, className = 'w-4 h-4' }) {
  const red = suit === 'H' || suit === 'D';
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <g fill={red ? '#c4202f' : '#1b1b1f'}>
        {suit === 'C' ? (
          <>
            <circle cx="50" cy="28" r="20" />
            <circle cx="27" cy="57" r="20" />
            <circle cx="73" cy="57" r="20" />
            <circle cx="50" cy="52" r="12" />
            <path d="M45 52c0 20-5 33-14 43h38c-9-10-14-23-14-43z" />
          </>
        ) : (
          <path d={SUIT_PATHS[suit]} />
        )}
      </g>
    </svg>
  );
}

const CARD_SIZES = {
  xs: { corner: 'text-[9px] leading-none', cs: 'w-[7px] h-[7px]', center: 'w-4 h-4', face: 'text-sm', pad: 'p-[3px]', round: 'rounded-[5px]' },
  sm: { corner: 'text-[11px] sm:text-sm leading-none', cs: 'w-2 h-2 sm:w-3 sm:h-3', center: 'w-6 h-6 sm:w-9 sm:h-9', face: 'text-xl sm:text-3xl', pad: 'p-1', round: 'rounded-lg' },
  md: { corner: 'text-base leading-none', cs: 'w-3 h-3', center: 'w-10 h-10', face: 'text-3xl', pad: 'p-1.5', round: 'rounded-xl' },
  lg: { corner: 'text-2xl leading-none', cs: 'w-5 h-5', center: 'w-16 h-16', face: 'text-6xl', pad: 'p-2.5', round: 'rounded-2xl' },
};

/** Ivory card face. Fills its parent; give the parent an aspect ratio. */
export function CardFace({ card, size = 'md', highlight = false }) {
  const { r, s } = parseCard(card);
  const z = CARD_SIZES[size];
  const red = s === 'H' || s === 'D';
  const isFace = r >= 11 && r <= 13;
  return (
    <div
      className={`ivory-card relative w-full h-full ${z.round} ${z.pad} select-none font-display ${
        highlight ? 'gold-ring' : 'shadow-[0_4px_14px_rgba(0,0,0,0.35)] ring-1 ring-black/10'
      }`}
      role="img"
      aria-label={cardName(card)}
    >
      <div className={`absolute top-[6%] left-[8%] flex flex-col items-center ${red ? 'text-suitred' : 'text-ink'}`}>
        <span className={`${z.corner} font-black tracking-tighter`}>{rankLabel(r)}</span>
        <SuitIcon suit={s} className={`${z.cs} mt-[2px]`} />
      </div>
      <div className={`absolute bottom-[6%] right-[8%] flex flex-col items-center rotate-180 ${red ? 'text-suitred' : 'text-ink'}`}>
        <span className={`${z.corner} font-black tracking-tighter`}>{rankLabel(r)}</span>
        <SuitIcon suit={s} className={`${z.cs} mt-[2px]`} />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {isFace ? (
          <div className={`flex flex-col items-center ${red ? 'text-suitred' : 'text-ink'}`}>
            <span className={`${z.face} font-black leading-none`}>{rankLabel(r)}</span>
            <SuitIcon suit={s} className={`${z.cs} mt-1 scale-150`} />
          </div>
        ) : (
          <SuitIcon suit={s} className={z.center} />
        )}
      </div>
      {isFace && <div className={`absolute inset-[14%] ${z.round} border border-gold-500/50 pointer-events-none`} />}
    </div>
  );
}

function CardBack({ station, size = 'md' }) {
  const big = size === 'md' || size === 'lg';
  return (
    <div className="card-back-pattern relative w-full h-full rounded-xl shadow-[0_4px_14px_rgba(0,0,0,0.4)] ring-2 ring-ivory-100/80 flex items-center justify-center select-none">
      <div className="absolute inset-[7%] rounded-lg border-2 border-gold-400/70" />
      <div className="relative flex flex-col items-center text-ivory-50 font-display">
        <Lock className={big ? 'w-5 h-5 mb-1 opacity-90' : 'w-3 h-3 opacity-90'} />
        {big && <span className="text-[11px] uppercase tracking-[0.2em] opacity-90">Station</span>}
        <span className={`${big ? 'text-3xl' : 'text-base'} font-black leading-none gold-text`}>{station}</span>
      </div>
    </div>
  );
}

/** A 3D flipping slot: back shows station number, front shows the card. */
function CardSlot({ station, card, revealed, highlight, size = 'md' }) {
  const flipped = !!card && revealed;
  return (
    <div className="card-scene aspect-[5/7] w-full" data-testid={`slot-${station}`} data-card={card || ''}>
      <div className={`card-inner ${flipped ? 'is-flipped' : ''}`}>
        <div className="card-face card-back">
          <CardBack station={station} size={size} />
        </div>
        <div className="card-face card-front">{card ? <CardFace card={card} size={size} highlight={highlight} /> : null}</div>
      </div>
    </div>
  );
}

function MiniHand({ cards, size = 'xs', width = 'w-9' }) {
  return (
    <div className="flex gap-1">
      {cards.map((c) => (
        <div key={c} className={`${width} aspect-[5/7]`}>
          <CardFace card={c} size={size} />
        </div>
      ))}
    </div>
  );
}

function QRCodeSVG({ text, className = 'w-32 h-32' }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < count; r++)
      for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { path: d, n: count + 8 };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className={className} shapeRendering="crispEdges" role="img" aria-label="QR code">
      <rect width={n} height={n} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

function ConfettiCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let parts = [];
    let raf = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const colors = ['#efc75e', '#f7dc8b', '#fffdf7', '#c4202f', '#1fa06f', '#d4a63a'];
    const tick = () => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      ctx.clearRect(0, 0, W, H);
      parts = parts.filter((p) => p.life > 0 && p.y < H + 40);
      for (const p of parts) {
        p.vy += 0.16;
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= 1;
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 30);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 2));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = parts.length ? requestAnimationFrame(tick) : 0;
    };
    const burst = (power) => {
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const n = Math.round((reduce ? 25 : 90) * power);
      const origins =
        power > 1.5
          ? [
              { x: 0, y: H * 0.85, ang: -Math.PI / 3 },
              { x: W, y: H * 0.85, ang: (-2 * Math.PI) / 3 },
              { x: W / 2, y: H * 0.35, ang: -Math.PI / 2 },
            ]
          : [{ x: W / 2, y: H * 0.38, ang: -Math.PI / 2 }];
      for (const o of origins)
        for (let i = 0; i < n / origins.length; i++) {
          const spread = power > 1.5 ? 0.6 : Math.PI;
          const a = o.ang + (Math.random() - 0.5) * spread;
          const sp = 4 + Math.random() * (power > 1.5 ? 11 : 7);
          parts.push({
            x: o.x,
            y: o.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            w: 6 + Math.random() * 6,
            h: 8 + Math.random() * 8,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.3,
            color: colors[(Math.random() * colors.length) | 0],
            life: 140 + Math.random() * 80,
          });
        }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    confettiListeners.add(burst);
    return () => {
      confettiListeners.delete(burst);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100]" style={{ width: '100vw', height: '100vh' }} />;
}

function Modal({ open, onClose, title, icon, children, testId }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={(e) => e.target === e.currentTarget && onClose && onClose()}
      data-testid={testId}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="modal-panel pop-in w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-felt-800 to-felt-900 border-t-2 sm:border-2 border-gold-500/70 shadow-2xl text-ivory-50 safe-bottom"
      >
        <div className="sticky top-0 z-10 flex items-center gap-2 px-4 pt-4 pb-3 bg-felt-800/95 backdrop-blur border-b border-white/10">
          {icon}
          <h2 className="flex-1 font-display text-xl font-black">{title}</h2>
          {onClose && (
            <button onClick={onClose} aria-label="Close" className="btn-press w-12 h-12 -mr-2 rounded-full flex items-center justify-center hover:bg-white/10">
              <X className="w-6 h-6" />
            </button>
          )}
        </div>
        <div className="px-4 pt-4 pb-4">{children}</div>
      </div>
    </div>
  );
}

function BigButton({ children, onClick, variant = 'gold', disabled, className = '', testId, type = 'button' }) {
  const styles = {
    gold: 'bg-gradient-to-b from-gold-300 via-gold-400 to-gold-600 text-felt-950 shadow-[0_6px_0_#7a5a17,0_10px_20px_rgba(0,0,0,0.35)] active:shadow-[0_2px_0_#7a5a17]',
    ivory: 'bg-ivory-50 text-felt-900 shadow-[0_5px_0_#c9bf9f,0_10px_18px_rgba(0,0,0,0.3)] active:shadow-[0_2px_0_#c9bf9f]',
    ghost: 'bg-white/10 text-ivory-50 border-2 border-white/25',
    red: 'bg-gradient-to-b from-red-500 to-red-700 text-white shadow-[0_5px_0_#6b1018]',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`btn-press relative w-full min-h-[58px] px-5 py-3 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 transition-all disabled:opacity-45 disabled:pointer-events-none ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

const inputCls =
  'w-full min-h-[56px] rounded-2xl bg-ivory-50 text-ink px-4 text-xl font-bold tracking-wider placeholder:text-ink/35 placeholder:font-normal placeholder:tracking-normal outline-none ring-2 ring-transparent focus:ring-gold-400';

function Toast({ toast }) {
  if (!toast) return null;
  const tone = toast.tone === 'bad' ? 'bg-red-700' : toast.tone === 'info' ? 'bg-felt-700' : 'bg-gradient-to-r from-gold-400 to-gold-500 text-felt-950';
  return (
    <div className="fixed left-0 right-0 z-[95] flex justify-center px-4 pointer-events-none" style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}>
      <div role="status" className={`pop-in max-w-md w-full rounded-2xl px-4 py-3 text-center font-bold text-lg shadow-2xl ${tone}`}>
        {toast.msg}
      </div>
    </div>
  );
}

/* =====================================================================
 * 4. SCREENS & MODALS
 * ===================================================================== */

const AVATARS = ['🦊', '🐼', '🐸', '🦄', '🐙', '🦁', '🐯', '🐨', '🐵', '🐧', '🦖', '🐢', '🐝', '🦋', '🌻', '🍕', '🚀', '⭐', '🎩', '👑'];

function Welcome({ onJoin, pendingCode, storageOk, inApp, install, onInstall, onRestore }) {
  const [name, setName] = useState('');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [avatar, setAvatar] = useState('🦊');
  const can = name.trim().length >= 1;
  return (
    <div className="safe-top safe-x pb-4">
      <div className="max-w-md mx-auto pt-6">
        <div className="text-center">
          <div className="flex justify-center gap-1 mb-3" aria-hidden="true">
            {['AS', 'KH', 'QD', 'JC', 'TS'].map((c, i) => (
              <div key={c} className="w-12 aspect-[5/7]" style={{ transform: `rotate(${(i - 2) * 8}deg) translateY(${Math.abs(i - 2) * 5}px)` }}>
                <CardFace card={c} size="xs" />
              </div>
            ))}
          </div>
          <p className="uppercase tracking-[0.3em] text-gold-300 text-sm font-bold">Family Party</p>
          <h1 className="font-display text-5xl font-black gold-text leading-tight">Poker Run</h1>
          <p className="mt-2 text-ivory-100/85 text-lg">Find 5 secret stations around the house, collect 5 cards, and build the best poker hand!</p>
        </div>

        {pendingCode && (
          <div className="mt-5 rounded-2xl bg-gold-400/15 border-2 border-gold-400/60 p-4 text-ivory-50">
            <p className="font-bold text-lg">Found code {String(pendingCode).toUpperCase()} 👍</p>
            <p className="mt-1 text-ivory-100/85">
              If you already joined in another browser, go back there and type <b>{String(pendingCode).toUpperCase()}</b> in the
              “Enter Station Code” box (or use <b>Scan Station QR</b> in the home-screen app). New here? Join below and we’ll
              unlock it for you.
            </p>
          </div>
        )}
        {(inApp || !storageOk) && <PlatformWarning inApp={inApp} storageOk={storageOk} />}

        <form
          className="mt-6 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (can) onJoin(name, avatar);
          }}
        >
          <label className="block">
            <span className="block text-lg font-bold mb-2">Your name</span>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              placeholder="e.g. Grandma Rose"
              autoComplete="given-name"
              enterKeyHint="done"
              data-testid="name-input"
            />
          </label>
          <div>
            <span className="block text-lg font-bold mb-2">Pick your avatar</span>
            <div className="grid grid-cols-5 gap-2">
              {AVATARS.map((a) => (
                <button
                  type="button"
                  key={a}
                  onClick={() => setAvatar(a)}
                  aria-label={`Avatar ${a}`}
                  aria-pressed={avatar === a}
                  className={`btn-press aspect-square rounded-2xl text-4xl flex items-center justify-center transition ${
                    avatar === a ? 'bg-gold-400/30 gold-ring scale-105' : 'bg-white/10 hover:bg-white/15'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          <BigButton type="submit" disabled={!can} testId="join-btn">
            <span className="text-2xl">{avatar}</span> Join Party
          </BigButton>
        </form>

        <button className="mt-4 w-full min-h-[48px] underline text-ivory-100/85 font-semibold" onClick={() => setRestoreOpen(true)} data-testid="welcome-restore">
          Already playing? Restore a saved hand
        </button>

        {!install.installed && (
          <button
            onClick={onInstall}
            className="btn-press mt-4 w-full min-h-[64px] rounded-2xl bg-white/5 border-2 border-gold-400/50 px-4 flex items-center gap-3 text-left"
            data-testid="welcome-install"
          >
            <Download className="w-6 h-6 text-gold-300 shrink-0" />
            <span className="flex-1">
              <span className="block font-bold text-lg leading-tight">Install the app</span>
              <span className="block text-sm text-ivory-100/75">Home-screen icon, full screen, works offline</span>
            </span>
          </button>
        )}

        <Modal open={restoreOpen} onClose={() => setRestoreOpen(false)} title="Restore a saved hand" icon={<RotateCcw className="w-6 h-6 text-gold-300" />} testId="welcome-restore-modal">
          <p className="mb-3 text-ivory-100/85">Copy your save code from ☰ → Backup Hand in your other browser, then paste it here.</p>
          <RestoreForm
            onRestore={(d) => {
              setRestoreOpen(false);
              onRestore(d);
            }}
          />
        </Modal>
      </div>
    </div>
  );
}

function PlatformWarning({ inApp, storageOk }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-2xl bg-red-800/80 border-2 border-red-300/60 p-4 text-white">
      <div className="flex gap-2 items-start">
        <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
        <div>
          {inApp ? (
            <p className="font-bold">You’re in an in-app browser. Open this page in Safari or Chrome (or type your codes there) so your cards are saved.</p>
          ) : null}
          {!storageOk ? <p className="font-bold">This browser can’t save. Tap Backup often, or open the game in Safari/Chrome.</p> : null}
          {inApp && (
            <button
              className="btn-press mt-2 min-h-[44px] px-4 rounded-xl bg-white text-red-800 font-bold inline-flex items-center gap-2"
              onClick={async () => setCopied(await copyText(defaultBaseUrl()))}
            >
              <Copy className="w-4 h-4" /> {copied ? 'Link copied!' : 'Copy game link'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Header({ player, hand, count, onRankings, onMenu }) {
  return (
    <header className="sticky top-0 z-30 safe-top safe-x pb-3 bg-gradient-to-b from-felt-950/95 to-felt-900/85 backdrop-blur border-b border-gold-500/30">
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 shrink-0 rounded-full bg-ivory-50/10 ring-2 ring-gold-400 flex items-center justify-center text-4xl" aria-hidden="true">
            {player.avatar}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display font-black text-xl truncate" data-testid="player-name">
              {player.name}
            </div>
            <div className="text-ivory-100/80 font-semibold" data-testid="card-count">
              {count} / 5 cards
            </div>
          </div>
          <button onClick={onRankings} className="btn-press min-h-[48px] px-3 rounded-full bg-white/10 border border-white/25 font-bold text-sm flex items-center gap-1 whitespace-nowrap" data-testid="rankings-btn">
            Hand Rankings <HelpCircle className="w-4 h-4" />
          </button>
          <button onClick={onMenu} aria-label="Settings menu" className="btn-press w-12 h-12 shrink-0 rounded-full bg-white/10 border border-white/25 flex items-center justify-center" data-testid="menu-btn">
            <Menu className="w-6 h-6" />
          </button>
        </div>
        <div
          className={`mt-3 rounded-full px-4 py-2 flex items-center gap-2 font-bold ${
            hand.made ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-felt-950 glow' : 'bg-gold-400/15 text-gold-300 border border-gold-400/50'
          }`}
        >
          <Trophy className="w-5 h-5 shrink-0" />
          <span className="text-sm uppercase tracking-wider opacity-80 shrink-0">Best hand</span>
          <span className="truncate text-lg" data-testid="best-hand">
            {hand.title}
          </span>
        </div>
      </div>
    </header>
  );
}

const RANKING_EXAMPLES = [
  { cat: 9, cards: ['AS', 'KS', 'QS', 'JS', 'TS'], tip: 'A, K, Q, J, 10, all the same suit. The best hand!' },
  { cat: 8, cards: ['9H', '8H', '7H', '6H', '5H'], tip: 'Five in a row, all the same suit.' },
  { cat: 7, cards: ['7C', '7D', '7H', '7S', 'KD'], tip: 'All four cards of one rank.' },
  { cat: 6, cards: ['JS', 'JH', 'JD', '4C', '4S'], tip: 'Three of a kind plus a pair.' },
  { cat: 5, cards: ['AD', 'JD', '8D', '6D', '2D'], tip: 'Any five cards of the same suit.' },
  { cat: 4, cards: ['TC', '9D', '8S', '7H', '6C'], tip: 'Five in a row, mixed suits.' },
  { cat: 3, cards: ['8S', '8H', '8D', 'KC', '3S'], tip: 'Three cards of the same rank.' },
  { cat: 2, cards: ['KH', 'KC', '7D', '7S', '2H'], tip: 'Two different pairs.' },
  { cat: 1, cards: ['QS', 'QD', '9C', '5H', '3D'], tip: 'Two cards of the same rank.' },
  { cat: 0, cards: ['AH', 'JC', '8D', '5S', '2C'], tip: 'Nothing matches. Your highest card counts.' },
];

function RankingsModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Hand Rankings" icon={<HelpCircle className="w-6 h-6 text-gold-300" />} testId="rankings-modal">
      <p className="text-ivory-100/85 mb-3">From best (top) to weakest (bottom). Higher beats lower.</p>
      <ol className="space-y-2">
        {RANKING_EXAMPLES.map((ex, i) => (
          <li key={ex.cat} className={`rounded-2xl p-3 flex items-center gap-3 ${i === 0 ? 'bg-gold-400/20 border border-gold-400/60' : 'bg-white/5 border border-white/10'}`}>
            <span className="w-7 text-center font-display font-black text-2xl text-gold-300 shrink-0">{10 - i}</span>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-lg leading-tight">{CATEGORY_NAMES[ex.cat]}</div>
              <div className="text-sm text-ivory-100/75 leading-snug">{ex.tip}</div>
              <div className="mt-2">
                <MiniHand cards={ex.cards} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

function UnlockModal({ open, onClose, player, config, onSubmit }) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [focusDealer, setFocusDealer] = useState(null);
  const inputRef = useRef(null);
  useEffect(() => {
    if (open) {
      setCode('');
      setMsg(null);
      setFocusDealer(null);
    }
  }, [open]);

  const submit = (e) => {
    e && e.preventDefault();
    const r = onSubmit(code);
    if (r.status === 'ok') {
      onClose();
    } else if (r.status === 'dup') {
      setMsg({ tone: 'info', text: `Already collected! ✓ You already have the Station ${r.station + 1} card.` });
    } else {
      setMsg({ tone: 'bad', text: 'Hmm, not quite. Check the spelling and try again!' });
      setShakeKey((k) => k + 1);
    }
  };
  const isPinMode = focusDealer !== null;

  return (
    <Modal open={open} onClose={onClose} title="Unlock a Station Card" icon={<KeyRound className="w-6 h-6 text-gold-300" />} testId="unlock-modal">
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block font-bold text-lg mb-2">{isPinMode ? `Dealer ${focusDealer - 2} PIN` : 'Enter Station Code'}</span>
          <div key={shakeKey} className={shakeKey ? 'shake' : ''}>
            {isPinMode ? (
              <input
                ref={inputRef}
                className={`${inputCls} text-center text-3xl tracking-[0.5em]`}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                placeholder="••••"
                enterKeyHint="go"
                data-testid="code-input"
                aria-label="Dealer PIN"
              />
            ) : (
              <input
                ref={inputRef}
                className={`${inputCls} text-center uppercase`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                placeholder="Secret word or PIN"
                data-testid="code-input"
                aria-label="Station code"
              />
            )}
          </div>
        </label>
        {msg && (
          <p role="alert" className={`rounded-xl px-3 py-2 font-bold ${msg.tone === 'bad' ? 'bg-red-700/80' : 'bg-gold-400/25 text-gold-300'}`} data-testid="unlock-msg">
            {msg.text}
          </p>
        )}
        <BigButton type="submit" disabled={!code.trim()} testId="unlock-submit">
          <Sparkles className="w-5 h-5" /> Unlock Card
        </BigButton>
      </form>

      <div className="mt-6">
        <div className="text-sm uppercase tracking-widest text-gold-300 font-bold mb-2">The 5 stations</div>
        <div className="grid grid-cols-1 gap-2">
          {config.names.map((nm, i) => {
            const got = !!player.slots[i];
            const dealer = i >= 3;
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setMsg(null);
                  setCode('');
                  setFocusDealer(dealer ? i : null);
                  setTimeout(() => inputRef.current && inputRef.current.focus(), 30);
                }}
                className={`btn-press text-left rounded-2xl p-3 min-h-[64px] flex items-center gap-3 border-2 ${
                  got ? 'border-gold-400/70 bg-gold-400/10' : focusDealer === i ? 'border-ivory-50 bg-white/10' : 'border-white/15 bg-white/5'
                }`}
                data-testid={`station-tile-${i + 1}`}
              >
                <div className="w-10 h-14 shrink-0">{got ? <CardFace card={player.slots[i]} size="xs" /> : <CardBack station={i + 1} size="xs" />}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-lg leading-tight">
                    {i + 1}. {nm}
                  </div>
                  <div className="text-sm text-ivory-100/75 leading-snug">
                    {got ? 'Collected ✓' : dealer ? config.prompts[i] : 'Find the printed clue card and type its secret word.'}
                  </div>
                </div>
                {got ? <Check className="w-6 h-6 text-gold-300 shrink-0" /> : dealer ? <KeyRound className="w-5 h-5 opacity-70 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
        {isPinMode && (
          <button type="button" className="mt-3 underline text-ivory-100/80 min-h-[44px]" onClick={() => setFocusDealer(null)}>
            Type a secret word instead
          </button>
        )}
      </div>
    </Modal>
  );
}

function CardPicker({ player, selected, onSelect, testPrefix = 'pick' }) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {player.slots.map((c, i) => (
        <button
          key={i}
          type="button"
          disabled={!c}
          onClick={() => onSelect(i)}
          className={`btn-press aspect-[5/7] rounded-lg transition ${selected === i ? '-translate-y-2' : ''} disabled:opacity-40`}
          aria-label={c ? `Choose ${cardName(c)}` : `Station ${i + 1} locked`}
          aria-pressed={selected === i}
          data-testid={`${testPrefix}-${i + 1}`}
        >
          {c ? <CardFace card={c} size="sm" highlight={selected === i} /> : <CardBack station={i + 1} size="sm" />}
        </button>
      ))}
    </div>
  );
}

function BigCode({ code, label, testId }) {
  return (
    <div className="rounded-3xl bg-ivory-50 text-ink p-4 text-center shadow-2xl ring-4 ring-gold-400">
      <div className="text-sm uppercase tracking-[0.2em] font-bold text-felt-700">{label}</div>
      <div className="font-display font-black text-7xl leading-tight tracking-wider" data-testid={testId}>
        {formatCode(code)}
      </div>
    </div>
  );
}

function TradeModal({ open, onClose, player, setPlayer, onCardChanged, notify }) {
  const t = player.trade || { used: false };
  const initialMode = () => (t.offer ? 'offer-show' : t.used && t.role === 'B' ? 'accept-done' : t.used ? 'used' : 'menu');
  const [mode, setMode] = useState(initialMode);
  const [sel, setSel] = useState(null);
  const [input, setInput] = useState('');
  const [err, setErr] = useState('');
  const [incoming, setIncoming] = useState(null);
  const [undoArm, setUndoArm] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode());
      setSel(null);
      setInput('');
      setErr('');
      setIncoming(null);
      setUndoArm(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const go = (m) => {
    setMode(m);
    setSel(null);
    setInput('');
    setErr('');
  };

  const codeInput = (props) => (
    <input
      className={`${inputCls} text-center text-3xl uppercase`}
      value={input}
      onChange={(e) => {
        setInput(e.target.value.slice(0, 6));
        setErr('');
      }}
      autoCapitalize="characters"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      placeholder="e.g. KS-7"
      {...props}
    />
  );

  let body = null;
  if (mode === 'menu') {
    body = (
      <div className="space-y-4">
        <p className="text-lg text-ivory-100/90">Stand next to another player. One of you offers a card, the other accepts and trades one back. You only get <b>one</b> trade, so choose wisely!</p>
        <ol className="space-y-2 text-ivory-100/90">
          <li className="flex gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-gold-400 text-felt-950 font-black flex items-center justify-center">1</span><span><b>Player A</b> taps “Offer a Card” and shows their code.</span></li>
          <li className="flex gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-gold-400 text-felt-950 font-black flex items-center justify-center">2</span><span><b>Player B</b> taps “Accept a Trade”, types it in, picks a card to give back and shows a Return Code.</span></li>
          <li className="flex gap-3"><span className="w-8 h-8 shrink-0 rounded-full bg-gold-400 text-felt-950 font-black flex items-center justify-center">3</span><span><b>Player A</b> types the Return Code. Done!</span></li>
        </ol>
        <BigButton onClick={() => go('offer-pick')} testId="offer-btn">
          <Share2 className="w-5 h-5" /> Offer a Card
        </BigButton>
        <BigButton variant="ivory" onClick={() => go('accept-enter')} testId="accept-btn">
          <ArrowLeftRight className="w-5 h-5" /> Accept a Trade
        </BigButton>
      </div>
    );
  } else if (mode === 'offer-pick') {
    body = (
      <div className="space-y-4">
        <p className="text-lg">Pick <b>one</b> card to give away:</p>
        <CardPicker player={player} selected={sel} onSelect={setSel} testPrefix="offer-pick" />
        {sel !== null && <p className="text-center text-gold-300 font-bold">Offering the {cardName(player.slots[sel])}</p>}
        <BigButton
          disabled={sel === null}
          testId="create-offer"
          onClick={() => {
            const card = player.slots[sel];
            setPlayer((p) => ({ ...p, trade: { used: false, offer: { slot: sel, card, code: offerCode(card) } } }));
            go('offer-show');
          }}
        >
          Create Offer Code
        </BigButton>
        <button className="w-full min-h-[48px] underline text-ivory-100/80" onClick={() => go('menu')}>Back</button>
      </div>
    );
  } else if (mode === 'offer-show' && t.offer) {
    const complete = (e) => {
      e.preventDefault();
      const got = parseReturnCode(input, t.offer.card);
      if (!got) {
        setErr('That Return Code doesn’t match your offer. Double-check it with your partner.');
        return;
      }
      if (player.slots.some((c, i) => c === got && i !== t.offer.slot)) {
        setErr(`You already hold the ${cardName(got)}! Ask your partner to tap “Undo swap” and pick a different card.`);
        return;
      }
      const slot = t.offer.slot;
      setPlayer((p) => ({
        ...p,
        slots: p.slots.map((c, i) => (i === slot ? got : c)),
        given: [...(p.given || []), t.offer.card],
        trade: { used: true, role: 'A', gave: t.offer.card, got },
      }));
      onCardChanged(slot);
      notify(`Trade complete! You got the ${cardName(got)} 🎉`);
      onClose();
    };
    body = (
      <div className="space-y-4">
        <BigCode code={t.offer.code} label="Your Offer Code" testId="offer-code" />
        <p className="text-center text-xl font-bold">Show this code to your trading partner!</p>
        <div className="flex items-center justify-center gap-3 text-ivory-100/85">
          <span>You’re offering</span>
          <div className="w-10 aspect-[5/7]"><CardFace card={t.offer.card} size="xs" /></div>
        </div>
        <form onSubmit={complete} className="space-y-3 rounded-2xl bg-white/5 border border-white/15 p-3">
          <label className="block">
            <span className="block font-bold text-lg mb-2">Step 3: Enter their Return Code</span>
            {codeInput({ 'data-testid': 'return-input', enterKeyHint: 'done', 'aria-label': 'Return code' })}
          </label>
          {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-700/80 font-bold">{err}</p>}
          <BigButton type="submit" disabled={normalizeCodeInput(input).length < 3} testId="complete-swap">
            <Check className="w-5 h-5" /> Complete Swap
          </BigButton>
        </form>
        <button
          className="w-full min-h-[48px] underline text-ivory-100/70"
          onClick={() => {
            setPlayer((p) => ({ ...p, trade: { used: false } }));
            go('menu');
          }}
        >
          Cancel this offer
        </button>
      </div>
    );
  } else if (mode === 'accept-enter') {
    const card = parseOfferCode(input);
    const dup = card && player.slots.includes(card);
    body = (
      <div className="space-y-4">
        <label className="block">
          <span className="block font-bold text-lg mb-2">Type your partner’s Offer Code</span>
          {codeInput({ 'data-testid': 'offer-input', enterKeyHint: 'next', 'aria-label': 'Offer code', autoFocus: true })}
        </label>
        {card ? (
          <div className="pop-in flex flex-col items-center gap-2">
            <div className="text-gold-300 font-bold text-lg">They’re offering:</div>
            <div className="w-32 aspect-[5/7]"><CardFace card={card} size="lg" highlight /></div>
            <div className="font-display font-black text-2xl" data-testid="offered-name">{cardName(card)}</div>
          </div>
        ) : normalizeCodeInput(input).length >= 3 ? (
          <p role="alert" className="rounded-xl px-3 py-2 bg-red-700/80 font-bold">That code doesn’t look right. Check it with your partner.</p>
        ) : null}
        {dup && <p role="alert" className="rounded-xl px-3 py-2 bg-red-700/80 font-bold">You already hold that card, so this trade can’t happen. Ask them to offer a different one.</p>}
        <BigButton
          disabled={!card || dup}
          testId="accept-next"
          onClick={() => {
            setIncoming(card);
            go('accept-pick');
          }}
        >
          Next: Pick a card to give back
        </BigButton>
        <button className="w-full min-h-[48px] underline text-ivory-100/80" onClick={() => go('menu')}>Back</button>
      </div>
    );
  } else if (mode === 'accept-pick' && incoming) {
    body = (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-gold-400/15 border border-gold-400/50 p-3">
          <div className="w-12 aspect-[5/7] shrink-0"><CardFace card={incoming} size="xs" highlight /></div>
          <p>You’ll receive the <b>{cardName(incoming)}</b>. Now pick <b>one</b> of your cards to give back:</p>
        </div>
        <CardPicker player={player} selected={sel} onSelect={setSel} testPrefix="accept-pick" />
        <BigButton
          disabled={sel === null}
          testId="confirm-swap"
          onClick={() => {
            const gave = player.slots[sel];
            const code = returnCode(gave, incoming);
            const slot = sel;
            setPlayer((p) => ({
              ...p,
              slots: p.slots.map((c, i) => (i === slot ? incoming : c)),
              given: [...(p.given || []), gave],
              trade: { used: true, role: 'B', got: incoming, gave, slot, returnCode: code },
            }));
            onCardChanged(slot);
            go('accept-done');
          }}
        >
          <ArrowLeftRight className="w-5 h-5" /> Confirm Swap
        </BigButton>
        <button className="w-full min-h-[48px] underline text-ivory-100/80" onClick={() => go('accept-enter')}>Back</button>
      </div>
    );
  } else if (mode === 'accept-done' && t.returnCode) {
    body = (
      <div className="space-y-4">
        <p className="text-center text-xl font-bold text-gold-300">Swap done on your phone ✓</p>
        <BigCode code={t.returnCode} label="Your Return Code" testId="return-code" />
        <p className="text-center text-xl font-bold">Show this Return Code to your partner so they can finish!</p>
        <div className="flex items-center justify-center gap-4">
          <div className="text-center"><div className="w-12 aspect-[5/7] mx-auto opacity-70"><CardFace card={t.gave} size="xs" /></div><div className="text-xs mt-1">Gave</div></div>
          <ArrowLeftRight className="w-6 h-6 text-gold-300" />
          <div className="text-center"><div className="w-12 aspect-[5/7] mx-auto"><CardFace card={t.got} size="xs" highlight /></div><div className="text-xs mt-1">Got</div></div>
        </div>
        <BigButton onClick={onClose} testId="trade-done">Done</BigButton>
        {!undoArm ? (
          <button className="w-full min-h-[48px] underline text-ivory-100/60 text-sm" onClick={() => setUndoArm(true)}>
            Partner’s phone showed an error?
          </button>
        ) : (
          <BigButton
            variant="red"
            onClick={() => {
              setPlayer((p) => ({
                ...p,
                slots: p.slots.map((c, i) => (i === t.slot ? t.gave : c)),
                given: (p.given || []).filter((c) => c !== t.gave),
                trade: { used: false },
              }));
              onCardChanged(t.slot);
              notify('Swap undone. You can try the trade again.', 'info');
              go('menu');
            }}
          >
            <Undo2 className="w-5 h-5" /> Undo swap (only if their phone showed an error)
          </BigButton>
        )}
      </div>
    );
  } else {
    body = (
      <div className="space-y-4 text-center">
        <p className="text-2xl font-bold">Trade Used ✓</p>
        {t.gave && t.got && <p className="text-ivory-100/85">You traded the {cardName(t.gave)} for the {cardName(t.got)}.</p>}
        <BigButton onClick={onClose}>Close</BigButton>
      </div>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="1-Time Player Trade" icon={<ArrowLeftRight className="w-6 h-6 text-gold-300" />} testId="trade-modal">
      {body}
    </Modal>
  );
}

function Showdown({ open, onClose, player }) {
  const cards = player.slots.filter(Boolean);
  const complete = cards.length === 5;
  const ev = complete ? evaluate5(cards) : null;
  const partial = describeHand(player.slots);
  const keys = keyCards(player.slots);

  useEffect(() => {
    if (!open) return undefined;
    let lock = null;
    let cancelled = false;
    (async () => {
      try {
        if (navigator.wakeLock) {
          lock = await navigator.wakeLock.request('screen');
          if (cancelled) lock.release();
        }
      } catch {
        /* unsupported */
      }
    })();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelled = true;
      document.body.style.overflow = prev;
      try {
        if (lock) lock.release();
      } catch {
        /* ignore */
      }
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] felt-bg overflow-y-auto modal-backdrop" data-testid="showdown">
      <div className="min-h-full safe-top safe-bottom safe-x flex flex-col">
        <div className="max-w-2xl w-full mx-auto flex justify-between items-center">
          <span className="uppercase tracking-[0.3em] text-gold-300 font-bold text-sm">Showdown</span>
          <button onClick={onClose} aria-label="Close showdown" className="btn-press w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" data-testid="close-showdown">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="max-w-2xl w-full mx-auto flex-1 flex flex-col items-center justify-center text-center py-4">
          <div className="w-24 h-24 rounded-full bg-ivory-50/10 ring-4 ring-gold-400 flex items-center justify-center text-6xl glow">{player.avatar}</div>
          <h2 className="mt-3 font-display font-black text-4xl break-words max-w-full">{player.name}</h2>
          <div className="mt-5 w-full grid grid-cols-5 gap-1.5 sm:gap-3">
            {player.slots.map((c, i) => (
              <div key={i} className="aspect-[5/7]">
                {c ? <CardFace card={c} size="sm" highlight={keys.has(c)} /> : <CardBack station={i + 1} size="sm" />}
              </div>
            ))}
          </div>
          <div className="mt-6 font-display font-black text-3xl sm:text-4xl gold-text leading-tight" data-testid="showdown-title">
            {complete ? ev.title : partial.title}
          </div>
          {complete ? (
            <div className="mt-4 rounded-3xl bg-ivory-50 text-ink px-8 py-3 ring-4 ring-gold-400 shadow-2xl">
              <div className="text-sm uppercase tracking-[0.25em] font-bold text-felt-700">Hand Score</div>
              <div className="font-display font-black text-6xl leading-none" data-testid="showdown-score">{ev.score}</div>
              <div className="text-xs text-ink/60 mt-1">out of 9999 · highest wins · equal = true tie</div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl bg-white/10 px-5 py-3 font-bold text-lg" data-testid="showdown-incomplete">
              Incomplete: {cards.length}/5 cards. Collect them all for an official score!
            </div>
          )}
        </div>
        <div className="max-w-md w-full mx-auto space-y-3 pb-2">
          <BigButton onClick={() => fireConfetti(2.2)} testId="celebrate">
            <PartyPopper className="w-6 h-6" /> Celebrate Winner 🎉
          </BigButton>
          <BigButton variant="ghost" onClick={onClose}>
            <ChevronLeft className="w-5 h-5" /> Back to my cards
          </BigButton>
        </div>
      </div>
    </div>
  );
}

/** Save code with Share / Copy buttons (used by Backup and the install sheet). */
function SaveCodeBox({ player, config }) {
  const [copied, setCopied] = useState(null);
  const save = useMemo(() => encodeSave(player, config), [player, config]);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  return (
    <div className="space-y-3">
      <textarea readOnly value={save} onFocus={(e) => e.target.select()} rows={4} className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all" data-testid="save-string" aria-label="Save code" />
      {canShare && (
        <BigButton
          onClick={async () => {
            try {
              await navigator.share({ title: 'My Poker Run hand', text: save });
            } catch {
              /* cancelled */
            }
          }}
        >
          <Share2 className="w-5 h-5" /> Share Save Code
        </BigButton>
      )}
      <BigButton variant={canShare ? 'ivory' : 'gold'} onClick={async () => setCopied(await copyText(save))} testId="copy-save">
        <Copy className="w-5 h-5" /> {copied ? 'Copied ✓' : 'Copy Save Code'}
      </BigButton>
      {copied === false && <p className="text-sm text-ivory-100/60">If copying doesn’t work, tap the box above, Select All, and Copy.</p>}
    </div>
  );
}

/** Paste a PR1- save code, preview it, then restore. */
function RestoreForm({ onRestore }) {
  const [paste, setPaste] = useState('');
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState('');
  return (
    <div className="space-y-3">
      <p className="text-ivory-100/85">Paste a save code (it starts with <b>PR1-</b>).</p>
      <textarea
        value={paste}
        onChange={(e) => {
          setPaste(e.target.value);
          setPreview(null);
          setErr('');
        }}
        rows={4}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="PR1-…"
        className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all"
        data-testid="restore-input"
        aria-label="Paste save code"
      />
      {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-700/80 font-bold">{err}</p>}
      {!preview ? (
        <BigButton
          disabled={!paste.trim()}
          testId="check-restore"
          onClick={() => {
            const d = decodeSave(paste);
            if (!d) setErr('That save code isn’t valid. Make sure you copied all of it.');
            else setPreview(d);
          }}
        >
          <RotateCcw className="w-5 h-5" /> Check Save Code
        </BigButton>
      ) : (
        <div className="rounded-2xl bg-gold-400/15 border border-gold-400/60 p-3 space-y-3">
          <p className="font-bold text-lg">
            Restore {preview.player.avatar} {preview.player.name} with {preview.player.slots.filter(Boolean).length} card(s)?
          </p>
          <p className="text-sm text-ivory-100/80">This replaces any hand on this phone.</p>
          <BigButton testId="confirm-restore" onClick={() => onRestore(preview)}>
            <Check className="w-5 h-5" /> Yes, Restore
          </BigButton>
        </div>
      )}
    </div>
  );
}

function SettingsModal({ open, onClose, player, config, onRestore, onLeave, install, onInstall }) {
  const [tab, setTab] = useState('backup');
  const [leaveArm, setLeaveArm] = useState(false);
  useEffect(() => {
    if (open) setLeaveArm(false);
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title="Settings" icon={<Settings className="w-6 h-6 text-gold-300" />} testId="settings-modal">
      {!install.installed && (
        <button
          onClick={onInstall}
          className="btn-press mb-4 w-full min-h-[64px] rounded-2xl bg-gold-400/15 border-2 border-gold-400/60 px-4 flex items-center gap-3 text-left"
          data-testid="settings-install"
        >
          <Download className="w-6 h-6 text-gold-300 shrink-0" />
          <span className="flex-1">
            <span className="block font-bold text-lg leading-tight">Install App</span>
            <span className="block text-sm text-ivory-100/75">Add Poker Run to your home screen</span>
          </span>
        </button>
      )}
      <div className="grid grid-cols-2 gap-2 mb-4">
        {[
          ['backup', 'Backup Hand'],
          ['restore', 'Restore Hand'],
        ].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`btn-press min-h-[48px] rounded-xl font-bold ${tab === k ? 'bg-gold-400 text-felt-950' : 'bg-white/10'}`} data-testid={`tab-${k}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'backup' ? (
        <div className="space-y-3">
          <p className="text-ivory-100/85">Switching browsers, phones, or moving into the installed app? Save this code somewhere (a text to yourself works), then use <b>Restore Hand</b> there.</p>
          {open && <SaveCodeBox player={player} config={config} />}
        </div>
      ) : (
        <RestoreForm key={open ? 'o' : 'c'} onRestore={onRestore} />
      )}
      <div className="mt-8 pt-4 border-t border-white/10">
        {!leaveArm ? (
          <button className="min-h-[48px] w-full rounded-xl bg-white/5 font-bold flex items-center justify-center gap-2" onClick={() => setLeaveArm(true)}>
            <LogOut className="w-5 h-5" /> Leave game on this phone
          </button>
        ) : (
          <BigButton variant="red" onClick={onLeave}>
            <LogOut className="w-5 h-5" /> Yes, erase my hand here
          </BigButton>
        )}
      </div>
    </Modal>
  );
}

function Step({ n, children }) {
  return (
    <li className="flex gap-3 items-start">
      <span className="w-9 h-9 shrink-0 rounded-full bg-gold-400 text-felt-950 font-black text-lg flex items-center justify-center">{n}</span>
      <span className="pt-1 text-lg leading-snug">{children}</span>
    </li>
  );
}

/** Platform-specific "Add to Home Screen" instructions. */
function InstallSheet({ open, onClose, player, config }) {
  const ios = isIOS();
  const iosSafari = ios && isIOSSafari();
  return (
    <Modal open={open} onClose={onClose} title="Install Poker Run" icon={<Download className="w-6 h-6 text-gold-300" />} testId="install-sheet">
      <div className="space-y-5">
        {ios && !iosSafari ? (
          <div className="rounded-2xl bg-red-800/70 border border-red-300/60 p-4">
            <p className="font-bold text-lg">On iPhone, apps can only be installed from Safari.</p>
            <p className="mt-1 text-ivory-100/85">Copy the game link, open Safari, paste it, then come back to this screen.</p>
            <button className="btn-press mt-3 min-h-[48px] px-4 rounded-xl bg-white text-red-800 font-bold inline-flex items-center gap-2" onClick={() => copyText(defaultBaseUrl())}>
              <Copy className="w-4 h-4" /> Copy game link
            </button>
          </div>
        ) : ios ? (
          <ol className="space-y-4" data-testid="ios-steps">
            <Step n={1}>
              Tap the <b>Share</b> button <Share className="inline w-5 h-5 -mt-1 text-sky-300" /> in Safari’s toolbar (bottom of the screen, or top on iPad).
            </Step>
            <Step n={2}>
              Scroll down and tap <b>Add to Home Screen</b> <SquarePlus className="inline w-5 h-5 -mt-1" />.
            </Step>
            <Step n={3}>
              Tap <b>Add</b>, then open <b>Poker Run</b> from your home screen.
            </Step>
          </ol>
        ) : (
          <ol className="space-y-4" data-testid="generic-steps">
            <Step n={1}>
              Open your browser menu <b>⋮</b> (top-right in Chrome, bottom in Samsung Internet).
            </Step>
            <Step n={2}>
              Tap <b>Install app</b> or <b>Add to Home screen</b>.
            </Step>
            <Step n={3}>
              Open <b>Poker Run</b> from your home screen.
            </Step>
          </ol>
        )}

        <div className="rounded-2xl bg-white/5 border border-white/15 p-4 flex gap-3">
          <ScanLine className="w-6 h-6 text-gold-300 shrink-0 mt-0.5" />
          <p className="text-ivory-100/90">
            In the installed app, use <b>Scan Station QR</b> to scan clue cards. {ios && 'The iPhone Camera app opens links in Safari, not in the app.'}
          </p>
        </div>

        {player && player.slots.some(Boolean) && (
          <div className="rounded-2xl bg-gold-400/10 border border-gold-400/50 p-4 space-y-3">
            <p className="font-bold text-lg">Already have cards here?</p>
            <p className="text-ivory-100/85">
              {ios
                ? 'The installed app starts empty on iPhone. Copy your save code first, then in the app tap “Restore a saved hand”.'
                : 'Your cards should carry over. Just in case, copy your save code before installing.'}
            </p>
            <SaveCodeBox player={player} config={config} />
          </div>
        )}
        <BigButton variant="ghost" onClick={onClose}>
          Close
        </BigButton>
      </div>
    </Modal>
  );
}

/** Full-screen camera QR scanner: native BarcodeDetector when present, jsQR otherwise (iOS). */
function ScannerModal({ open, onClose, onResult, onTypeInstead }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  const [err, setErr] = useState('');
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setErr('');
    setHint('');
    let stream = null;
    let timer = 0;
    let stopped = false;
    let detector = null;
    const stop = () => {
      clearTimeout(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
    };
    const decodeFrame = async (v) => {
      if (!v || v.readyState < 2 || !v.videoWidth) return null;
      if (detector) {
        const codes = await detector.detect(v);
        return codes && codes[0] ? codes[0].rawValue : null;
      }
      const c = canvasRef.current;
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * scale);
      const h = Math.round(v.videoHeight * scale);
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(v, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const hit = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
      return hit ? hit.data : null;
    };
    (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) return stop();
        const v = videoRef.current;
        v.srcObject = stream;
        await v.play().catch(() => {});
        if (typeof window.BarcodeDetector !== 'undefined') {
          try {
            const fmts = await window.BarcodeDetector.getSupportedFormats();
            if (fmts.includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          } catch {
            detector = null;
          }
        }
        const tick = async () => {
          if (stopped) return;
          try {
            const text = await decodeFrame(v);
            if (text) {
              const r = codeFromScan(text);
              if (r) {
                stopped = true;
                stop();
                buzz(40);
                resultRef.current(r);
                return;
              }
              setHint('That QR code isn’t a Poker Run station card.');
            }
          } catch {
            /* keep trying */
          }
          timer = setTimeout(tick, 200);
        };
        tick();
      } catch (e) {
        setErr(
          e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
            ? 'Camera access was blocked. Allow the camera for this app in your phone’s Settings, or type the code instead.'
            : 'No camera available here. Type the code instead.'
        );
      }
    })();
    return () => {
      stopped = true;
      stop();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-black text-ivory-50 modal-backdrop" data-testid="scanner">
      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted autoPlay aria-hidden="true" />
      <canvas ref={canvasRef} className="hidden" />
      <div className="absolute inset-0 flex flex-col">
        <div className="safe-top safe-x pb-3 flex items-center bg-gradient-to-b from-black/70 to-transparent">
          <h2 className="flex-1 font-display font-black text-xl">Scan Station QR</h2>
          <button onClick={onClose} aria-label="Close scanner" className="btn-press w-12 h-12 rounded-full bg-white/15 flex items-center justify-center" data-testid="close-scanner">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center px-8">
          <div className="relative w-full max-w-[280px] aspect-square">
            {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
              <span key={c} className={`absolute w-12 h-12 border-gold-400 ${c}`} />
            ))}
          </div>
        </div>
        <div className="safe-x safe-bottom pt-4 bg-gradient-to-t from-black/80 to-transparent space-y-3">
          {err ? (
            <p role="alert" className="rounded-xl px-3 py-2 bg-red-700/90 font-bold" data-testid="scanner-error">{err}</p>
          ) : (
            <p className="text-center text-lg font-bold">{hint || 'Point your camera at a station’s QR code'}</p>
          )}
          <div className="max-w-md mx-auto">
            <BigButton variant="ivory" onClick={onTypeInstead} testId="scanner-type">
              <KeyRound className="w-5 h-5" /> Type the code instead
            </BigButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function HostPanel({ open, onClose, config, onSave, onReset, onPrint }) {
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const [draft, setDraft] = useState(config);
  const [errs, setErrs] = useState([]);
  const [resetArm, setResetArm] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (open) {
      setPin('');
      setPinErr(false);
      setDraft(config);
      setErrs([]);
      setResetArm(false);
      setCopied(false);
    } else {
      setAuthed(false);
    }
  }, [open, config]);

  const validate = (d) => {
    const e = [];
    const words = d.words.map(normalizeWord);
    if (words.some((w) => !/^[A-Z0-9]{2,16}$/.test(w))) e.push('Secret words must be 2–16 letters/numbers.');
    if (new Set(words).size !== 3) e.push('Secret words must all be different.');
    if (d.pins.some((p) => !/^\d{4}$/.test(p))) e.push('Dealer PINs must be exactly 4 digits.');
    if (d.pins[0] === d.pins[1]) e.push('Dealer PINs must be different.');
    if (!d.salt.trim()) e.push('Deck salt can’t be empty.');
    return e;
  };
  const set = (field, i, v) => setDraft((d) => ({ ...d, [field]: d[field].map((x, k) => (k === i ? v : x)) }));
  const base = (draft.baseUrl || defaultBaseUrl()).trim();
  const joinLink = base + (isCustomConfig(config) ? `?g=${encodeConfig(config)}` : '');

  if (!open) return null;
  if (!authed) {
    return (
      <Modal open={open} onClose={onClose} title="Host Panel" icon={<Lock className="w-6 h-6 text-gold-300" />} testId="host-modal">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin === '0000') setAuthed(true);
            else setPinErr(true);
          }}
        >
          <label className="block">
            <span className="block font-bold text-lg mb-2">Host PIN</span>
            <input
              className={`${inputCls} text-center text-3xl tracking-[0.5em]`}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setPinErr(false);
              }}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="••••"
              type="password"
              data-testid="host-pin"
              aria-label="Host PIN"
            />
          </label>
          {pinErr && <p role="alert" className="rounded-xl px-3 py-2 bg-red-700/80 font-bold">Wrong PIN.</p>}
          <BigButton type="submit" disabled={pin.length !== 4} testId="host-enter">Enter</BigButton>
        </form>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Host Panel" icon={<Settings className="w-6 h-6 text-gold-300" />} testId="host-modal">
      <div className="space-y-5">
        <section className="space-y-3">
          <h3 className="font-bold text-gold-300 uppercase tracking-widest text-sm">House clue stations</h3>
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="font-bold">Station {i + 1}: {draft.names[i]}</div>
              <input className={`${inputCls} uppercase`} value={draft.words[i]} onChange={(e) => set('words', i, e.target.value.toUpperCase())} autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-label={`Station ${i + 1} secret word`} data-testid={`host-word-${i + 1}`} />
              <textarea className="w-full rounded-xl bg-ivory-50 text-ink p-2 text-base" rows={2} value={draft.prompts[i]} onChange={(e) => set('prompts', i, e.target.value)} aria-label={`Station ${i + 1} clue`} />
            </div>
          ))}
        </section>
        <section className="space-y-3">
          <h3 className="font-bold text-gold-300 uppercase tracking-widest text-sm">Dealer PINs</h3>
          {[0, 1].map((j) => (
            <div key={j} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="font-bold">Station {j + 4}: Dealer {j + 1}</div>
              <input className={`${inputCls} tracking-[0.4em]`} value={draft.pins[j]} onChange={(e) => set('pins', j, e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" pattern="[0-9]*" aria-label={`Dealer ${j + 1} PIN`} data-testid={`host-pin-${j + 1}`} />
              <textarea className="w-full rounded-xl bg-ivory-50 text-ink p-2 text-base" rows={2} value={draft.prompts[j + 3]} onChange={(e) => set('prompts', j + 3, e.target.value)} aria-label={`Dealer ${j + 1} prompt`} />
            </div>
          ))}
        </section>
        <section className="space-y-2">
          <h3 className="font-bold text-gold-300 uppercase tracking-widest text-sm">Advanced</h3>
          <label className="block">
            <span className="block text-sm mb-1">Deck salt (change it for a fresh shuffle each party)</span>
            <input className={`${inputCls} text-base`} value={draft.salt} onChange={(e) => setDraft((d) => ({ ...d, salt: e.target.value }))} autoCorrect="off" spellCheck={false} />
          </label>
          <label className="block">
            <span className="block text-sm mb-1">Game web address used in QR codes</span>
            <input className={`${inputCls} text-base`} value={draft.baseUrl} placeholder={defaultBaseUrl()} onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value.trim() }))} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
          </label>
          {!/^https?:\/\//.test(base) && <p className="text-sm text-red-300">QR codes need an http(s) address. Host the game (e.g. GitHub Pages) and enter its URL here.</p>}
        </section>
        {errs.length > 0 && (
          <ul role="alert" className="rounded-xl px-3 py-2 bg-red-700/80 font-bold list-disc pl-6">
            {errs.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        <BigButton
          testId="host-save"
          onClick={() => {
            const d = { ...draft, words: draft.words.map(normalizeWord), salt: draft.salt.trim() };
            const e = validate(d);
            setErrs(e);
            if (!e.length) onSave(d);
          }}
        >
          <Save className="w-5 h-5" /> Save Settings
        </BigButton>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
          <div className="font-bold">Player join link</div>
          <p className="text-sm text-ivory-100/75 break-all">{joinLink}</p>
          <p className="text-xs text-ivory-100/60">Custom words/PINs travel inside this link and the clue-card QR codes, so players’ phones pick them up automatically. Save first.</p>
          <button className="btn-press min-h-[44px] px-4 rounded-xl bg-white/10 font-bold inline-flex items-center gap-2" onClick={async () => setCopied(await copyText(joinLink))}>
            <Copy className="w-4 h-4" /> {copied ? 'Copied ✓' : 'Copy link'}
          </button>
        </div>
        <BigButton variant="ivory" onClick={onPrint} testId="print-clues">
          <Printer className="w-5 h-5" /> Print Clue Cards
        </BigButton>
        {!resetArm ? (
          <BigButton variant="ghost" onClick={() => setResetArm(true)}>
            <RotateCcw className="w-5 h-5" /> Reset local game data
          </BigButton>
        ) : (
          <BigButton variant="red" onClick={onReset} testId="confirm-reset">
            <AlertTriangle className="w-5 h-5" /> Yes, erase everything on this device
          </BigButton>
        )}
      </div>
    </Modal>
  );
}

function PrintView({ config, onClose }) {
  const base = (config.baseUrl || defaultBaseUrl()).trim();
  const g = isCustomConfig(config) ? `&g=${encodeConfig(config)}` : '';
  const joinUrl = base + (g ? `?${g.slice(1)}` : '');
  return (
    <div className="print-sheet fixed inset-0 z-[90] overflow-y-auto bg-stone-100 text-ink" data-testid="print-view">
      <div className="no-print sticky top-0 z-10 safe-top safe-x pb-3 bg-felt-900 text-ivory-50 flex items-center gap-2 shadow-lg">
        <button onClick={onClose} className="btn-press min-h-[48px] px-3 rounded-xl bg-white/10 font-bold flex items-center gap-1">
          <ChevronLeft className="w-5 h-5" /> Back
        </button>
        <div className="flex-1 font-display font-black text-lg truncate">Clue Cards</div>
        <button onClick={() => window.print()} className="btn-press min-h-[48px] px-4 rounded-xl bg-gold-400 text-felt-950 font-bold flex items-center gap-2">
          <Printer className="w-5 h-5" /> Print
        </button>
      </div>
      <div className="p-4 max-w-3xl mx-auto">
        <p className="no-print mb-4 text-ink/70">Print, cut along the dashed lines, and hide the 3 clue cards around the house. Hand the dealer cards to your two Secret Dealers privately.</p>
        <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
              <div className="flex items-center gap-1 text-sm uppercase tracking-[0.25em] font-bold text-felt-700">
                <SuitIcon suit={SUITS[i]} className="w-4 h-4" /> Station {i + 1}
              </div>
              <div className="font-display font-black text-2xl mt-1">{config.names[i]}</div>
              <p className="mt-1 text-ink/75">{config.prompts[i]}</p>
              <div className="mt-3 text-xs uppercase tracking-widest text-ink/60">Secret word</div>
              <div className="font-display font-black text-4xl tracking-widest">{config.words[i]}</div>
              <QRCodeSVG text={`${base}?code=${encodeURIComponent(config.words[i])}${g}`} className="w-36 h-36 mt-3" />
              <p className="mt-2 text-xs text-ink/60">Scan with your phone camera, or type the word into “Enter Station Code”.</p>
              <p className="mt-1 text-xs text-ink/60">Using the installed app? Tap <b>Scan Station QR</b>.</p>
            </div>
          ))}
          {[0, 1].map((j) => (
            <div key={j} className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
              <div className="text-sm uppercase tracking-[0.25em] font-bold text-suitred">Top secret · Station {j + 4}</div>
              <div className="font-display font-black text-2xl mt-1">Give to Dealer {j + 1}</div>
              <p className="mt-1 text-ink/75">Players will come find you. Their reminder says: “{config.prompts[j + 3]}”</p>
              <div className="mt-3 text-xs uppercase tracking-widest text-ink/60">Your PIN</div>
              <div className="font-display font-black text-6xl tracking-[0.2em]">{config.pins[j]}</div>
              <p className="mt-2 text-xs text-ink/60">Whisper it once they’ve earned it. Don’t show this card!</p>
            </div>
          ))}
          <div className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
            <div className="text-sm uppercase tracking-[0.25em] font-bold text-felt-700">Start here</div>
            <div className="font-display font-black text-2xl mt-1">Join the Poker Run!</div>
            <QRCodeSVG text={joinUrl} className="w-36 h-36 mt-3" />
            <p className="mt-2 text-xs text-ink/60 break-all">{joinUrl}</p>
            <p className="mt-1 text-xs text-ink/60">Keep the game open in Safari or Chrome all evening.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 5. APP
 * ===================================================================== */

export default function App() {
  const [config, setConfigState] = useState(loadConfig);
  const [player, setPlayerState] = useState(loadPlayer);
  const configRef = useRef(config);
  const playerRef = useRef(player);
  const [revealed, setRevealed] = useState(() => new Set((player ? player.slots : []).map((c, i) => (c ? i : -1)).filter((i) => i >= 0)));
  const [modal, setModal] = useState(null);
  const [showdown, setShowdown] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [toast, setToast] = useState(null);
  const [pendingCode, setPendingCode] = useState(() => store.get(KEY_PENDING));
  const [bannerHidden, setBannerHidden] = useState(() => sessionGet(KEY_BANNER) === '1');
  const inApp = useMemo(isInAppBrowser, []);
  const install = useInstall();
  const [scanning, setScanning] = useState(false);
  const toastTimer = useRef(0);
  const urlHandled = useRef(false);

  const setPlayer = useCallback((next) => {
    const val = typeof next === 'function' ? next(playerRef.current) : next;
    playerRef.current = val;
    setPlayerState(val);
    if (val) store.set(KEY_PLAYER, JSON.stringify(val));
    else store.del(KEY_PLAYER);
  }, []);
  const setConfig = useCallback((val) => {
    configRef.current = val;
    setConfigState(val);
    store.set(KEY_CONFIG, JSON.stringify(val));
  }, []);

  const notify = useCallback((msg, tone = 'good') => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  /** Flip a slot face-down then face-up; celebrate pairs+; auto-open showdown at 5/5. */
  const animateReveal = useCallback((i) => {
    setRevealed((s) => {
      const n = new Set(s);
      n.delete(i);
      return n;
    });
    setTimeout(() => setRevealed((s) => new Set(s).add(i)), 160);
    setTimeout(() => {
      const p = playerRef.current;
      if (!p) return;
      buzz(50);
      const h = describeHand(p.slots);
      if (h.made) fireConfetti(h.cat >= 4 ? 1.6 : 1);
      if (p.slots.every(Boolean) && !p.showdownSeen) {
        setTimeout(() => {
          setPlayer((q) => (q ? { ...q, showdownSeen: true } : q));
          setModal(null);
          setShowdown(true);
        }, 1500);
      }
    }, 950);
  }, [setPlayer]);

  const doUnlock = useCallback(
    (raw) => {
      const p = playerRef.current;
      const cfg = configRef.current;
      const i = matchStation(raw, cfg);
      if (i < 0) return { status: 'bad' };
      if (!p) return { status: 'nojoin', station: i };
      if (p.slots[i]) return { status: 'dup', station: i };
      const { card, deckPos } = drawNext(p, cfg.salt);
      if (!card) return { status: 'bad' };
      setPlayer({ ...p, slots: p.slots.map((c, k) => (k === i ? card : c)), deckPos });
      animateReveal(i);
      setTimeout(() => notify(`Station ${i + 1} unlocked: ${cardName(card)}!`), 900);
      return { status: 'ok', station: i, card };
    },
    [animateReveal, notify, setPlayer]
  );

  const reportUrlUnlock = useCallback(
    (r) => {
      if (r.status === 'dup') notify(`Already collected! ✓ (Station ${r.station + 1})`, 'info');
      else if (r.status === 'bad') notify('That QR code didn’t match a station. Try typing the word.', 'bad');
    },
    [notify]
  );

  // Handle ?code= and ?g= once on load.
  useEffect(() => {
    if (urlHandled.current) return;
    urlHandled.current = true;
    let params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }
    const g = params.get('g');
    const code = params.get('code');
    if (g) {
      const c = decodeConfig(g, configRef.current);
      if (c) setConfig({ ...configRef.current, ...c });
    }
    if (g || code) {
      params.delete('g');
      params.delete('code');
      const qs = params.toString();
      try {
        window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
      } catch {
        /* ignore */
      }
    }
    if (code) {
      if (playerRef.current) setTimeout(() => reportUrlUnlock(doUnlock(code)), 350);
      else {
        store.set(KEY_PENDING, code);
        setPendingCode(code);
      }
    }
  }, [doUnlock, reportUrlUnlock, setConfig]);

  const restoreFrom = (d) => {
    if (d.config) setConfig({ ...configRef.current, ...d.config });
    setPlayer(d.player);
    setRevealed(new Set(d.player.slots.map((c, i) => (c ? i : -1)).filter((i) => i >= 0)));
    setModal(null);
    store.del(KEY_PENDING);
    setPendingCode(null);
    notify(`Welcome back, ${d.player.name}!`);
  };

  const openInstall = async () => {
    if (install.canPrompt) {
      const ok = await install.promptInstall();
      if (ok) notify('Installed! Open Poker Run from your home screen.');
      return;
    }
    setModal('install');
  };

  const onScan = (r) => {
    setScanning(false);
    if (r.g) {
      const c = decodeConfig(r.g, configRef.current);
      if (c) setConfig({ ...configRef.current, ...c });
    }
    if (r.code) setTimeout(() => reportUrlUnlock(doUnlock(r.code)), 250);
    else notify('Game settings loaded ✓', 'info');
  };

  const join = (name, avatar) => {
    setPlayer(newPlayer(name, avatar));
    setRevealed(new Set());
    if (pendingCode) {
      const code = pendingCode;
      store.del(KEY_PENDING);
      setPendingCode(null);
      setTimeout(() => reportUrlUnlock(doUnlock(code)), 500);
    }
  };

  const hostGear = (
    <div className="safe-x pb-2 flex justify-end" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
      <button
        onClick={() => setModal('host')}
        aria-label="Host panel"
        className="w-12 h-12 rounded-full flex items-center justify-center text-ivory-50/35 hover:text-ivory-50/80"
        data-testid="host-gear"
      >
        <Settings className="w-5 h-5" />
      </button>
    </div>
  );
  const hostPanel = (
    <HostPanel
      open={modal === 'host'}
      onClose={() => setModal(null)}
      config={config}
      onSave={(d) => {
        setConfig(d);
        notify('Host settings saved ✓');
      }}
      onPrint={() => {
        setModal(null);
        setPrinting(true);
      }}
      onReset={() => {
        [KEY_PLAYER, KEY_CONFIG, KEY_PENDING].forEach((k) => store.del(k));
        setConfig({ ...DEFAULT_CONFIG });
        store.del(KEY_CONFIG);
        setPlayer(null);
        setPendingCode(null);
        setModal(null);
        notify('Local game data erased', 'info');
      }}
    />
  );

  if (printing) return <PrintView config={config} onClose={() => setPrinting(false)} />;

  if (!player) {
    return (
      <>
        <div className="felt-bg">
          <Welcome onJoin={join} pendingCode={pendingCode} storageOk={store.ok} inApp={inApp} install={install} onInstall={openInstall} onRestore={restoreFrom} />
          {hostGear}
        </div>
        {hostPanel}
        <InstallSheet open={modal === 'install'} onClose={() => setModal(null)} player={null} config={config} />
        <ConfettiCanvas />
        <Toast toast={toast} />
      </>
    );
  }

  const count = player.slots.filter(Boolean).length;
  const hand = describeHand(player.slots);
  const keys = keyCards(player.slots);
  const t = player.trade || {};
  const tradeLabel = t.offer ? 'Finish Your Trade' : t.used ? 'Trade Used ✓' : '1-Time Player Trade';

  return (
    <div className="felt-bg">
      <Header player={player} hand={hand} count={count} onRankings={() => setModal('rankings')} onMenu={() => setModal('settings')} />
      <main className="safe-x safe-bottom pt-4">
        <div className="max-w-md sm:max-w-2xl mx-auto space-y-4">
          {(inApp || !store.ok) && <PlatformWarning inApp={inApp} storageOk={store.ok} />}
          {!bannerHidden && (
            <div className="rounded-2xl bg-ivory-50/10 border border-gold-400/50 p-3 flex gap-3 items-start" data-testid="tab-tip">
              <span className="text-2xl" aria-hidden="true">💡</span>
              <p className="flex-1 font-semibold leading-snug">
                {install.installed
                  ? 'Tip: Use ‘Scan Station QR’ or ‘Enter Station Code’ below. Don’t use the phone’s Camera app: it opens the browser, not this app.'
                  : 'Tip: Keep this tab open in Safari/Chrome and use the ‘Enter Station Code’ button below!'}
              </p>
              <button
                aria-label="Hide tip"
                className="w-10 h-10 -m-1 rounded-full flex items-center justify-center hover:bg-white/10 shrink-0"
                onClick={() => {
                  setBannerHidden(true);
                  sessionSet(KEY_BANNER, '1');
                }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          <section aria-label="Your cards" className="flex flex-wrap justify-center gap-3 sm:gap-4 py-2">
            {player.slots.map((c, i) => (
              <div key={i} className="w-[29%] sm:w-[17%]">
                <CardSlot station={i + 1} card={c} revealed={revealed.has(i)} highlight={!!c && keys.has(c)} />
              </div>
            ))}
          </section>

          <div className="space-y-4 max-w-md mx-auto">
            <BigButton onClick={() => setModal('unlock')} testId="enter-code-btn" className="min-h-[72px] text-xl">
              <KeyRound className="w-6 h-6" />
              <span className="flex flex-col leading-tight">
                <span>Enter Station Code</span>
                <span className="text-sm font-semibold opacity-75">Unlock a Station Card</span>
              </span>
            </BigButton>

            <BigButton variant="ghost" onClick={() => setScanning(true)} testId="scan-btn">
              <ScanLine className="w-6 h-6 text-gold-300" /> Scan Station QR
            </BigButton>

            <BigButton variant={t.offer ? 'gold' : 'ivory'} onClick={() => setModal('trade')} disabled={count < 2 && !t.used && !t.offer} testId="trade-btn">
              {t.used ? <Check className="w-5 h-5" /> : <ArrowLeftRight className="w-5 h-5" />}
              {tradeLabel}
              {!t.used && !t.offer && (
                <span className="absolute -top-2 -right-2 rounded-full bg-suitred text-white text-xs font-black px-2 py-1 shadow" data-testid="trade-badge">
                  1 Left
                </span>
              )}
            </BigButton>
            {count < 2 && !t.used && <p className="-mt-2 text-center text-sm text-ivory-100/70">Collect 2 cards to unlock trading.</p>}

            <BigButton variant="ghost" onClick={() => setShowdown(true)} testId="showdown-btn">
              <Trophy className="w-5 h-5 text-gold-300" /> Final Showdown {count < 5 ? `(${count}/5)` : ''}
            </BigButton>
          </div>
          <div className="h-4" />
        </div>
      </main>

      {hostGear}

      <UnlockModal open={modal === 'unlock'} onClose={() => setModal(null)} player={player} config={config} onSubmit={doUnlock} />
      <RankingsModal open={modal === 'rankings'} onClose={() => setModal(null)} />
      <TradeModal open={modal === 'trade'} onClose={() => setModal(null)} player={player} setPlayer={setPlayer} onCardChanged={animateReveal} notify={notify} />
      <SettingsModal
        open={modal === 'settings'}
        onClose={() => setModal(null)}
        player={player}
        config={config}
        onRestore={restoreFrom}
        install={install}
        onInstall={openInstall}
        onLeave={() => {
          setPlayer(null);
          setModal(null);
        }}
      />
      {hostPanel}
      <InstallSheet open={modal === 'install'} onClose={() => setModal(null)} player={player} config={config} />
      <ScannerModal
        open={scanning}
        onClose={() => setScanning(false)}
        onResult={onScan}
        onTypeInstead={() => {
          setScanning(false);
          setModal('unlock');
        }}
      />
      <Showdown open={showdown} onClose={() => setShowdown(false)} player={player} />
      <ConfettiCanvas />
      <Toast toast={toast} />
    </div>
  );
}
