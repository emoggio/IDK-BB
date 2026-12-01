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
    { name: 'kick', synth: 'kick' }, { name: 'clap', synth: 'clap' }, { name: 'hat', synth: 'hat' }, { name: 'open', synth: 'ohat' },
    { name: 'rim', synth: 'rim' }, { name: 'bell', synth: 'bell' }, { name: 'bass', synth: 'bass' }, { name: 'stab', synth: 'stab' },
  ],
};
let kit = DEFAULT_KIT;

/* ───────────── state ───────────── */
function freshState() {
  return {
    bpm: 120, swing: 0, chain: true, cur: 0, sel: 2,
    pitch: Array(NP).fill(0),   // semitones, per sound
    lvl: Array(NP).fill(80),    // loudness 0–100, per sound
    reps: Array(NPAT).fill(1),  // how many times each pattern plays in the chain
    pats: Array.from({ length: NPAT }, () => Array(NP).fill(0)),
  };
}
function demoState() {
  // a song published into the box (kit.json "song") replaces the built-in demo
  if (kit.song) { const k = decodeShare(kit.song); if (k) return k; }
  const s = freshState();
  s.reps = [1, 2, 2, 1];
  const set = (p, pad, steps) => { s.pats[p][pad] = steps.reduce((m, i) => m | (1 << i), 0); };
  // pads: 0 hey 1 i 2 love 3 you 4 so 5 much 6 cutie 7 yay · 8 kick 9 clap 10 hat 11 open 12 rim 13 bell 14 bass 15 stab
  const FOUR = [0, 4, 8, 12], OFF = [2, 6, 10, 14];
  s.bpm = 122;
  // A — intro: four-on-the-floor, offbeat bass
  set(0, 8, FOUR); set(0, 10, OFF); set(0, 14, OFF); set(0, 12, [3, 11]); set(0, 0, [12]);
  // B — "i love you"
  set(1, 8, FOUR); set(1, 9, [4, 12]); set(1, 11, OFF); set(1, 10, [3, 7, 11, 15]); set(1, 14, OFF); set(1, 15, [3, 11]);
  set(1, 1, [0]); set(1, 2, [4]); set(1, 3, [8]);
  // C — "so much, cutie"
  set(2, 8, FOUR); set(2, 9, [4, 12]); set(2, 11, OFF); set(2, 10, [3, 7, 11, 15]); set(2, 14, [2, 5, 10, 13]); set(2, 15, [0, 6]);
  set(2, 4, [0]); set(2, 5, [4]); set(2, 6, [8]); set(2, 13, [14, 15]);
  // D — "yay" drop
  set(3, 8, FOUR); set(3, 9, [4, 12, 15]); set(3, 11, OFF); set(3, 12, [3, 6, 11, 14]); set(3, 14, OFF); set(3, 15, [0, 3, 8, 11]);
  set(3, 7, [0]); set(3, 2, [6]); set(3, 3, [10]);
  return s;
}
let state = freshState();
let fromShare = false;

function sanitize(o) {
  const s = freshState();
  if (!o || typeof o !== 'object') return s;
  s.bpm = clamp(+o.bpm || 92, 50, 180);
  s.swing = clamp(+o.swing || 0, 0, 60);
  s.chain = !!o.chain;
  s.cur = clamp(+o.cur || 0, 0, NPAT - 1);
  s.sel = clamp(+o.sel || 0, 0, NP - 1);
  if (Array.isArray(o.pitch)) for (let i = 0; i < NP; i++) s.pitch[i] = clamp(Math.round(+o.pitch[i] || 0), -12, 12);
  if (Array.isArray(o.lvl)) for (let i = 0; i < NP; i++) s.lvl[i] = clamp(Math.round(o.lvl[i] == null ? 80 : +o.lvl[i]), 0, 100);
  if (Array.isArray(o.reps)) for (let p = 0; p < NPAT; p++) s.reps[p] = [1, 2, 4].includes(+o.reps[p]) ? +o.reps[p] : 1;
  if (Array.isArray(o.pats)) for (let p = 0; p < NPAT; p++) for (let i = 0; i < NP; i++) s.pats[p][i] = ((o.pats[p] && +o.pats[p][i]) || 0) & 0xffff;
  return s;
}
function encodeShare() {
  const o = {
    b: state.bpm, s: state.swing, c: state.chain ? 1 : 0, p: state.pitch, l: state.lvl, r: state.reps,
    t: state.pats.map(p => p.map(m => m.toString(16).padStart(4, '0')).join('')).join('.'),
  };
  return btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeShare(str) {
  try {
    const o = JSON.parse(atob(str.replace(/-/g, '+').replace(/_/g, '/')));
    const pats = o.t.split('.').map(h => Array.from({ length: NP }, (_, i) => parseInt(h.substr(i * 4, 4), 16) || 0));
    return sanitize({ bpm: o.b, swing: o.s, chain: o.c, pitch: o.p, lvl: o.l, reps: o.r, pats, sel: 2 });
  } catch { return null; }
}
// a song arriving by link: taken out of the address bar, opened once the box is ready
function takeSharedSong() {
  const m = location.hash.match(/s=([\w-]+)/);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return decodeShare(m[1]);
}
function loadInitial() {
  // a phone that never changed the song always opens with the latest published one
  if (!isEdited()) return demoState();
  try { const raw = localStorage.getItem(LS_KEY); if (raw) return sanitize(JSON.parse(raw)); } catch {}
  return demoState();
}
// "edited" = this phone holds work of its own, so ask before a link replaces it
const isEdited = () => { try { return !!localStorage.getItem('idkbb.edited'); } catch { return false; } };
const setEdited = on => { try { on ? localStorage.setItem('idkbb.edited', '1') : localStorage.removeItem('idkbb.edited'); } catch {} };
async function openSharedSong(s) {
  if (!s) return;
  if (isEdited() && !(await ask({ text: '<b>someone sent you a song ♥</b><br>open it? it replaces the song on this phone.', yes: 'open it', no: 'keep mine' }))) return;
  if (playing) stop();
  state = s; fromShare = true; setEdited(false);
  save(); renderAll(); msg('song loaded ♥', 2200);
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
// pad labels typed on this phone win over the kit's names
let names = {};
try { names = JSON.parse(localStorage.getItem('idkbb.names') || '{}') || {}; } catch {}
const saveNames = () => { try { localStorage.setItem('idkbb.names', JSON.stringify(names)); } catch {} };
const cleanName = s => (s || '').trim().toLowerCase().slice(0, 10);
const padName = i => names[i] || (custom[i] && custom[i].name) || (kit.pads[i] && kit.pads[i].name) || '—';
// which mic recordings on this phone are already in the box (published), so a link plays them too
let pubSet = new Set();
try { pubSet = new Set(JSON.parse(localStorage.getItem('idkbb.pub') || '[]')); } catch {}
const savePub = () => { try { localStorage.setItem('idkbb.pub', JSON.stringify([...pubSet])); } catch {} };
// pads in the song that someone opening a link would NOT get as they are here
function localOnly() {
  const used = i => state.pats.some(p => p[i]);
  const out = [];
  for (let i = 0; i < NP; i++) {
    if (!used(i)) continue;
    const rec = custom[i] && !pubSet.has(i);
    const label = names[i] && names[i] !== (kit.pads[i] && kit.pads[i].name);
    if (rec || label) out.push(i);
  }
  return out;
}
// a "word" is a recorded sound (file or mic); everything else is the drum machine
const isWord = i => !!custom[i] || !(kit.pads[i] && kit.pads[i].synth);
async function renamePad(i) {
  const r = await ask({ text: 'label for this pad', fields: [{ key: 'n', value: padName(i), max: 10 }], yes: 'save' });
  if (!r) return;
  const c = cleanName(r.n);
  if (c) names[i] = c; else delete names[i];
  saveNames(); setEdited(true); renderAll(); msg(c ? 'renamed: ' + c : 'label reset');
  autoSave();
}

/* small in-app dialog. resolves to null on cancel, otherwise an object with the field values */
let dlgOpen = false;
function ask({ text = '', fields = [], yes = 'ok', no = 'cancel' }) {
  return new Promise(res => {
    const box = $('#dlg'), form = $('#dlgForm'), wrap = $('#dlgFields');
    $('#dlgText').innerHTML = text;
    wrap.innerHTML = '';
    const inputs = fields.map(f => {
      const lab = document.createElement('label'), inp = document.createElement('input');
      if (f.label) { const sp = document.createElement('span'); sp.className = 'lbl'; sp.textContent = f.label; lab.appendChild(sp); }
      inp.type = f.type || 'text'; inp.value = f.value || ''; inp.placeholder = f.placeholder || '';
      if (f.max) inp.maxLength = f.max;
      inp.autocapitalize = 'off'; inp.spellcheck = false; inp.setAttribute('autocorrect', 'off');
      lab.appendChild(inp); wrap.appendChild(lab);
      return inp;
    });
    $('#dlgYes').textContent = yes;
    $('#dlgNo').textContent = no; $('#dlgNo').hidden = !no;
    const done = v => { box.hidden = true; dlgOpen = false; form.onsubmit = null; $('#dlgNo').onclick = null; res(v); };
    form.onsubmit = e => { e.preventDefault(); const o = {}; fields.forEach((f, k) => { o[f.key] = inputs[k].value; }); done(o); };
    $('#dlgNo').onclick = () => done(null);
    box.hidden = false; dlgOpen = true;
    if (inputs[0]) setTimeout(() => { inputs[0].focus(); inputs[0].select(); }, 50);
  });
}

let drumBus, wordBus;
function initAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain(); master.gain.value = 0.9;
  drumBus = ctx.createGain(); wordBus = ctx.createGain(); wordBus.gain.value = 1.15;
  drumBus.connect(master); wordBus.connect(master);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
  analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
}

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
  // find the word by loudness over 5ms windows, so a lone click before it doesn't count as the start
  const w = Math.max(1, Math.floor(sr * 0.005)), nw = Math.ceil(n / w), rms = new Float32Array(nw);
  let top = 0;
  for (let k = 0; k < nw; k++) {
    let q = 0; const a = k * w, b2 = Math.min(n, a + w);
    for (let i = a; i < b2; i++) q += mono[i] * mono[i];
    rms[k] = Math.sqrt(q / (b2 - a)); if (rms[k] > top) top = rms[k];
  }
  let ks = 0; while (ks < nw - 1 && !(rms[ks] > top * 0.08 && rms[ks + 1] > top * 0.08)) ks++;
  let ke = nw - 1; while (ke > ks && rms[ke] < top * 0.03) ke--;
  let s = Math.max(0, ks * w - Math.floor(sr * 0.01)), e = Math.min(n, (ke + 1) * w + Math.floor(sr * 0.05));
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
  // render `dur` seconds; when `level` is given the result is normalised to that peak and its tail faded
  const R = (dur, fn, level) => {
    const n = Math.floor(sr * dur), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    fn(d, n);
    if (level) {
      let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
      const k = pk ? level / pk : 1, f = Math.floor(sr * 0.008);
      for (let i = 0; i < n; i++) d[i] *= k * (i > n - f ? (n - i) / f : 1);
    }
    return b;
  };
  const nz = () => Math.random() * 2 - 1;
  const TAU = Math.PI * 2;
  const sq = (f, t) => (Math.sin(TAU * f * t) >= 0 ? 1 : -1);
  const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800]; // the six detuned squares of a classic drum-machine hat
  // metallic hi-hat: squares + noise, high-passed twice, with decay rate `k`
  const hat = (dur, k, level) => R(dur, (d, n) => {
    let a1 = 0, b1 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr; let x = nz() * 0.6;
      for (const f of METAL) x += sq(f * 1.55, t) / 6;
      const h1 = x - a1; a1 = x; const h2 = h1 - b1; b1 = h1;
      d[i] = h2 * Math.exp(-t * k) * Math.min(1, t / 0.0006);
    }
  }, level);
  switch (kind) {
    /* ── techno / house drum machine ── */
    case 'kick': return R(0.5, (d, n) => {           // punchy four-on-the-floor kick with a click and a little drive
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, f = 47 + 210 * Math.exp(-t * 42) + 28 * Math.exp(-t * 9);
        ph += TAU * f / sr;
        const env = Math.exp(-t * 5.2) * Math.min(1, t / 0.0008);
        d[i] = Math.tanh(2.4 * Math.sin(ph) * env) + (t < 0.003 ? nz() * 0.35 * (1 - t / 0.003) : 0);
      }
    }, 0.98);
    case 'clap': return R(0.42, (d, n) => {          // band-passed noise: four quick bursts, then a roomy tail
      let lo = 0, bd = 0; const f = 2 * Math.sin(Math.PI * 1150 / sr), q = 0.6;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        lo += f * bd; const hi = nz() - lo - q * bd; bd += f * hi;
        let env = 0;
        for (let k = 0; k < 4; k++) { const tk = t - k * 0.0095; if (tk >= 0 && tk < 0.0095) env = Math.exp(-tk * 230); }
        if (t >= 0.0285) env = 0.85 * Math.exp(-(t - 0.0285) * 15);
        d[i] = bd * env;
      }
    }, 0.72);
    case 'hat': return hat(0.07, 85, 0.34);          // closed hat
    case 'ohat': return hat(0.4, 10, 0.3);           // open hat
    case 'rim': return R(0.07, (d, n) => {           // rimshot / click
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] = Math.sin(TAU * 1720 * t) * Math.exp(-t * 120) + 0.7 * Math.sin(TAU * 470 * t) * Math.exp(-t * 70) + (t < 0.001 ? nz() * 0.6 : 0);
      }
    }, 0.55);
    case 'bell': return R(0.4, (d, n) => {           // cowbell: two squares through a band-pass
      let lo = 0, bd = 0; const f = 2 * Math.sin(Math.PI * 1900 / sr), q = 0.7;
      for (let i = 0; i < n; i++) {
        const t = i / sr, x = sq(540, t) + sq(800, t);
        lo += f * bd; const hi = x - lo - q * bd; bd += f * hi;
        d[i] = bd * (0.4 * Math.exp(-t * 45) + 0.6 * Math.exp(-t * 9)) * Math.min(1, t / 0.001);
      }
    }, 0.42);
    case 'bass': return R(0.42, (d, n) => {          // acid-ish bass: saw + sub through a squelchy low-pass sweep
      let lo = 0, bd = 0, ph = 0; const q = 0.28;
      for (let i = 0; i < n; i++) {
        const t = i / sr; ph += 55 / sr;
        const x = (2 * (ph % 1) - 1) * 0.8 + Math.sin(TAU * 55 * t) * 0.6;
        const f = 2 * Math.sin(Math.PI * (170 + 2300 * Math.exp(-t * 17)) / sr);
        lo += f * bd; const hi = x - lo - q * bd; bd += f * hi;
        d[i] = Math.tanh(1.6 * lo) * Math.min(1, t / 0.004) * Math.exp(-t * 4.5);
      }
    }, 0.85);
    case 'stab': return R(0.5, (d, n) => {           // house chord stab: detuned minor-seventh saws, filter snapping shut
      const notes = [220, 261.63, 329.63, 392], ph = new Float64Array(8);
      let lo = 0, bd = 0; const q = 0.55;
      for (let i = 0; i < n; i++) {
        const t = i / sr; let x = 0;
        for (let k = 0; k < 8; k++) { ph[k] += notes[k >> 1] * (k & 1 ? 1.004 : 0.996) / sr; x += 2 * (ph[k] % 1) - 1; }
        const f = 2 * Math.sin(Math.PI * (450 + 3600 * Math.exp(-t * 10)) / sr);
        lo += f * bd; const hi = x / 8 - lo - q * bd; bd += f * hi;
        d[i] = lo * Math.min(1, t / 0.003) * Math.exp(-t * 6.5);
      }
    }, 0.6);

    /* ── extras you can still put on a pad from kit.json ── */
    case 'snare': return R(0.28, (d, n) => {
      let last = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, x = nz(), hp = x - last; last = x;
        d[i] = Math.sin(TAU * 185 * t) * Math.exp(-t * 28) * 0.55 + (hp * 0.6 + x * 0.25) * Math.exp(-t * 15) * 0.6;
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
      const r = await fetch('sounds/' + p.file + (kit.v ? '?v=' + kit.v : '')); // v changes on every publish
      if (!r.ok) throw 0;
      base[i] = prep(await decode(await r.arrayBuffer()));
    } catch { p.missing = true; }
  }));
  try {
    const keys = await idb.keys();
    await Promise.all(keys.map(async k => {
      const v = await idb.get(k);
      if (!v) return;
      if (v.pcm) { // recorded straight from the mic as raw samples
        const pb = ctx.createBuffer(1, v.pcm.length, v.sr || ctx.sampleRate);
        pb.getChannelData(0).set(v.pcm);
        custom[k] = { buf: prep(pb) || pb, name: v.name }; return;
      }
      if (!v.ab) return;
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
  const g = ctx.createGain(), word = isWord(i);
  g.gain.value = Math.pow(state.lvl[i] / 80, 1.6);
  src.connect(g); g.connect(word ? wordBus : drumBus);
  src.start(t);
  if (word && state.lvl[i] > 0) { // dip the drums under a word so the voice is never buried
    const dur = Math.min(b.duration / src.playbackRate.value, 0.7);
    drumBus.gain.setTargetAtTime(0.5, t, 0.012);
    drumBus.gain.setTargetAtTime(1, t + dur, 0.09);
  }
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
let repDone = 0; // how many times the playing pattern has finished in a row
function nextPattern() {
  if (queued !== null) { const q = queued; queued = null; repDone = 0; return q; }
  if (state.chain) {
    if (++repDone < state.reps[playPat]) return playPat;
    repDone = 0;
    for (let k = 1; k <= NPAT; k++) { const p = (playPat + k) % NPAT; if (!isEmpty(p)) return p; }
  }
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
  seqStep = 0; queued = null; repDone = 0;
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
  setEdited(true); save();
}

/* ───────────── mic sampling ───────────── */
let micMode = false, micStream = null, micSrc = null, micNode = null, micAnalyser = null, recPad = -1, recChunks = [], recT0 = 0;
let recArm = false;
// mic works two ways: tap it to keep it on, or keep a finger on it and press a pad with another
let micHeld = false, micUsed = false, micArming = false, pendingPad = -1;
const micActive = () => micMode || micHeld;
const maybeMicOff = () => { if (!micActive() && recPad < 0 && micStream) { micOff(); renderAll(); } };

// iPhone: in "playback" mode the built-in mic is off-limits, so switch modes while the mic is on
const setSession = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };

async function micOn() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg('no mic in this browser', 2500); return false; }
  setSession('play-and-record');
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    setSession('playback');
    msg(e && e.name === 'NotAllowedError' ? 'mic not allowed: check settings' : 'no mic found', 3000);
    return false;
  }
  if (ctx.state !== 'running') { try { await ctx.resume(); } catch {} }
  // record raw samples straight from the audio engine (no file encoding step that phones can choke on)
  micSrc = ctx.createMediaStreamSource(micStream);
  micAnalyser = ctx.createAnalyser(); micAnalyser.fftSize = 1024;
  micNode = ctx.createScriptProcessor(2048, 1, 1);
  micNode.onaudioprocess = e => { if (recPad >= 0) recChunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
  const mute = ctx.createGain(); mute.gain.value = 0;
  micSrc.connect(micAnalyser); micSrc.connect(micNode); micNode.connect(mute); mute.connect(ctx.destination);
  return true;
}
function micOff() {
  if (micStream) micStream.getTracks().forEach(t => t.stop());
  try { micSrc.disconnect(); micNode.disconnect(); micNode.onaudioprocess = null; } catch {}
  micStream = micSrc = micNode = micAnalyser = null; recPad = -1;
  setSession('playback');
}
function recStart(i) {
  if (!micNode) return;
  recChunks = []; recPad = i; recT0 = performance.now();
  padEls[i].classList.add('recing');
}
function recStop() {
  const i = recPad;
  if (i < 0) return;
  recPad = -1; padEls[i].classList.remove('recing');
  if (performance.now() - recT0 < 300) { recChunks = []; renamePad(i).then(maybeMicOff); return; } // a quick tap = just rename
  finishRec(i).then(maybeMicOff);
}
async function finishRec(i) {
  const n = recChunks.reduce((a, c) => a + c.length, 0);
  if (!n) { msg('heard nothing: try again', 2500); return; }
  const raw = ctx.createBuffer(1, n, ctx.sampleRate), d = raw.getChannelData(0);
  let o = 0; for (const c of recChunks) { d.set(c, o); o += c.length; }
  recChunks = [];
  const b = prep(raw);
  if (!b) { msg('too quiet: try again', 2500); return; }
  // it's on the pad straight away, so you hear it before naming it
  const before = custom[i];
  custom[i] = { buf: b }; state.sel = i;
  renderAll(); trigger(i, ctx.currentTime);
  const r = await ask({ text: '<b>got it ♥</b> what should this pad say?', fields: [{ key: 'n', value: padName(i), max: 10 }], yes: 'save', no: 'throw away' });
  if (!r) { custom[i] = before || null; renderAll(); msg('thrown away'); return; }
  names[i] = cleanName(r.n) || padName(i); saveNames(); setEdited(true);
  pubSet.delete(i); savePub(); // new recording: not in the box yet
  autoSave();                  // on the maker's connected phone it goes into the box by itself
  try { await idb.put(i, { pcm: b.getChannelData(0).slice(), sr: b.sampleRate }); } catch {}
  renderAll();
  msg('saved ♥ ' + names[i]);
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
  // mic: a quick tap keeps it on (tap again for off). or keep a finger on it and press a pad with another finger.
  const micBtn = $('#micBtn'); let micDownAt = 0;
  micBtn.addEventListener('pointerdown', async e => {
    e.preventDefault(); wake();
    micDownAt = performance.now(); micUsed = false; micHeld = true;
    renderAll();
    if (micStream || micArming) return;
    micArming = true;
    const ok = await micOn();
    micArming = false;
    if (!ok) { micHeld = false; micMode = false; pendingPad = -1; renderAll(); return; }
    if (pendingPad >= 0) { const i = pendingPad; pendingPad = -1; msg('● rec ' + padName(i), 60000); recStart(i); }
    maybeMicOff(); renderAll();
  });
  const micUp = () => {
    if (!micHeld) return;
    micHeld = false;
    if (performance.now() - micDownAt < 400 && !micUsed) {
      micMode = !micMode;
      msg(micMode ? 'mic on: hold a pad + make a noise' : 'mic off', micMode ? 2800 : 1200);
    }
    maybeMicOff(); renderAll();
  };
  micBtn.addEventListener('pointerup', micUp);
  micBtn.addEventListener('pointercancel', micUp);
  micBtn.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', micUp);
  $('#chainBtn').addEventListener('click', () => {
    state.chain = !state.chain; save();
    msg(state.chain ? 'chain on: a→b→c→d' : 'chain off: loop ' + 'ABCD'[state.cur]);
    renderBtns();
  });
  // share: send a link. on the maker's connected phone it can also save to the box first, or set everyone's song
  const menu = $('#shareMenu'), closeMenu = () => { menu.hidden = true; };
  let pubMode = 'song';
  $('#shareBtn').addEventListener('click', () => {
    wake();
    const maker = isMaker(), lo = localOnly(), list = lo.map(i => '<b>' + padName(i) + '</b>').join(', ');
    const one = lo.length === 1;
    pubMode = maker && lo.length ? 'saveThenSend' : 'song';
    // warn only when a link would play something different from what is on this phone
    $('#shareWarn').hidden = !lo.length;
    $('#shareWarn').innerHTML = !lo.length ? ''
      : maker ? `${list} ${one ? 'isn\'t' : 'aren\'t'} saved to the box yet.`
      : `heads up: ${list} ${one ? 'is' : 'are'} only on this phone. whoever opens the link hears the original sound${one ? '' : 's'} there instead.`;
    $('#optPub').hidden = !maker;
    $('#optPubT').textContent = pubMode === 'saveThenSend' ? 'save to the box, then send' : 'make this everyone\'s song';
    $('#optPubS').textContent = pubMode === 'saveThenSend'
      ? 'so they hear exactly what you hear.'
      : 'people who open the box hear this song, with your name and message.';
    $('#optSendT').textContent = maker && lo.length ? 'send anyway' : 'send this song';
    $('#optSendS').textContent = !lo.length ? 'they open the link and hear exactly what you hear.'
      : maker ? 'they get the song, but with the original sounds on those pads.'
      : 'they get your song and beat, with the box\'s own sounds.';
    $('#optSend').classList.toggle('quiet', maker && lo.length > 0);
    menu.hidden = false;
  });
  $('#optSend').addEventListener('click', () => { closeMenu(); share(); });
  $('#optPub').addEventListener('click', async () => {
    closeMenu();
    if (pubMode === 'saveThenSend') { if (await saveNow()) share(); }
    else publishSong();
  });
  $('#optCancel').addEventListener('click', closeMenu);
  menu.addEventListener('click', e => { if (e.target === menu) closeMenu(); });
  $('#copyBtn').addEventListener('click', () => {
    const from = state.cur, to = (from + 1) % NPAT;
    state.pats[to] = state.pats[from].slice();
    state.cur = to; if (playing) queued = to;
    state.reps[to] = state.reps[from];
    setEdited(true); save(); msg(`copied ${'ABCD'[from]} ▸ ${'ABCD'[to]}`); renderAll();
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
    if (micActive()) {
      if (custom[state.sel] || names[state.sel]) {
        custom[state.sel] = null; delete names[state.sel]; saveNames();
        pubSet.delete(state.sel); savePub(); autoSave();
        try { await idb.del(state.sel); } catch {}
        msg('original sound back');
      }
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
  $('#makerBtn').addEventListener('click', () => { $('#manual').hidden = true; isMaker() ? disconnectPhone() : connectPhone(); });
  const replaceSong = async (fresh, label) => {
    if (!(await ask({ text: `replace your song with ${label}?`, yes: 'replace', no: 'keep mine' }))) return;
    if (playing) stop();
    state = fresh(); setEdited(false);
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
  ['#deckR', '<b>play</b> starts and stops the music. a demo song is already loaded. <b>rec</b> writes your pad taps into the beat while it plays. <b>mic</b>: keep a finger on it, hold a pad and make a noise to record your own sound. <b>chain</b> plays patterns A to D in a row.'],
  ['#pads', 'these are your <b>sounds</b>. tap one to hear it. the orange ring means it is the selected sound.'],
  ['#steps', 'these 16 keys are one bar of music. <b>tap a key</b> to put the selected sound there, or slide your finger to paint a few.'],
  ['#deck', 'tap a colour button (<b>tempo</b>, <b>swing</b>, <b>pitch</b> or <b>level</b>), then put a finger on the <b>dial</b> and turn it round. the screen shows the value. pitch and level change only the selected sound.'],
  ['#patRow', '<b>A B C D</b> are four patterns: little pieces of a song. tap the selected one again to make it play ×2 or ×4. <b>copy</b> duplicates it into the next slot, <b>clr</b> erases.'],
  ['#topBtns', '<b>share</b> sends your song as a link, or publishes your recorded sounds into the box. <b>?</b> brings this guide back whenever you want. have fun ♥'],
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
  if (micActive()) {
    micUsed = true; state.sel = i; renderAll();
    if (micNode) { msg('● rec ' + padName(i), 60000); recStart(i); }
    else pendingPad = i; // mic is still switching on: start as soon as it is ready
    return;
  }
  state.sel = i; save();
  trigger(i, ctx.currentTime);
  flash(padEls[i]); buzz(8);
  if (playing && recArm) liveWrite(i);
  renderPads(); renderSteps(); renderParams();
}
function padUp(i) {
  if (pendingPad === i) pendingPad = -1;
  if (recPad === i) { msgUntil = 0; recStop(); }
}

function applyStep(s, on) {
  const p = state.cur, i = state.sel;
  if (on) state.pats[p][i] |= 1 << s; else state.pats[p][i] &= ~(1 << s);
  if (on && !playing) trigger(i, ctx.currentTime);
  buzz(5);
  setEdited(true); save(); renderSteps(); renderPats(); renderPads();
}
function patDown(p) {
  wake();
  if (state.cur === p) { // tapping the selected pattern again: how many times it plays in the chain
    state.reps[p] = { 1: 2, 2: 4, 4: 1 }[state.reps[p]] || 1;
    msg(`${'ABCD'[p]} plays ×${state.reps[p]}` + (state.chain ? '' : ' (chain is off)'), 1800);
    save(); renderPats(); return;
  }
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
  catch { await ask({ text: 'copy this link ♥', fields: [{ key: 'u', value: url }], yes: 'done', no: '' }); }
}

/* ───────────── publish: save this phone's sounds, labels and song into the box itself (a commit on GitHub) ───────────── */
function wavBytes(b) { // 16-bit mono WAV, at most 6 seconds
  const d = b.getChannelData(0), sr = b.sampleRate, n = Math.min(d.length, sr * 6), v = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => { for (let k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(clamp(d[i], -1, 1) * 32767), true);
  return new Uint8Array(v.buffer);
}
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const padFile = i => `pad-${String(i + 1).padStart(2, '0')}.wav`;
// the kit.json that describes the box after saving. song/to/message are only replaced when given
function buildKit(repo, branch, extra) {
  const pads = kit.pads.map((p, i) => {
    const o = { name: padName(i) };
    if (custom[i]) o.file = padFile(i); else if (p.synth) o.synth = p.synth; else if (p.file) o.file = p.file;
    return o;
  });
  const k = { to: kit.to || 'you', message: kit.message || '', repo, branch, v: Date.now(), pads };
  if (kit.song) k.song = kit.song;
  return Object.assign(k, extra || {});
}
function guessRepo() {
  const h = location.hostname, seg = location.pathname.split('/')[1];
  return h.endsWith('.github.io') && seg ? `${h.split('.')[0]}/${seg}` : '';
}
const boxRepo = () => kit.repo || guessRepo();
const boxBranch = () => kit.branch || 'main';
const getKey = () => { try { return localStorage.getItem('idkbb.gh') || ''; } catch { return ''; } };
const isMaker = () => !!getKey() && !!boxRepo();

// one call to github with this key. failures carry the http status, github's own words and the step
async function ghCall(repo, tok, step, path, method, body) {
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${repo}${path ? '/' + path : ''}`, {
      method: method || 'GET',
      headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { const e = new Error('network'); e.status = 0; e.step = step; throw e; }
  if (!r.ok) {
    let said = ''; try { said = (await r.json()).message || ''; } catch {}
    const e = new Error('github ' + r.status); e.status = r.status; e.said = said; e.step = step; throw e;
  }
  return r.json();
}
// plain-language reason + what to change, from a failed ghCall
function whyFailed(e, repo) {
  const s = e.status, said = (e.said || '').toLowerCase(), name = repo.split('/')[1];
  let why;
  if (!s) why = 'could not reach github. check the internet connection and try again.';
  else if (s === 401) why = 'github says this key is <b>wrong or expired</b>. it may have been cut off when pasting. make a new one with the link below.';
  else if ((s === 403 || s === 404) && e.step === 'checking the key')
    why = `the key works, but it <b>can't see ${name}</b>. make a new one with the link below and pick <b>${name}</b> under "only select repositories".`;
  else if (s === 403 || s === 404)
    why = `the key can see the box but <b>isn't allowed to change it</b>. make a new one with the link below: it sets <b>Contents → Read and write</b> for you.`;
  else if (s === 409 || s === 422) why = 'the box changed on github at the same moment. it will try again.';
  else if (said.includes('rate limit')) why = 'github says too many tries. wait a few minutes.';
  else why = 'github refused it.';
  return why + `<br><small class="lbl">github said: ${s || 'no answer'}${e.said ? ' · ' + e.said : ''} · while ${e.step}</small>`;
}
// GitHub's token page, already filled in: name, owner, no expiry, Contents read+write. only the repo is left to pick
const tokenLink = repo => 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
  name: 'IDK BB on my phone', description: 'lets the IDK BB box save recordings into ' + repo,
  target_name: repo.split('/')[0], expires_in: 'none', contents: 'write',
}).toString();

// which github account a key belongs to ('' if github won't say)
async function keyOwner(tok) {
  try {
    const r = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' } });
    return r.ok ? ((await r.json()).login || '') : '';
  } catch { return ''; }
}

/* connect this phone once: after that, recordings and labels save into the box by themselves */
async function connectPhone(note) {
  const repo = boxRepo();
  if (!repo) { await ask({ text: 'this box does not know which github repo it lives in. add "repo" to sounds/kit.json.', no: '' }); return false; }
  for (;;) {
    const r = await ask({
      text: (note ? note + '<br><br>' : '<b>connect this phone</b><br>then every sound you record and every label you change saves into the box by itself, for everyone. only do this on <b>your</b> phone.<br><br>')
        + `1. <a href="${tokenLink(repo)}" target="_blank" rel="noopener"><b>open github</b></a> (it's already filled in). check you're signed in as <b>${repo.split('/')[0]}</b>, not another account<br>`
        + `2. under <b>repository access</b> pick <b>only select repositories → ${repo.split('/')[1]}</b><br>`
        + `3. tap <b>generate token</b>, copy it, and paste it here`,
      fields: [{ key: 't', placeholder: 'github_pat_…' }], yes: 'connect',
    });
    if (!r) return false;
    const tok = r.t.replace(/\s+/g, ''); // pasted keys sometimes pick up spaces or line breaks
    if (!tok) continue;
    try {
      msg('checking key…', 15000);
      await ghCall(repo, tok, 'checking the key', '');
      // a harmless write test: ask github what the branch is, with the key's write access checked by a no-op ref update
      const head = (await ghCall(repo, tok, 'checking it can save', `git/ref/heads/${boxBranch()}`)).object.sha;
      await ghCall(repo, tok, 'checking it can save', `git/refs/heads/${boxBranch()}`, 'PATCH', { sha: head });
      msgUntil = 0;
      try { localStorage.setItem('idkbb.gh', tok); } catch {}
      renderAll();
      await ask({ text: '<b>connected ♥</b><br>this phone now saves your recordings and labels into the box automatically. to make the song on screen the one everyone hears, use <b>share → make this everyone\'s song</b>.', yes: 'nice', no: '' });
      if (localOnly().length || custom.some((c, i) => c && !pubSet.has(i))) autoSave();
      return true;
    } catch (e) {
      msgUntil = 0;
      note = '<b>that key didn\'t work</b><br>' + whyFailed(e, repo);
      // most common cause: the key was made while github was signed in to a different account
      if (e.status === 403 || e.status === 404) {
        const who = await keyOwner(tok), owner = repo.split('/')[0];
        if (who && who.toLowerCase() !== owner.toLowerCase())
          note = `<b>that key belongs to the wrong github account</b><br>it was made by <b>${who}</b>, but the box lives in <b>${owner}</b>'s github. on github tap your picture (top right), switch or sign in to <b>${owner}</b>, then make the key again with the link below.`;
      }
    }
  }
}
async function disconnectPhone() {
  if (!(await ask({ text: 'disconnect this phone from github? recordings will stay on this phone until you connect again.', yes: 'disconnect', no: 'cancel' }))) return;
  try { localStorage.removeItem('idkbb.gh'); } catch {}
  renderAll(); msg('disconnected');
}

/* the actual save: one commit with the recorded pads (wav), kit.json and optionally the song */
let saving = false, saveAgain = false, autoT = 0;
// github can report the old branch position for a few seconds after a save.
// remember our own last save so the next one builds on it instead of the stale answer
let lastPush = null; // { from: sha the branch was at, to: sha we moved it to }
async function pushBox(extra, label) {
  const repo = boxRepo(), branch = boxBranch(), tok = getKey();
  let step = 'reading the box';
  const gh = (path, method, body) => ghCall(repo, tok, step, path, method, body);
  for (let attempt = 0; ; attempt++) {
    try {
      let head = (await gh(`git/ref/heads/${branch}`)).object.sha;            // where the branch is now
      if (lastPush && head === lastPush.from) head = lastPush.to;              // stale answer: we already moved it
      const baseTree = (await gh(`git/commits/${head}`)).tree.sha;
      const tree = [];
      step = 'uploading sounds';
      for (let i = 0; i < NP; i++) {                                           // only recordings github doesn't have yet
        if (!custom[i] || pubSet.has(i)) continue;
        const blob = await gh('git/blobs', 'POST', { content: b64(wavBytes(custom[i].buf)), encoding: 'base64' });
        tree.push({ path: 'sounds/' + padFile(i), mode: '100644', type: 'blob', sha: blob.sha });
      }
      const next = buildKit(repo, branch, extra);
      tree.push({ path: 'sounds/kit.json', mode: '100644', type: 'blob', content: JSON.stringify(next, null, 2) + '\n' });
      step = 'saving the change';
      const newTree = await gh('git/trees', 'POST', { base_tree: baseTree, tree });
      const commit = await gh('git/commits', 'POST', { message: label, tree: newTree.sha, parents: [head] });
      step = 'updating ' + branch;
      await gh(`git/refs/heads/${branch}`, 'PATCH', { sha: commit.sha });      // everything lands as one commit
      lastPush = { from: head, to: commit.sha };
      Object.assign(kit, { to: next.to, message: next.message, song: next.song, pads: next.pads });
      pubSet = new Set(custom.map((c, i) => (c ? i : -1)).filter(i => i >= 0)); savePub();
      $('#forName').textContent = kit.to;
      return true;
    } catch (e) {
      if ((e.status === 409 || e.status === 422) && attempt < 4) {            // github not caught up yet: wait a bit and redo
        await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
        step = 'reading the box'; continue;
      }
      throw e;
    }
  }
}
// save recordings + labels now. true when the box is up to date
async function saveNow() {
  if (!isMaker()) return false;
  clearTimeout(autoT);
  while (saving) await new Promise(r => setTimeout(r, 200));
  saving = true;
  try {
    msg('saving to the box…', 30000);
    await pushBox(null, 'Save recordings and labels from the phone');
    msg('saved to the box ♥', 2200);
    return true;
  } catch (e) {
    msgUntil = 0;
    if (e.status === 401 || e.status === 403 || e.status === 404) {
      try { localStorage.removeItem('idkbb.gh'); } catch {}
      renderAll();
      if (await connectPhone('<b>couldn\'t save to the box</b><br>' + whyFailed(e, boxRepo()))) saveAgain = true;
    } else {
      await ask({ text: '<b>couldn\'t save to the box</b><br>' + whyFailed(e, boxRepo()) + '<br>it will try again next time you change something.', yes: 'ok', no: '' });
    }
    return false;
  } finally {
    saving = false;
    if (saveAgain) { saveAgain = false; autoSave(); }
  }
}
// called after every saved recording / label change on a connected phone. waits for a quiet moment, then saves
function autoSave() {
  if (!isMaker()) return;
  clearTimeout(autoT);
  autoT = setTimeout(() => { if (saving) saveAgain = true; else saveNow(); }, 2500);
}
// share → "make this everyone's song": also sets the name and the screen message
async function publishSong() {
  if (!isMaker() && !(await connectPhone())) return false;
  const f = await ask({
    text: '<b>make this everyone\'s song</b><br>the song on screen becomes the one people hear when they open the box.',
    fields: [{ key: 'to', label: 'made for', value: kit.to || '', max: 24 }, { key: 'message', label: 'message on the screen', value: kit.message || '', max: 80 }],
    yes: 'save it',
  });
  if (!f) return false;
  clearTimeout(autoT);
  while (saving) await new Promise(r => setTimeout(r, 200));
  saving = true;
  try {
    msg('saving to the box…', 30000);
    await pushBox({ to: f.to.trim() || 'you', message: f.message.trim(), song: encodeShare() }, 'Set the song everyone hears');
    msg('saved ♥', 2200);
    await ask({ text: '<b>done ♥</b><br>everyone who opens the box now gets this song, your sounds and labels. it takes about a minute to go live.', yes: 'nice', no: '' });
    return true;
  } catch (e) {
    msgUntil = 0;
    if (e.status === 401) { try { localStorage.removeItem('idkbb.gh'); } catch {} renderAll(); }
    await ask({ text: '<b>not saved</b><br>' + whyFailed(e, boxRepo()), yes: 'ok', no: '' });
    return false;
  } finally { saving = false; }
}

/* the dial: tap a colour button, then turn the disc. deg = degrees of turn per unit */
const PARAMS = {
  bpm:   { label: 'tempo', min: 50, max: 180, deg: 3,   color: '#3d7bff', get: () => state.bpm,   set: v => { state.bpm = v; },   fmt: v => `tempo ${v} bpm`, short: v => v },
  swing: { label: 'swing', min: 0,  max: 60,  deg: 6,   color: '#1fb36a', get: () => state.swing, set: v => { state.swing = v; }, fmt: v => `swing ${v}%`, short: v => v },
  pitch: { label: 'pitch', min: -12, max: 12, deg: 15,  color: '#f2ae1c', get: () => state.pitch[state.sel], set: v => { state.pitch[state.sel] = v; },
           fmt: v => `${padName(state.sel)} pitch ${v > 0 ? '+' : ''}${v}`, short: v => (v > 0 ? '+' : '') + v },
  lvl:   { label: 'level', min: 0,  max: 100, deg: 3.6, color: '#ff5b1a', get: () => state.lvl[state.sel], set: v => { state.lvl[state.sel] = v; },
           fmt: v => `${padName(state.sel)} level ${v}`, short: v => v },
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
  const dial = $('#dial');
  let active = false, last = 0, acc = 0, sv = 0, rot = 0;
  const turn = d => { rot += d; dial.style.setProperty('--a', rot.toFixed(1) + 'deg'); };
  // finger position as an angle around the dial's centre
  const polar = e => {
    const r = dial.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    return { a: Math.atan2(y, x) * 180 / Math.PI, d: Math.hypot(x, y) };
  };
  const preview = () => { save(); if ((curParam === 'pitch' || curParam === 'lvl') && !playing) trigger(state.sel, ctx.currentTime); };

  document.querySelectorAll('.pk').forEach(el => el.addEventListener('click', () => {
    wake(); curParam = el.dataset.k; buzz(5);
    const p = PARAMS[curParam]; msg(p.fmt(p.get()), 1500); renderParams();
  }));

  dial.addEventListener('pointerdown', e => {
    e.preventDefault(); wake();
    active = true; last = polar(e).a; acc = 0; sv = PARAMS[curParam].get();
    try { dial.setPointerCapture(e.pointerId); } catch {}
    dial.classList.add('turning');
    setParam(sv);
  });
  dial.addEventListener('pointermove', e => {
    if (!active) return;
    const { a, d } = polar(e);
    if (d < 9) { last = a; return; }           // too close to the centre to read a direction
    let da = a - last; last = a;
    if (da > 180) da -= 360; else if (da < -180) da += 360;
    turn(da); acc += da;
    const p = PARAMS[curParam], raw = sv + acc / p.deg, v = clamp(raw, p.min, p.max);
    if (v !== raw) acc = (v - sv) * p.deg;      // don't wind up past the ends
    setParam(v);
  });
  const end = () => { if (!active) return; active = false; dial.classList.remove('turning'); preview(); };
  dial.addEventListener('pointerup', end);
  dial.addEventListener('pointercancel', end);
  dial.addEventListener('contextmenu', e => e.preventDefault());

  // desktop: mouse wheel and arrow keys work too
  const nudge = d => { turn(d * PARAMS[curParam].deg); setParam(PARAMS[curParam].get() + d); save(); };
  dial.addEventListener('wheel', e => {
    e.preventDefault();
    nudge((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY) > 0 ? 1 : -1);
  }, { passive: false });
  dial.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (d) { e.preventDefault(); nudge(d); }
  });
}

/* renderers */
function renderParams() {
  document.querySelectorAll('.pk').forEach(el => {
    const on = el.dataset.k === curParam;
    el.classList.toggle('on', on); el.parentElement.classList.toggle('on', on);
    el.setAttribute('aria-pressed', on);
  });
  const p = PARAMS[curParam], dial = $('#dial');
  dial.style.setProperty('--c', p.color);
  dial.style.setProperty('--f', ((p.get() - p.min) / (p.max - p.min)).toFixed(3));
  dial.setAttribute('aria-valuenow', p.get());
  dial.setAttribute('aria-label', p.label + ' dial');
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
  $('#device').classList.toggle('micmode', micActive());
  $('#padHint').textContent = micActive() ? 'hold = record · tap = rename' : (recArm ? 'tap = write live' : 'tap = play + select');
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
    el.querySelector('.rep').textContent = state.reps[p] > 1 ? '×' + state.reps[p] : '';
  });
}
function renderBtns() {
  $('#playBtn').classList.toggle('on', playing);
  $('#playLbl').textContent = playing ? 'stop' : 'play';
  $('#recBtn').classList.toggle('on', recArm);
  $('#micBtn').classList.toggle('on', micActive());
  $('#chainBtn').classList.toggle('on', state.chain);
  const mk = $('#makerBtn');
  if (mk) {
    const on = isMaker();
    mk.textContent = on ? 'disconnect' : 'connect this phone';
    $('#makerNote').innerHTML = on
      ? '<b>this phone is connected.</b> your recordings and labels save into the box automatically.'
      : 'for the maker of this box: connect your phone once and your recordings save into the box automatically.';
  }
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
function drawMatrix(x, y, w, h) {
  const p = state.cur, pat = state.pats[p];
  // only sounds that play in this pattern (plus the selected one) get a row: fewer, fatter rows
  const rows = [];
  for (let i = 0; i < NP; i++) if (pat[i] || i === state.sel) rows.push(i);
  const cw = w / NS, ch = Math.min(10, h / rows.length), oy = y + (h - ch * rows.length) / 2;
  if (playing && uiPat === p && uiStep >= 0) { g.fillStyle = '#262626'; g.fillRect(x + uiStep * cw, y - 2, cw, h + 4); }
  rows.forEach((i, r) => {
    const cy = oy + r * ch, sel = i === state.sel;
    for (let s = 0; s < NS; s++) {
      const cx = x + s * cw;
      if ((pat[i] >> s) & 1) {
        const hit = playing && uiPat === p && uiStep === s;
        g.fillStyle = sel || hit ? C.or : C.wh;
        g.fillRect(cx + 0.8, cy + 0.7, cw - 1.6, Math.max(1.5, ch - 1.4));
      } else {
        g.fillStyle = sel ? '#7a4a36' : (s % 4 === 0 ? '#5a5a5a' : '#3a3a3a');
        g.fillRect(cx + cw / 2 - 0.75, cy + ch / 2 - 0.75, 1.5, 1.5);
      }
    }
  });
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
  g.font = F(11, 600); g.textAlign = 'center';
  for (let p = 0; p < NPAT; p++) {
    const x = 8 + p * 19, y = 7, cur = state.cur === p, isPlay = playing && uiPat === p;
    if (cur) { g.fillStyle = C.wh; g.fillRect(x, y, 16, 16); }
    else { g.strokeStyle = isEmpty(p) ? '#3a3a3a' : '#777'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, 15, 15); }
    g.fillStyle = cur ? '#0a0a0a' : (isEmpty(p) ? '#5a5a5a' : '#b5b2aa');
    g.fillText('ABCD'[p], x + 8, y + 3.5);
    if (isPlay) { g.fillStyle = C.or; g.fillRect(x + 2, y + 18, 12, 2); }
  }
  if (state.chain) { // little arrow = patterns play in a row
    g.fillStyle = C.or; g.textAlign = 'left'; g.font = F(11, 600);
    g.fillText('▸▸', 8 + 4 * 19 + 2, 9.5);
  }

  // right: tempo + transport
  g.textAlign = 'right'; g.fillStyle = C.wh; g.font = F(14, 600);
  g.fillText(String(state.bpm), W - 32, 7);
  g.fillStyle = '#a5a29a'; g.font = F(9); g.fillText('BPM', W - 8, 11);
  const tx = W - 68;
  if (playing) { g.fillStyle = C.or; g.beginPath(); g.moveTo(tx - 8, 9); g.lineTo(tx, 14); g.lineTo(tx - 8, 19); g.fill(); }
  else { g.fillStyle = '#6a6a6a'; g.fillRect(tx - 8, 10, 8, 8); }
  if (recArm) { g.fillStyle = C.red; g.beginPath(); g.arc(tx - 20, 14, 4, 0, 7); g.fill(); }

  // beating heart
  const pulse = Math.exp(-(now - beatAt) * 7);
  heart(W / 2 + 14, 15, 1.8 + 0.8 * (playing ? pulse : 0), playing ? C.or : '#7a3418');

  // middle
  const top = 33, mh = H - 33 - 29, sw = Math.floor(W * 0.4);
  drawScope(9, top, sw - 14, mh);
  g.fillStyle = C.dim; g.fillRect(sw, top, 1, mh);
  drawMatrix(sw + 8, top + 1, W - sw - 16, mh - 1);

  // bottom line
  const by = H - 20;
  g.fillStyle = '#242424'; g.fillRect(0, by - 7, W, 1);
  const tMsg = t < msgUntil;
  if (tMsg) {
    g.textAlign = 'left'; g.fillStyle = msgText.startsWith('●') ? C.red : C.or; g.font = F(12, 600);
    g.fillText(msgText.toUpperCase(), 9, by);
  } else if (!playing && t - lastTouch > 6000 && kit.message) {
    // idle ticker
    const txt = ('♥ ' + kit.message + '   ').toUpperCase(); g.font = F(12, 500);
    const tw = g.measureText(txt).width, off = ((t - lastTouch - 6000) / 26) % tw;
    g.fillStyle = C.or; g.textAlign = 'left';
    g.save(); g.beginPath(); g.rect(0, by - 4, W, 22); g.clip();
    for (let x = 9 - off; x < W; x += tw) g.fillText(txt, x, by);
    g.restore();
  } else {
    g.textAlign = 'left'; g.font = F(12, 600); g.fillStyle = C.wh;
    g.fillText(padName(state.sel).toUpperCase(), 9, by);
    const pr = PARAMS[curParam]; // what the dial is set to, in its colour
    g.textAlign = 'right'; g.font = F(12, 600); g.fillStyle = pr.color;
    g.fillText(`${pr.label} ${pr.short(pr.get())}`.toUpperCase(), W - 8, by);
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
  const shared = takeSharedSong();
  buildUI();
  initAudio();
  await loadKit();             // first: a published song in kit.json becomes the demo
  state = loadInitial();
  $('#forName').textContent = kit.to || 'you';
  if (shared) fromShare = true; // the power-on screen says "someone made you a song"
  // a share link opened while the box is already running
  window.addEventListener('hashchange', () => {
    if (/^#owner$/.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search); connectPhone(); return; }
    openSharedSong(takeSharedSong());
  });
  // the maker's setup link: .../IDK-BB/#owner
  const ownerLink = location.hash === '#owner';
  if (ownerLink) history.replaceState(null, '', location.pathname + location.search);
  renderAll();
  sizeLCD();
  window.addEventListener('resize', sizeLCD);
  if (window.ResizeObserver) new ResizeObserver(sizeLCD).observe(lcd);
  requestAnimationFrame(frame);
  const loading = loadSounds();

  $('#powerBtn').addEventListener('click', async () => {
    await ctx.resume();
    $('#splash').classList.add('off');
    sizeLCD();
    bootAt = performance.now(); lastTouch = bootAt;
    let seenTour = false;
    try { seenTour = !!localStorage.getItem('idkbb.tour'); } catch {}
    await loading;
    const hello = ctx.createBufferSource(); // power-on chime
    hello.buffer = synth('chime'); hello.connect(master); hello.start(ctx.currentTime + 0.05);
    if (shared) { await new Promise(r => setTimeout(r, 1900)); await openSharedSong(shared); }
    if (ownerLink) { await new Promise(r => setTimeout(r, 1900)); await connectPhone(); seenTour = true; }
    if (!seenTour) setTimeout(() => tourShow(0), shared ? 300 : 2300);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
}
main();
