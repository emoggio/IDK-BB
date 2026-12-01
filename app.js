/* IDK BB · BB-16 — a tiny 16-step sampler */
'use strict';

const NS = 16, NP = 16, NPAT = 4;
const LS_KEY = 'lovebox.v1';
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ───────────── kit ───────────── */
const DEFAULT_KIT = {
  to: 'you', message: 'press play ♥',
  pads: [
    { name: 'hey', file: 'hey.wav' }, { name: 'i', file: 'i.wav' }, { name: 'love', file: 'love.wav' }, { name: 'you', file: 'you.wav' },
    { name: 'so', file: 'so.wav' }, { name: 'much', file: 'much.wav' }, { name: 'cutie', file: 'cutie.wav' }, { name: 'yay', file: 'yay.wav' },
    { name: 'kick', synth: 'kick' }, { name: 'snare', synth: 'snare' }, { name: 'hat', synth: 'hat' }, { name: 'clap', synth: 'clap' },
    { name: 'bass', synth: 'bass' }, { name: 'blip', synth: 'blip' }, { name: 'pew', synth: 'pew' }, { name: 'chime', synth: 'chime' },
  ],
};
let kit = DEFAULT_KIT;

/* ───────────── state ───────────── */
function freshState() {
  return {
    bpm: 92, swing: 0, vol: 80, chain: true, cur: 0, sel: 2,
    pitch: Array(NP).fill(0),
    pats: Array.from({ length: NPAT }, () => Array(NP).fill(0)),
  };
}
function demoState() {
  const s = freshState();
  const set = (p, pad, steps) => { s.pats[p][pad] = steps.reduce((m, i) => m | (1 << i), 0); };
  const HAT8 = [0, 2, 4, 6, 8, 10, 12, 14];
  // A — intro
  set(0, 8, [0, 8]); set(0, 10, [2, 6, 10, 14]); set(0, 15, [0]); set(0, 12, [0, 10]); set(0, 0, [12]);
  // B — "i love you"
  set(1, 8, [0, 7, 8]); set(1, 9, [4, 12]); set(1, 10, HAT8); set(1, 12, [0, 3, 8, 11]);
  set(1, 1, [0]); set(1, 2, [4]); set(1, 3, [8]); set(1, 13, [14]);
  // C — "so much, cutie"
  set(2, 8, [0, 7, 8]); set(2, 9, [4]); set(2, 11, [12]); set(2, 10, HAT8); set(2, 12, [0, 3, 8, 11]);
  set(2, 4, [0]); set(2, 5, [4]); set(2, 6, [8]); set(2, 14, [14]);
  // D — "yay" outro
  set(3, 8, [0, 4, 8, 12]); set(3, 11, [4, 12]); set(3, 10, [2, 6, 10, 14]); set(3, 12, [0, 8]);
  set(3, 7, [0]); set(3, 2, [6]); set(3, 3, [10]); set(3, 15, [0]);
  s.pitch[12] = -2;
  return s;
}
let state = freshState();
let fromShare = false;

function sanitize(o) {
  const s = freshState();
  if (!o || typeof o !== 'object') return s;
  s.bpm = clamp(+o.bpm || 92, 50, 180);
  s.swing = clamp(+o.swing || 0, 0, 60);
  s.vol = clamp(o.vol == null ? 80 : +o.vol, 0, 100);
  s.chain = !!o.chain;
  s.cur = clamp(+o.cur || 0, 0, NPAT - 1);
  s.sel = clamp(+o.sel || 0, 0, NP - 1);
  if (Array.isArray(o.pitch)) for (let i = 0; i < NP; i++) s.pitch[i] = clamp(Math.round(+o.pitch[i] || 0), -12, 12);
  if (Array.isArray(o.pats)) for (let p = 0; p < NPAT; p++) for (let i = 0; i < NP; i++) s.pats[p][i] = ((o.pats[p] && +o.pats[p][i]) || 0) & 0xffff;
  return s;
}
function encodeShare() {
  const o = {
    b: state.bpm, s: state.swing, c: state.chain ? 1 : 0, p: state.pitch,
    t: state.pats.map(p => p.map(m => m.toString(16).padStart(4, '0')).join('')).join('.'),
  };
  return btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeShare(str) {
  try {
    const o = JSON.parse(atob(str.replace(/-/g, '+').replace(/_/g, '/')));
    const pats = o.t.split('.').map(h => Array.from({ length: NP }, (_, i) => parseInt(h.substr(i * 4, 4), 16) || 0));
    return sanitize({ bpm: o.b, swing: o.s, chain: o.c, pitch: o.p, pats, vol: 80, sel: 2 });
  } catch { return null; }
}
function loadInitial() {
  const m = location.hash.match(/s=([\w-]+)/);
  if (m) {
    const s = decodeShare(m[1]);
    if (s) { fromShare = true; history.replaceState(null, '', location.pathname + location.search); return s; }
  }
  try { const raw = localStorage.getItem(LS_KEY); if (raw) return sanitize(JSON.parse(raw)); } catch {}
  return demoState();
}
let saveT = 0;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch {} }, 250);
}
const bit = (p, i, s) => (state.pats[p][i] >> s) & 1;
const isEmpty = p => state.pats[p].every(m => !m);

/* ───────────── audio ───────────── */
const AC = window.AudioContext || window.webkitAudioContext;
let ctx, master, analyser;
const base = Array(NP).fill(null);    // kit buffers
const custom = Array(NP).fill(null);  // {buf, name} from the mic
const voices = Array(NP).fill(null);
const buf = i => (custom[i] ? custom[i].buf : base[i]);
const padName = i => (custom[i] ? custom[i].name : (kit.pads[i] && kit.pads[i].name) || '—');

function initAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
  analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
  setVol();
}
function setVol() { if (master) master.gain.setTargetAtTime(Math.pow(state.vol / 100, 1.6) * 1.1, ctx.currentTime, 0.02); }

const decode = ab => new Promise((res, rej) => {
  const p = ctx.decodeAudioData(ab, res, rej);
  if (p && p.then) p.then(res, rej);
});

/* trim silence, mono, normalise — makes recorded words snappy */
function prep(b) {
  const sr = b.sampleRate, n = b.length, ch = b.numberOfChannels;
  const mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  let peak = 0; for (let i = 0; i < n; i++) { const a = Math.abs(mono[i]); if (a > peak) peak = a; }
  if (peak < 0.003) return null;
  const t1 = Math.max(0.006, peak * 0.07), t2 = Math.max(0.004, peak * 0.025);
  let s = 0; while (s < n && Math.abs(mono[s]) < t1) s++;
  let e = n - 1; while (e > s && Math.abs(mono[e]) < t2) e--;
  s = Math.max(0, s - Math.floor(sr * 0.006)); e = Math.min(n, e + Math.floor(sr * 0.05));
  const len = Math.max(1, e - s), out = ctx.createBuffer(1, len, sr), d = out.getChannelData(0);
  const g = 0.92 / peak, f = Math.floor(sr * 0.003);
  for (let i = 0; i < len; i++) {
    let v = mono[s + i] * g;
    if (i < f) v *= i / f;
    if (i > len - f) v *= (len - i) / f;
    d[i] = v;
  }
  return out;
}

/* built-in synth voices */
function synth(kind) {
  const sr = ctx.sampleRate;
  const R = (dur, fn) => { const n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr); fn(b.getChannelData(0), n); return b; };
  const nz = () => Math.random() * 2 - 1;
  const TAU = Math.PI * 2;
  switch (kind) {
    case 'kick': return R(0.5, (d, n) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, f = 44 + 120 * Math.exp(-t * 28);
        ph += TAU * f / sr;
        d[i] = Math.sin(ph) * Math.exp(-t * 6.5) * Math.min(1, t / 0.0015) + (t < 0.004 ? nz() * 0.25 * (1 - t / 0.004) : 0);
      }
    });
    case 'snare': return R(0.28, (d, n) => {
      let last = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, x = nz(), hp = x - last; last = x;
        d[i] = Math.sin(TAU * 185 * t) * Math.exp(-t * 28) * 0.55 + (hp * 0.6 + x * 0.25) * Math.exp(-t * 15) * 0.6;
      }
    });
    case 'hat': return R(0.09, (d, n) => {
      let last = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, x = nz(), hp = x - last; last = x; d[i] = hp * 0.45 * Math.exp(-t * 55); }
    });
    case 'clap': return R(0.32, (d, n) => {
      let last = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, x = nz(), hp = (x - last) * 0.6 + x * 0.4; last = x;
        let env = 0;
        for (let k = 0; k < 3; k++) { const tk = t - k * 0.011; if (tk >= 0) env = Math.max(env, Math.exp(-tk * 140)); }
        if (t > 0.022) env = Math.max(env, 0.55 * Math.exp(-(t - 0.022) * 16));
        d[i] = hp * env * 0.75;
      }
    });
    case 'bass': return R(0.7, (d, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / sr, env = Math.min(1, t / 0.006) * Math.exp(-t * 3.6);
        d[i] = (Math.sin(TAU * 55 * t) + 0.35 * Math.sin(TAU * 110 * t) + 0.12 * Math.sin(TAU * 165 * t)) * env * 0.7;
      }
    });
    case 'blip': return R(0.14, (d, n) => {
      for (let i = 0; i < n; i++) {
        const t = i / sr, f = t < 0.045 ? 1046.5 : 1568;
        d[i] = (Math.sin(TAU * f * t) > 0 ? 1 : -1) * 0.22 * Math.exp(-t * 18) * Math.min(1, t / 0.002);
      }
    });
    case 'pew': return R(0.32, (d, n) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr; ph += TAU * (1900 * Math.exp(-t * 11) + 160) / sr;
        d[i] = Math.sin(ph) * Math.exp(-t * 7) * 0.6;
      }
    });
    case 'chime': return R(1.4, (d, n) => {
      const parts = [[1046.5, 0.5, 3.2], [1568, 0.3, 4.5], [2093, 0.2, 6], [2637, 0.1, 8]];
      for (let i = 0; i < n; i++) {
        const t = i / sr; let v = 0;
        for (const [f, a, k] of parts) v += Math.sin(TAU * f * t) * a * Math.exp(-t * k);
        d[i] = v * Math.min(1, t / 0.002) * (1 + 0.08 * Math.sin(TAU * 5 * t)) * 0.7;
      }
    });
  }
  return null;
}

async function loadKit() {
  try {
    const r = await fetch('sounds/kit.json', { cache: 'no-cache' });
    if (r.ok) kit = await r.json();
  } catch {}
  kit.pads = (kit.pads || []).slice(0, NP);
  while (kit.pads.length < NP) kit.pads.push({ name: '—' });
}
async function loadSounds() {
  await Promise.all(kit.pads.map(async (p, i) => {
    if (p.synth) { base[i] = synth(p.synth); return; }
    if (!p.file) return;
    try {
      const r = await fetch('sounds/' + p.file);
      if (!r.ok) throw 0;
      base[i] = prep(await decode(await r.arrayBuffer()));
    } catch { p.missing = true; }
  }));
  try {
    const keys = await idb.keys();
    await Promise.all(keys.map(async k => {
      const v = await idb.get(k);
      if (!v || !v.ab) return;
      const b = prep(await decode(v.ab.slice(0)));
      if (b) custom[k] = { buf: b, name: v.name };
    }));
  } catch {}
  renderPads();
}

function trigger(i, t) {
  const b = buf(i);
  if (!b || !ctx) return;
  t = Math.max(t, ctx.currentTime);
  const prev = voices[i];
  if (prev) { // choke: a sound cuts its own previous hit, like a real sampler
    try { prev.g.gain.cancelScheduledValues(t); prev.g.gain.setTargetAtTime(0, t, 0.006); prev.src.stop(t + 0.05); } catch {}
  }
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = Math.pow(2, state.pitch[i] / 12);
  const g = ctx.createGain();
  src.connect(g); g.connect(master);
  src.start(t);
  const v = { src, g };
  voices[i] = v;
  src.onended = () => { if (voices[i] === v) voices[i] = null; try { g.disconnect(); } catch {} };
}
const anyVoice = () => voices.some(Boolean);

/* ───────────── sequencer ───────────── */
let playing = false, timer = 0, nextTime = 0, seqStep = 0, playPat = 0, queued = null;
const vq = [];
let lastEvt = null, uiStep = -1, uiPat = -1, beatAt = -9;

function stepDur(s) {
  const b = 60 / state.bpm / 4, sw = state.swing / 100 * 0.5;
  return s % 2 === 0 ? b * (1 + sw) : b * (1 - sw);
}
function nextPattern() {
  if (queued !== null) { const q = queued; queued = null; return q; }
  if (state.chain) for (let k = 1; k <= NPAT; k++) { const p = (playPat + k) % NPAT; if (!isEmpty(p)) return p; }
  return playPat;
}
function tick() {
  while (nextTime < ctx.currentTime + 0.12) {
    const pat = state.pats[playPat], hits = [];
    for (let i = 0; i < NP; i++) if ((pat[i] >> seqStep) & 1) { trigger(i, nextTime); hits.push(i); }
    vq.push({ time: nextTime, step: seqStep, pat: playPat, hits });
    nextTime += stepDur(seqStep);
    if (++seqStep >= NS) { seqStep = 0; playPat = nextPattern(); }
  }
}
function play() {
  if (playing) return stop();
  wake();
  playing = true;
  seqStep = 0; queued = null;
  playPat = state.chain && isEmpty(state.cur) ? (nextPatternFrom(state.cur)) : state.cur;
  nextTime = ctx.currentTime + 0.06;
  tick();
  timer = setInterval(tick, 25);
  renderBtns();
}
function nextPatternFrom(p) { for (let k = 0; k < NPAT; k++) { const q = (p + k) % NPAT; if (!isEmpty(q)) return q; } return p; }
function stop() {
  playing = false; clearInterval(timer); vq.length = 0; lastEvt = null; uiStep = -1; uiPat = -1; queued = null;
  if (recArm) { recArm = false; }
  renderAll();
}

/* live record: quantise a pad tap to the nearest scheduled step */
function liveWrite(i) {
  const now = ctx.currentTime, cands = [lastEvt, vq[0]].filter(Boolean);
  if (!cands.length) return;
  const e = cands.reduce((a, b) => (Math.abs(b.time - now) < Math.abs(a.time - now) ? b : a));
  state.pats[e.pat][i] |= 1 << e.step;
  save();
}

/* ───────────── mic sampling ───────────── */
let micMode = false, micStream = null, micAnalyser = null, mediaRec = null, recPad = -1, recChunks = [];
let recArm = false;

async function micOn() {
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    micAnalyser = ctx.createAnalyser(); micAnalyser.fftSize = 1024;
    ctx.createMediaStreamSource(micStream).connect(micAnalyser);
    return true;
  } catch { msg('mic blocked :('); return false; }
}
function micOff() { if (micStream) micStream.getTracks().forEach(t => t.stop()); micStream = null; micAnalyser = null; }
function recStart(i) {
  if (!micStream || typeof MediaRecorder === 'undefined') { msg('no recorder here'); return; }
  recPad = i; recChunks = [];
  try { mediaRec = new MediaRecorder(micStream); } catch { msg('no recorder here'); recPad = -1; return; }
  mediaRec.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data); };
  mediaRec.onstop = () => finishRec(i, new Blob(recChunks, { type: mediaRec.mimeType || 'audio/webm' }));
  mediaRec.start();
  padEls[i].classList.add('recing');
}
function recStop() { if (mediaRec && mediaRec.state === 'recording') mediaRec.stop(); }
async function finishRec(i, blob) {
  padEls[i].classList.remove('recing');
  recPad = -1;
  try {
    const ab = await blob.arrayBuffer();
    const b = prep(await decode(ab.slice(0)));
    if (!b) { msg('too quiet — try again'); return; }
    let name = prompt('name this sound ♥', padName(i));
    name = ((name || 'rec').trim() || 'rec').toLowerCase().slice(0, 10);
    custom[i] = { buf: b, name };
    state.sel = i;
    try { await idb.put(i, { ab, name }); } catch {}
    renderAll();
    trigger(i, ctx.currentTime);
    msg('saved ♥ ' + name);
  } catch { msg("couldn't record"); }
}

/* tiny IndexedDB store for mic samples */
const idb = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('lovebox', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pads');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('pads', mode), req = fn(t.objectStore('pads'));
      t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
    });
  };
  return {
    get: k => tx('readonly', s => s.get(k)),
    put: (k, v) => tx('readwrite', s => s.put(v, k)),
    del: k => tx('readwrite', s => s.delete(k)),
    keys: () => tx('readonly', s => s.getAllKeys()),
  };
})();

/* ───────────── UI ───────────── */
const padEls = [], stepEls = [];
const patEls = [...document.querySelectorAll('.pat')];
let msgText = '', msgUntil = 0, lastTouch = performance.now();
function msg(t, ms = 1400) { msgText = t; msgUntil = performance.now() + ms; }

function flash(el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('hit'), 90); }

function buildUI() {
  const pads = $('#pads');
  for (let i = 0; i < NP; i++) {
    const b = document.createElement('button');
    b.className = 'pad';
    b.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span><span class="g"></span><span class="nm"></span>`;
    b.addEventListener('pointerdown', e => { e.preventDefault(); padDown(i); });
    b.addEventListener('pointerup', () => padUp(i));
    b.addEventListener('pointercancel', () => padUp(i));
    b.addEventListener('pointerleave', () => { if (recPad === i) padUp(i); });
    b.addEventListener('contextmenu', e => e.preventDefault());
    pads.appendChild(b); padEls.push(b);
  }
  const steps = $('#steps');
  for (let s = 0; s < NS; s++) {
    const b = document.createElement('button');
    b.className = 'st' + (s % 4 === 0 ? ' beat' : '');
    b.innerHTML = `<span class="n">${s + 1}</span><i class="led"></i>`;
    b.setAttribute('aria-label', 'step ' + (s + 1));
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); wake();
      try { b.releasePointerCapture(e.pointerId); } catch {}
      paint = !bit(state.cur, state.sel, s);
      applyStep(s, paint);
    });
    steps.appendChild(b); stepEls.push(b);
  }
  // slide a finger across the steps to paint (or erase) several at once
  steps.addEventListener('pointermove', e => {
    if (paint === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const s = el ? stepEls.indexOf(el.closest('.st')) : -1;
    if (s >= 0 && !!bit(state.cur, state.sel, s) !== paint) applyStep(s, paint);
  });
  const endPaint = () => { paint = null; };
  window.addEventListener('pointerup', endPaint);
  window.addEventListener('pointercancel', endPaint);
  patEls.forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); patDown(+el.dataset.p); }));

  $('#playBtn').addEventListener('click', play);
  $('#recBtn').addEventListener('click', () => {
    recArm = !recArm;
    if (recArm && !playing) play();
    msg(recArm ? 'rec: tap pads in time' : 'rec off');
    renderBtns();
  });
  $('#micBtn').addEventListener('click', async () => {
    wake();
    if (micMode) { micMode = false; micOff(); msg('mic off'); }
    else if (await micOn()) { micMode = true; msg('hold a pad to record', 2200); }
    renderAll();
  });
  $('#chainBtn').addEventListener('click', () => {
    state.chain = !state.chain; save();
    msg(state.chain ? 'chain on: a→b→c→d' : 'chain off: loop ' + 'ABCD'[state.cur]);
    renderBtns();
  });
  $('#shareBtn').addEventListener('click', share);
  $('#copyBtn').addEventListener('click', () => {
    const from = state.cur, to = (from + 1) % NPAT;
    state.pats[to] = state.pats[from].slice();
    state.cur = to; if (playing) queued = to;
    save(); msg(`copied ${'ABCD'[from]} ▸ ${'ABCD'[to]}`); renderAll();
  });

  // clr: tap = clear selected sound, hold = clear whole pattern
  const clr = $('#clrBtn'); let holdT = 0, held = false;
  let undo = null, undoT = 0;
  const disarm = () => { undo = null; clearTimeout(undoT); clr.textContent = 'clr'; clr.classList.remove('undo'); };
  const armUndo = (p, pat) => {
    undo = { p, pat }; clr.textContent = 'undo'; clr.classList.add('undo');
    clearTimeout(undoT); undoT = setTimeout(disarm, 5000);
  };
  clr.addEventListener('pointerdown', e => {
    e.preventDefault(); wake();
    if (undo) { // put back what was just cleared
      state.pats[undo.p] = undo.pat; state.cur = undo.p; held = true;
      disarm(); save(); msg('undone ♥'); renderAll(); return;
    }
    held = false; clr.classList.add('holding');
    holdT = setTimeout(() => {
      held = true; clr.classList.remove('holding');
      if (isEmpty(state.cur)) { msg('already empty'); return; }
      const snap = state.pats[state.cur].slice();
      state.pats[state.cur] = Array(NP).fill(0); save(); buzz(20);
      msg(`pattern ${'ABCD'[state.cur]} cleared`); renderAll(); armUndo(state.cur, snap);
    }, 650);
  });
  const clrUp = async () => {
    clearTimeout(holdT); clr.classList.remove('holding');
    if (held) return; held = true;
    if (micMode) {
      if (custom[state.sel]) { custom[state.sel] = null; try { await idb.del(state.sel); } catch {} msg('original sound back'); }
      else msg('nothing to reset');
    } else if (!state.pats[state.cur][state.sel]) {
      msg(`no ${padName(state.sel)} here · hold = clear all`, 2000);
    } else {
      const snap = state.pats[state.cur].slice();
      state.pats[state.cur][state.sel] = 0; save();
      msg(`cleared ${padName(state.sel)}`);
      renderAll(); armUndo(state.cur, snap); return;
    }
    renderAll();
  };
  clr.addEventListener('pointerup', clrUp);
  clr.addEventListener('pointerleave', () => { if (!held) { clearTimeout(holdT); clr.classList.remove('holding'); held = true; } });

  $('#helpBtn').addEventListener('click', () => { $('#manual').hidden = false; });
  $('#closeManual').addEventListener('click', () => { $('#manual').hidden = true; });
  $('#manual').addEventListener('click', e => { if (e.target.id === 'manual') $('#manual').hidden = true; });
  $('#tourBtn').addEventListener('click', () => { $('#manual').hidden = true; tourShow(0); });
  const replaceSong = (fresh, label) => {
    if (!confirm(`replace your song with ${label}?`)) return;
    if (playing) stop();
    const s = fresh(); s.vol = state.vol; state = s;
    save(); $('#manual').hidden = true; msg(label + ' loaded'); renderAll();
  };
  $('#demoBtn').addEventListener('click', () => replaceSong(demoState, 'the demo song'));
  $('#blankBtn').addEventListener('click', () => replaceSong(freshState, 'a blank song'));

  $('#tourSkip').addEventListener('click', () => tourShow(-1));
  $('#tourNext').addEventListener('click', () => tourShow(tourI + 1));
  window.addEventListener('resize', () => { if (tourI >= 0) tourShow(tourI); });

  initWheel();
}

/* guided tour: spotlights each part of the box in turn */
const TOUR = [
  ['#perf', '<b>play</b> starts and stops the music. a demo song is already loaded. <b>rec</b> writes your pad taps into the beat while it plays. <b>mic</b> lets you hold a pad and record your own sound.'],
  ['#pads', 'these are your <b>sounds</b>. tap one to hear it. the orange ring means it is the selected sound.'],
  ['#steps', 'these 16 keys are one bar of music. <b>tap a key</b> to put the selected sound there, or slide your finger to paint a few.'],
  ['#tune', 'pick <b>tempo</b>, <b>swing</b>, <b>pitch</b> or <b>vol</b>, then <b>swipe the wheel</b> sideways. pitch changes only the selected sound.'],
  ['#patRow', '<b>A B C D</b> are four patterns. the chain key plays them one after another like a song. <b>copy</b> duplicates a pattern, <b>clr</b> erases.'],
  ['#topBtns', '<b>share</b> sends your song as a link. <b>?</b> brings this guide back whenever you want. have fun ♥'],
];
let tourI = -1;
function tourShow(i) {
  if (i < 0 || i >= TOUR.length) {
    tourI = -1; $('#tour').hidden = true;
    try { localStorage.setItem('idkbb.tour', '1'); } catch {}
    return;
  }
  tourI = i;
  const [sel, html] = TOUR[i], el = $(sel);
  $('#tour').hidden = false;
  el.scrollIntoView({ block: 'center' });
  $('#tourN').textContent = `${i + 1} / ${TOUR.length}`;
  $('#tourText').innerHTML = html;
  $('#tourNext').textContent = i === TOUR.length - 1 ? 'done' : 'next';
  requestAnimationFrame(() => {
    const r = el.getBoundingClientRect(), pad = 6, hole = $('#tourHole'), tip = $('#tourTip');
    hole.style.left = r.left - pad + 'px'; hole.style.top = r.top - pad + 'px';
    hole.style.width = r.width + pad * 2 + 'px'; hole.style.height = r.height + pad * 2 + 'px';
    const th = tip.offsetHeight, below = r.bottom + pad + 12;
    tip.style.top = (below + th < window.innerHeight - 8 ? below : Math.max(8, r.top - pad - 12 - th)) + 'px';
  });
}
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch {} };
let paint = null;

function wake() { lastTouch = performance.now(); if (ctx && ctx.state !== 'running') ctx.resume(); }

function padDown(i) {
  wake();
  if (micMode) { state.sel = i; renderAll(); msg('● rec ' + padName(i), 60000); recStart(i); return; }
  state.sel = i; save();
  trigger(i, ctx.currentTime);
  flash(padEls[i]); buzz(8);
  if (playing && recArm) liveWrite(i);
  renderPads(); renderSteps(); renderParams();
}
function padUp(i) { if (recPad === i) { msgUntil = 0; recStop(); } }

function applyStep(s, on) {
  const p = state.cur, i = state.sel;
  if (on) state.pats[p][i] |= 1 << s; else state.pats[p][i] &= ~(1 << s);
  if (on && !playing) trigger(i, ctx.currentTime);
  buzz(5);
  save(); renderSteps(); renderPats(); renderPads();
}
function patDown(p) {
  wake();
  state.cur = p;
  if (playing) queued = p;
  save(); renderAll();
}

async function share() {
  wake();
  const url = location.href.split('#')[0] + '#s=' + encodeShare();
  const usesMic = custom.some((c, i) => c && state.pats.some(pt => pt[i]));
  try {
    if (navigator.share) { await navigator.share({ title: 'IDK BB', text: 'i made you a song ♥', url }); msg('sent ♥'); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); msg(usesMic ? 'copied (mic sounds stay here)' : 'link copied ♥', 2200); }
  catch { prompt('copy this link ♥', url); }
}

/* the wheel: pick a parameter chip, then swipe sideways. px = finger travel per unit */
const PARAMS = {
  bpm:   { min: 50, max: 180, px: 2.4, color: '#3d7bff', get: () => state.bpm,   set: v => { state.bpm = v; },   fmt: v => `tempo ${v} bpm`, short: v => v },
  swing: { min: 0,  max: 60,  px: 4.5, color: '#1fb36a', get: () => state.swing, set: v => { state.swing = v; }, fmt: v => `swing ${v}%`, short: v => v },
  pitch: { min: -12, max: 12, px: 11,  color: '#f2ae1c', get: () => state.pitch[state.sel], set: v => { state.pitch[state.sel] = v; },
           fmt: v => `${padName(state.sel)} pitch ${v > 0 ? '+' : ''}${v}`, short: v => (v > 0 ? '+' : '') + v },
  vol:   { min: 0,  max: 100, px: 2.6, color: '#ff5b1a', get: () => state.vol,   set: v => { state.vol = v; setVol(); }, fmt: v => `volume ${v}`, short: v => v },
};
let curParam = 'bpm';
function setParam(v) {
  const p = PARAMS[curParam];
  v = clamp(Math.round(v), p.min, p.max);
  msg(p.fmt(v), 1200);
  if (v === p.get()) return;
  p.set(v); buzz(3); renderParams();
}
function initWheel() {
  const wheel = $('#wheel'), ridges = $('#ridges');
  let active = false, sx = 0, sv = 0, off = 0, off0 = 0;
  const spin = d => { off += d; ridges.style.setProperty('--off', (off % 10) + 'px'); };
  const used = () => { wheel.classList.add('used'); try { localStorage.setItem('idkbb.wheel', '1'); } catch {} };
  try { if (localStorage.getItem('idkbb.wheel')) wheel.classList.add('used'); } catch {}
  const preview = () => { save(); if (curParam === 'pitch' && !playing) trigger(state.sel, ctx.currentTime); };

  document.querySelectorAll('.chip').forEach(el => el.addEventListener('click', () => {
    wake(); curParam = el.dataset.k;
    const p = PARAMS[curParam]; msg(p.fmt(p.get()), 1500); renderParams();
  }));

  wheel.addEventListener('pointerdown', e => {
    wake(); active = true; sx = e.clientX; sv = PARAMS[curParam].get(); off0 = off;
    try { wheel.setPointerCapture(e.pointerId); } catch {}
    wheel.classList.add('turning'); used();
    setParam(sv);
  });
  wheel.addEventListener('pointermove', e => {
    if (!active) return;
    const dx = e.clientX - sx;
    off = off0 + dx; ridges.style.setProperty('--off', (off % 10) + 'px');
    setParam(sv + dx / PARAMS[curParam].px);
  });
  const end = () => { if (!active) return; active = false; wheel.classList.remove('turning'); preview(); };
  wheel.addEventListener('pointerup', end);
  wheel.addEventListener('pointercancel', end);

  // desktop: mouse wheel and arrow keys work too
  wheel.addEventListener('wheel', e => {
    e.preventDefault(); used();
    const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY) > 0 ? 1 : -1;
    spin(d * 5); setParam(PARAMS[curParam].get() + d); save();
  }, { passive: false });
  wheel.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); spin(d * 5); setParam(PARAMS[curParam].get() + d); save();
  });

  // − / + : one step per tap, hold to repeat
  document.querySelectorAll('.nudge').forEach(el => {
    const d = +el.dataset.d; let t1 = 0, t2 = 0;
    const step = () => { spin(d * 5); setParam(PARAMS[curParam].get() + d); };
    const stopRep = () => { if (!t1 && !t2) return; clearTimeout(t1); clearInterval(t2); t1 = t2 = 0; preview(); };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); wake(); step();
      t1 = setTimeout(() => { t2 = setInterval(step, 70); }, 380);
    });
    el.addEventListener('pointerup', stopRep);
    el.addEventListener('pointerleave', stopRep);
    el.addEventListener('pointercancel', stopRep);
    el.addEventListener('contextmenu', e => e.preventDefault());
  });
}

/* renderers */
function renderParams() {
  document.querySelectorAll('.chip').forEach(el => {
    const p = PARAMS[el.dataset.k];
    el.classList.toggle('on', el.dataset.k === curParam);
    el.querySelector('.cv').textContent = p.short(p.get());
  });
  const p = PARAMS[curParam], f = (p.get() - p.min) / (p.max - p.min), m = $('#meterFill');
  $('#tune').style.setProperty('--c', p.color);
  $('#wheel').setAttribute('aria-valuenow', p.get());
  if (p.min < 0) { m.style.marginLeft = Math.min(f, 0.5) * 100 + '%'; m.style.width = Math.max(Math.abs(f - 0.5) * 100, 1.5) + '%'; }
  else { m.style.marginLeft = '0'; m.style.width = f * 100 + '%'; }
}
function renderPads() {
  padEls.forEach((el, i) => {
    const p = kit.pads[i] || {}, c = custom[i];
    const type = c ? 'w' : (p.synth ? 's' : 'w');
    el.className = `pad ${type}` + (state.sel === i ? ' sel' : '') + (!c && p.missing ? ' missing' : '') + (recPad === i ? ' recing' : '')
      + (state.pats[state.cur][i] ? ' used' : '');
    el.setAttribute('aria-label', 'sound ' + padName(i));
    el.querySelector('.nm').textContent = padName(i);
    el.querySelector('.g').textContent = c ? 'MIC' : (p.synth ? '●' : (p.file ? '♥' : ''));
  });
  $('#device').classList.toggle('micmode', micMode);
  $('#padHint').textContent = micMode ? 'hold = record' : (recArm ? 'tap = write live' : 'tap = play + select');
}
function renderSteps() {
  const p = state.cur, i = state.sel, pat = state.pats[p];
  stepEls.forEach((el, s) => {
    const on = bit(p, i, s);
    let ghost = false;
    for (let j = 0; j < NP; j++) if (j !== i && (pat[j] >> s) & 1) { ghost = true; break; }
    el.classList.toggle('on', !!on);
    el.classList.toggle('ghost', ghost && !on);
    el.classList.toggle('ph', playing && uiPat === p && uiStep === s);
  });
  $('#stepHint').textContent = `pattern ${'ABCD'[p]} · ${padName(i)}`;
}
function renderPats() {
  patEls.forEach((el, p) => {
    el.classList.toggle('cur', state.cur === p);
    el.classList.toggle('has', !isEmpty(p));
    el.classList.toggle('playing', playing && uiPat === p);
    el.classList.toggle('queued', playing && queued === p && uiPat !== p);
  });
}
function renderBtns() {
  $('#playBtn').classList.toggle('on', playing);
  $('#playLbl').textContent = playing ? 'stop' : 'play';
  $('#recBtn').classList.toggle('on', recArm);
  $('#micBtn').classList.toggle('on', micMode);
  $('#chainBtn').classList.toggle('on', state.chain);
  renderPads();
}
function renderAll() { renderPads(); renderSteps(); renderPats(); renderBtns(); renderParams(); }

/* ───────────── LCD ───────────── */
const lcd = $('#lcd'), g = lcd.getContext('2d');
let W = 0, H = 0, bootAt = -1;
const C = { or: '#ff5b1a', wh: '#f2f0ea', mid: '#8c8981', dim: '#2e2e2e', red: '#ff3b3b' };
const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const F = (px, w = 500) => `${w} ${px}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;

function sizeLCD() {
  const r = lcd.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 3);
  lcd.width = Math.round(r.width * d); lcd.height = Math.round(r.height * d);
  g.setTransform(d, 0, 0, d, 0, 0); W = r.width; H = r.height;
}
function heart(cx, cy, px, col) {
  g.fillStyle = col;
  const ox = cx - 3.5 * px, oy = cy - 3 * px;
  HEART.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') g.fillRect(ox + x * px, oy + y * px, px - 0.4, px - 0.4); }));
}
const wavCache = new WeakMap();
function wavePeaks(b, n) {
  let c = wavCache.get(b);
  if (c && c.length === n) return c;
  const d = b.getChannelData(0), per = Math.max(1, Math.floor(d.length / n));
  c = new Float32Array(n);
  for (let k = 0; k < n; k++) { let m = 0; for (let j = k * per; j < Math.min(d.length, (k + 1) * per); j++) { const a = Math.abs(d[j]); if (a > m) m = a; } c[k] = m; }
  wavCache.set(b, c); return c;
}
const tdBuf = new Uint8Array(1024);
function drawScope(x, y, w, h) {
  const mid = y + h / 2;
  g.strokeStyle = C.dim; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x, mid + 0.5); g.lineTo(x + w, mid + 0.5); g.stroke();
  const live = recPad >= 0 && micAnalyser ? micAnalyser : (anyVoice() ? analyser : null);
  if (live) {
    live.getByteTimeDomainData(tdBuf);
    g.strokeStyle = recPad >= 0 ? C.red : C.or; g.lineWidth = 1.6; g.beginPath();
    const n = 256;
    for (let k = 0; k < n; k++) {
      const v = (tdBuf[k * 2] - 128) / 128, px = x + (k / (n - 1)) * w, py = mid - v * h * 0.48;
      k ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke();
  } else {
    const b = buf(state.sel);
    if (!b) { g.fillStyle = C.mid; g.font = F(9); g.textAlign = 'center'; g.fillText('EMPTY', x + w / 2, mid - 5); return; }
    const n = Math.floor(w / 2), pk = wavePeaks(b, n);
    g.fillStyle = C.wh;
    for (let k = 0; k < n; k++) { const a = Math.max(0.5, pk[k] * h * 0.46); g.fillRect(x + k * 2, mid - a, 1.2, a * 2); }
  }
}
function drawMatrix(x, y, w, h, now) {
  const cw = w / NS, ch = h / NP, p = state.cur, pat = state.pats[p];
  if (playing && uiPat === p && uiStep >= 0) { g.fillStyle = '#1c1c1c'; g.fillRect(x + uiStep * cw, y - 2, cw, h + 3); }
  for (let i = 0; i < NP; i++) for (let s = 0; s < NS; s++) {
    const on = (pat[i] >> s) & 1, cx = x + s * cw, cy = y + i * ch;
    if (on) {
      const hit = playing && uiPat === p && uiStep === s;
      g.fillStyle = i === state.sel || hit ? C.or : C.wh;
      g.fillRect(cx + 0.8, cy + 0.5, cw - 1.6, ch - 1.1);
    } else {
      g.fillStyle = i === state.sel ? '#4a3a33' : C.dim;
      g.fillRect(cx + cw / 2 - 0.6, cy + ch / 2 - 0.6, 1.2, 1.2);
    }
  }
}
function drawLCD(now) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, W, H);
  g.textBaseline = 'top';
  const t = performance.now();

  // power-on animation
  if (bootAt >= 0 && t - bootAt < 1900) {
    const k = (t - bootAt) / 1900, e = Math.min(1, k * 2.2);
    const px = 2 + 4 * (1 - Math.pow(1 - e, 3)) + Math.sin(k * 20) * 0.3 * (1 - k);
    heart(W / 2, H / 2 - 12, px, C.or);
    g.globalAlpha = clamp((k - 0.35) * 3, 0, 1);
    g.fillStyle = C.wh; g.font = F(12, 600); g.textAlign = 'center';
    g.fillText(`hi ${kit.to || 'you'}`.toUpperCase(), W / 2, H / 2 + 16);
    g.fillStyle = C.mid; g.font = F(9);
    g.fillText(fromShare ? 'SOMEONE MADE YOU A SONG' : 'BB-16 · READY', W / 2, H / 2 + 33);
    g.globalAlpha = 1;
    return;
  }

  // top bar: patterns
  g.font = F(10, 600); g.textAlign = 'center';
  for (let p = 0; p < NPAT; p++) {
    const x = 8 + p * 17, y = 7, cur = state.cur === p, isPlay = playing && uiPat === p;
    if (cur) { g.fillStyle = C.wh; g.fillRect(x, y, 14, 14); }
    else { g.strokeStyle = isEmpty(p) ? C.dim : '#555'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, 13, 13); }
    g.fillStyle = cur ? '#0a0a0a' : (isEmpty(p) ? '#444' : C.mid);
    g.fillText('ABCD'[p], x + 7, y + 3);
    if (isPlay) { g.fillStyle = C.or; g.fillRect(x + 2, y + 16, 10, 2); }
  }
  g.textAlign = 'left'; g.font = F(9);
  g.fillStyle = state.chain ? C.or : '#444';
  g.fillText('CHAIN', 8 + 4 * 17 + 4, 10);

  // right: tempo + transport
  g.textAlign = 'right'; g.fillStyle = C.wh; g.font = F(11, 600);
  g.fillText(String(state.bpm), W - 30, 8);
  g.fillStyle = C.mid; g.font = F(8); g.fillText('BPM', W - 8, 10);
  const tx = W - 62;
  if (playing) { g.fillStyle = C.or; g.beginPath(); g.moveTo(tx - 7, 8); g.lineTo(tx, 12); g.lineTo(tx - 7, 16); g.fill(); }
  else { g.fillStyle = '#555'; g.fillRect(tx - 7, 8.5, 7, 7); }
  if (recArm) { g.fillStyle = C.red; g.beginPath(); g.arc(tx - 18, 12, 3.2, 0, 7); g.fill(); }

  // beating heart
  const pulse = Math.exp(-(now - beatAt) * 7);
  heart(W / 2 + 18, 14, 1.6 + 0.7 * (playing ? pulse : 0), playing ? C.or : '#5a2a18');

  // middle
  const top = 30, mh = H - 30 - 26, sw = Math.floor(W * 0.42);
  drawScope(9, top, sw - 14, mh);
  g.fillStyle = C.dim; g.fillRect(sw, top, 1, mh);
  drawMatrix(sw + 8, top + 1, W - sw - 16, mh - 1, now);

  // bottom line
  const by = H - 18;
  g.fillStyle = '#1a1a1a'; g.fillRect(0, by - 6, W, 1);
  const tMsg = t < msgUntil;
  if (tMsg) {
    g.textAlign = 'left'; g.fillStyle = msgText.startsWith('●') ? C.red : C.or; g.font = F(10, 600);
    g.fillText(msgText.toUpperCase(), 9, by);
  } else if (!playing && t - lastTouch > 6000 && kit.message) {
    // idle ticker
    const txt = ('♥ ' + kit.message + '   ').toUpperCase(); g.font = F(10, 500);
    const tw = g.measureText(txt).width, off = ((t - lastTouch - 6000) / 28) % tw;
    g.fillStyle = C.or; g.textAlign = 'left';
    g.save(); g.beginPath(); g.rect(0, by - 4, W, 18); g.clip();
    for (let x = 9 - off; x < W; x += tw) g.fillText(txt, x, by);
    g.restore();
  } else {
    g.textAlign = 'left'; g.font = F(10, 600); g.fillStyle = C.wh;
    g.fillText(`${String(state.sel + 1).padStart(2, '0')} ${padName(state.sel).toUpperCase()}`, 9, by);
    g.textAlign = 'right'; g.font = F(9); g.fillStyle = C.mid;
    const pt = state.pitch[state.sel];
    const right = [state.swing ? `SW ${state.swing}%` : '', `${pt > 0 ? '+' : ''}${pt} ST`].filter(Boolean).join('  ');
    g.fillText(right, W - 8, by + 1);
  }
}

/* ───────────── frame loop ───────────── */
function frame() {
  const now = ctx ? ctx.currentTime : 0;
  let stepChanged = false;
  while (vq.length && vq[0].time <= now) {
    const e = vq.shift(); lastEvt = e; stepChanged = true;
    uiStep = e.step;
    if (e.pat !== uiPat) { uiPat = e.pat; state.cur = e.pat; renderSteps(); renderPats(); renderPads(); }
    e.hits.forEach(i => flash(padEls[i]));
    if (e.step % 4 === 0) beatAt = e.time;
  }
  if (stepChanged) renderSteps();
  drawLCD(now);
  requestAnimationFrame(frame);
}

/* ───────────── boot ───────────── */
async function main() {
  state = loadInitial();
  buildUI();
  initAudio();
  await loadKit();
  $('#forName').textContent = kit.to || 'you';
  renderAll();
  sizeLCD();
  window.addEventListener('resize', sizeLCD);
  requestAnimationFrame(frame);
  const loading = loadSounds();

  $('#powerBtn').addEventListener('click', async () => {
    await ctx.resume();
    $('#splash').classList.add('off');
    sizeLCD();
    bootAt = performance.now(); lastTouch = bootAt;
    let seenTour = false;
    try { seenTour = !!localStorage.getItem('idkbb.tour'); } catch {}
    if (!seenTour) setTimeout(() => tourShow(0), 2300);
    await loading;
    const ch = kit.pads.findIndex(p => p.synth === 'chime');
    if (ch >= 0) trigger(ch, ctx.currentTime + 0.05);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
}
main();
