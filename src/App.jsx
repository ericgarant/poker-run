import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  HelpCircle,
  KeyRound,
  Lightbulb,
  Lock,
  LogOut,
  Menu,
  Minus,
  PartyPopper,
  Printer,
  RotateCcw,
  Save,
  ScanLine,
  Settings,
  Share,
  Share2,
  ShieldCheck,
  Sparkles,
  SquarePlus,
  TrendingDown,
  TrendingUp,
  Trophy,
  Undo2,
  Users,
  X,
  Popcorn,
  Camera,
  Sofa,
  VenetianMask,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { installAudioUnlock, isMuted, onMuteChange, play, setMuted } from './sound.js';

import {
  DEFAULT_CONFIG,
  HELLOS_FOR_JOKER,
  MASTER_PIN,
  SUITS,
  RULES_VERSION,
  cardName,
  cardShort,
  cardWithArticle,
  CODE_VERSION,
  categoryName,
  confirmCode,
  formatTradeCode,
  isLegacyTradeCode,
  parseTradeCode,
  tradeCode,
  handFromNumbers,
  handToNumbers,
  dealTwo,
  keepFromDeal,
  jokerSwap,
  codeFromScan,
  dealerCode,
  dealerName,
  decodeConfig,
  decodeSave,
  describeHand,
  drawNext,
  encodeConfig,
  encodeSave,
  encodeHandCode,
  decodeAnyHand,
  evaluate5,
  formatCode,
  helloCode,
  isCustomConfig,
  isDefaultPrompt,
  keyCards,
  medalFor,
  matchStation,
  newPlayer,
  normalizeCodeInput,
  normalizePlayer,
  normalizeWord,
  offerCode,
  packParts,
  parseCard,
  parseOfferCode,
  parseReturnCode,
  plainText,
  qrPayload,
  rankLabel,
  readQr,
  returnCode,
  stationName,
  stationPrompt,
  tradeReceipt,
  unpackParts,
  verifyHand,
} from './game.js';
import { tr, _STRINGS } from './strings.js';

// The tests import the game logic from here too.
export * from './game.js';
export { tr, _STRINGS };

/* =====================================================================
 * 2. BROWSER HELPERS (storage, confetti bus, platform detection)
 * ===================================================================== */

const KEY_PLAYER = 'pokerrun.player.v1';
const KEY_CONFIG = 'pokerrun.config.v1';
const KEY_PENDING = 'pokerrun.pendingCode';
const KEY_BANNER = 'pokerrun.bannerHidden';
const KEY_JOINS = 'pokerrun.joins';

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
      // Settings saved before v2 defaulted dealers to personal codes; the default is now one shared PIN.
      if (c.v !== 2) delete c.dealerMode;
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
    return normalizePlayer(p);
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
  xs: { corner: 'text-[11px] leading-none', cs: 'w-2 h-2', center: 'w-4 h-4', face: 'text-sm', ring: '', pad: 'p-[3px]', round: 'rounded-[5px]' },
  sm: { corner: 'text-sm leading-none', cs: 'w-3 h-3', center: 'w-6 h-6 sm:w-9 sm:h-9', face: 'text-lg sm:text-2xl', ring: 'w-[50%]', pad: 'p-1', round: 'rounded-lg' },
  md: { corner: 'text-xl leading-none', cs: 'w-3.5 h-3.5', center: 'w-10 h-10', face: 'text-2xl', ring: 'w-[52%]', pad: 'p-1.5', round: 'rounded-xl' },
  lg: { corner: 'text-2xl leading-none', cs: 'w-5 h-5', center: 'w-16 h-16', face: 'text-5xl', ring: 'w-[56%]', pad: 'p-2.5', round: 'rounded-2xl' },
};

/** Ivory card face. Fills its parent; give the parent an aspect ratio. */
export function CardFace({ card, size = 'md', highlight = false }) {
  const { r, s } = parseCard(card);
  const foil = r >= 11 && (size === 'md' || size === 'lg');
  const z = CARD_SIZES[size];
  const red = s === 'H' || s === 'D';
  const ink = red ? 'text-suitred' : 'text-ink';
  const isFace = r >= 11 && r <= 13;
  const corner = (
    <>
      <span className={`${z.corner} font-black tracking-[-0.04em]`}>{rankLabel(r)}</span>
      <SuitIcon suit={s} className={`${z.cs} mt-[2px]`} />
    </>
  );
  return (
    <div
      className={`ivory-card relative w-full h-full ${z.round} ${z.pad} select-none font-display ${foil ? 'foil' : ''} ${highlight ? 'gold-ring' : 'shadow-[0_4px_14px_rgba(0,0,0,0.35)]'}`}
      role="img"
      aria-label={cardName(card)}
    >
      <div className={`absolute top-[5%] left-[7%] flex flex-col items-center ${ink}`}>{corner}</div>
      <div className={`absolute bottom-[5%] right-[7%] flex flex-col items-center rotate-180 ${ink}`}>{corner}</div>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {isFace ? (
          // Court cards: the letter in a gold ring, suit beneath, so K/Q/J read differently from aces and pips.
          <div className={`${z.ring ? `${z.ring} aspect-square rounded-full ring-2 ring-gold-500/70 bg-gold-300/15` : ''} flex flex-col items-center justify-center ${ink}`}>
            <span className={`${z.face} font-black leading-none`}>{rankLabel(r)}</span>
            <SuitIcon suit={s} className={`${z.cs} mt-0.5`} />
          </div>
        ) : (
          <SuitIcon suit={s} className={z.center} />
        )}
      </div>
    </div>
  );
}

/** Each station has its own card back: colour + emblem (1 snacks, 2 photos, 3 couch, 4–5 the Secret Dealers). */
const STATION_THEMES = [
  { Icon: Popcorn, bg: '#7a1a24' },
  { Icon: Camera, bg: '#173a63' },
  { Icon: Sofa, bg: '#4a2460' },
  { Icon: VenetianMask, bg: '#17191b' },
  { Icon: VenetianMask, bg: '#17191b' },
];
function stationTheme(station) {
  return STATION_THEMES[(station - 1 + 5) % 5] || STATION_THEMES[0];
}
export function trailName(i) {
  return tr('trailNames').split('|')[i] || stationName(i);
}

function CardBack({ station, size = 'md', label }) {
  const big = size === 'md' || size === 'lg';
  const { Icon, bg } = stationTheme(station);
  return (
    <div
      className="station-back relative w-full h-full rounded-xl shadow-[0_4px_14px_rgba(0,0,0,0.4)] ring-2 ring-ivory-100/80 flex items-center justify-center select-none"
      style={{ backgroundColor: bg }}
    >
      <div className="absolute inset-[7%] rounded-lg border-2 border-gold-400/70" />
      <div className="relative flex flex-col items-center text-gold-300 font-display">
        <Icon className={big ? 'w-8 h-8 mb-1' : 'w-4 h-4'} aria-hidden="true" />
        {big && <span className={`${label ? 'text-5xl' : 'text-2xl'} font-black leading-none gold-text`}>{label || station}</span>}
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

function QRCodeSVG({ text, className = 'w-32 h-32', ecl = 'M' }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, ecl);
    // Uppercase, digits and a few signs fit QR's alphanumeric mode: about 40% fewer dots than bytes.
    qr.addData(text, /^[0-9A-Z $%*+\-./:]+$/.test(text) ? 'Alphanumeric' : 'Byte');
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < count; r++)
      for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { path: d, n: count + 8 };
  }, [text, ecl]);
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

/**
 * One hook for every overlay (sheet, showdown, scanner):
 * - Back button / iOS swipe-back closes the TOP overlay instead of leaving the game
 *   (all open overlays share one history entry; closing from the UI pops it again),
 * - focus moves in, Tab stays inside, Escape closes the top overlay, focus is restored.
 */
const overlayStack = [];
let selfPops = 0; // popstates caused by our own history.back(), to ignore exactly once each
let backPending = false; // history.back() is async: never queue a second one before it lands
let popListening = false;
function listenForBack() {
  if (popListening) return;
  popListening = true;
  // One listener for the whole app: Back closes only the top overlay.
  window.addEventListener('popstate', () => {
    if (selfPops > 0) {
      selfPops -= 1;
      backPending = false;
      return;
    }
    const top = overlayStack[overlayStack.length - 1];
    if (top) top.onBack();
  });
}
function useOverlay(open, onClose, rootRef, initialRef) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    listenForBack();
    let closedByBack = false;
    const token = {
      onBack: () => {
        closedByBack = true;
        if (closeRef.current) closeRef.current();
      },
    };
    overlayStack.push(token);
    const isTop = () => overlayStack[overlayStack.length - 1] === token;
    try {
      if (!(window.history.state && window.history.state.pokerRunOverlay)) window.history.pushState({ pokerRunOverlay: true }, '');
    } catch {
      /* ignore */
    }
    const prev = document.activeElement;
    const el = rootRef && rootRef.current;
    const first = initialRef && initialRef.current;
    // Don't auto-focus text inputs (that would pop the phone keyboard unasked).
    if (first || el) (first || el).focus({ preventScroll: true });
    const onKey = (e) => {
      if (!isTop()) return;
      if (e.key === 'Escape') {
        if (closeRef.current) closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea,select,[tabindex]:not([tabindex="-1"])')].filter(
        (n) => n.offsetParent !== null
      );
      if (!items.length) return;
      const a = items[0];
      const z = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const i = overlayStack.indexOf(token);
      if (i >= 0) overlayStack.splice(i, 1);
      if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
      if (closedByBack) {
        // Back used up the shared entry: re-arm it for any overlay still open underneath.
        if (overlayStack.length) {
          try {
            window.history.pushState({ pokerRunOverlay: true }, '');
          } catch {
            /* ignore */
          }
        }
        return;
      }
      // Wait a tick: if another overlay opened in the same update (e.g. scanner → code sheet), keep the entry for it.
      setTimeout(() => {
        if (overlayStack.length === 0 && !backPending && window.history.state && window.history.state.pokerRunOverlay) {
          backPending = true;
          selfPops += 1;
          window.history.back();
          setTimeout(() => {
            backPending = false;
          }, 1000);
        }
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

/** Stop the page behind an overlay from scrolling (html *and* body, for iOS). */
function useScrollLock(open) {
  useEffect(() => {
    if (!open) return undefined;
    const h = document.documentElement.style.overflow;
    const b = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = h;
      document.body.style.overflow = b;
    };
  }, [open]);
}

/** Keep a focused field visible above the on-screen keyboard. */
function keepFieldVisible(e) {
  const t = e.target;
  if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
  setTimeout(() => {
    try {
      t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch {
      /* ignore */
    }
  }, 300);
}

function Modal({ open, onClose, title, icon, children, testId }) {
  const panelRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, panelRef);
  if (!open) return null;
  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60"
      onClick={(e) => e.target === e.currentTarget && onClose && onClose()}
      data-testid={testId}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onFocus={keepFieldVisible}
        className="modal-panel pop-in w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-felt-900 border-t-2 sm:border-2 border-gold-500/70 text-ivory-50 safe-bottom outline-none"
      >
        <div className="sticky top-0 z-10 flex items-center gap-2 px-4 pt-4 pb-3 bg-felt-800 border-b border-white/10">
          {icon}
          <h2 className="flex-1 font-display text-xl font-black leading-tight">{title}</h2>
          {onClose && (
            <button onClick={onClose} aria-label={tr('close')} className="btn-press w-12 h-12 -mr-2 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10">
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
    gold: 'bg-gradient-to-b from-gold-300 via-gold-400 to-gold-600 text-felt-950 shadow-[0_6px_0_#7a5a17,0_10px_20px_rgba(0,0,0,0.35)] active:translate-y-[4px] active:shadow-[0_2px_0_#7a5a17]',
    ivory: 'bg-ivory-50 text-felt-900 shadow-[0_5px_0_#c9bf9f,0_10px_18px_rgba(0,0,0,0.3)] active:translate-y-[3px] active:shadow-[0_2px_0_#c9bf9f]',
    ghost: 'bg-white/10 text-ivory-50 border-2 border-white/30 active:bg-white/20',
    red: 'bg-gradient-to-b from-red-600 to-red-800 text-white shadow-[0_5px_0_#5a0d14] active:translate-y-[3px] active:shadow-[0_2px_0_#5a0d14]',
  };
  // Disabled: a clearly "not yet" dashed outline instead of a muddy faded primary.
  const off = 'bg-none bg-white/5 text-ivory-100/90 border-2 border-dashed border-white/35 shadow-none';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      data-testid={testId}
      className={`btn-press relative w-full min-h-[58px] px-5 py-3 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 transition-all disabled:pointer-events-none ${disabled ? off : styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/** Renders **bold** and [[slot]] markers from translated strings. */
function Rich({ text, slots = {} }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\[\[\w+\]\])/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>;
        if (/^\[\[\w+\]\]$/.test(part)) return <React.Fragment key={i}>{slots[part.slice(2, -2)] || null}</React.Fragment>;
        return part;
      })}
    </>
  );
}

const inputCls =
  'w-full min-h-[56px] rounded-2xl bg-ivory-50 text-ink px-4 text-xl font-bold tracking-wider placeholder:text-ink/75 placeholder:font-normal placeholder:tracking-normal outline-none ring-2 ring-transparent focus:ring-4 focus:ring-gold-300';

/** Always-mounted live region at the top, so it never covers the hand or the buttons at the bottom. */
function Toast({ toast, onDismiss }) {
  const tone =
    toast && toast.tone === 'bad'
      ? 'bg-red-800 text-white border-2 border-red-300/70'
      : toast && toast.tone === 'info'
        ? 'bg-felt-950 text-ivory-50 border-2 border-ivory-100/50'
        : 'bg-felt-950 text-ivory-50 border-2 border-gold-400';
  return (
    <div
      role={toast && toast.tone === 'bad' ? 'alert' : 'status'}
      aria-live={toast && toast.tone === 'bad' ? 'assertive' : 'polite'}
      className="fixed left-0 right-0 z-[95] flex justify-center px-4 pointer-events-none"
      style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}
    >
      {toast && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={`${toast.msg} (${tr('dismiss')})`}
          className={`pop-in pointer-events-auto max-w-md w-full rounded-2xl px-4 py-3 flex items-center gap-3 text-left font-bold text-lg shadow-[0_8px_24px_rgba(0,0,0,0.45)] ${tone}`}
          data-testid="toast"
        >
          {toast.tone === 'bad' ? <AlertTriangle className="w-6 h-6 shrink-0" /> : <Check className="w-6 h-6 shrink-0 text-gold-300" />}
          <span className="flex-1">{toast.msg}</span>
        </button>
      )}
    </div>
  );
}

/* =====================================================================
 * 4. SCREENS & MODALS
 * ===================================================================== */

const AVATARS = ['🦊', '🐼', '🐸', '🦄', '🐙', '🦁', '🐯', '🐨', '🐵', '🐧', '🦖', '🐢', '🐝', '🦋', '🌻', '🍕', '🚀', '⭐', '🎩', '👑'];

function Welcome({ onJoin, pendingCode, storageOk, inApp, install, onInstall, onRestore, onDealer }) {
  const [name, setName] = useState('');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [avatar, setAvatar] = useState('🦊');
  const can = name.trim().length >= 1;
  return (
    <main className="safe-top safe-x">
      <div className="relative max-w-md mx-auto pt-2">
        <div className="text-center pt-8">
          <div className="flex justify-center gap-1 mb-3" aria-hidden="true">
            {['AS', 'KH', 'QD', 'JC', 'TS'].map((c, i) => (
              <div key={c} className="w-12 aspect-[5/7]" style={{ transform: `rotate(${(i - 2) * 8}deg) translateY(${Math.abs(i - 2) * 5}px)` }}>
                <CardFace card={c} size="xs" />
              </div>
            ))}
          </div>
          <p className="uppercase tracking-[0.18em] text-gold-300 text-sm font-bold">{tr('familyParty')}</p>
          <h1 className="font-display text-5xl font-black gold-text leading-tight">Poker Run</h1>
          <p className="mt-2 text-ivory-100/90 text-lg">{tr('tagline')}</p>
        </div>

        {pendingCode && (
          <div className="mt-5 rounded-2xl bg-gold-400/15 border-2 border-gold-400/60 p-4 text-ivory-50">
            <p className="font-bold text-lg">{tr('foundCode', { code: String(pendingCode).toUpperCase() })}</p>
            <p className="mt-1 text-ivory-100/90">
              <Rich text={tr('foundCodeBody', { code: String(pendingCode).toUpperCase() })} />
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
            <span className="block text-lg font-bold mb-2">{tr('yourName')}</span>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              placeholder={tr('namePh')}
              autoComplete="given-name"
              enterKeyHint="done"
              data-testid="name-input"
            />
          </label>
          <div>
            <span className="block text-lg font-bold mb-2">{tr('pickAvatar')}</span>
            <div className="grid grid-cols-5 gap-2">
              {AVATARS.map((a) => (
                <button
                  type="button"
                  key={a}
                  onClick={() => setAvatar(a)}
                  aria-label={tr('avatarAria', { a })}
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
          {/* Join stays reachable at the bottom of the screen while scrolling through avatars. */}
          <div className="sticky bottom-0 z-10 -mx-4 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-felt-950 via-felt-950/95 to-transparent">
            <BigButton type="submit" disabled={!can} testId="join-btn">
              <span className="text-2xl">{avatar}</span> {tr('join')}
            </BigButton>
          </div>
        </form>

        <div className="mt-2 pb-2 flex flex-col items-center gap-2">
          <button className="w-full min-h-[48px] underline text-ivory-100/90 font-semibold" onClick={() => setRestoreOpen(true)} data-testid="welcome-restore">
            {tr('restoreLink')}
          </button>
          <button
            onClick={onDealer}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 underline text-ivory-100/90 font-semibold"
            data-testid="welcome-dealer"
          >
            <KeyRound className="w-5 h-5 text-gold-300 shrink-0" />
            {tr('imDealer')}
          </button>
          {!install.installed && (
            <button
              onClick={onInstall}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 underline text-ivory-100/90 font-semibold"
              data-testid="welcome-install"
            >
              <Download className="w-5 h-5 text-gold-300 shrink-0" />
              {tr('installTitle')}
            </button>
          )}
        </div>

        <Modal open={restoreOpen} onClose={() => setRestoreOpen(false)} title={tr('restoreTitle')} icon={<RotateCcw className="w-6 h-6 text-gold-300" />} testId="welcome-restore-modal">
          <p className="mb-3 text-ivory-100/90">{tr('restoreHelp')}</p>
          <RestoreForm
            onRestore={(d) => {
              setRestoreOpen(false);
              onRestore(d);
            }}
          />
        </Modal>
      </div>
    </main>
  );
}

function PlatformWarning({ inApp, storageOk }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-2xl bg-red-800 border-2 border-red-300/60 p-4 text-white">
      <div className="flex gap-2 items-start">
        <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
        <div>
          {inApp ? (
            <p className="font-bold">{tr('inAppWarn')}</p>
          ) : null}
          {!storageOk ? <p className="font-bold">{tr('noStorage')}</p> : null}
          {inApp && (
            <button
              className="btn-press mt-2 min-h-[48px] px-4 rounded-xl bg-white text-red-800 font-bold inline-flex items-center gap-2"
              onClick={async () => setCopied(await copyText(defaultBaseUrl()))}
            >
              <Copy className="w-4 h-4" /> {copied ? tr('linkCopied') : tr('copyGameLink')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Top bar: who you are, how many cards, the menu, and the trail of five station chips. */
function TopBar({ player, count, onMenu, onStation }) {
  return (
    <header className="safe-top safe-x pb-2 bg-felt-950/85 border-b border-gold-500/30">
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 shrink-0 rounded-full bg-ivory-50/10 ring-2 ring-gold-400 flex items-center justify-center text-2xl" aria-hidden="true">
            {player.avatar}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-black text-xl leading-tight line-clamp-2 break-words" data-testid="player-name">
              {player.name}
            </h1>
            <div className="text-ivory-100/90 font-semibold text-sm whitespace-nowrap" data-testid="card-count">
              {tr('cardsCount', { n: count })}
            </div>
          </div>
          <button onClick={onMenu} aria-label={tr('menuAria')} className="btn-press w-12 h-12 shrink-0 rounded-full bg-white/10 border border-white/30 flex items-center justify-center" data-testid="menu-btn">
            <Menu className="w-6 h-6" />
          </button>
        </div>
        <StationTrail player={player} onStation={onStation} />
      </div>
    </header>
  );
}

function StationTrail({ player, onStation }) {
  const next = player.slots.findIndex((c) => !c);
  return (
    <ol className="mt-2 grid grid-cols-5 gap-1" aria-label={tr('fiveStations')}>
      {player.slots.map((c, i) => {
        const { Icon } = STATION_THEMES[i];
        const name = trailName(i);
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => onStation(i)}
              className="btn-press w-full min-h-[56px] flex flex-col items-center gap-1 rounded-xl"
              aria-label={tr(c ? 'trailDone' : 'trailTodo', { n: i + 1, name })}
              data-testid={`trail-${i + 1}`}
              data-done={c ? '1' : '0'}
            >
              <span className={`chip relative ${c ? 'on' : i === next ? 'next' : ''}`}>{c ? <Check className="w-5 h-5" strokeWidth={3} /> : <Icon className="w-5 h-5" />}</span>
              <span className={`text-[11px] leading-tight font-bold ${c ? 'text-gold-300' : 'text-ivory-100/80'}`}>{name}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** The middle of the table: your best hand, a ten-step strength ladder, and what to do next. */
function HandStage({ hand, count, onRankings, onShowdown, tradePending, onTrade, player, config, onStation, onScan, extra = null }) {
  const next = player.slots.findIndex((c) => !c);
  const lit = hand.cat < 0 ? 0 : hand.cat + 1;
  return (
    <section className="flex-1 flex flex-col items-center justify-center text-center px-4 py-3 gap-2" aria-live="polite">
      <p className="text-xs uppercase tracking-[0.18em] text-gold-300 font-bold">{tr('bestHand')}</p>
      <h2 className={`font-display font-black leading-tight text-[clamp(28px,8.5vw,40px)] ${hand.made ? 'gold-text' : 'text-ivory-50'}`} data-testid="best-hand" key={hand.title}>
        <span className="land inline-block">{hand.title}</span>
      </h2>
      <button type="button" onClick={onRankings} className="btn-press flex flex-col items-center gap-1.5 min-h-[48px] px-3 rounded-xl" aria-label={tr('ladderAria', { n: lit })} data-testid="rankings-btn">
        <span className="ladder" aria-hidden="true">
          {Array.from({ length: 10 }).map((_, i) => (
            <span key={i} className={i < lit ? 'on' : ''} />
          ))}
        </span>
        <span className="text-xs font-bold text-ivory-100/80 underline underline-offset-2">{tr('rankingsBtn')}</span>
      </button>
      {tradePending && (
        <button type="button" onClick={onTrade} className="btn-press mt-1 min-h-[48px] px-4 rounded-full bg-gold-400/15 border-2 border-gold-400 font-bold text-gold-300" data-testid="trade-pill">
          {tr('tradeOpenPill')}
        </button>
      )}
      {next >= 0 && !tradePending && (
        <div className="w-full max-w-sm mt-3 rounded-2xl bg-felt-950/55 border border-white/20 p-3 text-left flex gap-3 items-start" data-testid="next-station">
          {React.createElement(STATION_THEMES[next].Icon, { className: 'w-7 h-7 text-gold-300 shrink-0 mt-0.5', 'aria-hidden': true })}
          <div className="flex-1 min-w-0">
            <div className="font-bold leading-tight">{tr('nextStation', { name: stationName(next) })}</div>
            <p className="text-sm text-ivory-100/85 leading-snug mt-0.5">{next >= 3 ? stationPrompt(config, next) : tr('nextHouseHelp')}</p>
            <button type="button" onClick={() => (next >= 3 ? onStation(next) : onScan())} className="btn-press mt-2 min-h-[44px] px-4 rounded-full bg-gold-400 text-felt-950 font-bold text-sm">
              {next >= 3 ? tr('nextDealerBtn') : tr('nextHouseBtn')}
            </button>
          </div>
        </div>
      )}
      {extra}
      {count === 5 && !tradePending && (
        <div className="w-full max-w-xs mt-2 space-y-2">
          <p className="font-bold text-ivory-100/90">{tr('handComplete')}</p>
          <BigButton onClick={onShowdown} className="pulse-gold" testId="to-showdown">
            <Trophy className="w-5 h-5" /> {tr('toShowdown')}
          </BigButton>
        </div>
      )}
    </section>
  );
}

/** Display order: pairs and sets together, high to low; empty stations after. Keys stay the station index. */
function fanOrder(slots) {
  const counts = {};
  slots.forEach((c) => c && (counts[parseCard(c).r] = (counts[parseCard(c).r] || 0) + 1));
  const filled = slots.map((c, i) => ({ c, i })).filter((x) => x.c);
  filled.sort((x, y) => {
    const rx = parseCard(x.c).r;
    const ry = parseCard(y.c).r;
    return counts[ry] - counts[rx] || ry - rx || x.i - y.i;
  });
  return [...filled, ...slots.map((c, i) => ({ c, i })).filter((x) => !x.c)];
}

function HandFan({ player, revealed, keys, onCard, onOffer, picking }) {
  const order = fanOrder(player.slots);
  const drag = useRef(null);
  const lastSwipe = useRef(0); // a swipe-up also fires a click: ignore that one
  const down = (e, i) => {
    drag.current = { i, y: e.clientY, dy: 0, el: e.currentTarget };
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // keep following the finger above the hand
    } catch {
      /* ignore */
    }
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    d.dy = Math.min(0, e.clientY - d.y);
    if (d.dy < -8) d.el.style.transform = `translateY(${Math.max(-90, d.dy * 0.7)}px)`;
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    d.el.style.transform = '';
    if (d.dy < -55 && !picking) {
      lastSwipe.current = Date.now();
      e.preventDefault();
      onOffer(d.i);
    }
  };
  return (
    <section className={`fan ${picking ? 'picking' : ''}`} aria-label={tr('yourCards')}>
      {order.map(({ c, i }, pos) => {
        const o = pos - 2;
        return (
          <div key={i} className="fan-item" data-slot={c ? i : undefined} style={{ '--o': o, '--a': Math.abs(o), zIndex: c ? 10 + pos : pos }}>
            {c ? (
              <button
                type="button"
                onPointerDown={(e) => down(e, i)}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => {
                  if (drag.current) drag.current.el.style.transform = '';
                  drag.current = null;
                }}
                onClick={() => {
                  if (Date.now() - lastSwipe.current < 500) return;
                  onCard(i);
                }}
                onContextMenu={(e) => e.preventDefault()}
                aria-label={cardName(c)}
                className={`btn-press ${picking ? 'ring-4 ring-gold-400 rounded-xl animate-pulse' : ''}`}
                style={{ touchAction: 'none' }}
                data-testid={`fan-card-${i + 1}`}
              >
                <CardSlot station={i + 1} card={c} revealed={revealed.has(i)} highlight={keys.has(c)} />
              </button>
            ) : (
              <div className="slot-empty" data-testid={`slot-${i + 1}`} data-card="" aria-label={tr('stationLocked', { n: i + 1 })}>
                {React.createElement(STATION_THEMES[i].Icon, { className: 'w-6 h-6', 'aria-hidden': true })}
                <span className="font-display font-black text-xl leading-none">{i + 1}</span>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** The Joker, waiting on the table: drag it onto a card in your hand, or tap it to pick the card. */
function JokerCard({ onDropOnSlot, onTap }) {
  const ref = useRef(null);
  const drag = useRef(null);
  return (
    <button
      ref={ref}
      type="button"
      className="joker-card btn-press"
      style={{ touchAction: 'none' }}
      aria-label={tr('jokerChipAria')}
      data-testid="joker-card"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, moved: false };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (Math.hypot(dx, dy) > 8) d.moved = true;
        if (d.moved && ref.current) ref.current.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 12}deg) scale(1.1)`;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (ref.current) ref.current.style.transform = '';
        if (!d) return;
        if (!d.moved) return onTap();
        ref.current.style.visibility = 'hidden';
        const under = document.elementFromPoint(e.clientX, e.clientY);
        ref.current.style.visibility = '';
        const slotEl = under && under.closest('[data-slot]');
        if (slotEl) onDropOnSlot(Number(slotEl.getAttribute('data-slot')));
      }}
      onPointerCancel={() => {
        drag.current = null;
        if (ref.current) ref.current.style.transform = '';
      }}
      onClick={(e) => {
        if (e.detail === 0) onTap(); // keyboard
      }}
    >
      <Sparkles className="w-6 h-6" aria-hidden="true" />
      <span className="font-display font-black text-sm leading-none">{tr('jokerChip')}</span>
    </button>
  );
}

function JokerConfirm({ open, card, onCancel, onConfirm }) {
  return (
    <Modal open={open} onClose={onCancel} title={card ? tr('jokerConfirmTitle', { card: cardName(card) }) : ''} icon={<Sparkles className="w-6 h-6 text-gold-300" />} testId="joker-confirm-modal">
      {card && (
        <div className="space-y-4 text-center">
          <div className="w-[min(40vw,150px)] aspect-[5/7] mx-auto">
            <CardFace card={card} size="md" />
          </div>
          <p>{tr('jokerConfirmHelp')}</p>
          <BigButton onClick={onConfirm} testId="joker-confirm">
            <Sparkles className="w-5 h-5" /> {tr('jokerConfirmBtn')}
          </BigButton>
          <BigButton variant="ghost" onClick={onCancel}>
            {tr('cancel')}
          </BigButton>
        </div>
      )}
    </Modal>
  );
}

function DockButton({ icon: Icon, label, badge, badgeRed, hot, dim, onClick, testId, badgeTestId, ariaLabel }) {
  return (
    <button type="button" onClick={onClick} className={`btn-press dock-btn ${hot ? 'hot' : ''} ${dim ? 'dim' : ''}`} data-testid={testId} aria-label={ariaLabel}>
      <span className="dock-ico">
        <Icon className="w-6 h-6" />
      </span>
      <span>{label}</span>
      {badge != null && badge !== '' && (
        <span className={`dock-badge ${badgeRed ? 'red' : ''}`} data-testid={badgeTestId}>
          {badge}
        </span>
      )}
    </button>
  );
}

/** A face-down card you peel open by dragging a corner (or tapping). Mystery cards stay shut until chosen. */
function PeelCard({ card, station, revealed, mystery, selected, onReveal, onSelect, ariaLabel, testId }) {
  const backRef = useRef(null);
  const flapRef = useRef(null);
  const drag = useRef(null);
  const setPeel = useCallback((p, animate) => {
    const A = 100 - p * 200;
    for (const el of [backRef.current, flapRef.current]) if (el) el.style.transition = animate ? 'clip-path 450ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
    if (backRef.current) backRef.current.style.clipPath = `polygon(0 0, 100% 0, 100% ${A}%, ${A}% 100%, 0 100%)`;
    if (flapRef.current) flapRef.current.style.clipPath = `polygon(100% ${A}%, ${A}% 100%, ${A}% ${A}%)`;
  }, []);
  useEffect(() => {
    setPeel(revealed ? 1 : 0, revealed);
  }, [revealed, setPeel]);
  const onDown = (e) => {
    if (revealed || mystery) return;
    drag.current = { x: e.clientX, y: e.clientY, p: 0, moved: false, w: e.currentTarget.offsetWidth || 140 };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (dist > 6) d.moved = true;
    d.p = Math.min(0.5, dist / (d.w * 1.3));
    setPeel(d.p, false);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (revealed || mystery) {
      onSelect();
      return;
    }
    if (!d) return;
    if (!d.moved || d.p >= 0.22) onReveal();
    else setPeel(0, true);
  };
  return (
    <button
      type="button"
      className={`peel-card relative w-full aspect-[5/7] rounded-xl transition-transform ${selected ? '-translate-y-3' : ''}`}
      style={{ touchAction: 'none' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => {
        drag.current = null;
        if (!revealed) setPeel(0, true);
      }}
      onClick={(e) => {
        if (e.detail !== 0) return; // pointer taps are handled above; this is the keyboard
        if (revealed || mystery) onSelect();
        else onReveal();
      }}
      aria-label={ariaLabel}
      aria-pressed={selected}
      data-testid={testId}
      data-card={revealed ? card : ''}
    >
      <div className={`absolute inset-0 rounded-xl ${selected ? 'gold-ring' : ''}`}>{revealed || !mystery ? <CardFace card={card} size="lg" highlight={selected} /> : null}</div>
      <div ref={backRef} className="absolute inset-0" style={{ visibility: revealed ? 'hidden' : 'visible', transitionProperty: 'clip-path' }}>
        <CardBack station={station + 1} size="lg" label={mystery ? '?' : undefined} />
      </div>
      <div ref={flapRef} className="peel-flap absolute inset-0 rounded-xl" style={{ visibility: revealed ? 'hidden' : 'visible' }} />
      {selected && (
        <span className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-gold-400 text-felt-950 flex items-center justify-center shadow-lg" aria-hidden="true">
          <Check className="w-6 h-6" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/**
 * The deal: a station gives two cards. House stations (1–3): both face down, peel them, keep one.
 * Secret Dealers (4–5): one face up, one hidden; take the sure card or gamble. The other card burns.
 * The deal is saved before anything is shown, so closing the app can't re-deal it.
 */
function DealSheet({ player, onKeep }) {
  const deal = player.deal;
  const dealer = deal.station >= 3;
  const [rev, setRev] = useState(() => [dealer, false]);
  const [sel, setSel] = useState(null);
  const [outcome, setOutcome] = useState('');
  const [busy, setBusy] = useState(false);
  const rootRef = useRef(null);
  useScrollLock(true);
  useEffect(() => {
    play('deal');
    if (rootRef.current) rootRef.current.focus({ preventScroll: true });
  }, []);
  const cards = deal.cards;
  const current = player.slots.filter(Boolean);
  const reveal = (i) => {
    if (rev[i]) return;
    play('flip');
    buzz(15);
    setRev((r) => r.map((x, k) => (k === i ? true : x)));
  };
  const choose = (i) => {
    if (busy) return;
    if (!dealer && !(rev[0] && rev[1])) {
      // house station: look at both before choosing
      if (!rev[i]) reveal(i);
      return;
    }
    play('tap');
    setSel(i);
  };
  const keep = () => {
    if (sel === null || busy) return;
    setBusy(true);
    play('chip');
    if (dealer) {
      // show the hidden card either way, then settle
      if (!rev[1]) {
        play('flip');
        setRev([true, true]);
      }
      setOutcome(sel === 1 ? tr('dealGot', { card: cardWithArticle(cards[1]) }) : tr('dealMissed', { card: cardWithArticle(cards[1]) }));
      setTimeout(() => onKeep(sel), 1500);
    } else setTimeout(() => onKeep(sel), 250);
  };
  let preview = '';
  let note = '';
  if (outcome) preview = outcome;
  else if (sel !== null) {
    if (dealer && sel === 1) {
      preview = tr('dealMystery');
      note = tr('dealMysteryNote', { card: cardShort(cards[0]) });
    } else {
      const after = describeHand([...current, cards[sel]]);
      preview = tr('dealPreview', { card: cardShort(cards[sel]), hand: after.title });
      note = dealer ? tr('dealAfterNote') : tr('dealBurnNote', { card: cardShort(cards[1 - sel]) });
    }
  } else if (dealer) preview = tr('dealPickDealer');
  else if (rev[0] && rev[1]) preview = tr('dealPick');
  else preview = rev[0] || rev[1] ? tr('dealPeelOther') : tr('dealPeelBoth');
  const { Icon } = STATION_THEMES[deal.station];
  return (
    <div ref={rootRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={stationName(deal.station)} className="fixed inset-0 z-[65] felt-bg overflow-y-auto outline-none" data-testid="deal-sheet" data-station={deal.station + 1}>
      <div className="min-h-full safe-top safe-bottom safe-x flex flex-col items-center text-center">
        <div className="mt-4 flex items-center gap-2 text-gold-300">
          <Icon className="w-7 h-7" aria-hidden="true" />
          <span className="font-display font-black text-2xl leading-tight">
            Station {deal.station + 1} · {stationName(deal.station)}
          </span>
        </div>
        <p className="mt-2 max-w-sm text-ivory-100/90">{dealer ? tr('dealDealerHelp') : tr('dealHouseHelp')}</p>
        <div className="mt-6 grid grid-cols-2 gap-4 w-full max-w-[380px]">
          {cards.map((c, i) => {
            const mystery = dealer && i === 1 && !rev[1];
            return (
              <div key={c} className="flex flex-col items-center gap-2">
                <PeelCard
                  card={c}
                  station={deal.station}
                  revealed={rev[i]}
                  mystery={mystery}
                  selected={sel === i}
                  onReveal={() => reveal(i)}
                  onSelect={() => choose(i)}
                  ariaLabel={rev[i] ? tr('dealChooseAria', { card: cardName(c) }) : mystery ? tr('dealHiddenAria') : tr('dealCardAria', { n: i + 1 })}
                  testId={`deal-card-${i + 1}`}
                />
                {dealer && <span className="text-sm font-bold text-ivory-100/80">{i === 0 ? tr('dealVisible') : tr('dealHidden')}</span>}
              </div>
            );
          })}
        </div>
        <div className="mt-6 min-h-[64px] max-w-sm" aria-live="polite" data-testid="deal-preview">
          <p className="font-bold text-lg leading-snug">{preview}</p>
          {note && <p className="text-ivory-100/80 text-sm mt-1">{note}</p>}
        </div>
        <div className="w-full max-w-sm mt-2">
          <BigButton disabled={sel === null || busy} onClick={keep} testId="deal-keep">
            {dealer && sel === 1 ? tr('dealGamble') : tr('dealKeep')}
          </BigButton>
        </div>
        <div className="mt-auto pt-6 pb-2 w-full max-w-sm">
          <div className="text-xs uppercase tracking-[0.18em] font-bold text-gold-300">{tr('dealYourHand')}</div>
          <div className="mt-2 flex justify-center gap-1.5 min-h-[50px]">
            {current.length ? <MiniHand cards={current} width="w-9" /> : <span className="text-ivory-100/70">—</span>}
          </div>
          <div className="mt-1 font-bold text-ivory-100/90">{describeHand(current).title}</div>
        </div>
      </div>
    </div>
  );
}

/** Look closer: the card large, tilting under your finger, with where it came from. */
function CardZoom({ open, onClose, card, station, actions = [] }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeRef);
  useEffect(() => {
    if (open) setTilt({ x: 0, y: 0 });
  }, [open]);
  if (!open || !card) return null;
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: Math.max(-0.5, Math.min(0.5, px)), y: Math.max(-0.5, Math.min(0.5, py)) });
  };
  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={cardName(card)}
      tabIndex={-1}
      className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center gap-5 p-6 outline-none modal-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-testid="card-zoom"
    >
      <div className="card-scene" style={{ perspective: '900px' }} onPointerMove={onMove} onPointerLeave={() => setTilt({ x: 0, y: 0 })}>
        <div className="zoom-card aspect-[5/7] pop-in" style={{ transform: `rotateY(${tilt.x * 22}deg) rotateX(${-tilt.y * 22}deg)` }}>
          <CardFace card={card} size="lg" />
        </div>
      </div>
      <div className="text-center">
        <div className="font-display font-black text-3xl">{cardName(card)}</div>
        <div className="text-ivory-100/80 font-semibold">{tr('zoomFrom', { n: station + 1, name: stationName(station) })}</div>
      </div>
      {actions.length > 0 && (
        <div className="w-full max-w-xs space-y-2">
          {actions.map((a) => (
            <BigButton key={a.id} variant={a.primary ? 'gold' : 'ivory'} onClick={a.onClick} disabled={a.disabled} testId={`zoom-${a.id}`}>
              {a.icon} {a.label}
            </BigButton>
          ))}
        </div>
      )}
      <button ref={closeRef} type="button" onClick={onClose} className="btn-press min-h-[52px] px-6 rounded-full bg-white/10 border-2 border-white/30 font-bold" data-testid="zoom-close">
        {tr('zoomClose')}
      </button>
    </div>
  );
}

const RANKING_EXAMPLES = [
  { cat: 9, cards: ['AS', 'KS', 'QS', 'JS', 'TS'], tip: 'tip9' },
  { cat: 8, cards: ['9H', '8H', '7H', '6H', '5H'], tip: 'tip8' },
  { cat: 7, cards: ['7C', '7D', '7H', '7S', 'KD'], tip: 'tip7' },
  { cat: 6, cards: ['JS', 'JH', 'JD', '4C', '4S'], tip: 'tip6' },
  { cat: 5, cards: ['AD', 'JD', '8D', '6D', '2D'], tip: 'tip5' },
  { cat: 4, cards: ['TC', '9D', '8S', '7H', '6C'], tip: 'tip4' },
  { cat: 3, cards: ['8S', '8H', '8D', 'KC', '3S'], tip: 'tip3' },
  { cat: 2, cards: ['KH', 'KC', '7D', '7S', '2H'], tip: 'tip2' },
  { cat: 1, cards: ['QS', 'QD', '9C', '5H', '3D'], tip: 'tip1' },
  { cat: 0, cards: ['AH', 'JC', '8D', '5S', '2C'], tip: 'tip0' },
];

function RankingsModal({ open, onClose, current = -1 }) {
  return (
    <Modal open={open} onClose={onClose} title={tr('rankingsTitle')} icon={<HelpCircle className="w-6 h-6 text-gold-300" />} testId="rankings-modal">
      <p className="text-ivory-100/90 mb-3">{tr('rankingsIntro')}</p>
      <ol className="space-y-2">
        {RANKING_EXAMPLES.map((ex, i) => (
          <li key={ex.cat} className={`rounded-2xl p-3 flex items-center gap-3 ${ex.cat === current ? 'bg-gold-400/20 border-2 border-gold-400' : 'bg-white/5 border border-white/10'}`} aria-current={ex.cat === current ? 'true' : undefined}>
            <span className="w-7 text-center font-display font-black text-2xl text-gold-300 shrink-0">{10 - i}</span>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-lg leading-tight">{categoryName(ex.cat)}</div>
              <div className="text-sm text-ivory-100/90 leading-snug">{tr(ex.tip)}</div>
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

function UnlockModal({ open, onClose, player, config, onSubmit, initialStation = null }) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [focusDealer, setFocusDealer] = useState(null);
  const inputRef = useRef(null);
  const msgRef = useRef(null);
  useEffect(() => {
    // Keep the message (and the field above it) in view when an error appears.
    if (msg && msgRef.current) msgRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [msg, shakeKey]);
  useEffect(() => {
    // Reset when the sheet closes (not when it opens), so fast typing right after opening is never wiped.
    if (!open) {
      setCode('');
      setMsg(null);
      setFocusDealer(null);
    } else if (initialStation !== null && initialStation >= 3 && !player.slots[initialStation]) {
      // Opened from a Secret Dealer chip: go straight to that dealer's PIN.
      setFocusDealer(initialStation);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = (e) => {
    e && e.preventDefault();
    const r = onSubmit(code);
    if (r.status !== 'ok') play(r.status === 'dup' ? 'tap' : 'bad');
    if (r.status === 'ok') {
      onClose();
    } else if (r.status === 'dup') {
      setMsg({ tone: 'info', text: tr('already', { n: r.station + 1 }) });
    } else if (r.status === 'master') {
      setMsg({ tone: 'bad', text: tr('masterPin') });
      setShakeKey((k) => k + 1);
    } else {
      setMsg({ tone: 'bad', text: focusDealer !== null ? tr('notQuitePin') : tr('notQuite') });
      setShakeKey((k) => k + 1);
    }
  };
  const isPinMode = focusDealer !== null;

  return (
    <Modal open={open} onClose={onClose} title={tr('unlockTitle')} icon={<KeyRound className="w-6 h-6 text-gold-300" />} testId="unlock-modal">
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block font-bold text-lg mb-2">{isPinMode ? tr(config.dealerMode === 'personal' ? 'dealerCodeLbl' : 'dealerPin', { n: focusDealer - 2 }) : tr('enterCode')}</span>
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
                aria-label={tr('pinAria')}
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
                placeholder={tr('codePh')}
                data-testid="code-input"
                aria-label={tr('codeAria')}
              />
            )}
          </div>
        </label>
        {isPinMode && config.dealerMode === 'personal' && (
          <div className="rounded-2xl bg-ivory-50 text-ink p-3 flex items-center gap-3" data-testid="dealer-badge">
            <QRCodeSVG text={qrPayload('player', player.name)} className="w-24 h-24 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-felt-700">{tr('showDealer')}</div>
              <div className="font-display font-black text-2xl leading-tight break-words">{player.name}</div>
              <div className="text-sm text-ink/75">{tr('personalCodeHint')}</div>
            </div>
          </div>
        )}
        {msg && (
          <p ref={msgRef} role="alert" className={`rounded-xl px-3 py-2 font-bold ${msg.tone === 'bad' ? 'bg-red-800 border border-red-300/60' : 'bg-gold-400/20 text-gold-300'}`} data-testid="unlock-msg">
            {msg.text}
          </p>
        )}
        <BigButton type="submit" disabled={!code.trim()} testId="unlock-submit">
          <Sparkles className="w-5 h-5" /> {tr('unlockBtn')}
        </BigButton>
      </form>

      <div className="mt-6">
        <div className="text-sm uppercase tracking-[0.18em] text-gold-300 font-bold mb-1">{tr('fiveStations')}</div>
        <p className="text-base text-ivory-100/90 mb-3">{tr('unlockHelp')}</p>
        <div className="grid grid-cols-1 gap-2">
          {[0, 1, 2, 3, 4].map((i) => {
            const nm = stationName(i);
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
                  <div className="text-sm text-ivory-100/90 leading-snug">
                    {got ? tr('collected') : dealer ? stationPrompt(config, i) : tr('findClue')}
                  </div>
                  {!got && dealer && <div className="mt-1 text-sm font-bold text-gold-300">{tr('tapForPin')}</div>}
                </div>
                {got ? <Check className="w-6 h-6 text-gold-300 shrink-0" /> : dealer ? <ChevronRight className="w-6 h-6 text-gold-300 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
        {isPinMode && (
          <button type="button" className="mt-3 underline text-ivory-100/90 min-h-[48px]" onClick={() => setFocusDealer(null)}>
            {tr('typeWordInstead')}
          </button>
        )}
      </div>
    </Modal>
  );
}

function CardPicker({ player, selected, onSelect, testPrefix = 'pick', locked = null, blocked = null, blockedLabel = '' }) {
  return (
    <div className="grid grid-cols-5 gap-2 pt-2">
      {player.slots.map((c, i) => (
        <button
          key={i}
          type="button"
          disabled={!c || i === locked || (blocked && blocked.has(i))}
          onClick={() => onSelect(i)}
          className={`btn-press relative aspect-[5/7] rounded-lg ${i === locked || (blocked && blocked.has(i)) ? 'opacity-40' : ''}`}
          data-blocked={blocked && blocked.has(i) ? '1' : undefined}
          title={blocked && blocked.has(i) ? blockedLabel : undefined}
          aria-label={c ? (blocked && blocked.has(i) ? `${cardName(c)} : ${blockedLabel}` : tr('chooseCard', { card: cardName(c) })) : tr('stationLocked', { n: i + 1 })}
          aria-pressed={selected === i}
          data-testid={`${testPrefix}-${i + 1}`}
        >
          {c ? <CardFace card={c} size="sm" highlight={selected === i} /> : <CardBack station={i + 1} size="sm" />}
          {blocked && blocked.has(i) && (
            <span className="absolute inset-x-0 bottom-1 mx-0.5 rounded bg-felt-950/95 text-[10px] leading-tight font-bold text-gold-300 py-0.5" aria-hidden="true">
              {blockedLabel}
            </span>
          )}
          {selected === i && (
            <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gold-400 text-felt-950 flex items-center justify-center shadow" aria-hidden="true">
              <Check className="w-5 h-5" />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function BigCode({ code, label, testId, card, qr, qrLabel }) {
  return (
    <div className="rounded-3xl bg-ivory-50 text-ink px-4 py-3 text-center ring-4 ring-gold-400">
      <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{label}</div>
      <div className="mt-1 flex items-center justify-center gap-3">
        {card && (
          <div className="w-11 aspect-[5/7] shrink-0" aria-hidden="true">
            <CardFace card={card} size="xs" />
          </div>
        )}
        <div className="font-sans font-black text-6xl leading-tight tracking-wide tabular-nums" data-testid={testId}>
          {formatCode(code)}
        </div>
      </div>
      {qr && (
        <div className="mt-2 flex flex-col items-center">
          <QRCodeSVG text={qr} className="w-40 h-40" />
          {qrLabel && <div className="mt-1 text-sm font-bold text-felt-700">{qrLabel}</div>}
        </div>
      )}
    </div>
  );
}

/** Rough strength for comparing hands of the same size (score when complete, category otherwise). */
function handStrength(slots) {
  const h = describeHand(slots);
  if (h.score != null) return 100 + h.score / 100;
  // Same kind of partial hand: the higher cards win (e.g. King High beats 5 High).
  const ranks = slots.filter(Boolean).map((c) => parseCard(c).r).sort((a, b) => b - a);
  return h.cat + ranks.reduce((n, r, i) => n + r / 15 ** (i + 1), 0) / 2;
}

/** "Pair of Kings → Two Pair · Better hand" preview shown before a swap. */
function HandDelta({ before, after, title, compare = true }) {
  const b = describeHand(before);
  const a = describeHand(after);
  const dir = Math.sign(handStrength(after) - handStrength(before));
  const tone = dir > 0 ? 'text-gold-300' : dir < 0 ? 'text-red-200' : 'text-ivory-100/90';
  const Icon = dir > 0 ? TrendingUp : dir < 0 ? TrendingDown : Minus;
  return (
    <div className="rounded-2xl bg-felt-950/60 border border-white/25 p-3" data-testid="trade-preview">
      <div className="text-sm uppercase tracking-[0.18em] font-bold text-gold-300">{title}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-lg font-bold leading-tight">
        <span className="text-ivory-100/90">{b.title}</span>
        <span className="text-gold-300" aria-hidden="true">→</span>
        <span data-testid="preview-after">{a.title}</span>
      </div>
      {b.score != null && a.score != null && <div className="text-sm text-ivory-100/90">{tr('scoreChange', { a: b.score, b: a.score })}</div>}
      {compare && (
        <div className={`mt-1 flex items-center gap-1.5 font-bold ${tone}`} data-testid="preview-verdict">
          <Icon className="w-5 h-5" aria-hidden="true" /> {dir > 0 ? tr('better') : dir < 0 ? tr('worse') : tr('same')}
        </div>
      )}
    </div>
  );
}

function Receipt({ code }) {
  if (!code) return null;
  return (
    <div className="rounded-2xl bg-white/5 border border-white/25 p-3 text-center" data-testid="trade-receipt">
      <div className="text-sm uppercase tracking-[0.18em] font-bold text-gold-300">{tr('receipt')}</div>
      <div className="font-sans font-black text-3xl tracking-[0.2em] tabular-nums">{code}</div>
      <div className="text-sm text-ivory-100/90">{tr('receiptHint')}</div>
    </div>
  );
}

/** A card turned over: its back carries the QR code your partner scans. */
function CardBackQR({ qr, testId }) {
  return (
    <div className="relative w-[min(56vw,220px)] aspect-[5/7] mx-auto" data-testid={testId}>
      <div className="station-back absolute inset-0 rounded-2xl ring-2 ring-ivory-100/80 shadow-[0_8px_20px_rgba(0,0,0,0.45)]" style={{ backgroundColor: '#7a1a24' }}>
        <div className="absolute inset-[6%] rounded-xl border-2 border-gold-400/70" />
      </div>
      <div className="absolute inset-x-[12%] top-1/2 -translate-y-1/2 aspect-square rounded-xl bg-white p-2">
        <QRCodeSVG text={qr} className="w-full h-full" />
      </div>
    </div>
  );
}

function TradePair({ give, get, giveLabel, getLabel }) {
  return (
    <div className="flex items-end justify-center gap-3" data-testid="trade-pair">
      {[
        [give, giveLabel],
        [get, getLabel],
      ].map(([c, l], i) => (
        <React.Fragment key={i}>
          {i === 1 && <ArrowLeftRight className="w-7 h-7 text-gold-300 mb-12 shrink-0" aria-hidden="true" />}
          <div className="flex flex-col items-center gap-1">
            <div className="w-[min(30vw,120px)] aspect-[5/7]">{c ? <CardFace card={c} size="md" /> : <CardBack station={0} size="md" label="?" />}</div>
            <span className="text-sm font-bold text-ivory-100/85">{l}</span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

/**
 * Open trades, face to face. Nothing moves until both players have seen both cards:
 * A offers X → B answers with Y (B's phone waits) → A accepts (A's phone swaps, shows a confirmation)
 * → B scans or types the confirmation (B's phone swaps). Partner names come with the QR codes.
 */
function TradeModal({ open, onClose, player, setPlayer, onCardChanged, notify, config, scanned = null, onScannedUsed = () => {}, startSlot = null, onStartUsed = () => {} }) {
  const t = player.trade || {};
  const trades = player.trades || [];
  const limit = config.tradeLimit || 2;
  const left = Math.max(0, limit - trades.length);
  const [view, setView] = useState('home'); // home | pick | type-offer | incoming
  const [sel, setSel] = useState(null);
  const [incoming, setIncoming] = useState(null); // { card, partner, avatar } offered to me
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState(''); // a card clash: not an error, just "pick another card"
  const [scanKind, setScanKind] = useState(null); // 'offer' | 'answer' | 'confirm'
  const [typing, setTyping] = useState(false);
  const [done, setDone] = useState(null); // { rec, before } shown after B finishes
  const [cancelArm, setCancelArm] = useState(false);

  const reset = (v = 'home') => {
    setView(v);
    setSel(null);
    setName('');
    setCode('');
    setErr('');
    setNotice('');
    setTyping(false);
    setCancelArm(false);
  };
  useEffect(() => {
    if (!open) return;
    reset(startSlot !== null && !t.offer && !t.pending && !t.confirm && left > 0 ? 'pick' : 'home');
    if (startSlot !== null) {
      setSel(startSlot);
      onStartUsed();
    }
    setIncoming(null);
    setDone(null);
    setScanKind(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const busy = !!(t.offer || t.pending || t.confirm);
  const lockedSlot = t.offer ? t.offer.slot : t.pending ? t.pending.slot : null;

  /** Each trade must be with someone new (and not yourself). Returns an error message or ''. */
  const partnerProblem = (n) => {
    const nn = dealerName(n);
    if (!nn) return tr('needPartner');
    if (nn === dealerName(player.name)) return tr('selfTrade');
    const prev = trades.find((x) => dealerName(x.partner) === nn);
    if (prev) return tr('samePartner', { name: prev.partner });
    return '';
  };
  const fail = (msg) => {
    play('bad');
    setErr(msg);
  };

  const createOffer = (slot) => {
    const card = player.slots[slot];
    if (!card || left <= 0) return;
    play('chip');
    setPlayer((p) => ({ ...p, trade: { offer: { card, slot } } }));
    reset('home');
  };
  /** B: someone offered me a card (scanned or typed). */
  const receiveOffer = (raw, partner, avatar, theirHand = '') => {
    if (busy) return fail(tr('tradeBusy'));
    if (left <= 0) return fail(tr('tradeNoneLeft', { n: limit }));
    if (isLegacyTradeCode(raw)) return fail(tr('tradeOldVersion'));
    const pp = partnerProblem(partner);
    if (pp) return fail(pp);
    const card = parseTradeCode('offer', raw);
    if (!card) return fail(tr('offerBad'));
    if (player.slots.includes(card)) {
      // Each player has their own deck, so both may hold the same card: ask for another one.
      play('tap');
      reset('home');
      setNotice(tr('tradeClashOffer', { card: cardWithArticle(card), name: partner.trim() }));
      return undefined;
    }
    play('flip');
    setIncoming({ card, partner: partner.trim(), avatar: avatar || '🙂', theirs: handFromNumbers(theirHand) });
    reset('incoming');
    return undefined;
  };
  const answer = (slot) => {
    const card = player.slots[slot];
    if (!incoming || !card) return;
    play('chip');
    setPlayer((p) => ({ ...p, trade: { pending: { partner: incoming.partner, avatar: incoming.avatar, offered: incoming.card, card, slot, theirs: incoming.theirs || [] } } }));
    setIncoming(null);
    reset('home');
  };
  /** B: go back to choosing, same offer, no new scan (e.g. the partner already holds my card). */
  const reanswer = () => {
    const pd = t.pending;
    if (!pd) return;
    play('tap');
    setPlayer((p) => ({ ...p, trade: {} }));
    setIncoming({ card: pd.offered, partner: pd.partner, avatar: pd.avatar, theirs: pd.theirs || [] });
    reset('incoming');
  };
  /** A: offer a different card instead (e.g. the partner already holds this one). */
  const changeOffer = () => {
    play('tap');
    setPlayer((p) => ({ ...p, trade: {} }));
    reset('pick');
  };
  /** A: my partner answered my offer. */
  const receiveAnswer = (raw, partner, avatar) => {
    if (!t.offer) return fail(tr('answerMismatch'));
    if (isLegacyTradeCode(raw)) return fail(tr('tradeOldVersion'));
    const pp = partnerProblem(partner);
    if (pp) return fail(pp);
    const card = parseTradeCode('answer', raw, t.offer.card);
    if (!card) return fail(tr('answerMismatch'));
    if (player.slots.some((c, i) => c === card && i !== t.offer.slot)) {
      play('tap');
      reset('home');
      setNotice(tr('tradeClashAnswer', { card: cardWithArticle(card), name: partner.trim() }));
      return undefined;
    }
    play('flip');
    setPlayer((p) => ({ ...p, trade: { offer: { ...p.trade.offer, answer: { card, partner: partner.trim(), avatar: avatar || '🙂' } } } }));
    reset('home');
  };
  const accept = () => {
    const o = t.offer;
    if (!o || !o.answer) return;
    const rec = { role: 'A', partner: o.answer.partner, gave: o.card, got: o.answer.card, receipt: tradeReceipt(o.card, o.answer.card) };
    setPlayer((p) => ({
      ...p,
      slots: p.slots.map((c, i) => (i === o.slot ? o.answer.card : c)),
      given: [...(p.given || []), o.card],
      trades: [...(p.trades || []), rec],
      trade: { confirm: { partner: o.answer.partner, gave: o.card, got: o.answer.card, receipt: rec.receipt, code: confirmCode(o.card, o.answer.card) } },
    }));
    play('great');
    onCardChanged(o.slot);
  };
  const decline = () => {
    play('burn');
    setPlayer((p) => ({ ...p, trade: { offer: { card: p.trade.offer.card, slot: p.trade.offer.slot } } }));
    notify(tr('tradeDeclined'), 'info');
  };
  /** B: my partner accepted; their confirmation finishes the swap on my phone. */
  const receiveConfirm = (raw) => {
    const pd = t.pending;
    if (!pd) return fail(tr('confirmMismatch'));
    if (String(raw || '').replace(/\D/g, '') !== confirmCode(pd.offered, pd.card)) return fail(tr('confirmMismatch'));
    const rec = { role: 'B', partner: pd.partner, gave: pd.card, got: pd.offered, receipt: tradeReceipt(pd.offered, pd.card) };
    const before = player.slots;
    setPlayer((p) => ({
      ...p,
      slots: p.slots.map((c, i) => (i === pd.slot ? pd.offered : c)),
      given: [...(p.given || []), pd.card],
      trades: [...(p.trades || []), rec],
      trade: {},
    }));
    play('great');
    onCardChanged(pd.slot);
    setDone({ rec, before });
  };

  // A code read by the main scanner.
  useEffect(() => {
    if (!open || !scanned) return;
    onScannedUsed();
    const [c, n = '', av, , hand] = unpackParts(scanned.value);
    if (scanned.kind === 'offer') receiveOffer(c, n, av, hand);
    else if (scanned.kind === 'answer') receiveAnswer(c, n, av);
    else if (scanned.kind === 'confirm') receiveConfirm(c);
    else fail(tr('tradeOldVersion'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, scanned]);

  const errBox = (
    <>
      {err && (
        <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold" data-testid="trade-error">
          {err}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl px-3 py-2 bg-gold-400/15 border-2 border-gold-400 font-bold text-gold-300" data-testid="trade-notice">
          {notice}
        </p>
      )}
    </>
  );
  const codeBox = (value, testId) => (
    <div className="text-center">
      <div className="text-sm font-bold text-ivory-100/80">{tr('tradeCodeLbl')}</div>
      <div className="font-sans font-black text-5xl tracking-[0.12em] tabular-nums" data-testid={testId}>
        {formatTradeCode(value)}
      </div>
    </div>
  );
  const typeForm = (kind, onSubmit, withName) => (
    <form
      className="space-y-2 rounded-2xl bg-white/5 border border-white/25 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {withName && (
        <label className="block">
          <span className="block font-bold mb-1">{tr('partnerLbl')}</span>
          <input className={inputCls} value={name} onChange={(e) => { setName(e.target.value.slice(0, 24)); setErr(''); }} autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={tr('namePh')} data-testid={`${kind}-name`} />
        </label>
      )}
      <input
        className={`${inputCls} text-center text-3xl tracking-[0.2em]`}
        value={code}
        onChange={(e) => {
          setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 5));
          setErr('');
        }}
        inputMode="numeric"
        autoComplete="off"
        placeholder={kind === 'offer' ? tr('tradeDigits3') : tr('tradeDigits4')}
        aria-label={kind === 'confirm' ? tr('tradeTypeConfirm') : kind === 'answer' ? tr('tradeTypeAnswer') : tr('tradeTypeOfferBtn')}
        data-testid={`${kind}-input`}
      />
      <BigButton type="submit" variant="ivory" disabled={!code.trim() || (withName && !name.trim())} testId={`${kind}-submit`}>
        {tr('tradeContinue')}
      </BigButton>
    </form>
  );
  const scanOrType = (kind, scanLabel, typeLabel, onTyped, withName) => (
    <div className="space-y-2">
      <BigButton onClick={() => { setErr(''); setScanKind(kind); }} testId={`scan-${kind}`}>
        <ScanLine className="w-5 h-5" /> {scanLabel}
      </BigButton>
      {!typing ? (
        <button type="button" className="w-full min-h-[48px] underline font-semibold text-ivory-100/90" onClick={() => setTyping(true)} data-testid={`type-${kind}`}>
          {typeLabel}
        </button>
      ) : (
        typeForm(kind, onTyped, withName)
      )}
    </div>
  );

  let body;
  if (done) {
    body = (
      <div className="space-y-4 text-center" data-testid="trade-done">
        <div className="font-display font-black text-3xl text-gold-300">{tr('tradeDoneTitle')}</div>
        <TradePair give={done.rec.gave} get={done.rec.got} giveLabel={tr('tradeYouGive')} getLabel={tr('tradeYouGet')} />
        <p>{tr('tradeDoneBody', { name: done.rec.partner, gave: cardName(done.rec.gave), got: cardName(done.rec.got) })}</p>
        <HandDelta before={done.before} after={player.slots} title={tr('previewTitle')} />
        <Receipt code={done.rec.receipt} />
        <BigButton onClick={onClose} testId="trade-close">{tr('done')}</BigButton>
      </div>
    );
  } else if (t.confirm) {
    const c = t.confirm;
    body = (
      <div className="space-y-4 text-center" data-testid="trade-confirm">
        <div className="font-display font-black text-3xl text-gold-300">{tr('tradeConfirmTitle')}</div>
        <TradePair give={c.gave} get={c.got} giveLabel={tr('tradeYouGive')} getLabel={tr('tradeYouGet')} />
        <p className="font-bold">{tr('tradeConfirmHelp', { name: c.partner })}</p>
        <CardBackQR qr={qrPayload('confirm', packParts(c.code, player.name, player.avatar, CODE_VERSION))} testId="confirm-qr" />
        {codeBox(c.code, 'confirm-code-show')}
        <Receipt code={c.receipt} />
        <BigButton
          variant="ivory"
          onClick={() => {
            setPlayer((p) => ({ ...p, trade: {} }));
            onClose();
          }}
          testId="trade-confirm-done"
        >
          {tr('tradeConfirmDone')}
        </BigButton>
      </div>
    );
  } else if (t.offer && t.offer.answer) {
    const o = t.offer;
    body = (
      <div className="space-y-4 text-center" data-testid="trade-decide">
        <div className="font-display font-black text-2xl">{tr('tradeDecideTitle', { name: `${o.answer.avatar} ${o.answer.partner}` })}</div>
        <TradePair give={o.card} get={o.answer.card} giveLabel={tr('tradeYouGive')} getLabel={tr('tradeYouGet')} />
        <HandDelta before={player.slots} after={player.slots.map((c, i) => (i === o.slot ? o.answer.card : c))} title={tr('previewTitle')} />
        <BigButton onClick={accept} testId="trade-accept">
          <Check className="w-5 h-5" /> {tr('tradeAccept')}
        </BigButton>
        <BigButton variant="ghost" onClick={decline} testId="trade-decline">
          {tr('tradeDecline')}
        </BigButton>
      </div>
    );
  } else if (t.offer) {
    const o = t.offer;
    const offerCodeValue = tradeCode('offer', o.card);
    body = (
      <div className="space-y-4" data-testid="trade-offering">
        <div className="text-center font-display font-black text-2xl">{tr('tradeOfferingTitle', { card: cardName(o.card) })}</div>
        <p className="text-center text-ivory-100/90">{tr('tradeOfferingHelp')}</p>
        <CardBackQR
          qr={qrPayload('offer', packParts(offerCodeValue, player.name, player.avatar, CODE_VERSION, handToNumbers(player.slots.filter((_, i) => i !== o.slot))))}
          testId="offer-qr"
        />
        {codeBox(offerCodeValue, 'offer-code')}
        <p className="text-center font-bold">{tr('tradeNextAnswer')}</p>
        {errBox}
        {scanOrType('answer', tr('tradeScanAnswer'), tr('tradeTypeAnswer'), () => receiveAnswer(code, name, ''), true)}
        <BigButton variant="ghost" onClick={changeOffer} testId="change-offer">
          {tr('tradeChangeOffer')}
        </BigButton>
        <button
          type="button"
          className={`w-full min-h-[48px] rounded-xl font-bold ${cancelArm ? 'bg-red-800 text-white' : 'underline text-ivory-100/90'}`}
          onClick={() => {
            if (!cancelArm) return setCancelArm(true);
            setPlayer((p) => ({ ...p, trade: {} }));
            reset('home');
          }}
          data-testid="cancel-offer"
        >
          {tr('tradeCancelOffer')}
        </button>
      </div>
    );
  } else if (t.pending) {
    const pd = t.pending;
    const ans = tradeCode('answer', pd.card, pd.offered);
    body = (
      <div className="space-y-4" data-testid="trade-waiting">
        <div className="text-center font-display font-black text-2xl">{tr('tradeWaitTitle', { name: pd.partner })}</div>
        <TradePair give={pd.card} get={pd.offered} giveLabel={tr('tradeYouGive')} getLabel={tr('tradeYouGet')} />
        <p className="text-center text-ivory-100/90">{tr('tradeWaitHelp', { name: pd.partner })}</p>
        <CardBackQR qr={qrPayload('answer', packParts(ans, player.name, player.avatar, CODE_VERSION))} testId="answer-qr" />
        {codeBox(ans, 'answer-code')}
        {scanOrType('confirm', tr('tradeScanConfirm'), tr('tradeTypeConfirm'), () => receiveConfirm(code), false)}
        {errBox}
        <BigButton variant="ghost" onClick={reanswer} testId="change-answer">
          {tr('tradeChangeAnswer')}
        </BigButton>
        <button
          type="button"
          className={`w-full min-h-[48px] rounded-xl font-bold ${cancelArm ? 'bg-red-800 text-white' : 'underline text-ivory-100/90'}`}
          onClick={() => {
            if (!cancelArm) return setCancelArm(true);
            setPlayer((p) => ({ ...p, trade: {} }));
            reset('home');
          }}
          data-testid="cancel-answer"
        >
          {tr('tradeCancelAnswer')}
        </button>
      </div>
    );
  } else if (view === 'incoming' && incoming) {
    const after = sel !== null ? player.slots.map((c, i) => (i === sel ? incoming.card : c)) : null;
    body = (
      <div className="space-y-4" data-testid="trade-incoming">
        <div className="text-center font-display font-black text-2xl">{tr('tradeIncomingTitle', { name: `${incoming.avatar} ${incoming.partner}`, card: cardName(incoming.card) })}</div>
        <div className="w-[min(36vw,140px)] aspect-[5/7] mx-auto" data-testid="incoming-card" data-card={incoming.card}>
          <CardFace card={incoming.card} size="md" />
        </div>
        <p className="text-center text-ivory-100/90">{tr('tradeIncomingHelp', { name: incoming.partner })}</p>
        <CardPicker
          player={player}
          selected={sel}
          onSelect={setSel}
          testPrefix="answer-pick"
          blocked={new Set(player.slots.map((c, i) => ((incoming.theirs || []).includes(c) ? i : -1)).filter((i) => i >= 0))}
          blockedLabel={tr('tradeTheyHaveIt')}
        />
        {player.slots.some((c) => c && (incoming.theirs || []).includes(c)) && (
          <p className="text-sm text-ivory-100/85" data-testid="they-have-help">
            {tr('tradeTheyHaveHelp', { name: incoming.partner })}
          </p>
        )}
        {after && <HandDelta before={player.slots} after={after} title={tr('previewTitle')} />}
        <BigButton disabled={sel === null} onClick={() => answer(sel)} testId="answer-send">
          {tr('tradeAnswerBtn')}
        </BigButton>
        <BigButton variant="ghost" onClick={() => { setIncoming(null); reset('home'); }}>
          {tr('cancel')}
        </BigButton>
      </div>
    );
  } else if (view === 'pick') {
    const after = sel !== null ? player.slots.map((c, i) => (i === sel ? null : c)) : null;
    body = (
      <div className="space-y-4" data-testid="trade-pick">
        <div className="font-display font-black text-2xl">{tr('tradePickTitle')}</div>
        <p className="text-ivory-100/90">{tr('tradePickHint')}</p>
        <CardPicker player={player} selected={sel} onSelect={setSel} testPrefix="offer-pick" />
        {after && <HandDelta before={player.slots} after={after} title={tr('previewGive')} compare={false} />}
        <BigButton disabled={sel === null} onClick={() => createOffer(sel)} testId="create-offer">
          {tr('tradeCreateBtn')}
        </BigButton>
        <BigButton variant="ghost" onClick={() => reset('home')}>
          {tr('back')}
        </BigButton>
      </div>
    );
  } else {
    body = (
      <div className="space-y-4" data-testid="trade-home">
        <p className="text-ivory-100/90">{tr('tradeIntro')}</p>
        <div className="rounded-2xl bg-gold-400/15 border border-gold-400/50 px-3 py-2 font-bold text-lg flex items-center gap-2" data-testid="trades-left">
          <ArrowLeftRight className="w-5 h-5 text-gold-300" /> {left > 0 ? (left === 1 ? tr('oneLeft') : tr('manyLeft', { n: left })) : tr('tradeNoneLeft', { n: limit })}
        </div>
        {trades.length > 0 && (
          <div>
            <div className="text-sm uppercase tracking-[0.18em] font-bold text-gold-300 mb-1">{tr('tradeYourTrades')}</div>
            <ul className="space-y-1 text-ivory-100/90" data-testid="trade-history">
              {trades.map((x, i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-gold-300 shrink-0" />
                  <span>{tr('tradeWith', { name: x.partner || '?', gave: cardName(x.gave), got: cardName(x.got) })}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {errBox}
        {left > 0 && (
          <>
            <BigButton onClick={() => reset('pick')} testId="offer-btn">
              <Share2 className="w-5 h-5" /> {tr('tradeOfferBtn')}
            </BigButton>
            <BigButton variant="ivory" onClick={() => { setErr(''); setScanKind('offer'); }} testId="scan-offer">
              <ScanLine className="w-5 h-5" /> {tr('tradeScanOfferBtn')}
            </BigButton>
            {view !== 'type-offer' ? (
              <button type="button" className="w-full min-h-[48px] underline font-semibold text-ivory-100/90" onClick={() => { setView('type-offer'); setErr(''); }} data-testid="type-offer">
                {tr('tradeTypeOfferBtn')}
              </button>
            ) : (
              typeForm('offer', () => receiveOffer(code, name, ''), true)
            )}
          </>
        )}
      </div>
    );
  }

  const scanTitles = { offer: tr('scanOfferTitle'), answer: tr('tradeScanAnswerTitle'), confirm: tr('tradeScanConfirmTitle') };
  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('tradeTitle')} icon={<ArrowLeftRight className="w-6 h-6 text-gold-300" />} testId="trade-modal">
        {body}
      </Modal>
      <ScannerModal
        open={open && !!scanKind}
        testId="trade-scanner"
        onClose={() => setScanKind(null)}
        onTypeInstead={() => {
          setScanKind(null);
          setTyping(true);
          if (scanKind === 'offer') setView('type-offer');
        }}
        parse={(text) => {
          if (!scanKind) return null;
          const v = readQr(scanKind, text);
          if (v) return { v };
          return readQr('return', text) || (scanKind === 'offer' && isLegacyTradeCode(text)) ? { legacy: true } : null;
        }}
        title={scanKind ? scanTitles[scanKind] : ''}
        prompt={tr('scanCodePrompt')}
        wrongMsg={tr('notTradeCode')}
        onResult={(r) => {
          const kind = scanKind;
          setScanKind(null);
          if (r.legacy) return fail(tr('tradeOldVersion'));
          const [c, n = '', av, , hand] = unpackParts(r.v);
          if (kind === 'offer') receiveOffer(c, n, av, hand);
          else if (kind === 'answer') receiveAnswer(c, n, av);
          else receiveConfirm(c);
        }}
      />
    </>
  );
}

const MEDAL_STYLE = {
  bronze: { bg: 'linear-gradient(160deg,#f0b27a,#a0522d)', ink: '#2a1408' },
  silver: { bg: 'linear-gradient(160deg,#f4f6f8,#9aa5ae)', ink: '#1b1f22' },
  gold: { bg: 'linear-gradient(160deg,#fff1b8,#d4a63a)', ink: '#2a1d00' },
  diamond: { bg: 'linear-gradient(160deg,#e9fbff,#7fd3f0 55%,#b9a7ff)', ink: '#0b2430' },
};

/** Rounded rectangle path (ctx.roundRect is missing on older iPhones). */
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw a card on a canvas (for the shareable picture). */
function drawCard(ctx, card, x, y, w, h) {
  ctx.save();
  drawCardInner(ctx, card, x, y, w, h);
  ctx.restore();
}
function drawCardInner(ctx, card, x, y, w, h) {
  const { r, s } = parseCard(card);
  const red = s === 'H' || s === 'D';
  const rad = w * 0.09;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rrect(ctx, x, y, w, h, rad);
  const grd = ctx.createLinearGradient(x, y, x + w, y + h);
  grd.addColorStop(0, '#fffdf7');
  grd.addColorStop(1, '#f1e6cc');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.restore();
  const ink = red ? '#c4202f' : '#1b1b1f';
  const suit = (cx, cy, size) => {
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(size / 100, size / 100);
    ctx.fillStyle = ink;
    if (s === 'C') {
      for (const [ccx, ccy, cr] of [[50, 28, 20], [27, 57, 20], [73, 57, 20], [50, 52, 12]]) {
        ctx.beginPath();
        ctx.arc(ccx, ccy, cr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fill(new Path2D('M45 52c0 20-5 33-14 43h38c-9-10-14-23-14-43z'));
    } else ctx.fill(new Path2D(SUIT_PATHS[s]));
    ctx.restore();
  };
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 ${Math.round(w * 0.26)}px "Playfair Display", Georgia, serif`;
  ctx.fillText(rankLabel(r), x + w * 0.17, y + h * 0.05);
  suit(x + w * 0.17, y + h * 0.29, w * 0.16);
  if (r >= 11 && r <= 13) {
    ctx.strokeStyle = 'rgba(212,166,58,0.8)';
    ctx.lineWidth = w * 0.02;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, w * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `900 ${Math.round(w * 0.3)}px "Playfair Display", Georgia, serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(rankLabel(r), x + w / 2, y + h / 2 - w * 0.05);
    suit(x + w / 2, y + h / 2 + w * 0.15, w * 0.14);
  } else suit(x + w / 2, y + h / 2, w * 0.4);
}

/** A 1080×1350 picture of the hand to share in the family chat. */
async function handPicture(player, ev) {
  try {
    if (document.fonts && document.fonts.load) await document.fonts.load('900 60px "Playfair Display"');
  } catch {
    /* falls back to Georgia */
  }
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(W / 2, H * 0.35, 50, W / 2, H * 0.4, H * 0.8);
  bg.addColorStop(0, '#157553');
  bg.addColorStop(0.5, '#0a4d37');
  bg.addColorStop(1, '#03241a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(212,166,58,0.7)';
  ctx.lineWidth = 6;
  rrect(ctx, 30, 30, W - 60, H - 60, 40);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#efc75e';
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText(tr('sdImgTitle').toUpperCase(), W / 2, 120);
  ctx.font = '120px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  ctx.fillText(player.avatar, W / 2, 280);
  ctx.fillStyle = '#fffdf7';
  ctx.font = '900 84px "Playfair Display", Georgia, serif';
  ctx.fillText(player.name, W / 2, 390, W - 120);
  const cw = 176;
  const ch = Math.round(cw * 1.4);
  const gap = 20;
  const x0 = (W - (cw * 5 + gap * 4)) / 2;
  fanOrder(player.slots).forEach(({ c: card }, i) => card && drawCard(ctx, card, x0 + i * (cw + gap), 450, cw, ch));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f7dc8b';
  ctx.font = '900 76px "Playfair Display", Georgia, serif';
  ctx.fillText(ev.title, W / 2, 450 + ch + 120, W - 100);
  // score pill
  ctx.fillStyle = '#fffdf7';
  rrect(ctx, W / 2 - 230, 450 + ch + 170, 460, 150, 40);
  ctx.fill();
  ctx.fillStyle = '#1b1b1f';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText(String(ev.score), W / 2, 450 + ch + 280);
  ctx.fillStyle = '#0a4d37';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(tr('sdOf'), W / 2, 450 + ch + 308);
  ctx.fillStyle = '#efc75e';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(tr(`medal_${medalFor(ev.cat)}`), W / 2, H - 90);
  return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}

/**
 * The showdown, as a ritual: cards face down, flip them one by one, a drumroll, then the hand name,
 * the score rolling up and a medal. Later visits go straight to the result (with a replay link).
 */
function Showdown({ open, onClose, player, setPlayer, notify }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeRef);
  const cards = player.slots.filter(Boolean);
  const complete = cards.length === 5;
  const ev = complete ? evaluate5(cards) : null;
  const order = fanOrder(player.slots).filter((x) => x.c);
  const keys = keyCards(player.slots);
  const [flipped, setFlipped] = useState(() => new Set());
  const [phase, setPhase] = useState('cards'); // cards | drum | final
  const [shown, setShown] = useState(0);
  const [proof, setProof] = useState(false);
  const timers = useRef([]);
  const clearTimers = () => {
    timers.current.forEach((id) => clearTimeout(id));
    timers.current = [];
  };
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  const finished = useRef(false);
  const finish = useCallback(
    (instant) => {
      if (!ev || finished.current) return;
      finished.current = true;
      setPhase('final');
      if (instant) {
        setShown(ev.score);
        return;
      }
      play('win');
      const medal = medalFor(ev.cat);
      fireConfetti(medal === 'diamond' || medal === 'gold' ? 2.2 : 1.3);
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 1200);
        setShown(Math.round(ev.score * (1 - (1 - k) ** 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setPlayer((p) => (p && !p.showdownSeen ? { ...p, showdownSeen: true } : p));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ev && ev.score, ev && ev.cat]
  );

  const replay = () => {
    clearTimers();
    finished.current = false;
    flipping.current = new Set();
    setFlipped(new Set());
    setShown(0);
    setPhase('cards');
  };
  useEffect(() => {
    if (!open) return undefined;
    setProof(false);
    if (complete && player.showdownSeen) {
      finished.current = false;
      flipping.current = new Set(order.map((x) => x.i));
      setFlipped(flipping.current);
      finish(true);
    } else replay();
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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
    return () => {
      cancelled = true;
      try {
        if (lock) lock.release();
      } catch {
        /* ignore */
      }
    };
  }, [open]);

  const flipping = useRef(new Set()); // the latest flips, even between renders (staggered "flip all" + taps)
  const flip = (i) => {
    if (phase !== 'cards' || flipping.current.has(i)) return;
    play('flip');
    flipping.current = new Set(flipping.current).add(i);
    const next = flipping.current;
    setFlipped(next);
    if (complete && next.size === 5) {
      setPhase('drum');
      later(() => play('drum'), 250);
      later(() => finish(false), 1800);
    }
  };
  // flip() reads `flipped` from its render; the staggered calls need the latest set
  const flipRef = useRef(flip);
  flipRef.current = flip;
  const share = async () => {
    try {
      const blob = await handPicture(player, ev);
      if (!blob) return;
      const file = new File([blob], 'poker-run-main.png', { type: 'image/png' });
      const text = tr('sdShareText', { hand: ev.title, score: ev.score });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'poker-run-main.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {
      if (!e || e.name !== 'AbortError') notify(tr('sdShareFail'), 'bad');
    }
  };

  if (!open) return null;
  const medal = ev ? medalFor(ev.cat) : null;
  const liveTitle = describeHand(order.filter((x) => flipped.has(x.i)).map((x) => x.c)).title;
  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={tr('showdownLbl')} className="fixed inset-0 z-[60] felt-bg overflow-y-auto modal-backdrop" data-testid="showdown" data-phase={phase}>
      <div className="min-h-full safe-top safe-bottom safe-x flex flex-col">
        <div className="max-w-2xl w-full mx-auto flex justify-between items-center">
          <span className="uppercase tracking-[0.18em] text-gold-300 font-bold text-sm">{tr('showdownLbl')}</span>
          <button ref={closeRef} onClick={onClose} aria-label={tr('closeShowdown')} className="btn-press w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" data-testid="close-showdown">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="max-w-2xl w-full mx-auto flex-1 flex flex-col items-center justify-center text-center py-2">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-ivory-50/10 ring-4 ring-gold-400 flex items-center justify-center text-4xl">{player.avatar}</div>
            <h2 className="font-display font-black text-3xl break-words text-left">{player.name}</h2>
          </div>
          {complete && phase === 'cards' && <p className="mt-3 font-bold text-ivory-100/90">{tr('sdTapEach')}</p>}
          <div className="mt-4 w-full grid grid-cols-5 gap-2 sm:gap-3">
            {(complete ? order : player.slots.map((c, i) => ({ c, i }))).map(({ c, i }) => (
              <button
                key={i}
                type="button"
                className="aspect-[5/7] btn-press"
                onClick={() => complete && flip(i)}
                disabled={!complete || flipped.has(i) || phase !== 'cards'}
                aria-label={complete && !flipped.has(i) ? tr('dealCardAria', { n: order.findIndex((x) => x.i === i) + 1 }) : c ? cardName(c) : tr('stationLocked', { n: i + 1 })}
                data-testid={`sd-card-${i + 1}`}
              >
                {!c ? (
                  <CardBack station={i + 1} size="sm" />
                ) : complete ? (
                  <CardSlot station={i + 1} card={c} revealed={flipped.has(i)} highlight={phase === 'final' && keys.has(c)} size="sm" />
                ) : (
                  <CardFace card={c} size="sm" highlight={keys.has(c)} />
                )}
              </button>
            ))}
          </div>
          {!complete ? (
            <>
              <div className="mt-5 font-display font-black text-3xl gold-text leading-tight" data-testid="showdown-title">
                {describeHand(player.slots).title}
              </div>
              <div className="mt-3 rounded-2xl bg-white/10 px-5 py-3 font-bold text-lg" data-testid="showdown-incomplete">
                {tr('incomplete', { n: cards.length })}
              </div>
            </>
          ) : phase === 'cards' ? (
            <>
              <div className="mt-5 font-display font-black text-2xl text-ivory-100/90 min-h-[2.5rem]">{flipped.size ? liveTitle : ''}</div>
              <div className="mt-3 w-full max-w-xs">
                <BigButton variant="ivory" onClick={() => order.filter((x) => !flipped.has(x.i)).forEach((x, k) => later(() => flipRef.current(x.i), k * 260))} testId="reveal-all">
                  {tr('sdRevealAll')}
                </BigButton>
              </div>
            </>
          ) : phase === 'drum' ? (
            <div className="mt-6 font-display font-black text-3xl text-gold-300 animate-pulse" data-testid="showdown-drum">
              {tr('sdDrum')}
            </div>
          ) : (
            <>
              <div className="mt-5 font-display font-black text-3xl sm:text-4xl gold-text leading-tight land" data-testid="showdown-title">
                {ev.title}
              </div>
              <div className="mt-4 flex items-center gap-3">
                <div className="rounded-3xl bg-ivory-50 text-ink px-6 py-2 ring-4 ring-gold-400">
                  <div className="text-xs uppercase tracking-[0.18em] font-bold text-felt-700">{tr('handScore')}</div>
                  <div className="font-sans font-black text-5xl leading-none tabular-nums" data-testid="showdown-score" data-score={ev.score}>
                    {shown}
                  </div>
                  <div className="text-xs font-bold text-ink/70">{tr('sdOf')}</div>
                </div>
                <div className="w-24 h-24 rounded-full flex items-center justify-center text-center font-bold text-sm leading-tight px-2 shadow-lg ring-4 ring-white/40 land" style={{ background: MEDAL_STYLE[medal].bg, color: MEDAL_STYLE[medal].ink }} data-testid="showdown-medal" data-medal={medal}>
                  {tr(`medal_${medal}`)}
                </div>
              </div>
              <p className="mt-2 text-sm text-ivory-100/80 max-w-[20rem]">{tr('scoreNote')}</p>
              <button type="button" className="mt-1 min-h-[44px] underline text-sm text-ivory-100/80" onClick={replay} data-testid="replay-reveal">
                {tr('sdReplay')}
              </button>
            </>
          )}
          {proof && <HandProof player={player} onClose={() => setProof(false)} />}
        </div>
        <div className="max-w-md w-full mx-auto space-y-2 pb-2">
          {complete && phase === 'final' && (
            <div className="grid grid-cols-2 gap-2">
              <BigButton onClick={share} testId="share-hand" className="!text-base !px-2">
                <Share2 className="w-5 h-5" /> {tr('sdShare')}
              </BigButton>
              <BigButton onClick={() => fireConfetti(2.2)} variant="ivory" testId="celebrate" className="!text-base !px-2">
                <PartyPopper className="w-5 h-5" /> {tr('celebrate')}
              </BigButton>
            </div>
          )}
          {(phase === 'final' || !complete) && (
            <BigButton variant="ghost" onClick={() => setProof(true)} testId="toggle-proof">
              <ShieldCheck className="w-5 h-5" /> {proof ? tr('sdHideHost') : tr('sdShowHost')}
            </BigButton>
          )}
          <button type="button" onClick={onClose} className="w-full min-h-[48px] font-bold underline text-ivory-100/90 flex items-center justify-center gap-1" data-testid="back-to-cards">
            <ChevronLeft className="w-5 h-5" /> {tr('backToCards')}
          </button>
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
      <textarea readOnly value={save} onFocus={(e) => e.target.select()} rows={4} className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all" data-testid="save-string" aria-label={tr('saveAria')} />
      {canShare && (
        <BigButton
          onClick={async () => {
            try {
              await navigator.share({ title: tr('shareTitle'), text: save });
            } catch {
              /* cancelled */
            }
          }}
        >
          <Share2 className="w-5 h-5" /> {tr('shareSave')}
        </BigButton>
      )}
      <BigButton variant={canShare ? 'ivory' : 'gold'} onClick={async () => setCopied(await copyText(save))} testId="copy-save">
        <Copy className="w-5 h-5" /> {copied ? tr('copied') : tr('copySave')}
      </BigButton>
      {copied === false && <p className="text-sm text-ivory-100/90">{tr('copyFail')}</p>}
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
      <p className="text-ivory-100/90"><Rich text={tr('pasteHelp')} /></p>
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
        aria-label={tr('pasteAria')}
      />
      {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>}
      {!preview ? (
        <BigButton
          disabled={!paste.trim()}
          testId="check-restore"
          onClick={() => {
            const d = decodeSave(paste);
            if (!d) setErr(tr('badSave'));
            else setPreview(d);
          }}
        >
          <RotateCcw className="w-5 h-5" /> {tr('checkSave')}
        </BigButton>
      ) : (
        <div className="rounded-2xl bg-gold-400/15 border border-gold-400/60 p-3 space-y-3">
          <p className="font-bold text-lg">
            {tr('restoreQ', { avatar: preview.player.avatar, name: preview.player.name, n: preview.player.slots.filter(Boolean).length })}
          </p>
          <p className="text-sm text-ivory-100/90">{tr('restoreReplaces')}</p>
          <BigButton testId="confirm-restore" onClick={() => onRestore(preview)}>
            <Check className="w-5 h-5" /> {tr('yesRestore')}
          </BigButton>
        </div>
      )}
    </div>
  );
}

function SettingsModal({ open, onClose, player, config, onRestore, onLeave, install, onInstall, onDealer, onHost }) {
  const [tab, setTab] = useState('backup');
  const [mute, setMute] = useState(isMuted);
  useEffect(() => onMuteChange(setMute), []);
  const [leaveArm, setLeaveArm] = useState(false);
  useEffect(() => {
    if (open) setLeaveArm(false);
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={tr('settingsTitle')} icon={<Settings className="w-6 h-6 text-gold-300" />} testId="settings-modal">
      <button
        type="button"
        role="switch"
        aria-checked={!mute}
        onClick={() => {
          setMuted(!mute);
          if (mute) setTimeout(() => play('chip'), 30);
        }}
        className="btn-press mb-4 w-full min-h-[60px] rounded-2xl bg-white/5 border-2 border-white/30 px-4 flex items-center gap-3 text-left"
        data-testid="sound-toggle"
      >
        {mute ? <VolumeX className="w-6 h-6 text-ivory-100/80 shrink-0" /> : <Volume2 className="w-6 h-6 text-gold-300 shrink-0" />}
        <span className="flex-1 font-bold text-lg">{tr('soundLbl')}</span>
        <span className={`min-w-[84px] text-center rounded-full px-3 py-1 font-bold ${mute ? 'bg-white/10' : 'bg-gold-400 text-felt-950'}`}>{mute ? tr('soundOff') : tr('soundOn')}</span>
      </button>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {[
          ['backup', tr('backupTab')],
          ['restore', tr('restoreTab')],
        ].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`btn-press min-h-[56px] px-2 rounded-xl font-bold leading-tight ${tab === k ? 'bg-gold-400 text-felt-950' : 'bg-white/10 border border-white/30'}`} data-testid={`tab-${k}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'backup' ? (
        <div className="space-y-3">
          <p className="text-ivory-100/90"><Rich text={tr('backupHelp')} /></p>
          {open && <SaveCodeBox player={player} config={config} />}
        </div>
      ) : (
        <RestoreForm key={open ? 'o' : 'c'} onRestore={onRestore} />
      )}
      <button
        onClick={onDealer}
        className="btn-press mt-6 w-full min-h-[64px] rounded-2xl bg-white/5 border-2 border-white/30 px-4 flex items-center gap-3 text-left"
        data-testid="settings-dealer"
      >
        <KeyRound className="w-6 h-6 text-gold-300 shrink-0" />
        <span className="flex-1">
          <span className="block font-bold text-lg leading-tight">{tr('dealerTitle')}</span>
          <span className="block text-sm text-ivory-100/90">{tr('dealerSub')}</span>
        </span>
      </button>
      {onHost && (
        <button
          onClick={onHost}
          className="btn-press mt-3 w-full min-h-[64px] rounded-2xl bg-white/5 border-2 border-white/30 px-4 flex items-center gap-3 text-left"
          data-testid="settings-host"
        >
          <Settings className="w-6 h-6 text-gold-300 shrink-0" />
          <span className="flex-1">
            <span className="block font-bold text-lg leading-tight">{tr('hostTitle')}</span>
            <span className="block text-sm text-ivory-100/90">{tr('hostMenuSub')}</span>
          </span>
        </button>
      )}
      {!install.installed && (
        <button
          onClick={onInstall}
          className="btn-press mt-3 w-full min-h-[64px] rounded-2xl bg-white/5 border-2 border-white/30 px-4 flex items-center gap-3 text-left"
          data-testid="settings-install"
        >
          <Download className="w-6 h-6 text-gold-300 shrink-0" />
          <span className="flex-1">
            <span className="block font-bold text-lg leading-tight">{tr('installApp')}</span>
            <span className="block text-sm text-ivory-100/90">{tr('installAppSub')}</span>
          </span>
        </button>
      )}
      <div className="mt-8 pt-4 border-t border-white/10">
        {leaveArm && <p className="mb-2 text-sm text-ivory-100/90">{tr('leaveWarn')}</p>}
        {!leaveArm ? (
          <button className="min-h-[48px] w-full rounded-xl bg-white/5 font-bold flex items-center justify-center gap-2" onClick={() => setLeaveArm(true)}>
            <LogOut className="w-5 h-5" /> {tr('leave')}
          </button>
        ) : (
          <BigButton variant="red" onClick={onLeave}>
            <LogOut className="w-5 h-5" /> {tr('leaveConfirm')}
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
    <Modal open={open} onClose={onClose} title={tr('installSheetTitle')} icon={<Download className="w-6 h-6 text-gold-300" />} testId="install-sheet">
      <div className="space-y-5">
        {ios && !iosSafari ? (
          <div className="rounded-2xl bg-red-800/70 border border-red-300/60 p-4">
            <p className="font-bold text-lg">{tr('iosSafariOnly')}</p>
            <p className="mt-1 text-ivory-100/90">{tr('iosSafariOnlyBody')}</p>
            <button className="btn-press mt-3 min-h-[48px] px-4 rounded-xl bg-white text-red-800 font-bold inline-flex items-center gap-2" onClick={() => copyText(defaultBaseUrl())}>
              <Copy className="w-4 h-4" /> {tr('copyGameLink')}
            </button>
          </div>
        ) : ios ? (
          <ol className="space-y-4" data-testid="ios-steps">
            <Step n={1}>
              <Rich text={tr('ios1')} slots={{ share: <Share className="inline w-5 h-5 -mt-1 text-sky-300" /> }} />
            </Step>
            <Step n={2}>
              <Rich text={tr('ios2')} slots={{ plus: <SquarePlus className="inline w-5 h-5 -mt-1" /> }} />
            </Step>
            <Step n={3}>
              <Rich text={tr('ios3')} />
            </Step>
          </ol>
        ) : (
          <ol className="space-y-4" data-testid="generic-steps">
            <Step n={1}>
              <Rich text={tr('gen1')} />
            </Step>
            <Step n={2}>
              <Rich text={tr('gen2')} />
            </Step>
            <Step n={3}>
              <Rich text={tr('gen3')} />
            </Step>
          </ol>
        )}

        <div className="rounded-2xl bg-white/5 border border-white/15 p-4 flex gap-3">
          <ScanLine className="w-6 h-6 text-gold-300 shrink-0 mt-0.5" />
          <p className="text-ivory-100/90">
            <Rich text={tr('scanTip') + (ios ? tr('scanTipIOS') : '')} />
          </p>
        </div>

        {player && player.slots.some(Boolean) && (
          <div className="rounded-2xl bg-gold-400/10 border border-gold-400/50 p-4 space-y-3">
            <p className="font-bold text-lg">{tr('haveCards')}</p>
            <p className="text-ivory-100/90">
              {ios ? tr('haveCardsIOS') : tr('haveCardsOther')}
            </p>
            <SaveCodeBox player={player} config={config} />
          </div>
        )}
        <BigButton variant="ghost" onClick={onClose}>
          {tr('close')}
        </BigButton>
      </div>
    </Modal>
  );
}

/** Full-screen camera QR scanner: native BarcodeDetector when present, jsQR otherwise (iOS). */
/**
 * Full-screen camera QR scanner. `parse` turns scanned text into a result (or null = not ours);
 * defaults to station clue cards. Also used for trade codes, player names and host hand checks.
 */
function ScannerModal({ open, onClose, onResult, onTypeInstead, parse = codeFromScan, title, prompt, wrongMsg, typeLabel, testId = 'scanner' }) {
  const parseRef = useRef(parse);
  parseRef.current = parse;
  const rootRef = useRef(null);
  const closeBtnRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeBtnRef);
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
      const scale = Math.min(1, 1024 / Math.max(v.videoWidth, v.videoHeight));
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
        const video = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };
        stream = await navigator.mediaDevices.getUserMedia({ video, audio: false }).catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }));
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
              const r = parseRef.current(text);
              if (r) {
                stopped = true;
                stop();
                buzz(40);
                resultRef.current(r);
                return;
              }
              setHint(wrongMsg || tr('notStation'));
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
            ? tr('camBlocked')
            : tr('noCam')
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
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={title || tr('scanTitle')} className="fixed inset-0 z-[70] bg-black text-ivory-50 modal-backdrop" data-testid={testId}>
      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted autoPlay aria-hidden="true" />
      <canvas ref={canvasRef} className="hidden" />
      <div className="absolute inset-0 flex flex-col overflow-y-auto">
        <div className="safe-top safe-x pb-3 flex items-center bg-gradient-to-b from-black/70 to-transparent">
          <h2 className="flex-1 font-display font-black text-xl">{title || tr('scanTitle')}</h2>
          <button ref={closeBtnRef} onClick={onClose} aria-label={tr('closeScanner')} className="btn-press w-12 h-12 rounded-full bg-white/15 flex items-center justify-center" data-testid="close-scanner">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center px-8 py-2 [@media(max-height:480px)]:hidden">
          <div className="relative w-full aspect-square" style={{ maxWidth: 'min(280px, 45vh)' }}>
            {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
              <span key={c} className={`absolute w-12 h-12 border-gold-400 ${c}`} />
            ))}
          </div>
        </div>
        <div className="safe-x safe-bottom pt-4 bg-gradient-to-t from-black/80 to-transparent space-y-3">
          {err ? (
            <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold" data-testid="scanner-error">{err}</p>
          ) : (
            <p className="text-center text-lg font-bold">{hint || prompt || tr('pointCam')}</p>
          )}
          <div className="max-w-md mx-auto">
            <BigButton variant="ivory" onClick={onTypeInstead} testId="scanner-type">
              <KeyRound className="w-5 h-5" /> {typeLabel || tr('typeInstead')}
            </BigButton>
          </div>
        </div>
      </div>
    </div>
  );
}

const KEY_DEALER = 'pokerrun.dealerUnlocked';

/** Secret Dealer mode: after the dealer's own PIN, type (or scan) a player's name to get their personal code. */
function DealerModal({ open, onClose, config }) {
  const [dealer, setDealer] = useState(() => {
    const v = sessionGet(KEY_DEALER);
    return v === '0' || v === '1' ? Number(v) : null;
  });
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const [name, setName] = useState('');
  const [scanning, setScanning] = useState(false);
  useEffect(() => {
    if (!open) {
      setPin('');
      setPinErr(false);
      setName('');
    }
  }, [open]);
  const shared = config.dealerMode !== 'personal';
  const code = dealer !== null && name.trim() ? dealerCode(dealer, name, config) : '';

  let body;
  if (shared) {
    body = <p className="text-lg">{tr('dealerShared')}</p>;
  } else if (dealer === null) {
    body = (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const j = config.pins.indexOf(pin);
          if (j < 0) {
            setPinErr(true);
            return;
          }
          setDealer(j);
          sessionSet(KEY_DEALER, String(j));
        }}
      >
        <p className="text-ivory-100/90">{tr('dealerIntro')}</p>
        <label className="block">
          <span className="block font-bold text-lg mb-2">{tr('dealerOwnPin')}</span>
          <input
            className={`${inputCls} text-center text-3xl tracking-[0.5em]`}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              setPinErr(false);
            }}
            inputMode="numeric"
            pattern="[0-9]*"
            type="password"
            placeholder="••••"
            data-testid="dealer-pin"
            aria-label={tr('dealerOwnPin')}
          />
        </label>
        {pinErr && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{tr('dealerWrongPin')}</p>}
        <BigButton type="submit" disabled={pin.length !== 4} testId="dealer-enter">
          {tr('enter')}
        </BigButton>
      </form>
    );
  } else {
    body = (
      <div className="space-y-4">
        <p className="font-bold text-gold-300">{tr('dealerYouAre', { n: dealer + 1 })}</p>
        <BigButton variant="ivory" onClick={() => setScanning(true)} testId="dealer-scan">
          <ScanLine className="w-5 h-5" /> {tr('scanPlayer')}
        </BigButton>
        <label className="block">
          <span className="block font-bold text-lg mb-2">{tr('playerNameLbl')}</span>
          <input
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={tr('namePh')}
            data-testid="dealer-player"
          />
          <span className="block mt-1 text-sm text-ivory-100/90">{tr('nameExactly')}</span>
        </label>
        {code && (
          <div className="rounded-3xl bg-ivory-50 text-ink px-4 py-3 text-center ring-4 ring-gold-400 pop-in">
            <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{tr('codeFor', { name: name.trim() })}</div>
            <div className="font-sans font-black text-6xl tracking-[0.15em] tabular-nums" data-testid="dealer-code">
              {code}
            </div>
            <div className="text-sm text-ink/75">{tr('whisperCode')}</div>
          </div>
        )}
        {code && (
          <BigButton variant="ghost" onClick={() => setName('')} testId="dealer-next">
            {tr('nextPlayer')}
          </BigButton>
        )}
        <button
          className="w-full min-h-[48px] underline text-ivory-100/90"
          onClick={() => {
            setDealer(null);
            sessionSet(KEY_DEALER, '');
            onClose();
          }}
        >
          {tr('dealerLock')}
        </button>
      </div>
    );
  }
  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('dealerTitle')} icon={<KeyRound className="w-6 h-6 text-gold-300" />} testId="dealer-modal">
        {body}
      </Modal>
      <ScannerModal
        open={open && scanning}
        testId="dealer-scanner"
        onClose={() => setScanning(false)}
        onTypeInstead={() => setScanning(false)}
        parse={(text) => readQr('player', text)}
        title={tr('scanPlayer')}
        prompt={tr('scanPlayerPrompt')}
        wrongMsg={tr('notPlayerCode')}
        typeLabel={tr('typeNameInstead')}
        onResult={(n) => {
          setScanning(false);
          setName(n);
        }}
      />
    </>
  );
}

/** Proof of a player's hand, for the host to scan at the showdown. */
/** "Pour l'hôte": the hand as a big QR (compact code) on a white screen, easy to scan from arm's length. */
function HandProof({ player, onClose }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  useOverlay(true, onClose, rootRef, closeRef);
  const code = useMemo(() => qrPayload('hand', encodeHandCode(player)), [player]);
  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={tr('proofTitle')} tabIndex={-1} className="fixed inset-0 z-[75] bg-white text-ink overflow-y-auto outline-none" data-testid="hand-proof-screen">
      <div className="min-h-full safe-top safe-bottom safe-x flex flex-col items-center justify-center gap-3 text-center py-4">
        <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{tr('proofTitle')}</div>
        <div className="font-display font-black text-3xl leading-tight break-words max-w-full">
          {player.avatar} {player.name}
        </div>
        <div className="w-[min(88vw,62vh,460px)] aspect-square" data-testid="hand-proof" data-code={code}>
          <QRCodeSVG text={code} className="w-full h-full" />
        </div>
        <p className="max-w-xs text-base text-ink/80">{tr('proofHint')}</p>
        <p className="max-w-xs text-sm font-bold text-ink/70">{tr('proofBright')}</p>
        <button ref={closeRef} type="button" onClick={onClose} className="btn-press mt-2 min-h-[52px] px-8 rounded-full bg-felt-900 text-ivory-50 font-bold" data-testid="close-hand-proof">
          {tr('close')}
        </button>
      </div>
    </div>
  );
}

/** Meet & Greet: say hello to 3 different players (scan their hello QR or type their hello code) to earn a Joker. */
function HelloModal({ open, onClose, player, setPlayer, config, onCardChanged, notify, scanned = null, onScannedUsed = () => {} }) {
  const [scanning, setScanning] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (!open) {
      setName('');
      setCode('');
      setErr('');
      setSel(null);
    }
  }, [open]);
  const met = player.met || [];
  const jokerUsed = (player.discarded || []).length > 0;
  const hasJoker = met.length >= HELLOS_FOR_JOKER && !jokerUsed;
  const myCode = helloCode(player.name, config.salt);
  // A card in an open offer, or just received in a trade that may still be undone, can't be thrown away.
  const lockedSlot = player.trade && player.trade.offer ? player.trade.offer.slot : player.trade && player.trade.pending ? player.trade.pending.slot : null;

  const addMet = (n, avatar, c) => {
    const nn = dealerName(n);
    if (!nn) return setErr(tr('needPartner'));
    if (nn === dealerName(player.name)) return setErr(tr('helloSelf'));
    const already = met.find((m) => dealerName(m.n) === nn);
    if (already) return setErr(tr('helloAgain', { name: already.n }));
    if (normalizeWord(c) !== helloCode(n, config.salt)) return setErr(tr('helloBadCode', { name: n.trim() }));
    const next = [...met, { n: n.trim(), a: avatar || '🙂', c: helloCode(n, config.salt) }];
    setPlayer((p) => ({ ...p, met: next }));
    setErr('');
    setName('');
    setCode('');
    play('chip');
    if (next.length === HELLOS_FOR_JOKER) {
      fireConfetti(1.6);
      play('great');
      notify(tr('jokerReady'));
    } else notify(tr('helloAdded', { name: n.trim(), n: next.length, total: HELLOS_FOR_JOKER }));
    return undefined;
  };
  // A hello code read by the main scanner.
  useEffect(() => {
    if (!open || !scanned) return;
    onScannedUsed();
    const [c, av, n] = unpackParts(scanned.value);
    addMet(n || '', av, c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, scanned]);

  const applyJoker = () => {
    const next = jokerSwap(player, sel, config.salt);
    if (!next) return;
    const slot = sel;
    setPlayer(next);
    play('burn');
    onCardChanged(slot);
    notify(tr('jokerUsedToast', { gave: cardName(next.joker.swapped), got: cardName(next.joker.got) }));
    setSel(null);
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('helloTitle')} icon={<Users className="w-6 h-6 text-gold-300" />} testId="hello-modal">
        <div className="space-y-4">
          <p className="text-ivory-100/90"><Rich text={tr('helloIntro', { n: HELLOS_FOR_JOKER })} /></p>
          <div className="rounded-2xl bg-ivory-50 text-ink p-3 flex items-center gap-3">
            <QRCodeSVG text={qrPayload('hello', packParts(myCode, player.avatar, player.name))} className="w-28 h-28 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-felt-700">{tr('helloMine')}</div>
              <div className="font-display font-black text-xl leading-tight break-words">
                {player.avatar} {player.name}
              </div>
              <div className="text-sm text-ink/75">{tr('helloCodeLbl')}</div>
              <div className="font-sans font-black text-3xl tracking-[0.2em] tabular-nums" data-testid="my-hello-code">
                {myCode}
              </div>
            </div>
          </div>

          <div data-testid="hello-progress">
            <div className="font-bold text-lg">{tr('helloProgress', { n: Math.min(met.length, HELLOS_FOR_JOKER), total: HELLOS_FOR_JOKER })}</div>
            <div className="mt-2 flex gap-2" aria-hidden="true">
              {Array.from({ length: HELLOS_FOR_JOKER }).map((_, i) => (
                <div key={i} className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl ${met[i] ? 'bg-gold-400/25 ring-2 ring-gold-400' : 'bg-white/5 border-2 border-dashed border-white/30'}`}>
                  {met[i] ? met[i].a : ''}
                </div>
              ))}
            </div>
            {met.length > 0 && <p className="mt-2 text-sm text-ivory-100/90">{met.map((m) => m.n).join(' · ')}</p>}
          </div>

          {!jokerUsed && met.length < HELLOS_FOR_JOKER && (
            <>
              <BigButton onClick={() => setScanning(true)} testId="hello-scan">
                <ScanLine className="w-5 h-5" /> {tr('helloScan')}
              </BigButton>
              <form
                className="space-y-2 rounded-2xl bg-white/5 border border-white/25 p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  addMet(name, '🙂', code);
                }}
              >
                <span className="block text-sm font-bold text-ivory-100/90">{tr('helloType')}</span>
                <input className={inputCls} value={name} onChange={(e) => { setName(e.target.value.slice(0, 24)); setErr(''); }} placeholder={tr('playerNameLbl')} autoComplete="off" autoCorrect="off" spellCheck={false} data-testid="hello-name" aria-label={tr('playerNameLbl')} />
                <input className={`${inputCls} text-center uppercase tracking-[0.2em]`} value={code} onChange={(e) => { setCode(e.target.value.slice(0, 4)); setErr(''); }} placeholder={tr('helloCodeLbl')} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} data-testid="hello-code" aria-label={tr('helloCodeLbl')} />
                {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>}
                <BigButton type="submit" variant="ivory" disabled={!name.trim() || code.trim().length < 4} testId="hello-add">
                  {tr('helloAdd')}
                </BigButton>
              </form>
            </>
          )}

          {hasJoker && (
            <div className="rounded-2xl bg-gold-400/15 border-2 border-gold-400 p-3 space-y-3" data-testid="joker-panel">
              <div className="flex items-center gap-2 font-display font-black text-2xl text-gold-300">
                <Sparkles className="w-6 h-6" /> {tr('jokerTitle')}
              </div>
              <p>{tr('jokerHelp')}</p>
              {lockedSlot !== null && <p className="text-sm font-bold text-ivory-100/90">{tr('jokerBlocked')}</p>}
              <div className="grid grid-cols-5 gap-2 pt-2">
                {player.slots.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={!c || i === lockedSlot}
                    onClick={() => setSel(i)}
                    className={`btn-press relative aspect-[5/7] rounded-lg ${i === lockedSlot ? 'opacity-40' : ''}`}
                    aria-pressed={sel === i}
                    aria-label={c ? tr('chooseCard', { card: cardName(c) }) : tr('stationLocked', { n: i + 1 })}
                    data-testid={`joker-pick-${i + 1}`}
                  >
                    {c ? <CardFace card={c} size="sm" highlight={sel === i} /> : <CardBack station={i + 1} size="sm" />}
                    {sel === i && (
                      <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gold-400 text-felt-950 flex items-center justify-center shadow" aria-hidden="true">
                        <Check className="w-5 h-5" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <BigButton disabled={sel === null} onClick={applyJoker} testId="joker-use">
                <Sparkles className="w-5 h-5" /> {tr('jokerUse')}
              </BigButton>
            </div>
          )}
          {jokerUsed && player.joker && (
            <p className="rounded-2xl bg-white/5 border border-white/25 p-3 font-bold" data-testid="joker-done">
              {tr('jokerDone', { gave: cardName(player.joker.swapped), got: cardName(player.joker.got) })}
            </p>
          )}
        </div>
      </Modal>
      <ScannerModal
        open={open && scanning}
        testId="hello-scanner"
        onClose={() => setScanning(false)}
        onTypeInstead={() => setScanning(false)}
        parse={(text) => readQr('hello', text)}
        title={tr('helloScan')}
        prompt={tr('helloScanPrompt')}
        wrongMsg={tr('notHelloCode')}
        typeLabel={tr('typeNameInstead')}
        onResult={(v) => {
          setScanning(false);
          const [c, a, n] = unpackParts(v);
          addMet(n || '', a, c);
        }}
      />
    </>
  );
}

/** Host's big-screen ending: reveal players from last place to first, winner last with confetti. */
function RevealOverlay({ open, onClose, entries, skipped = [] }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeRef);
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (open) {
      setStep(0);
      setCount(0);
    }
  }, [open]);
  const n = entries.length;
  const tiedTop = n ? entries.filter((e) => e.h.score === entries[0].h.score).length : 0; // players sharing first place
  const tie = tiedTop > 1;
  const shown = entries.slice(n - step); // revealed so far (best first)
  const current = step > 0 ? entries[n - step] : null;
  const isWinner = step === n && n > 0;
  const next = () => {
    // Everyone tied for first is revealed together, after the countdown.
    if (step >= n - tiedTop) {
      // drumroll countdown before the winner
      setCount(3);
      play('drum');
      let k = 3;
      const id = setInterval(() => {
        k -= 1;
        setCount(k);
        if (k > 0) play('drum');
        if (k === 0) {
          clearInterval(id);
          setStep(n);
          play('win');
          fireConfetti(2.4);
          setTimeout(() => fireConfetti(2.4), 700);
        }
      }, 800);
      return;
    }
    play('flip');
    setStep((s) => Math.min(n, s + 1));
  };
  if (!open) return null;
  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={tr('revealTitle')} className="fixed inset-0 z-[80] felt-bg overflow-y-auto modal-backdrop" data-testid="reveal">
      <div className="min-h-full safe-top safe-x flex flex-col max-w-[min(96vw,160vh)] mx-auto" style={{ fontSize: 'clamp(15px, min(2.1vw, 2.9vh), 40px)' }}>
        <div className="flex items-center justify-between">
          <span className="uppercase tracking-[0.18em] text-gold-300 font-bold text-sm">{tr('revealTitle')}</span>
          <button ref={closeRef} onClick={onClose} aria-label={tr('close')} className="btn-press w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" data-testid="reveal-close">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center py-2" aria-live="polite">
          {count > 0 ? (
            <div className="font-sans font-black text-[9em] leading-none gold-text pop-in" key={count} data-testid="reveal-count">
              {count}
            </div>
          ) : current ? (
            <div className="w-full pop-in" key={step} data-testid="reveal-current">
              <div className={`font-display font-black ${isWinner ? 'text-[3em] gold-text' : 'text-[2em] text-gold-300'}`}>
                {isWinner ? (tie ? tr('revealTie') : tr('revealWinner')) : tr('revealPlace', { n: n - step + 1 })}
              </div>
              <div className={`mt-2 grid gap-4 ${isWinner && tie ? 'sm:grid-cols-2' : ''}`}>
                {(isWinner ? entries.slice(0, tiedTop) : [current]).map((e) => (
                  <div key={e.p.name}>
                    <div
                      className={`mx-auto [@media(max-height:480px)]:hidden rounded-full bg-ivory-50/10 ring-4 ring-gold-400 flex items-center justify-center text-[3em] ${isWinner ? 'glow' : ''}`}
                      style={{ width: '1.5em', height: '1.5em' }}
                    >
                      {e.p.avatar}
                    </div>
                    <div className="mt-1 font-display font-black text-[2.4em] leading-tight break-words" data-testid="reveal-name">
                      {e.p.name}
                    </div>
                    <div className="mt-2 mx-auto w-[min(92vw,62vh)] grid grid-cols-5 gap-[1.5%]">
                      {e.p.slots.map((c, i) => (
                        <div key={i} className="aspect-[5/7]">
                          {c ? <CardFace card={c} size="sm" highlight={isWinner} /> : <CardBack station={i + 1} size="sm" />}
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 font-display font-black text-[1.7em]">{e.h.title}</div>
                    <div className="font-sans font-black text-[3em] leading-none tabular-nums" data-testid="reveal-score">{e.h.score}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="font-display font-black text-[3em] gold-text">{tr('revealReady')}</div>
              <p className="mt-2 text-[1.2em] text-ivory-100/90">{tr('revealHint', { n })}</p>
              {skipped.length > 0 && (
                <p className="mt-2 text-[1em] text-ivory-100/80" data-testid="reveal-skipped">
                  {tr('revealSkipped', { names: skipped.join(', ') })}
                </p>
              )}
            </div>
          )}
        </div>
        {shown.length > (isWinner ? tiedTop : 1) && (
          <ol className="mb-2 space-y-1 text-ivory-100/90 text-[1.1em]" data-testid="reveal-list">
            {shown.slice(isWinner ? tiedTop : 1, (isWinner ? tiedTop : 1) + 3).map((e) => (
              <li key={e.p.name} className="flex items-center gap-2">
                <span className="w-8 text-right font-sans font-black tabular-nums text-gold-300">{entries.indexOf(e) + 1}</span>
                <span className="text-xl" aria-hidden="true">{e.p.avatar}</span>
                <span className="flex-1 font-bold">{e.p.name}</span>
                <span className="tabular-nums font-bold">{e.h.score}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="sticky bottom-0 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-felt-900/90">
          {step < n ? (
            <BigButton onClick={next} disabled={count > 0} testId="reveal-next">
              {step >= n - tiedTop ? tr('revealWinnerBtn') : tr('revealNext')}
            </BigButton>
          ) : (
            <BigButton onClick={() => fireConfetti(2.4)} testId="reveal-celebrate">
              <PartyPopper className="w-6 h-6" /> {tr('celebrate')}
            </BigButton>
          )}
        </div>
      </div>
    </div>
  );
}

const KEY_CHECKS = 'pokerrun.hostChecks.v1';

/** Host: scan each player's showdown QR, verify the cards, match trade receipts and rank everyone. */
function HostCheckModal({ open, onClose, config }) {
  const [saves, setSaves] = useState(() => {
    try {
      return JSON.parse(store.get(KEY_CHECKS) || '[]');
    } catch {
      return [];
    }
  });
  const [scanning, setScanning] = useState(false);
  const [paste, setPaste] = useState('');
  const [err, setErr] = useState('');
  const [clearArm, setClearArm] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const persist = (list) => {
    setSaves(list);
    store.set(KEY_CHECKS, JSON.stringify(list));
  };
  const add = (raw) => {
    const save = readQr('hand', raw) || String(raw).trim();
    const d = decodeAnyHand(save);
    if (!d) {
      setErr(tr('badHand'));
      return false;
    }
    setErr('');
    const key = dealerName(d.player.name);
    persist([...saves.filter((s) => {
      const o = decodeAnyHand(s);
      return !o || dealerName(o.player.name) !== key;
    }), save]);
    return true;
  };
  const rows = useMemo(() => {
    const list = saves.map((s) => decodeAnyHand(s)).filter(Boolean).map((d) => d.player);
    // Every trade receipt should appear on exactly two phones, each naming the other as partner.
    const receipts = {};
    for (const p of list) for (const x of p.trades || []) (receipts[x.receipt] = receipts[x.receipt] || []).push({ name: p.name, partner: x.partner });
    return list
      .map((p) => {
        const v = verifyHand(p, config.salt, config.tradeLimit || 2);
        const h = describeHand(p.slots);
        const trades = (p.trades || []).map((x) => {
          const entries = receipts[x.receipt] || [];
          const others = entries.filter((e) => e.name !== p.name);
          if (entries.length > 2) return { status: 'bad', partner: x.partner };
          if (!others.length) {
            // The partner's hand was scanned but has no such trade: one side made it up.
            const partnerScanned = list.some((q) => q.name !== p.name && dealerName(q.name) === dealerName(x.partner || ''));
            return { status: partnerScanned ? 'orphan' : 'waiting', partner: x.partner };
          }
          const o = others[0];
          const consistent = dealerName(o.partner || o.name) === dealerName(p.name) || !o.partner;
          const mine = !x.partner || dealerName(x.partner) === dealerName(o.name);
          return { status: consistent && mine ? 'ok' : 'bad', partner: o.name };
        });
        const tradeBad = trades.some((t) => t.status === 'bad' || t.status === 'orphan');
        return { p, ok: v.ok && !tradeBad, problems: tradeBad ? [...v.problems, 'receipt'] : v.problems, h, complete: p.slots.every(Boolean), trades };
      })
      // Genuine hands first (a failed check never outranks anyone), then complete hands, then score.
      .sort((a, b) => Number(b.ok) - Number(a.ok) || Number(b.complete) - Number(a.complete) || (b.h.score ?? -1) - (a.h.score ?? -1));
  }, [saves, config.salt]);

  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('checkTitle')} icon={<ShieldCheck className="w-6 h-6 text-gold-300" />} testId="check-modal">
        <div className="space-y-4">
          <p className="text-ivory-100/90">{tr('checkIntro')}</p>
          <BigButton onClick={() => setScanning(true)} testId="check-scan">
            <ScanLine className="w-5 h-5" /> {tr('checkScan')}
          </BigButton>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (add(paste)) setPaste('');
            }}
          >
            <span className="block text-sm font-bold text-ivory-100/90">{tr('checkPaste')}</span>
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              rows={2}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="PR1-…"
              className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all"
              data-testid="check-input"
              aria-label={tr('checkPaste')}
            />
            <BigButton type="submit" variant="ivory" disabled={!paste.trim()} testId="check-add">
              {tr('checkAdd')}
            </BigButton>
          </form>
          {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>}
          {rows.filter((r) => r.ok && r.complete).length > 0 && (
            <BigButton variant="ivory" onClick={() => setRevealing(true)} testId="reveal-btn">
              <Trophy className="w-5 h-5" /> {tr('revealBtn')}
            </BigButton>
          )}
          <ol className="space-y-2" data-testid="check-list">
            {rows.map(({ p, ok, problems, h, complete, trades }, i) => (
              <li
                key={p.name}
                className={`rounded-2xl p-3 border-2 ${i === 0 && ok && complete ? 'border-gold-400 bg-gold-400/15' : 'border-white/20 bg-white/5'}`}
                data-testid="check-row"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 text-center font-sans font-black text-2xl text-gold-300 tabular-nums">{ok ? i + 1 : '—'}</span>
                  <span className="text-3xl" aria-hidden="true">{p.avatar}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-lg leading-tight break-words">{p.name}</div>
                    <div className="text-ivory-100/90 leading-tight">{h.title}</div>
                  </div>
                  <div className="font-sans font-black text-2xl tabular-nums">{complete ? h.score : `${p.slots.filter(Boolean).length}/5`}</div>
                </div>
                <ul className="mt-2 space-y-1 text-sm font-bold">
                  <li className={ok ? 'text-gold-300' : 'text-red-200'} data-testid="check-verdict">
                    {ok ? <Check className="inline w-4 h-4 -mt-0.5" /> : <AlertTriangle className="inline w-4 h-4 -mt-0.5" />} {ok ? tr('checkOk') : problems.every((x) => x === 'receipt') ? tr('checkTradeVerdict') : tr('checkBad')}
                  </li>
                  {p.joinNo > 1 && <li className="text-red-200">⚠︎ {tr('checkJoins', { n: p.joinNo })}</li>}
                  {!ok && problems.includes('partners') && <li className="text-red-200">⚠︎ {tr('checkSamePartner')}</li>}
                  {!ok && problems.includes('met') && <li className="text-red-200">⚠︎ {tr('checkBadHello')}</li>}
                  {!ok && problems.includes('burn') && <li className="text-red-200" data-testid="check-burn">⚠︎ {tr('checkBurn')}</li>}
                  {(p.rules || 1) !== RULES_VERSION && <li className="text-red-200" data-testid="check-version">⚠︎ {tr('checkOldVersion')}</li>}
                  {trades.map((x, k) => (
                    <li key={k} className={x.status === 'ok' ? 'text-gold-300' : x.status === 'bad' || x.status === 'orphan' ? 'text-red-200' : 'text-ivory-100/90'} data-testid={`check-trade-${x.status}`}>
                      {x.status === 'ok'
                        ? tr('checkTradeOk', { name: x.partner })
                        : x.status === 'bad'
                          ? `⚠︎ ${tr('checkTradeBad')}`
                          : x.status === 'orphan'
                            ? `⚠︎ ${tr('checkTradeOrphan', { name: x.partner })}`
                            : tr('checkTradeWaiting', { name: x.partner || tr('unknownPlayer') })}
                    </li>
                  ))}
                  {(p.discarded || []).length > 0 && <li className="text-ivory-100/90">{tr('checkJoker')}</li>}
                </ul>
              </li>
            ))}
          </ol>
          {saves.length > 0 && (
            <BigButton
              variant={clearArm ? 'red' : 'ghost'}
              onClick={() => {
                if (!clearArm) {
                  setClearArm(true);
                  return;
                }
                persist([]);
                setClearArm(false);
              }}
              testId="check-clear"
            >
              {clearArm ? tr('checkClearConfirm') : tr('checkClear')}
            </BigButton>
          )}
        </div>
      </Modal>
      <RevealOverlay
        open={open && revealing}
        onClose={() => setRevealing(false)}
        entries={rows.filter((r) => r.ok && r.complete)}
        skipped={rows
          .filter((r) => !(r.ok && r.complete))
          .map((r) => (r.complete ? tr('revealSkipBad', { name: r.p.name }) : tr('revealSkipIncomplete', { name: r.p.name, n: r.p.slots.filter(Boolean).length })))}
      />
      <ScannerModal
        open={open && scanning}
        testId="check-scanner"
        onClose={() => setScanning(false)}
        onTypeInstead={() => setScanning(false)}
        parse={(text) => readQr('hand', text)}
        title={tr('checkScan')}
        prompt={tr('checkScanPrompt')}
        wrongMsg={tr('notHandCode')}
        typeLabel={tr('close')}
        onResult={(save) => {
          setScanning(false);
          add(save);
        }}
      />
    </>
  );
}

function HostPanel({ open, onClose, config, onSave, onReset, onPrint, onCheck }) {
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
      setDraft({ ...config, prompts: config.prompts.map((_, i) => plainText(stationPrompt(config, i))) });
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
    if (words.some((w) => !/^[A-Z0-9]{2,16}$/.test(w))) e.push(tr('errWords'));
    if (new Set(words).size !== 3) e.push(tr('errWordsDup'));
    if (d.pins.some((p) => !/^\d{4}$/.test(p))) e.push(tr('errPins'));
    if (d.pins[0] === d.pins[1]) e.push(tr('errPinsDup'));
    if (!d.salt.trim()) e.push(tr('errSalt'));
    return e;
  };
  /** Validate and save the draft; returns true when saved. */
  const saveDraft = () => {
    // Untouched default prompts (in either language) are stored as "default" so they stay bilingual.
    const prompts = draft.prompts.map((pr, i) => (isDefaultPrompt(draft, i) ? DEFAULT_CONFIG.prompts[i] : plainText(pr)));
    const d = { ...draft, prompts, words: draft.words.map(normalizeWord), salt: draft.salt.trim() };
    const e = validate(d);
    setErrs(e);
    if (e.length) return false;
    onSave(d);
    return true;
  };
  const set = (field, i, v) => setDraft((d) => ({ ...d, [field]: d[field].map((x, k) => (k === i ? v : x)) }));
  const base = (draft.baseUrl || defaultBaseUrl()).trim();
  const joinLink = base + (isCustomConfig(config) ? `?g=${encodeConfig(config)}` : '');

  if (!open) return null;
  if (!authed) {
    return (
      <Modal open={open} onClose={onClose} title={tr('hostTitle')} icon={<Lock className="w-6 h-6 text-gold-300" />} testId="host-modal">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin === '0000') setAuthed(true);
            else setPinErr(true);
          }}
        >
          <label className="block">
            <span className="block font-bold text-lg mb-2">{tr('hostPin')}</span>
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
              aria-label={tr('hostPin')}
            />
          </label>
          {pinErr && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{tr('wrongPin')}</p>}
          <BigButton type="submit" disabled={pin.length !== 4} testId="host-enter">{tr('enter')}</BigButton>
        </form>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={tr('hostTitle')} icon={<Settings className="w-6 h-6 text-gold-300" />} testId="host-modal">
      <div className="space-y-5">
        <section className="space-y-3">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('houseStations')}</h3>
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="font-bold">{tr('stationN', { n: i + 1, name: stationName(i) })}</div>
              <span className="block text-sm font-bold text-ivory-100/90">{tr('wordLbl')}</span>
              <input className={`${inputCls} uppercase`} value={draft.words[i]} onChange={(e) => set('words', i, e.target.value.toUpperCase())} autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-label={tr('wordAria', { n: i + 1 })} data-testid={`host-word-${i + 1}`} />
              <span className="block text-sm font-bold text-ivory-100/90">{tr('clueLbl')}</span>
              <textarea className="w-full rounded-xl bg-ivory-50 text-ink p-2 text-base" rows={3} value={draft.prompts[i]} onChange={(e) => set('prompts', i, e.target.value)} aria-label={tr('clueAria', { n: i + 1 })} />
            </div>
          ))}
        </section>
        <section className="space-y-3">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('dealerPins')}</h3>
          <div role="group" aria-label={tr('dealerModeLbl')} className="grid grid-cols-1 gap-2">
            {[
              ['shared', tr('dealerModeShared'), tr('dealerModeSharedSub')],
              ['personal', tr('dealerModePersonal'), tr('dealerModePersonalSub')],
            ].map(([m, label, sub]) => (
              <button
                key={m}
                type="button"
                aria-pressed={(draft.dealerMode || 'shared') === m}
                onClick={() => setDraft((d) => ({ ...d, dealerMode: m }))}
                className={`btn-press text-left rounded-2xl p-3 min-h-[56px] border-2 ${
                  (draft.dealerMode || 'shared') === m ? 'border-gold-400 bg-gold-400/15' : 'border-white/30 bg-white/5'
                }`}
                data-testid={`dealer-mode-${m}`}
              >
                <span className="block font-bold">{label}</span>
                <span className="block text-sm text-ivory-100/90">{sub}</span>
              </button>
            ))}
          </div>
          {[0, 1].map((j) => (
            <div key={j} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="font-bold">{tr('stationDealer', { s: j + 4, n: j + 1 })}</div>
              <span className="block text-sm font-bold text-ivory-100/90">{tr('pinLbl')}</span>
              <input className={`${inputCls} tracking-[0.4em]`} value={draft.pins[j]} onChange={(e) => set('pins', j, e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" pattern="[0-9]*" aria-label={tr('dealerPin', { n: j + 1 })} data-testid={`host-pin-${j + 1}`} />
              <span className="block text-sm font-bold text-ivory-100/90">{tr('promptLbl')}</span>
              <textarea className="w-full rounded-xl bg-ivory-50 text-ink p-2 text-base" rows={3} value={draft.prompts[j + 3]} onChange={(e) => set('prompts', j + 3, e.target.value)} aria-label={tr('dealerPromptAria', { n: j + 1 })} />
            </div>
          ))}
        </section>
        <section className="space-y-2">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('tradesPerPlayer')}</h3>
          <div role="group" aria-label={tr('tradesPerPlayer')} className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={(draft.tradeLimit || 2) === n}
                onClick={() => setDraft((d) => ({ ...d, tradeLimit: n }))}
                className={`btn-press min-h-[56px] rounded-2xl font-sans font-black text-2xl border-2 ${(draft.tradeLimit || 2) === n ? 'border-gold-400 bg-gold-400/15' : 'border-white/30 bg-white/5'}`}
                data-testid={`trade-limit-${n}`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="text-sm text-ivory-100/90">{tr('tradesPerPlayerHelp')}</p>
        </section>
        <section className="space-y-2">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('advanced')}</h3>
          <label className="block">
            <span className="block text-sm mb-1">{tr('saltLbl')}</span>
            <input className={`${inputCls} text-base`} value={draft.salt} onChange={(e) => setDraft((d) => ({ ...d, salt: e.target.value }))} autoCorrect="off" spellCheck={false} />
          </label>
          <label className="block">
            <span className="block text-sm mb-1">{tr('baseUrlLbl')}</span>
            <input className={`${inputCls} text-base`} value={draft.baseUrl} placeholder={defaultBaseUrl()} onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value.trim() }))} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
          </label>
          {!/^https?:\/\//.test(base) && <p className="text-sm text-red-300">{tr('needHttps')}</p>}
        </section>
        {errs.length > 0 && (
          <ul role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold list-disc pl-6">
            {errs.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        <BigButton testId="host-save" onClick={saveDraft}>
          <Save className="w-5 h-5" /> {tr('saveSettings')}
        </BigButton>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
          <div className="font-bold">{tr('joinLink')}</div>
          <p className="text-sm text-ivory-100/90 break-all">{joinLink}</p>
          <p className="text-sm text-ivory-100/90">{tr('joinLinkNote')}</p>
          <button className="btn-press min-h-[48px] px-4 rounded-xl bg-white/10 font-bold inline-flex items-center gap-2" onClick={async () => setCopied(await copyText(joinLink))}>
            <Copy className="w-4 h-4" /> {copied ? tr('copied') : tr('copyLink')}
          </button>
        </div>
        <BigButton onClick={onCheck} testId="check-hands">
          <ShieldCheck className="w-5 h-5" /> {tr('checkTitle')}
        </BigButton>
        <BigButton variant="ivory" onClick={() => saveDraft() && onPrint()} testId="print-clues">
          <Printer className="w-5 h-5" /> {tr('printClues')}
        </BigButton>
        {!resetArm ? (
          <BigButton variant="ghost" onClick={() => setResetArm(true)}>
            <RotateCcw className="w-5 h-5" /> {tr('reset')}
          </BigButton>
        ) : (
          <BigButton variant="red" onClick={onReset} testId="confirm-reset">
            <AlertTriangle className="w-5 h-5" /> {tr('resetConfirm')}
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
  const personal = config.dealerMode === 'personal';
  return (
    <div className="print-sheet fixed inset-0 z-[90] overflow-y-auto bg-stone-100 text-ink" data-testid="print-view">
      <div className="no-print sticky top-0 z-10 safe-top safe-x pb-3 bg-felt-900 text-ivory-50 flex items-center gap-2 shadow-lg">
        <button onClick={onClose} className="btn-press min-h-[48px] px-3 rounded-xl bg-white/10 font-bold flex items-center gap-1">
          <ChevronLeft className="w-5 h-5" /> <span className="max-[359px]:sr-only">{tr('back')}</span>
        </button>
        <h1 className="flex-1 font-display font-black text-lg leading-tight">{tr('clueCards')}</h1>
        <button onClick={() => window.print()} className="btn-press min-h-[48px] px-4 rounded-xl bg-gold-400 text-felt-950 font-bold flex items-center gap-2">
          <Printer className="w-5 h-5" /> {tr('print')}
        </button>
      </div>
      <div className="p-4 max-w-3xl mx-auto">
        <p className="no-print mb-4 text-ink/80">{tr('printHelp')}</p>
        <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
              <div className="flex items-center gap-1 text-sm uppercase tracking-[0.18em] font-bold text-felt-700">
                <SuitIcon suit={SUITS[i]} className="w-4 h-4" /> Station {i + 1}
              </div>
              <div className="font-display font-black text-2xl mt-1 leading-tight">{stationName(i)}</div>
              <p className="mt-1 text-ink/75 text-sm">
                <Rich text={stationPrompt(config, i)} />
              </p>
              <div className="mt-3 text-xs uppercase tracking-[0.18em] text-ink/75">{tr('secretWord')}</div>
              <div className="font-display font-black text-4xl tracking-widest">{config.words[i]}</div>
              <QRCodeSVG text={`${base}?code=${encodeURIComponent(config.words[i])}${g}`} className="w-36 h-36 mt-3" />
              <p className="mt-2 text-xs text-ink/75">
                <Rich text={tr('scanOrType')} />
              </p>
              <p className="mt-1 text-xs text-ink/75">
                <Rich text={tr('installedScan')} />
              </p>
            </div>
          ))}
          {[0, 1].map((j) => (
            <div key={j} className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
              <div className="text-base uppercase tracking-[0.18em] font-bold text-suitred">{tr('topSecret', { n: j + 4 })}</div>
              <div className="font-display font-black text-3xl mt-1 leading-tight">{tr('giveDealer', { n: j + 1 })}</div>
              <p className="mt-2 text-ink/80 text-lg leading-snug">
                <Rich text={tr('dealerReminder', { prompt: stationPrompt(config, j + 3) })} />
              </p>
              {personal && (
                <p className="mt-2 text-ink text-base font-bold">
                  <Rich text={tr('dealerHowTo')} />
                </p>
              )}
              <div className="mt-4 text-sm uppercase tracking-[0.18em] text-ink/75">{personal ? tr('dealerOwnPin') : tr('yourPin')}</div>
              <div className="font-sans font-black text-7xl tracking-[0.12em] tabular-nums">{config.pins[j]}</div>
              <p className="mt-2 text-base text-ink/80">
                <Rich text={tr(personal ? 'keepPinSecret' : 'whisper')} />
              </p>
            </div>
          ))}
          <div className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
            <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{tr('startHere')}</div>
            <div className="font-display font-black text-2xl mt-1 leading-tight">{tr('joinRun')}</div>
            <QRCodeSVG text={joinUrl} className="w-36 h-36 mt-3" />
            <p className="mt-2 text-xs text-ink/75 break-all">{joinUrl}</p>
            <p className="mt-1 text-xs text-ink/75">
              <Rich text={tr('keepOpen')} />
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 5. APP
 * ===================================================================== */

/** The main scanner reads every code of the game: stations, trade offers and returns, and hellos. */
export function parseAnyScan(text) {
  for (const kind of ['hello', 'offer', 'answer', 'confirm', 'return']) {
    const t = String(text || '').trim();
    if (t.startsWith(qrPayload(kind, ''))) {
      const value = readQr(kind, t);
      return value ? { kind, value } : null;
    }
  }
  const st = codeFromScan(text);
  return st ? { kind: 'station', ...st } : null;
}

export default function App() {
  useEffect(() => {
    try {
      document.title = tr('appTitle');
    } catch {
      /* ignore */
    }
  }, []);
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
  // A toast must never sit on top of a sheet, the showdown or the scanner: clear it when one opens.
  useEffect(() => {
    if (modal || showdown || scanning) setToast(null);
  }, [modal, showdown, scanning]);
  const toastTimer = useRef(0);
  const urlHandled = useRef(false);
  const [zoom, setZoom] = useState(null); // station index of the card shown up close
  const [unlockAt, setUnlockAt] = useState(null); // station picked from the chip trail
  const [scanned, setScanned] = useState(null); // a trade or hello code read by the main scanner
  const [tradeStart, setTradeStart] = useState(null); // card picked on the table to offer
  const [jokerPick, setJokerPick] = useState(false); // waiting for a tap on the card to throw away
  const [jokerSlot, setJokerSlot] = useState(null);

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
    store.set(KEY_CONFIG, JSON.stringify({ ...val, v: 2 }));
  }, []);

  const notify = useCallback((msg, tone = 'good') => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), tone === 'bad' ? 8000 : 4000);
  }, []);

  /** Flip a card in the hand face-down then face-up, with a sound; celebrate a pair or better.
   * The showdown never opens by itself: at 5/5 the table shows a button for it. */
  const animateReveal = useCallback((i) => {
    setRevealed((s) => {
      const n = new Set(s);
      n.delete(i);
      return n;
    });
    setTimeout(() => {
      setRevealed((s) => new Set(s).add(i));
      play('flip');
    }, 160);
    setTimeout(() => {
      const p = playerRef.current;
      if (!p) return;
      buzz(50);
      const h = describeHand(p.slots);
      if (h.made) {
        fireConfetti(h.cat >= 4 ? 1.6 : 1);
        play(h.cat >= 4 ? 'great' : 'good');
      }
    }, 950);
  }, []);

  const doUnlock = useCallback(
    (raw) => {
      const p = playerRef.current;
      const cfg = configRef.current;
      const i = matchStation(raw, cfg, p ? p.name : '');
      if (i === MASTER_PIN) return { status: 'master' };
      if (i < 0) return { status: 'bad' };
      if (!p) return { status: 'nojoin', station: i };
      if (p.slots[i]) return { status: 'dup', station: i };
      if (p.deal) return { status: 'busy', station: p.deal.station };
      // Deal two cards and save them before showing anything: reopening the app shows the same deal.
      const { cards, deckPos } = dealTwo(p, cfg.salt);
      if (!cards.length) return { status: 'bad' };
      setPlayer({ ...p, deckPos, deal: { station: i, cards } });
      return { status: 'ok', station: i };
    },
    [animateReveal, notify, setPlayer]
  );

  /** The player kept one card of the deal; the other burns. */
  const keepDealt = useCallback(
    (pick) => {
      const p = playerRef.current;
      if (!p || !p.deal) return;
      const station = p.deal.station;
      const card = p.deal.cards[pick];
      setPlayer(keepFromDeal(p, pick));
      play('burn');
      animateReveal(station);
      setTimeout(() => notify(tr('keptToast', { n: station + 1, card: cardName(card) })), 900);
    },
    [animateReveal, notify, setPlayer]
  );

  const reportUrlUnlock = useCallback(
    (r) => {
      if (r.status === 'busy') return;
      if (r.status === 'dup') notify(tr('dupToast', { n: r.station + 1 }), 'info');
      else if (r.status === 'master') notify(tr('masterPin'), 'bad');
      else if (r.status === 'bad') notify(tr('badQR'), 'bad');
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
    notify(tr('welcomeBack', { name: d.player.name }));
  };

  const openInstall = async () => {
    if (install.canPrompt) {
      const ok = await install.promptInstall();
      if (ok) notify(tr('installedToast'));
      return;
    }
    setModal('install');
  };

  const onScan = (r) => {
    setScanning(false);
    if (['hello', 'offer', 'answer', 'confirm', 'return'].includes(r.kind)) {
      setScanned(r);
      setModal(r.kind === 'hello' ? 'hello' : 'trade');
      return;
    }
    if (r.g) {
      const c = decodeConfig(r.g, configRef.current);
      if (c) setConfig({ ...configRef.current, ...c });
    }
    if (r.code) setTimeout(() => reportUrlUnlock(doUnlock(r.code)), 250);
    else notify(tr('settingsLoaded'), 'info');
  };

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  useEffect(() => {
    window.__pokerRunScan = (text) => {
      const r = parseAnyScan(text);
      if (r && onScanRef.current) onScanRef.current(r);
      return !!r;
    };
    return () => {
      delete window.__pokerRunScan;
    };
  }, []);

  const join = (name, avatar) => {
    const joins = (Number(store.get(KEY_JOINS)) || 0) + 1;
    store.set(KEY_JOINS, String(joins));
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
    setPlayer({ ...newPlayer(name, avatar), joinNo: joins });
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
        aria-label={tr('hostTitle')}
        className="w-12 h-12 rounded-full flex items-center justify-center text-ivory-50/60 hover:text-ivory-50/90"
        data-testid="host-gear"
      >
        <Settings className="w-6 h-6" />
      </button>
    </div>
  );
  const sharedSheets = (
    <>
      <DealerModal open={modal === 'dealer'} onClose={() => setModal(null)} config={config} />
      <HostCheckModal open={modal === 'check'} onClose={() => setModal(null)} config={config} />
    </>
  );
  const hostPanel = (
    <HostPanel
      open={modal === 'host'}
      onClose={() => setModal(null)}
      config={config}
      onSave={(d) => {
        setConfig(d);
        notify(tr('hostSaved'));
      }}
      onPrint={() => {
        setModal(null);
        setPrinting(true);
      }}
      onCheck={() => setModal('check')}
      onReset={() => {
        [KEY_PLAYER, KEY_CONFIG, KEY_PENDING, KEY_JOINS, KEY_CHECKS].forEach((k) => store.del(k));
        setConfig({ ...DEFAULT_CONFIG });
        store.del(KEY_CONFIG);
        setPlayer(null);
        setPendingCode(null);
        setModal(null);
        notify(tr('erased'), 'info');
      }}
    />
  );

  if (printing) return <PrintView config={config} onClose={() => setPrinting(false)} />;

  if (!player) {
    return (
      <>
        <div className="felt-bg">
          <Welcome
            onJoin={join}
            pendingCode={pendingCode}
            storageOk={store.ok}
            inApp={inApp}
            install={install}
            onInstall={openInstall}
            onRestore={restoreFrom}
            onDealer={() => setModal('dealer')}
          />
          {hostGear}
        </div>
        {hostPanel}
        {sharedSheets}
        <InstallSheet open={modal === 'install'} onClose={() => setModal(null)} player={null} config={config} />
        <ConfettiCanvas />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const count = player.slots.filter(Boolean).length;
  const hand = describeHand(player.slots);
  const keys = keyCards(player.slots);
  const t = player.trade || {};
  const tradesLeft = Math.max(0, (config.tradeLimit || 2) - (player.trades || []).length);
  const bPending = !!t.pending; // Player B may still need to show their return code
  const tradePending = !!t.offer || bPending;
  const allUsed = tradesLeft === 0 && !tradePending;
  const tradeLocked = count < 2 && !allUsed && !tradePending;
  const met = (player.met || []).length;
  const jokerUsed = (player.discarded || []).length > 0;
  const jokerReady = met >= HELLOS_FOR_JOKER && !jokerUsed;
  const lockedSlot = t.offer ? t.offer.slot : t.pending ? t.pending.slot : null;
  const offerCard = (i) => {
    if (tradePending) return notify(tr('tradeBusy'), 'info');
    if (allUsed) return notify(tr('tradeNoneLeft', { n: config.tradeLimit || 2 }), 'info');
    if (tradeLocked) return notify(tr('need2'), 'info');
    play('chip');
    setZoom(null);
    setTradeStart(i);
    setModal('trade');
    return undefined;
  };
  const zoomActions =
    zoom !== null && player.slots[zoom]
      ? [
          !allUsed && !tradePending && !tradeLocked && { id: 'offer', primary: true, label: tr('actOffer'), icon: <ArrowLeftRight className="w-5 h-5" />, onClick: () => offerCard(zoom) },
          jokerReady && zoom !== lockedSlot && {
            id: 'joker',
            label: tr('actJoker'),
            icon: <Sparkles className="w-5 h-5" />,
            onClick: () => {
              setJokerSlot(zoom);
              setZoom(null);
            },
          },
        ].filter(Boolean)
      : [];
  const confirmJoker = () => {
    const slot = jokerSlot;
    const next = jokerSwap(player, slot, config.salt);
    setJokerSlot(null);
    if (!next) return;
    setPlayer(next);
    play('burn');
    animateReveal(slot);
    notify(tr('jokerUsedToast', { gave: cardName(next.joker.swapped), got: cardName(next.joker.got) }));
  };

  return (
    <div className="felt-bg table-screen">
      <TopBar
        player={player}
        count={count}
        onMenu={() => setModal('settings')}
        onStation={(i) => {
          play('tap');
          setUnlockAt(i);
          setModal('unlock');
        }}
      />
      {((inApp || !store.ok) || (!bannerHidden && count < 2)) && (
        <div className="safe-x pt-3">
          <div className="max-w-md mx-auto space-y-2">
            {(inApp || !store.ok) && <PlatformWarning inApp={inApp} storageOk={store.ok} />}
            {!bannerHidden && count < 2 && (
              <div className="rounded-2xl bg-felt-950/60 border border-gold-400/50 pl-3 py-1 flex gap-2 items-center" data-testid="tab-tip">
                <Lightbulb className="w-5 h-5 shrink-0 text-gold-300" aria-hidden="true" />
                <p className="flex-1 min-w-0 break-words text-sm font-semibold leading-snug">{install.installed ? tr('tipInstalled') : tr('tipBrowser')}</p>
                <button
                  aria-label={tr('hideTip')}
                  className="w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/10 shrink-0"
                  onClick={() => {
                    setBannerHidden(true);
                    sessionSet(KEY_BANNER, '1');
                  }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col">
        <HandStage
          hand={hand}
          count={count}
          onRankings={() => setModal('rankings')}
          onShowdown={() => {
            play('chip');
            setShowdown(true);
          }}
          tradePending={tradePending}
          onTrade={() => setModal('trade')}
          player={player}
          config={config}
          onStation={(i) => {
            setUnlockAt(i);
            setModal('unlock');
          }}
          onScan={() => setScanning(true)}
          extra={
            jokerReady || jokerPick ? (
              <div className="w-full max-w-sm mt-2 flex items-center gap-3 text-left" data-testid="joker-zone">
                {jokerPick ? (
                  <button type="button" className="btn-press min-h-[48px] px-4 rounded-full bg-gold-400 text-felt-950 font-bold" onClick={() => setJokerPick(false)} data-testid="joker-pick-cancel">
                    {tr('jokerPickMode')} · {tr('cancel')}
                  </button>
                ) : (
                  <>
                    <JokerCard
                      onTap={() => {
                        play('tap');
                        setJokerPick(true);
                      }}
                      onDropOnSlot={(i) => {
                        if (i === lockedSlot) return notify(tr('tradeLocked'), 'info');
                        setJokerSlot(i);
                        return undefined;
                      }}
                    />
                    <p className="text-sm font-semibold text-ivory-100/90 leading-snug">{tr('jokerChipAria')}</p>
                  </>
                )}
              </div>
            ) : null
          }
        />
        <HandFan
          player={player}
          revealed={revealed}
          keys={keys}
          picking={jokerPick}
          onCard={(i) => {
            play('tap');
            if (jokerPick) {
              setJokerPick(false);
              if (i === lockedSlot) return notify(tr('tradeLocked'), 'info');
              setJokerSlot(i);
              return undefined;
            }
            setZoom(i);
            return undefined;
          }}
          onOffer={offerCard}
        />
      </main>

      <nav className="dock" aria-label={tr('yourCards')}>
        <DockButton
          icon={Users}
          label={tr('dockHello')}
          badge={jokerReady ? tr('jokerReady') : jokerUsed ? '✓' : `${Math.min(met, HELLOS_FOR_JOKER)}/${HELLOS_FOR_JOKER}`}
          hot={jokerReady}
          onClick={() => setModal('hello')}
          testId="hello-btn"
          badgeTestId="hello-badge"
        />
        <DockButton
          icon={allUsed ? Check : ArrowLeftRight}
          label={tr('dockTrade')}
          badge={allUsed ? '✓' : tradePending ? '!' : tradeLocked ? '' : tradesLeft}
          badgeRed={tradePending}
          hot={tradePending}
          dim={tradeLocked || allUsed}
          ariaLabel={tradeLocked ? `${tr('dockTrade')} : ${tr('need2')}` : allUsed ? tr('tradeUsed') : `${tr('dockTrade')} (${tr('tradeLeftAria', { n: tradesLeft })})`}
          onClick={() => (tradeLocked ? notify(tr('need2'), 'info') : setModal('trade'))}
          testId="trade-btn"
          badgeTestId="trade-badge"
        />
        <button
          type="button"
          onClick={() => {
            play('tap');
            setScanning(true);
          }}
          className="btn-press dock-scan"
          aria-label={tr('scanTitle')}
          data-testid="scan-btn"
        >
          <ScanLine className="w-9 h-9" strokeWidth={2.4} />
        </button>
        <DockButton
          icon={KeyRound}
          label={tr('dockCode')}
          ariaLabel={tr('enterCode')}
          onClick={() => {
            setUnlockAt(null);
            setModal('unlock');
          }}
          testId="enter-code-btn"
        />
        <DockButton
          icon={Trophy}
          label={tr('dockShowdown')}
          badge={count < 5 ? `${count}/5` : ''}
          hot={count === 5 && !tradePending}
          dim={count < 5}
          onClick={() => setShowdown(true)}
          testId="showdown-btn"
        />
      </nav>

      <UnlockModal open={modal === 'unlock'} onClose={() => setModal(null)} player={player} config={config} onSubmit={doUnlock} initialStation={unlockAt} />
      <RankingsModal open={modal === 'rankings'} onClose={() => setModal(null)} current={hand.made || count === 5 ? hand.cat : 0} />
      <HelloModal
        open={modal === 'hello'}
        onClose={() => setModal(null)}
        player={player}
        setPlayer={setPlayer}
        config={config}
        onCardChanged={animateReveal}
        notify={notify}
        scanned={scanned && scanned.kind === 'hello' ? scanned : null}
        onScannedUsed={() => setScanned(null)}
      />
      <TradeModal
        open={modal === 'trade'}
        onClose={() => setModal(null)}
        player={player}
        setPlayer={setPlayer}
        onCardChanged={animateReveal}
        notify={notify}
        config={config}
        scanned={scanned && scanned.kind !== 'hello' ? scanned : null}
        onScannedUsed={() => setScanned(null)}
        startSlot={tradeStart}
        onStartUsed={() => setTradeStart(null)}
      />
      <JokerConfirm open={jokerSlot !== null && !!player.slots[jokerSlot]} card={jokerSlot !== null ? player.slots[jokerSlot] : null} onCancel={() => setJokerSlot(null)} onConfirm={confirmJoker} />
      <SettingsModal
        open={modal === 'settings'}
        onClose={() => setModal(null)}
        player={player}
        config={config}
        onRestore={restoreFrom}
        install={install}
        onInstall={openInstall}
        onDealer={() => setModal('dealer')}
        onHost={() => setModal('host')}
        onLeave={() => {
          setPlayer(null);
          setModal(null);
        }}
      />
      {hostPanel}
      {sharedSheets}
      <InstallSheet open={modal === 'install'} onClose={() => setModal(null)} player={player} config={config} />
      <ScannerModal
        open={scanning}
        onClose={() => setScanning(false)}
        onResult={onScan}
        parse={parseAnyScan}
        wrongMsg={tr('notOurCode')}
        onTypeInstead={() => {
          setScanning(false);
          setUnlockAt(null);
          setModal('unlock');
        }}
      />
      {player.deal && <DealSheet key={player.deal.cards.join('')} player={player} onKeep={keepDealt} />}
      <CardZoom open={zoom !== null && !!player.slots[zoom]} onClose={() => setZoom(null)} card={zoom !== null ? player.slots[zoom] : null} station={zoom || 0} actions={zoomActions} />
      <Showdown
        open={showdown}
        onClose={() => {
          setShowdown(false);
          try {
            window.scrollTo(0, 0);
          } catch {
            /* ignore */
          }
        }}
        player={player}
        setPlayer={setPlayer}
        notify={notify}
      />
      <ConfettiCanvas />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
