/* Game sounds, synthesized with Web Audio: no audio files, so they work offline and keep the
 * single-file build small. Sound is on by default; the mute switch lives in ☰ and is remembered.
 * On iPhone, audio can only start after a tap, so the first tap anywhere unlocks it. */

const KEY_MUTED = 'pokerrun.muted';
let ctx = null;
let master = null;
let noiseBuf = null;
let muted = (() => {
  try {
    return window.localStorage.getItem(KEY_MUTED) === '1';
  } catch {
    return false;
  }
})();
const listeners = new Set();

export function isMuted() {
  return muted;
}
export function setMuted(m) {
  muted = !!m;
  try {
    window.localStorage.setItem(KEY_MUTED, muted ? '1' : '0');
  } catch {
    /* remembered for this visit only */
  }
  listeners.forEach((f) => f(muted));
}
/** Subscribe to mute changes; returns an unsubscribe function. */
export function onMuteChange(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}

function audio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call once at startup: the first tap creates and unlocks the audio context (iOS needs a gesture). */
export function installAudioUnlock() {
  const unlock = () => {
    const a = audio();
    if (a) {
      try {
        const b = a.createBuffer(1, 1, 22050);
        const s = a.createBufferSource();
        s.buffer = b;
        s.connect(a.destination);
        s.start(0);
      } catch {
        /* ignore */
      }
    }
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
}

function tone(a, { f = 440, f2, type = 'sine', at = 0, dur = 0.12, vol = 0.3, attack = 0.005 }) {
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(a, { at = 0, dur = 0.08, vol = 0.3, type = 'bandpass', f = 3000, f2, q = 1.2 }) {
  const t = a.currentTime + at;
  const s = a.createBufferSource();
  s.buffer = noiseBuf;
  const flt = a.createBiquadFilter();
  flt.type = type;
  flt.frequency.setValueAtTime(f, t);
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
  flt.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(flt).connect(g).connect(master);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

const NOTES = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093 };

const SOUNDS = {
  /** A card snapped onto the table. */
  flip: (a) => {
    noise(a, { dur: 0.05, vol: 0.5, f: 2600, q: 0.9 });
    noise(a, { at: 0.03, dur: 0.04, vol: 0.25, f: 1400, q: 1.5 });
  },
  /** Two cards slid out of the deck. */
  deal: (a) => {
    noise(a, { dur: 0.09, vol: 0.35, f: 4200, f2: 1800, q: 0.8 });
    noise(a, { at: 0.13, dur: 0.09, vol: 0.35, f: 4200, f2: 1800, q: 0.8 });
  },
  /** Poker chips clicking: a light confirm. */
  chip: (a) => {
    tone(a, { f: 2300, type: 'triangle', dur: 0.05, vol: 0.22 });
    tone(a, { f: 3150, type: 'triangle', at: 0.045, dur: 0.06, vol: 0.18 });
  },
  /** A soft tap for buttons and selections. */
  tap: (a) => tone(a, { f: 1500, type: 'triangle', dur: 0.04, vol: 0.12 }),
  /** Made a pair or better. */
  good: (a) => ['C6', 'E6', 'G6'].forEach((n, i) => tone(a, { f: NOTES[n], at: i * 0.07, dur: 0.18, vol: 0.18 })),
  /** A strong hand (straight or better): longer arpeggio with sparkle. */
  great: (a) => {
    ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone(a, { f: NOTES[n], at: i * 0.06, dur: 0.25, vol: 0.16 }));
    noise(a, { at: 0.35, dur: 0.5, vol: 0.12, type: 'highpass', f: 6000, q: 0.5 });
  },
  /** Wrong code. */
  bad: (a) => {
    tone(a, { f: 220, f2: 150, type: 'square', dur: 0.16, vol: 0.08 });
    tone(a, { f: 180, f2: 120, type: 'square', at: 0.12, dur: 0.18, vol: 0.08 });
  },
  /** A card thrown away. */
  burn: (a) => noise(a, { dur: 0.35, vol: 0.3, type: 'lowpass', f: 5000, f2: 300, q: 0.7 }),
  /** Drumroll that speeds up for about 1.4 s. */
  drum: (a) => {
    let at = 0;
    for (let i = 0; i < 26; i++) {
      noise(a, { at, dur: 0.06, vol: 0.18 + i * 0.008, f: 900, q: 0.8 });
      at += Math.max(0.035, 0.09 - i * 0.003);
    }
  },
  /** The big finish: chord and cymbal. */
  win: (a) => {
    ['C5', 'E5', 'G5', 'C6'].forEach((n) => tone(a, { f: NOTES[n], dur: 0.9, vol: 0.12, attack: 0.01 }));
    noise(a, { dur: 0.9, vol: 0.18, type: 'highpass', f: 5000, q: 0.4 });
  },
};

/** Play a named sound unless muted. Never throws. */
export function play(name) {
  if (muted) return;
  const a = audio();
  if (!a || !SOUNDS[name]) return;
  try {
    SOUNDS[name](a);
  } catch {
    /* audio is a nice-to-have */
  }
}
