// Musik und Geraeusche. Alles wird hier berechnet, es gibt keine Tondateien und keine fremden Rechte.
export const TRACKS = { cafe: "Café am Abend", klavier: "Ruhiges Klavier", regen: "Regen am Fenster" };
const KEY = "pam-ton", BASE = { music: true, track: "cafe", mvol: 50, sound: true, svol: 70 };
const pct = (v, d) => (Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d);
function load() {
  let x = {}; try { x = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* kaputt: Grundeinstellung */ }
  return { music: x.music !== false, track: Object.hasOwn(TRACKS, x.track) ? x.track : BASE.track, mvol: pct(x.mvol, BASE.mvol), sound: x.sound !== false, svol: pct(x.svol, BASE.svol) };
}
export const ton = load(), heard = { n: 0, last: "" };
const loud = (v) => (v / 100) ** 2, hz = (m) => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- Klangbausteine. ctx kann auch ein OfflineAudioContext sein (dev/ton-probe.cjs). ----------
export function studio(ctx) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hall = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const h = hall.getChannelData(ch); let y = 0; for (let i = 0; i < h.length; i++) { y += 0.35 * (Math.random() * 2 - 1 - y); h[i] = y * (1 - i / h.length) ** 3; } }
  const wave = (a) => ctx.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a]));
  const W = { piano: wave([1, 0.38, 0.16, 0.08, 0.03]), epiano: wave([1, 0.08, 0.02, 0.05]), bass: wave([1, 0.25, 0.05]), pad: wave([1, 0.2, 0.12, 0.05]), bell: wave([1, 0, 0.12, 0, 0.05]) };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const env = (t, v, a, len, to) => { const g = gain(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + len); return g; };
  function tone(to, w, f, t, v, len, a = 0.006, bend = 0) {
    const o = ctx.createOscillator(); if (W[w]) o.setPeriodicWave(W[w]); o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + 0.09);
    const g = env(t, v, a, len, to); o.connect(g); o.start(t); o.stop(t + a + len + 0.05); o.onended = () => g.disconnect();
  }
  function hiss(to, t, v, len, type, freq, q = 0.8) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = env(t, v, 0.002, len, to); s.buffer = noise; fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
    s.connect(fl); fl.connect(g); s.start(t, rnd(0, 3)); s.stop(t + len + 0.05); s.onended = () => g.disconnect();
  }
  return { ctx, noise, hall, gain, tone, hiss };
}

// ---------- Zuggeraeusche: Holz auf Holz ----------
const knock = (s, to, t, v, f) => { s.tone(to, "", f * rnd(0.97, 1.03), t, 0.55 * v, 0.075, 0.001, f * 0.7); s.tone(to, "", f * 2.71, t, 0.16 * v, 0.035, 0.001); s.hiss(to, t, 0.5 * v, 0.022, "bandpass", f * 7); };
export const EFFECTS = {
  move: (s, to, t) => knock(s, to, t, 1, 235),
  take: (s, to, t) => { knock(s, to, t, 0.8, 340); knock(s, to, t + 0.055, 1.15, 190); },
  castle: (s, to, t) => { knock(s, to, t, 0.9, 235); knock(s, to, t + 0.13, 0.9, 205); },
  check: (s, to, t) => { knock(s, to, t, 1, 235); s.tone(to, "bell", hz(76), t + 0.03, 0.16, 0.7); s.tone(to, "bell", hz(81), t + 0.12, 0.13, 0.8); },
  queen: (s, to, t) => { knock(s, to, t, 0.9, 235); [72, 76, 79, 84].forEach((m, i) => s.tone(to, "bell", hz(m), t + 0.05 + i * 0.075, 0.13, 0.8)); },
  end: (s, to, t) => { knock(s, to, t, 1, 210); [60, 64, 67, 71, 74].forEach((m, i) => s.tone(to, "epiano", hz(m), t + 0.12 + i * 0.06, 0.12, 2)); },
  pre: (s, to, t) => { s.tone(to, "", 520, t, 0.14, 0.04, 0.001); s.hiss(to, t, 0.12, 0.012, "bandpass", 2600); },
};

// ---------- Musik: endlos und jedes Mal etwas anders. Ein Aufruf plant einen Takt. ----------
const CHORDS = { F: [41, 57, 60, 64, 67], Em: [40, 55, 59, 62, 67], Dm: [38, 57, 60, 64, 65], G: [43, 57, 59, 64, 65], C: [36, 55, 59, 62, 64], Am: [45, 55, 59, 60, 64] };
const TURNS = [["Dm", "G", "C", "Am"], ["F", "Em", "Dm", "C"], ["F", "G", "Em", "Am"], ["Am", "Dm", "G", "C"]], SCALE = [67, 69, 72, 74, 76, 79, 81, 84];
export function player(s, out, track) {
  const { ctx } = s, bus = s.gain(1, out), rev = ctx.createConvolver(), wet = s.gain(track === "cafe" ? 0.5 : 0.9, bus), soft = ctx.createBiquadFilter(), loops = [];
  rev.buffer = s.hall; rev.connect(wet); soft.type = "lowpass"; soft.frequency.value = { cafe: 2600, klavier: 2200, regen: 1700 }[track]; soft.connect(bus); soft.connect(rev);
  let bar = 0, turn = pick(TURNS), key = pick([-3, -1, 0, 2]), step = 3;
  const beat = 60 / { cafe: 74, klavier: 62, regen: 54 }[track];
  const sing = () => { step = Math.max(0, Math.min(SCALE.length - 1, step + pick([-2, -1, -1, 1, 1, 2]))); return SCALE[step]; };
  if (track === "regen") { // Regenrauschen, das langsam an- und abschwillt
    const r = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = s.gain(0.055, bus), lfo = ctx.createOscillator(), depth = s.gain(0.018, g.gain);
    r.buffer = s.noise; r.loop = true; hp.type = "highpass"; hp.frequency.value = 500; lp.type = "lowpass"; lp.frequency.value = 3800; r.connect(hp); hp.connect(lp); lp.connect(g); lfo.frequency.value = 0.07; lfo.connect(depth); r.start(); lfo.start(); loops.push(r, lfo);
  }
  function next(t) {
    if (bar % 4 === 0) { turn = pick(TURNS.filter((x) => x !== turn)); if (bar && bar % 32 === 0) key = pick([-3, -1, 0, 2]); }
    const [root, ...ch] = CHORDS[turn[bar % 4]], at = (b) => t + b * beat + rnd(0, 0.014), note = (w, m, b, v, len) => s.tone(soft, w, hz(m + key), at(b), v * rnd(0.85, 1.1), len);
    if (track === "cafe") {
      const sw = 0.62; // Swing
      ch.forEach((m, i) => note("epiano", m, i * 0.03, 0.085, 2.6)); if (Math.random() < 0.7) ch.slice(1).forEach((m) => note("epiano", m, pick([1 + sw, 2 + sw]), 0.045, 0.9));
      note("bass", root, 0, 0.24, 1.3); note("bass", pick([root, root + 7]), 2, 0.17, 0.9); if (Math.random() < 0.4) note("bass", root + 7, 3 + sw, 0.12, 0.4);
      s.tone(bus, "", 95, at(0), 0.2, 0.16, 0.002, 48); s.tone(bus, "", 95, at(2 + (Math.random() < 0.3 ? sw : 0)), 0.13, 0.14, 0.002, 48);
      for (const b of [1, 3]) s.hiss(bus, at(b), 0.05, 0.13, "bandpass", 2300); for (let b = 0; b < 4; b++) { s.hiss(bus, at(b), 0.014, 0.05, "highpass", 7500); if (Math.random() < 0.8) s.hiss(bus, at(b + sw), 0.009, 0.035, "highpass", 7500); }
      if (bar > 1 && bar % 8 < 6) for (const b of pick([[0.62, 2], [1, 1.62, 3], [2.62], [0, 1.62, 2.62], []])) note("epiano", sing(), b, 0.08, 1.4);
    } else if (track === "klavier") {
      note("piano", root, 0, 0.16, 4); [0, 1, 2, 3, 2, 1].forEach((i, n) => note("piano", ch[i], 0.5 + n * 0.5, 0.062, 2.6));
      if (bar > 1) for (const b of pick([[0, 2], [1, 2.5], [0, 1.5, 3], [2]])) note("piano", sing(), b, 0.1, 3);
    } else {
      ch.forEach((m) => s.tone(soft, "pad", hz(m + key), t, 0.034, beat * 3.6, beat * 1.4)); note("bass", root, 0, 0.13, 4);
      for (const b of pick([[1], [0.5, 2.5], [2], []])) note("piano", sing(), b, 0.085, 3.6);
      for (let i = 0; i < 5; i++) s.hiss(bus, t + rnd(0, 4) * beat, rnd(0.01, 0.045), 0.012, "bandpass", rnd(1500, 5000), 5); // einzelne Tropfen
    }
    bar++; return beat * 4;
  }
  return { bus, next, end() { loops.forEach((x) => x.stop()); bus.disconnect(); } };
}

// ---------- Abspielen ----------
const BAND = 2.5; // die Stuecke sind leise gemischt
let s = null, main, fx, mu, band = null, timer, nextBar = 0, nextFx = 0;
const signedIn = () => document.body.classList.contains("in");
function setup() {
  const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return false;
  if (navigator.audioSession) navigator.audioSession.type = "ambient"; // iPhone: eigene Musik laeuft weiter, Stummschalter gilt
  const ctx = new C(); s = studio(ctx); main = ctx.createDynamicsCompressor(); main.threshold.value = -10; main.connect(ctx.destination); fx = s.gain(loud(ton.svol), main); mu = s.gain(BAND * loud(ton.mvol), main); return true;
}
function stopBand() { if (!band) return; clearInterval(timer); const b = band, t = s.ctx.currentTime; band = null; b.bus.gain.setValueAtTime(1, t); b.bus.gain.linearRampToValueAtTime(0, t + 0.8); setTimeout(() => b.end(), 1500); }
function plan() { if (!signedIn()) return stopBand(); if (nextBar < s.ctx.currentTime) nextBar = s.ctx.currentTime + 0.1; while (nextBar < s.ctx.currentTime + 1.5) nextBar += band.next(nextBar); }
function sync() {
  if (!s) return; const want = ton.music && signedIn() ? ton.track : null; if (band && band.track !== want) stopBand();
  if (want && !band) { const p = player(s, mu, want), t = s.ctx.currentTime; band = { ...p, track: want }; p.bus.gain.setValueAtTime(0, t); p.bus.gain.linearRampToValueAtTime(1, t + 2.5); nextBar = t + 0.15; plan(); timer = setInterval(plan, 400); }
}
// Browser erlauben Ton erst nach dem ersten Tippen
function wake() {
  if (document.hidden || (!ton.music && !ton.sound) || (!s && !setup())) return;
  if (s.ctx.state !== "running") s.ctx.resume().then(sync, () => {}); else if (!band) sync();
}
for (const e of ["pointerdown", "pointerup", "keydown"]) addEventListener(e, wake, true);
document.addEventListener("visibilitychange", () => { if (s) document.hidden ? s.ctx.suspend() : wake(); });
export function setTon(x) {
  Object.assign(ton, x); localStorage.setItem(KEY, JSON.stringify(ton)); wake(); if (!s) return;
  fx.gain.setTargetAtTime(loud(ton.svol), s.ctx.currentTime, 0.03); mu.gain.setTargetAtTime(BAND * loud(ton.mvol), s.ctx.currentTime, 0.05); sync();
}
export function play(name) {
  if (!ton.sound) return; heard.n++; heard.last = name; if (s?.ctx.state !== "running") return;
  const t = Math.max(s.ctx.currentTime + 0.005, nextFx); nextFx = t + 0.12; EFFECTS[name](s, fx, t); // zwei Zuege direkt nacheinander bleiben unterscheidbar
}
export const playing = () => ({ state: s?.ctx.state ?? "aus", track: band?.track ?? null });
