// Musik und Geraeusche. Alles wird hier berechnet, es gibt keine Tondateien und keine fremden Rechte.
export const TRACKS = {
  cafe: ["Café am Abend", "E-Piano mit leichtem Swing"], jazz: ["Jazzkeller", "Laufender Bass, Besen und Klavier"], bossa: ["Bossa in der Sonne", "Gitarre mit sanftem Rhythmus"],
  lofi: ["Lo-Fi bei Nacht", "Langsamer Beat, etwas verträumt"], walzer: ["Pariser Walzer", "Akkordeon im Dreivierteltakt"], klavier: ["Ruhiges Klavier", "Nur Klavier, ganz sanft"], hof: ["Am Königshof", "Cembalo wie im alten Schloss"],
  kamin: ["Am Kamin", "Gitarre und knisterndes Feuer"], spieluhr: ["Spieluhr", "Hell, langsam und verspielt"], regen: ["Regen am Fenster", "Regen mit einzelnen Klaviertönen"], meer: ["Am Meer", "Wellen und eine Harfe"], weite: ["Sternenhimmel", "Lange Klänge ohne Takt"],
};
// Holz klingt nach mehreren schiefen Toenen, die sehr schnell verklingen, plus dem Klack beim Aufsetzen.
// modes: [Hertz, Lautstaerke, Laenge], clicks: [Lautstaerke, Laenge, Filter, Hertz, Guete, Verzoegerung]. Unter 400 Hertz geben Handys kaum etwas wieder.
export const KNOCKS = {
  holz: ["Holzbrett", "Trockener Klack wie auf einem echten Brett", [[410, 0.35, 0.13], [985, 0.31, 0.085], [1720, 0.19, 0.055], [2890, 0.1, 0.035]], [[0.68, 0.03, "bandpass", 2300, 1.1], [0.2, 0.01, "highpass", 4500, 0.7]]],
  edel: ["Schweres Holz", "Voller und wärmer, mit etwas Nachklang", [[290, 0.3, 0.2], [655, 0.29, 0.15], [1180, 0.17, 0.1], [2050, 0.08, 0.06]], [[0.5, 0.035, "bandpass", 1500, 1], [0.12, 0.01, "highpass", 4000, 0.7]]],
  klick: ["Heller Klick", "Kleine, leichte Holzfiguren", [[1080, 0.4, 0.07], [2230, 0.27, 0.045], [3650, 0.14, 0.03]], [[0.55, 0.018, "bandpass", 3600, 1.2], [0.2, 0.008, "highpass", 6000, 0.7]]],
  schub: ["Geschoben", "Die Figur gleitet und setzt auf", [[430, 0.38, 0.12], [1010, 0.3, 0.08], [1790, 0.16, 0.05]], [[0.2, 0.09, "bandpass", 1900, 0.6, -0.1], [0.6, 0.028, "bandpass", 2300, 1.1]]],
  stein: ["Marmor", "Hart und klar", [[1560, 0.3, 0.13], [2710, 0.26, 0.1], [4380, 0.15, 0.07], [6100, 0.06, 0.045]], [[0.4, 0.014, "highpass", 3800, 0.7]]],
  sanft: ["Sanft", "Tief und leise, so klang es bisher", [[235, 0.55, 0.075], [637, 0.16, 0.035]], [[0.5, 0.022, "bandpass", 1645, 0.8]]],
};
const KEY = "pam-ton", BASE = { music: true, tracks: ["cafe"], mvol: 50, sound: true, svol: 70, knock: "holz" };
const pct = (v, d) => (Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d);
function load() {
  let x = {}; try { x = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* kaputt: Grundeinstellung */ }
  const old = x.track === "mix" ? Object.keys(TRACKS) : Object.hasOwn(TRACKS, x.track) ? [x.track] : BASE.tracks; // frueher gab es nur ein Stueck
  const tracks = Array.isArray(x.tracks) ? Object.keys(TRACKS).filter((t) => x.tracks.includes(t)) : old;
  return { music: x.music !== false && tracks.length > 0, tracks, mvol: pct(x.mvol, BASE.mvol), sound: x.sound !== false, svol: pct(x.svol, BASE.svol), knock: Object.hasOwn(KNOCKS, x.knock) ? x.knock : BASE.knock };
}
export const ton = load(), heard = { n: 0, last: "" };
const loud = (v) => (v / 100) ** 2, hz = (m) => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- Klangbausteine. ctx kann auch ein OfflineAudioContext sein (dev/ton-probe.cjs). ----------
export function studio(ctx) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hall = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const h = hall.getChannelData(ch); let y = 0; for (let i = 0; i < h.length; i++) { y += 0.35 * (Math.random() * 2 - 1 - y); h[i] = y * (1 - i / h.length) ** 3; } }
  const wave = (a) => ctx.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a]));
  const W = { piano: wave([1, 0.38, 0.16, 0.08, 0.03]), epiano: wave([1, 0.08, 0.02, 0.05]), bass: wave([1, 0.25, 0.05]), pad: wave([1, 0.2, 0.12, 0.05]), bell: wave([1, 0, 0.12, 0, 0.05]), box: wave([1, 0.05, 0, 0.22, 0, 0, 0.06]), reed: wave([1, 0.6, 0.45, 0.3, 0.22, 0.14, 0.1, 0.06]) };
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
  // Gezupfte Saite nach Karplus-Strong, einmal berechnet und dann wiederverwendet. bright: 0 weich bis 1 hell
  const strings = new Map();
  function pluck(to, m, t, v, len, bright) {
    const f = hz(m), id = `${m}/${bright}`, N = Math.max(2, Math.round(ctx.sampleRate / f));
    if (!strings.has(id)) {
      const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2.4), ctx.sampleRate), x = b.getChannelData(0); let y = 0, sum = 0;
      for (let i = 0; i < N; i++) { y += (0.12 + 0.88 * bright) * (Math.random() * 2 - 1 - y); x[i] = y; sum += y; }
      let top = 0; for (let i = 0; i < N; i++) { x[i] -= sum / N; top = Math.max(top, Math.abs(x[i])); } for (let i = 0; i < N; i++) x[i] /= top || 1;
      const hold = 0.5 ** (1 / (f * (bright > 0.7 ? 0.45 : 0.7))); for (let i = N; i < x.length; i++) x[i] = hold * 0.5 * (x[i - N] + (i > N ? x[i - N - 1] : 0));
      strings.set(id, b);
    }
    const o = ctx.createBufferSource(), g = gain(v, to); o.buffer = strings.get(id); o.playbackRate.value = f * (N + 0.5) / ctx.sampleRate;
    g.gain.setValueAtTime(v, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); o.start(t); o.stop(t + len + 0.02); o.onended = () => g.disconnect();
  }
  return { ctx, noise, hall, gain, tone, hiss, pluck };
}

// ---------- Zuggeraeusche ----------
// v = Lautstaerke, p = Tonhoehe (1 = normaler Zug, darunter schwerer)
const knock = (s, to, t, v, p) => {
  const [, , modes, clicks] = KNOCKS[ton.knock], lead = Math.max(0, ...clicks.map((c) => -(c[5] ?? 0))), at = t + lead, hit = p * rnd(0.97, 1.03);
  for (const [f, g, len] of modes) s.tone(to, "", f * hit * rnd(0.99, 1.01), at, g * v * rnd(0.85, 1.1), len, 0.001, ton.knock === "sanft" && f < 300 ? f * 0.7 : 0);
  for (const [g, len, type, f, q, wait = 0] of clicks) s.hiss(to, at + wait, g * v, len, type, f * (p + 1) / 2, q);
};
export const EFFECTS = {
  move: (s, to, t) => knock(s, to, t, 1, 1),
  take: (s, to, t) => { knock(s, to, t, 0.8, 1.35); knock(s, to, t + 0.055, 1.15, 0.81); },
  castle: (s, to, t) => { knock(s, to, t, 0.9, 1); knock(s, to, t + 0.13, 0.9, 0.87); },
  check: (s, to, t) => { knock(s, to, t, 1, 1); s.tone(to, "bell", hz(76), t + 0.03, 0.16, 0.7); s.tone(to, "bell", hz(81), t + 0.12, 0.13, 0.8); },
  queen: (s, to, t) => { knock(s, to, t, 0.9, 1); [72, 76, 79, 84].forEach((m, i) => s.tone(to, "bell", hz(m), t + 0.05 + i * 0.075, 0.13, 0.8)); },
  end: (s, to, t) => { knock(s, to, t, 1, 0.9); [60, 64, 67, 71, 74].forEach((m, i) => s.tone(to, "epiano", hz(m), t + 0.12 + i * 0.06, 0.12, 2)); },
  pre: (s, to, t) => { s.tone(to, "", 520, t, 0.14, 0.04, 0.001); s.hiss(to, t, 0.12, 0.012, "bandpass", 2600); },
};

// ---------- Musik: endlos und jedes Mal etwas anders. ----------
// Akkord = [Basston, vier Toene]. Die Melodie wiederholt kleine Motive und landet auf betonten Zeiten in Toenen des Akkords.
const CHORDS = { F: [41, 57, 60, 64, 67], Em: [40, 55, 59, 62, 67], Dm: [38, 57, 60, 64, 65], G: [43, 57, 59, 64, 65], C: [36, 55, 59, 62, 64], Am: [45, 55, 59, 60, 64],
  c: [36, 55, 60, 64, 67], g: [43, 55, 59, 62, 67], f: [41, 57, 60, 65, 69], a: [45, 57, 60, 64, 69], d: [38, 57, 62, 65, 69], e: [40, 56, 59, 64, 68], E7: [40, 56, 59, 62, 64], A7: [45, 55, 57, 61, 64], sus: [43, 55, 60, 62, 67] };
const JAZZ = [["Dm", "G", "C", "Am"], ["F", "Em", "Dm", "C"], ["F", "G", "Em", "Am"], ["Am", "Dm", "G", "C"]], HELL = [67, 69, 72, 74, 76, 79, 81, 84], MOLL = [69, 71, 72, 74, 76, 77, 81, 83];
const SWING = [[0, 1.62, 2.62], [0.62, 2], [1, 1.62, 3], [0, 0.62, 1.62, 3]], RUHIG = [[0, 2], [1, 2.5], [0, 1.5, 3], [0, 1, 2]], DREI = [[0, 1, 2], [0, 2], [0, 1.5, 2], [0, 0.5, 1, 2]];
// bpm, beats je Takt, cut = Hoehen, wet = Hall, amp = Ausgleich der Lautstaerke, lead = [Klang, Staerke, Laenge], air = Naturgeraeusch, bar(h) = ein Takt Begleitung
const MUSIC = {
  cafe: { bpm: 74, cut: 2600, wet: 0.5, amp: 0.92, turns: JAZZ, motifs: SWING, lead: ["epiano", 0.08, 1.4], bar: ({ ch, root, note, kick, brush, hat, maybe }) => {
    ch.forEach((m, i) => note("epiano", m, i * 0.03, 0.085, 2.6)); if (maybe(0.7)) ch.slice(1).forEach((m) => note("epiano", m, pick([1.62, 2.62]), 0.045, 0.9));
    note("bass", root, 0, 0.24, 1.3); note("bass", pick([root, root + 7]), 2, 0.17, 0.9); if (maybe(0.4)) note("bass", root + 7, 3.62, 0.12, 0.4);
    kick(0, 0.2); kick(maybe(0.3) ? 2.62 : 2, 0.13); brush(1, 0.05); brush(3, 0.05); for (let b = 0; b < 4; b++) { hat(b, 0.014); if (maybe(0.8)) hat(b + 0.62, 0.009); } } },
  jazz: { bpm: 112, cut: 3200, wet: 0.4, amp: 0.98, turns: [["Dm", "G", "C", "A7"], ["Am", "Dm", "G", "C"], ["Em", "A7", "Dm", "G"]], motifs: SWING, lead: ["piano", 0.12, 1.1], bar: ({ ch, root, after, note, hat, brush, maybe }) => {
    const third = ch.find((m) => [3, 4].includes((m - root + 120) % 12)) ?? root + 7; let low = third; while (low > root + 9) low -= 12; // laufender Bass: Grundton, Terz, Quinte, dann von nebenan in den naechsten Akkord
    [root, low, root + 7, after + pick([-1, 1, 2])].forEach((m, b) => note("bass", m, b, b % 2 ? 0.22 : 0.26, 0.75));
    for (const b of pick([[0, 1.62], [1.62], [0.62, 3], [1, 2.62]])) ch.forEach((m) => note("piano", m, b, 0.045, 0.5));
    for (const b of [0, 1, 1.62, 2, 3, 3.62]) hat(b, b % 1 ? 0.013 : 0.02, 0.09); brush(1, 0.035); brush(3, 0.04); } },
  bossa: { bpm: 126, cut: 4200, wet: 0.35, amp: 0.57, turns: [["C", "Am", "Dm", "G"], ["F", "Em", "Dm", "G"], ["C", "A7", "Dm", "G"]], keys: [-3, 0, 2], motifs: [[0, 1.5, 3], [0.5, 2, 3.5], [1, 2.5], [0, 0.5, 1.5, 3]], lead: ["flute", 0.075, 0.9], bar: ({ ch, root, note, hat, tick, even }) => {
    note("guitar", root, 0, 0.3, 1); note("guitar", root + 7, 2, 0.26, 1); note("guitar", root + 7, 1.5, 0.14, 0.4);
    for (const b of even ? [0, 1, 2.5] : [0.5, 1.5, 3]) ch.forEach((m, i) => note("guitar", m, b + i * 0.012, 0.13, 0.75));
    for (let b = 0; b < 4; b += 0.5) hat(b, b % 1 ? 0.012 : 0.007, 0.04); for (const b of even ? [0, 1.5, 3] : [1, 2.5]) tick(b, 0.05); } },
  lofi: { bpm: 68, cut: 1500, wet: 0.45, amp: 0.79, air: "platte", turns: [["Am", "F", "C", "G"], ["F", "Em", "Am", "Dm"], ["Dm", "Am", "F", "Em"]], keys: [-4, -2, 1], motifs: [[0.5, 1.5], [0, 1.5, 2.5], [2, 2.5, 3], [1]], lead: ["bell", 0.075, 1.6], bar: ({ ch, root, note, kick, snare, hat, maybe }) => {
    ch.forEach((m, i) => { note("epiano", m, i * 0.05, 0.085, 3); note("epiano", m + 0.09, i * 0.05, 0.05, 3); }); if (maybe(0.5)) ch.slice(1).forEach((m) => note("epiano", m, 2.55, 0.05, 1.3));
    note("bass", root, 0, 0.27, 1.6); note("bass", root, 2.55, 0.19, 0.9); kick(0, 0.36); kick(maybe(0.5) ? 2.55 : 1.55, 0.27); snare(1, 0.12); snare(3, 0.12); for (let b = 0; b < 4; b += 0.5) hat(b % 1 ? b + 0.07 : b, b % 1 ? 0.012 : 0.02); } },
  walzer: { bpm: 104, beats: 3, cut: 2600, wet: 0.5, amp: 0.74, turns: [["a", "d", "E7", "a"], ["a", "f", "d", "e"], ["f", "c", "E7", "a"]], scale: MOLL, keys: [-2, 0, 3], motifs: DREI, lead: ["reed", 0.05, 0.75], bar: ({ ch, root, note }) => {
    note("guitar", root, 0, 0.34, 0.9); for (const b of [1, 2]) ch.slice(0, 3).forEach((m, i) => note("guitar", m, b + i * 0.01, 0.12, 0.5)); ch.slice(0, 3).forEach((m) => note("air", m, 0, 0.012, 1.5)); } },
  klavier: { bpm: 62, cut: 2200, wet: 0.9, amp: 1.07, turns: JAZZ, motifs: RUHIG, lead: ["piano", 0.1, 3], bar: ({ ch, root, note }) => { note("piano", root, 0, 0.16, 4); [0, 1, 2, 3, 2, 1].forEach((i, n) => note("piano", ch[i], 0.5 + n * 0.5, 0.062, 2.6)); } },
  hof: { bpm: 84, cut: 6500, wet: 0.55, amp: 1.53, turns: [["c", "g", "a", "e"], ["f", "c", "d", "g"], ["a", "d", "g", "c"], ["c", "f", "sus", "g"]], scale: [67, 69, 71, 72, 74, 76, 77, 79], keys: [-3, 0, 2], motifs: [[0, 1, 2, 3], [0, 0.5, 1, 2], [0, 1.5, 2, 3], [0, 2]], lead: ["harpsi", 0.17, 1.2], bar: ({ ch, root, note, even }) => {
    note("harpsi", root, 0, 0.17, 1.5); note("harpsi", root + 12, 2, 0.13, 1.2); (even ? [0, 1, 2, 3, 2, 1, 2, 1] : [0, 2, 1, 2, 3, 2, 1, 2]).forEach((i, n) => note("harpsi", ch[i], n * 0.5, 0.075, 0.9)); } },
  kamin: { bpm: 72, cut: 3600, wet: 0.35, amp: 0.76, air: "feuer", turns: [["c", "g", "a", "f"], ["f", "c", "d", "g"], ["a", "f", "c", "sus"]], keys: [-5, -3, 0], motifs: RUHIG, lead: ["guitar", 0.27, 2], bar: ({ ch, root, note }) => { note("guitar", root, 0, 0.3, 2.3); [0, 2, 1, 3, 1, 2, 0].forEach((i, n) => note("guitar", ch[i], 0.5 + n * 0.5, 0.14, 1.8)); } },
  spieluhr: { bpm: 88, beats: 3, cut: 6000, wet: 0.8, amp: 1.60, turns: [["c", "f", "g", "c"], ["a", "f", "c", "g"], ["f", "g", "a", "f"]], keys: [0, 2, 5], motifs: DREI, up: 12, lead: ["box", 0.085, 1.8], bar: ({ ch, note }) => { [0, 2, 3].forEach((i, b) => note("box", ch[i] + 12, b, 0.045, 1.5)); note("box", ch[0], 0, 0.06, 2.2); } },
  regen: { bpm: 54, cut: 1700, wet: 0.9, amp: 1.06, air: "regen", turns: JAZZ, motifs: [[1], [0.5, 2.5], [2], [0, 2]], lead: ["piano", 0.085, 3.6], bar: ({ ch, root, note }) => { ch.forEach((m) => note("pad", m, 0, 0.034, 4)); note("bass", root, 0, 0.13, 4); } },
  meer: { bpm: 58, cut: 3200, wet: 0.9, amp: 1.22, air: "meer", turns: [["c", "a", "f", "g"], ["f", "c", "a", "sus"], ["d", "f", "c", "sus"]], keys: [-2, 0, 3], motifs: RUHIG, lead: ["harp", 0.2, 2.3], bar: ({ ch, root, note, even }) => { note("harp", root, 0, 0.2, 2.3); [...ch, ch[0] + 12, ch[1] + 12].forEach((m, n) => note("harp", m, 0.25 + n * (even ? 0.25 : 0.5), 0.1, 2.2)); } },
  weite: { bpm: 40, cut: 1500, wet: 1.3, amp: 1.15, turns: [["C", "F", "Am", "F"], ["F", "Em", "F", "G"], ["Am", "C", "F", "sus"]], keys: [-4, -2, 1], motifs: [[1], [0, 2.5], [2], [0.5, 1.5, 3]], up: 12, lead: ["bell", 0.045, 3.5], bar: ({ ch, root, note }) => { ch.forEach((m) => { note("pad", m, 0, 0.03, 5); note("pad", m + 0.07, 0.1, 0.022, 5); }); note("pad", root, 0, 0.09, 5); } },
};
export function player(s, out, track) {
  const M = MUSIC[track], { ctx } = s, bus = s.gain(1, out), mix = s.gain(M.amp, bus), rev = ctx.createConvolver(), wet = s.gain(M.wet, mix), soft = ctx.createBiquadFilter(), loops = [], beats = M.beats ?? 4, beat = 60 / M.bpm, scale = M.scale ?? HELL, keys = M.keys ?? [-3, -1, 0, 2];
  rev.buffer = s.hall; rev.connect(wet); soft.type = "lowpass"; soft.frequency.value = M.cut; soft.connect(mix); soft.connect(rev);
  // Dauergeraeusch: gefiltertes Rauschen, das langsam an- und abschwillt
  const bed = (lo, hi, v, swell, rate) => { const r = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = s.gain(v, mix), lfo = ctx.createOscillator(); r.buffer = s.noise; r.loop = true; hp.type = "highpass"; hp.frequency.value = lo; lp.type = "lowpass"; lp.frequency.value = hi; r.connect(hp); hp.connect(lp); lp.connect(g); lfo.frequency.value = rate; lfo.connect(s.gain(swell, g.gain)); r.start(); lfo.start(); loops.push(r, lfo); };
  if (M.air === "regen") bed(500, 3800, 0.055, 0.018, 0.07); if (M.air === "meer") { bed(120, 900, 0.09, 0.075, 0.11); bed(900, 4200, 0.022, 0.021, 0.11); } if (M.air === "feuer") bed(60, 420, 0.07, 0.025, 0.23); if (M.air === "platte") bed(1500, 6000, 0.004, 0.001, 0.3);
  let bar = 0, turn = pick(M.turns), key = pick(keys), tune = [];
  const motif = () => { let d = Math.floor(rnd(2, 6)); return pick(M.motifs).map((b) => { const x = [b, d]; d = Math.max(0, Math.min(scale.length - 1, d + pick([-2, -1, -1, 1, 1, 2]))); return x; }); };
  function next(t) {
    if (bar % 4 === 0) { turn = pick(M.turns.filter((x) => x !== turn)); if (bar && bar % 32 === 0) key = pick(keys); }
    if (bar % 8 === 0) { const a = motif(), b = motif(); tune = [a, b, a, [[0, Math.floor(rnd(1, 6))]]]; }
    const [root, ...ch] = CHORDS[turn[bar % 4]], at = (b) => t + b * beat + rnd(0, 0.012), maybe = (p) => Math.random() < p;
    function note(w, m, b, v, len) {
      const f = m + key, T = at(b); v *= rnd(0.85, 1.1);
      if (w === "guitar" || w === "harp" || w === "harpsi") s.pluck(soft, Math.round(f), T, v, Math.min(len, 2.35), { guitar: 0.25, harp: 0.4, harpsi: 1 }[w]);
      else if (w === "reed" || w === "air") { const n = w === "air" ? "pad" : w; s.tone(soft, n, hz(f - 0.06), T, v, len, 0.05); s.tone(soft, n, hz(f + 0.06), T, v, len, 0.05); }
      else if (w === "flute") { s.tone(soft, "pad", hz(f), T, v, len, 0.06); s.hiss(soft, T, v * 0.12, 0.12, "bandpass", hz(f) * 2, 3); }
      else s.tone(soft, w, hz(f), T, v, len, w === "pad" ? beat * 1.4 : 0.006);
    }
    M.bar({ ch, root, after: CHORDS[turn[(bar + 1) % 4]][0], even: bar % 2 === 0, note, maybe, kick: (b, v) => s.tone(mix, "", 95, at(b), v, 0.16, 0.002, 48), snare: (b, v) => { s.hiss(mix, at(b), v, 0.12, "bandpass", 1700); s.tone(mix, "", 190, at(b), v * 0.6, 0.07, 0.002); },
      brush: (b, v) => s.hiss(mix, at(b), v, 0.13, "bandpass", 2300), hat: (b, v, len = 0.045) => s.hiss(mix, at(b), v, len, "highpass", 7500), tick: (b, v) => s.tone(mix, "", 1650, at(b), v, 0.03, 0.001) });
    if (bar > 1 && bar % 16 < 13) for (const [b, d] of tune[bar % 4]) { // ab und zu Pause fuer die Melodie
      let m = scale[d]; const inside = (x) => ch.some((c) => (c - x) % 12 === 0); if (b % 2 === 0 || (!inside(m) && (inside(m - 1) || inside(m + 1)))) { m = [0, -1, 1, -2, 2].map((o) => m + o).find(inside) ?? m; }
      note(M.lead[0], m + (M.up ?? 0), b, M.lead[1], M.lead[2]);
    }
    const span = beats * beat;
    if (M.air === "regen") for (let i = 0; i < 5; i++) s.hiss(mix, t + rnd(0, span), rnd(0.01, 0.045), 0.012, "bandpass", rnd(1500, 5000), 5);
    if (M.air === "feuer") for (let i = 0; i < 9; i++) s.hiss(mix, t + rnd(0, span), rnd(0.01, 0.09), rnd(0.004, 0.02), "bandpass", rnd(900, 4500), 2);
    if (M.air === "platte") for (let i = 0; i < 12; i++) s.hiss(mix, t + rnd(0, span), rnd(0.004, 0.025), 0.004, "bandpass", rnd(2000, 6000), 2);
    bar++; return span;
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
function plan() { if (!signedIn()) return stopBand(); if (ton.tracks.length > 1 && s.ctx.currentTime > band.until) return skip(); if (nextBar < s.ctx.currentTime) nextBar = s.ctx.currentTime + 0.1; while (nextBar < s.ctx.currentTime + 1.5) nextBar += band.next(nextBar); }
// Das naechste ausgewaehlte Stueck in der Reihenfolge der Liste
function after(was) { const all = Object.keys(TRACKS), i = all.indexOf(was); return [...all.slice(i + 1), ...all.slice(0, i + 1)].find((t) => ton.tracks.includes(t)); }
export const skip = () => { if (s && band) sync(after(band.now)); };
const tell = () => dispatchEvent(new Event("pam-lied"));
// Bringt die Musik auf den Stand der Einstellungen. now = dieses Stueck sofort spielen
function sync(now) {
  if (!s) return; const on = ton.music && signedIn() && ton.tracks.length; if (on && !now && band && !ton.tracks.includes(band.now)) now = after(band.now);
  if (band && (!on || (now && now !== band.now))) { stopBand(); tell(); }
  if (on && !band) { now ??= pick(ton.tracks); const p = player(s, mu, now), t = s.ctx.currentTime; band = { ...p, now, until: t + 180 }; p.bus.gain.setValueAtTime(0, t); p.bus.gain.linearRampToValueAtTime(1, t + 2.5); nextBar = t + 0.15; plan(); timer = setInterval(plan, 400); tell(); }
}
// Browser erlauben Ton erst nach dem ersten Tippen
function wake() {
  if (document.hidden || (!ton.music && !ton.sound) || (!s && !setup())) return;
  if (s.ctx.state !== "running") s.ctx.resume().then(() => sync(), () => {}); else if (!band) sync();
}
for (const e of ["pointerdown", "pointerup", "keydown"]) addEventListener(e, wake, true);
document.addEventListener("visibilitychange", () => { if (s) document.hidden ? s.ctx.suspend() : wake(); });
export function setTon(x, now) {
  Object.assign(ton, x); if (!ton.tracks.length) { if (x.music) ton.tracks = BASE.tracks; else ton.music = false; } localStorage.setItem(KEY, JSON.stringify(ton)); wake(); if (!s) return;
  fx.gain.setTargetAtTime(loud(ton.svol), s.ctx.currentTime, 0.03); mu.gain.setTargetAtTime(BAND * loud(ton.mvol), s.ctx.currentTime, 0.05); sync(now);
}
export function play(name) {
  if (!ton.sound) return; heard.n++; heard.last = name; if (s?.ctx.state !== "running") return;
  const t = Math.max(s.ctx.currentTime + 0.005, nextFx); nextFx = t + 0.12; EFFECTS[name](s, fx, t); // zwei Zuege direkt nacheinander bleiben unterscheidbar
}
export const playing = () => ({ state: s?.ctx.state ?? "aus", now: band?.now ?? null });
