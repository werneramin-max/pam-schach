import { Chess } from "./vendor/chess.js";
import { createBoard, NAMES } from "./board.js";
import { analyse } from "./engine.js";
import { judge, chance, whyGood } from "./coach.js";
import { fmt } from "./notation.js";
import { offlinePanel } from "./offline.js";
import { rushView } from "./rush.js";
import { talkPanel } from "./talk.js";
import { planView, loadPlans, QUESTIONS } from "./plans.js";
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
export const THEMES = {
  frei: ["Ungedeckte Figur", "Eine Figur des Gegners steht ohne Schutz da. Finde sie und schlag sie.", "p"],
  matt1: ["Matt in 1", "Ein Zug, und der König ist gefangen.", "k"],
  gabel: ["Gabel", "Eine Figur greift zwei auf einmal an. Der Gegner kann nur eine retten.", "n"],
  spiess: ["Spieß", "Du greifst eine wertvolle Figur an. Wenn sie ausweicht, schlägst du die dahinter.", "b"],
  fessel: ["Fesselung", "Eine Figur kann nicht weg, weil dahinter etwas Wertvolleres steht. Nutz das aus.", "b"],
  abzug: ["Abzug", "Du ziehst eine Figur weg, und dahinter greift eine andere an.", "r"],
  matt2: ["Matt in 2", "Erst ein Schach oder eine Drohung, dann matt.", "q"],
  kombi: ["Kombination", "Hier musst du ein oder mehrere Züge vorausdenken und gewinnst Material.", "r"],
  matt3: ["Matt in 3 oder mehr", "Für Tüftler: Der König wird Schritt für Schritt eingekreist.", "k"],
};
export const ENDGAMES = [
  { id: "e-treppe", name: "Matt mit zwei Türmen", fen: "8/8/8/3k4/8/8/8/R2K3R w - - 0 1", goal: "win", text: "Die Treppe: Ein Turm sperrt eine Reihe ab, der andere gibt auf der nächsten Schach. So treibst du den König an den Rand." },
  { id: "e-dame", name: "Matt mit der Dame", fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", goal: "win", text: "Mach das Gefängnis des Königs mit der Dame immer kleiner. Dann hol deinen König dazu. Vorsicht vor Patt: Der Gegner braucht immer einen erlaubten Zug, solange er nicht matt ist." },
  { id: "e-turm", name: "Matt mit einem Turm", fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", goal: "win", text: "Der Turm sperrt eine Linie ab, dein König hilft mit. Stehen sich die Könige direkt gegenüber, treibt ein Turmschach den Gegner zurück." },
  { id: "e-bauer", name: "Bauer und König", fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1", goal: "win", text: "Der König geht vor, der Bauer folgt. Dein König muss dem Bauern den Weg frei machen, dann wird er zur Dame." },
  { id: "e-quadrat", name: "Bauernrennen", fen: "8/8/8/8/P4k2/8/8/K7 w - - 0 1", goal: "win", text: "Denk dir ein Quadrat vom Bauern bis zur letzten Reihe. Kommt der gegnerische König nicht hinein, holt er den Bauern nicht mehr ein." },
  { id: "e-opposition", name: "Remis halten: Opposition", fen: "4k3/8/8/4K3/4P3/8/8/8 b - - 0 1", goal: "draw", text: "Du hast nur den König und willst remis. Stell ihn dem anderen König direkt gegenüber, mit genau einem Feld dazwischen, wenn der Gegner am Zug ist. Das heißt Opposition." },
  { id: "e-bruecke", name: "Turmendspiel: die Brücke", fen: "1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1", goal: "win", text: "Dein König steht vor dem eigenen Bauern. Dräng den gegnerischen König mit einem Schach ab. Dann stellt sich dein Turm auf die vierte Reihe und schützt deinen König später vor Schachs." },
  { id: "e-philidor", name: "Turmendspiel: Remis halten", fen: "4k3/R7/1r6/3KP3/8/8/8/8 b - - 0 1", goal: "draw", text: "Halte deinen Turm auf der sechsten Reihe, dann kommt der König nicht vor. Erst wenn der Bauer dorthin zieht, gehst du mit dem Turm ganz nach hinten und gibst Schach." },
];
const OWN = ["Aus deinen Fehlern", "Diese Stellung kam in einer deiner Partien vor. Damals ging es schief. Was ist besser?", "n"];
const about = (t) => t.own ? OWN : THEMES[t.theme];
const own = async (rpc) => (await rpc("own_list")).map((x) => ({ id: x.id, fen: x.fen, moves: [x.best], theme: "eigene", own: true, played: x.played, foe: x.foe }));
// Aufgabe des Tages: aus dem Datum berechnet, deshalb bei allen dieselbe
const daily = (all, day) => { const a = all.filter((t) => t.r >= 700 && t.r <= 1300).sort((x, y) => (x.id < y.id ? -1 : 1)); let h = 7; for (const c of day) h = (h * 131 + c.charCodeAt(0)) % 1000003; return a[h % a.length]; };
const friendsHtml = (d) => d.friends.map((f) => `<div class="small"><b>${esc(f.name)}</b> <span class="${f.ok ? "win" : "muted"}">${f.ok === null ? "noch nicht gespielt" : f.ok ? "ohne Hilfe gelöst" : "mit Hilfe gelöst"}</span></div>`).join("");
// Schwierigkeit auf diesem Geraet: ohne Hilfe geloest wird es etwas schwerer, mit Hilfe etwas leichter
const level = () => Math.max(600, Math.min(1750, +localStorage.getItem("pam-aufgaben") || 800));
let cache, saving = Promise.resolve(); // Uebersicht wartet, bis das letzte Ergebnis gespeichert ist
const save = (rpc, line, ok) => (saving = rpc("learn_result", { p_line: line, p_ok: ok }));
const status = async (rpc) => { await saving.catch(() => {}); return rpc("learn_status"); };
const load = async () => { if (!cache) { const r = await fetch("tasks.json"); if (!r.ok) throw new Error("Die Aufgaben konnten nicht geladen werden."); cache = await r.json(); } return cache; };
const page = (title, sub) => `<div class="game"><div><div class="player" id="top"><div class="name">Gegner</div></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"><div class="name">Du</div></div></div><aside class="panel"><h2>${title}</h2><p class="small muted">${sub}</p><div class="talk" id="talk" aria-live="polite"></div><div class="btns" id="acts"></div><div id="ask"></div></aside></div>`;

export async function tasksView(ctx) {
  const { view, rpc, piece } = ctx, [all, st, day, mine, plans] = await Promise.all([load(), status(rpc), rpc("daily_status"), own(rpc), loadPlans().catch(() => [])]);
  const due = mine.filter((t) => !(st[t.id]?.box > 0) || st[t.id].due).length, ok = (id) => st[id]?.box > 0, failed = all.filter((t) => st[t.id]?.box === 0).length, solved = all.filter((t) => ok(t.id)).length;
  view.innerHTML = `<h1>Aufgaben</h1><section class="panel day"><div class="row" style="padding:0;border:0"><div class="grow"><h2>Aufgabe des Tages</h2><p class="small muted" style="margin:0">${day.mine === null ? "Alle bekommen heute dieselbe." : day.mine ? "Heute ohne Hilfe gelöst. Stark!" : "Heute mit Hilfe gelöst."}${day.streak.now > 1 ? ` Du bist ${day.streak.now} Tage in Folge dabei.` : ""}</p>${friendsHtml(day)}</div><button class="${day.mine === null ? "main" : ""}" data-to="#/aufgaben/tag">${day.mine === null ? "Lösen" : "Noch einmal ansehen"}</button></div></section>
    <section class="panel"><div class="row" style="padding:0;border:0"><div class="grow"><h2>Pläne finden</h2><p class="small muted" style="margin:0">Was spielst du, wenn es nichts zu schlagen gibt? Ruhige Stellungen aus dem Mittelspiel, mit Erklärung. ${plans.filter((t) => ok(t.id)).length} von ${plans.length} geschafft.</p></div><button class="main" data-to="#/aufgaben/plan">Üben</button></div><details style="margin-top:.8rem"><summary>Mir fällt kein Zug ein. Was nun?</summary>${QUESTIONS}</details></section>
    <section class="panel"><div class="row" style="padding-top:0"><div class="grow"><b>Trainingsbrett</b><div class="small muted">Beide Seiten ziehen, Eröffnungen ausprobieren, Stellungen aufbauen.</div></div><button data-to="#/training">Öffnen</button></div><div class="row"><div class="grow"><b>Rätsel auf Zeit</b><div class="small muted">Drei Minuten, so viele wie möglich. Mit Bestenliste.</div></div><button data-to="#/aufgaben/zeit">Spielen</button></div>
    <div class="row"><div class="grow"><b>Aus deinen Fehlern</b><div class="small muted">${!mine.length ? "Analysiere eine beendete Partie. Deine Fehler daraus werden hier zu Aufgaben." : due ? `${due} ${due === 1 ? "Stellung wartet" : "Stellungen warten"} auf dich, aus deinen eigenen Partien.` : "Alles geübt. Bald kommt etwas zur Wiederholung."}</div></div>${mine.length ? '<button data-to="#/aufgaben/eigene">Üben</button>' : ""}</div></section><section class="panel"><div class="row" style="padding:0;border:0"><div class="grow"><b>Frag Claude</b><div class="small muted">Stell jede Frage rund um Schach.</div></div><button data-to="#/coach">Fragen</button></div></section><section class="panel"><p>${solved} von ${all.length} Aufgaben hast du ohne Hilfe gelöst.</p><div class="btns"><button class="main" data-to="#/aufgaben/mix">Gemischte Aufgaben</button>${failed ? `<button data-to="#/aufgaben/fehler">${failed} noch einmal versuchen</button>` : ""}</div></section>
    <section class="panel" id="unterwegs"></section><section class="panel"><h2>Taktik</h2>${Object.entries(THEMES).map(([k, [name, text, p]]) => { const a = all.filter((t) => t.theme === k); return a.length ? `<div class="row"><div class="face" style="--h:330" aria-hidden="true">${piece(p, "w")}</div><div class="grow"><b>${name}</b> <span class="muted">${a.filter((t) => ok(t.id)).length} von ${a.length}</span><div class="small muted">${text}</div></div><button data-to="#/aufgaben/${k}" aria-label="${name} üben">Üben</button></div>` : ""; }).join("")}</section>
    <section class="panel"><h2>Endspiele</h2><p class="small muted">Du spielst die Stellung gegen den Computer zu Ende. Ein Tipp oder ein zurückgenommener Zug zählt als Hilfe.</p>${ENDGAMES.map((e) => `<div class="row"><div class="grow"><b>${e.name}</b>${ok(e.id) ? ' <span class="win">geschafft</span>' : st[e.id] ? ' <span class="win">geschafft</span> <span class="small muted">mit Hilfe</span>' : ""}<div class="small muted">Ziel: ${e.goal === "win" ? "gewinnen" : "remis halten"}</div></div><button data-to="#/aufgaben/${e.id}" aria-label="${e.name} spielen">Spielen</button></div>`).join("")}</section>`;
  offlinePanel(view.querySelector("#unterwegs"));
  view.onclick = (e) => { const t = e.target.closest("[data-to]")?.dataset.to; if (t) location.hash = t; };
  return () => { view.onclick = null; };
}

export async function taskView(ctx, theme) {
  const { view, rpc, toast } = ctx; if (theme === "zeit") { const all = await load(); return ctx.here() ? rushView(ctx, all) : () => {}; }
  if (theme === "plan") { const st = await status(rpc); return ctx.here() ? planView(ctx, st, (id, ok) => save(rpc, id, ok)) : () => {}; }
  const mineOnly = theme === "eigene", one = theme === "tag"; if (!mineOnly && !one && !["mix", "fehler"].includes(theme) && !Object.hasOwn(THEMES, theme)) { location.hash = "#/aufgaben"; return () => {}; }
  let [all, st, day] = await Promise.all([mineOnly ? own(rpc) : load(), status(rpc), one ? rpc("daily_status") : null]); if (!ctx.here()) return () => {}; const today = one ? daily(all, day.day) : null, names = { mix: "Gemischte Aufgaben", fehler: "Noch einmal versuchen", eigene: OWN[0], tag: "Aufgabe des Tages" };
  const pool = () => { if (one) return [today]; if (mineOnly) { const a = all.filter((t) => !(st[t.id]?.box > 0) || st[t.id].due); return a.length ? a : all; } const a = all.filter((t) => theme === "fehler" ? st[t.id]?.box === 0 : (theme === "mix" || t.theme === theme) && !(st[t.id]?.box > 0)); return a.length || theme === "fehler" ? a : all.filter((t) => theme === "mix" || t.theme === theme); };
  let t, c, at, helped, tries, state, note, hint, arrows, timer, alive = true, last = "";
  view.innerHTML = page(names[theme] ?? THEMES[theme][0], "Finde den besten Zug.");
  const board = createBoard($(".board", view), mine), me = () => t.fen.split(" ")[1];
  let shown = {};
  function draw() {
    board.set({ fen: c.fen(), ...shown, white: me() === "w", me: me(), movable: state === "play", hint, arrows });
    $("#talk").innerHTML = note;
    $("#acts").innerHTML = state === "done" ? `${one ? "" : '<button class="main" data-act="next">Nächste Aufgabe</button>'}<button data-act="list">Zur Übersicht</button>` : `<button data-act="tip">Tipp</button><button data-act="solve">Lösung zeigen</button><button data-act="list">Zur Übersicht</button>`;
  }
  const ask = () => `<b>Du spielst ${me() === "w" ? "Weiß" : "Schwarz"} und bist am Zug.</b>${t.own ? `<br>In deiner Partie gegen ${esc(t.foe)} hast du hier ${esc(fmt(t.played))} gespielt. Finde etwas Besseres.` : names[theme] ? "" : `<br>${THEMES[t.theme][1]}`}`;
  function next() {
    const a = pool().filter((x) => x.id !== last); const p = a.length ? a : pool(); if (!p.length) { location.hash = "#/aufgaben"; return; }
    const lv = level(), src = p[0].r && theme !== "fehler" ? p.sort((x, y) => Math.abs(x.r - lv) - Math.abs(y.r - lv)).slice(0, 40) : p; t = src[Math.floor(Math.random() * src.length)];
    last = t.id; c = new Chess(t.fen); at = 0; helped = false; tries = 0; state = "play"; hint = arrows = null; shown = t.from ? { from: t.from.slice(0, 2), to: t.from.slice(2, 4) } : {}; note = ask(); draw();
  }
  function push(m) { const x = c.move(uci(m)); shown = { from: x.from, to: x.to }; hint = arrows = null; at++; return x; }
  async function done(text) {
    state = "done"; const good = !helped; if (!one && !t.own && theme !== "fehler") localStorage.setItem("pam-aufgaben", level() + (good ? 25 : -25)); note = `<p class="result">${good ? "Richtig gelöst!" : "Geschafft, mit Hilfe."}</p>${text}<p class="small muted" style="margin:.5rem 0 0">Thema: ${about(t)[0]}</p>`; draw();
    try { if (one) { await rpc("daily_save", { p_ok: good }); day = await rpc("daily_status"); if (alive && state === "done") { note += `<div style="margin-top:.7rem">${friendsHtml(day)}</div>`; draw(); } } await save(rpc, t.id, good); st[t.id] = { box: good ? 1 : 0 }; } catch (e) { toast(e.message); }
  }
  const explain = () => { const x = new Chess(t.fen), parts = t.moves.map((m, i) => `${i % 2 ? "Gegner" : "Du"}: ${esc(fmt(x.move(uci(m)).san))}`); return `<p>${parts.join("<br>")}</p>${t.own ? "" : `<p style="margin:0">${THEMES[t.theme][1]}</p>`}`; };
  // Eigene Stellung: warum ist der Zug gut?
  const teach = async () => { const r = await analyse(t.fen, { depth: 14, movetime: 700, alive: () => alive }).catch(() => null), l = r?.lines[0]; return l?.move === t.moves[0] ? `<p>${esc(whyGood(t.fen, l))}</p>` : ""; };
  async function mine(from, to, promotion) {
    const want = t.moves[at], u = from + to + (promotion ?? ""), fen = c.fen(), x = new Chess(fen), m = x.move({ from, to, promotion });
    if (u === want || x.isCheckmate()) {
      push(u); if (at >= t.moves.length || c.isCheckmate()) { if (!t.own) return done(explain()); state = "wait"; draw(); const why = await teach(); return alive && state === "wait" ? done(explain() + why) : undefined; }
      state = "wait"; note = "<b>Richtig!</b> Und weiter …"; draw();
      timer = setTimeout(() => { const r = push(t.moves[at]); state = "play"; note = `<b>Richtig!</b> Der Gegner spielt: ${esc(fmt(r.san))}. Wie geht es weiter?`; draw(); }, 800); return;
    }
    const clean = !helped; helped = true; tries++; const id = `${t.id}${at}${tries}`; note = `<b>${esc(fmt(m.san))} ist es nicht.</b><p style="margin:.4rem 0 0" class="muted">Der Coach sieht nach, warum …</p>`; hint = null; draw();
    try {
      const still = () => alive && state === "play" && id === `${t.id}${at}${tries}`, a = await analyse(fen, { depth: 13, movetime: 600, alive: still }), b = still() && !x.isGameOver() ? await analyse(x.fen(), { depth: 13, movetime: 600, alive: still }) : null;
      if (!still()) return; const j = judge(fen, m.san, a, b ?? { lines: [] });
      if (t.own && j.loss < 6) { helped = !clean; push(u); return done(`<p>${esc(fmt(m.san))} ist genauso gut. Der Computer hätte ${esc(fmt(new Chess(t.fen).move(uci(want)).san))} gespielt.</p>`); } // mehrere gute Loesungen
      note = `<b>${esc(fmt(m.san))} ist es nicht.</b><p style="margin:.4rem 0 0">${esc(j.bad ?? "Es gibt noch etwas Stärkeres.")} Versuch es noch einmal.</p>`; draw();
    } catch (e) { toast(e.message); }
  }
  function solve() {
    helped = true; clearTimeout(timer); state = "wait"; const step = () => { if (!alive) return; const x = push(t.moves[at]); note = `<b>Lösung:</b> ${esc(fmt(x.san))}`; arrows = [{ ...shown, c: "g" }]; draw(); if (at >= t.moves.length) timer = setTimeout(() => done(explain()), 900); else timer = setTimeout(step, 1300); }; step();
  }
  $("aside", view).onclick = (e) => { const a = e.target.closest("button")?.dataset.act; 
    if (a === "next") next(); if (a === "list") location.hash = "#/aufgaben"; if (a === "solve") solve();
    if (a === "tip" && state === "play") { helped = true; const m = uci(t.moves[at]), p = c.get(m.from).type; if (hint) { hint = [m.from, m.to]; note = "<b>Tipp:</b> Zieh auf das markierte Feld."; } else { hint = [m.from]; note = `<b>Tipp:</b> Schau dir ${p === "q" ? "die markierte Dame" : `den markierten ${NAMES[p] === "Bauer" ? "Bauern" : NAMES[p]}`} an.`; } draw(); } };
  const hush = talkPanel($("#ask", view), { sb: ctx.sb, key: "aufgaben", note: "Fragst du vor der Lösung, zählt die Aufgabe als mit Hilfe gelöst.", chips: ["Worauf soll ich achten?", "Warum geht mein Zug nicht?"], onAsk: () => { if (state !== "done") helped = true; }, context: () => ({ place: "aufgabe", fen: c.fen(), me: me(), info: `Thema ${about(t)[0]}. ${state === "done" ? "Die Aufgabe ist schon gelöst." : tries ? `${tries} falsche Versuche bisher.` : ""}`, over: c.isGameOver() }) });
  next();
  return () => { alive = false; clearTimeout(timer); hush(); board.destroy(); };
}

export async function endgameView(ctx, id) {
  const { view, rpc, toast } = ctx, st = await status(rpc), g = ENDGAMES.find((e) => e.id === id), me = g.fen.split(" ")[1], win = g.goal === "win";
  let c = new Chess(g.fen), state = "play", note = "", alive = true, tries = 0, hint = null, helped = false, n = 0, turn = 0;
  view.innerHTML = page(g.name, `Ziel: ${win ? "gewinnen" : "remis halten"}. Du spielst ${me === "w" ? "Weiß" : "Schwarz"}.`);
  const board = createBoard($(".board", view), mine);
  function draw() {
    const h = c.history({ verbose: true }).at(-1);
    board.set({ fen: c.fen(), from: h?.from, to: h?.to, white: me === "w", me, movable: state === "play" && c.turn() === me, premove: state === "wait", hint });
    $("#talk").innerHTML = `${note ? `<p>${note}</p>` : ""}<p style="margin:0">${g.text}</p>`;
    $("#acts").innerHTML = `${state === "bad" ? '<button class="main" data-act="back">Zurücknehmen</button>' : state === "play" ? '<button data-act="tip">Tipp</button>' : ""}<button data-act="again">Von vorn</button><button data-act="list">Zur Übersicht</button>`;
  }
  async function done(text) { state = "done"; note = `<span class="result">Geschafft!</span> ${text}${helped ? " Diesmal mit Hilfe. Schaffst du es auch ganz allein?" : " Und das ganz ohne Hilfe."}`; draw(); if (helped && st[id]?.box > 0) return; // einmal allein geschafft bleibt geschafft
    try { await save(rpc, id, !helped); if (!helped) st[id] = { box: 1 }; } catch (e) { toast(e.message); } }
  function ended() {
    if (!c.isGameOver()) return false;
    const mate = c.isCheckmate(), won = mate && c.turn() !== me;
    if (win ? won : !mate || won) { done(win ? "Schachmatt!" : "Das ist remis."); return true; }
    state = "bad"; note = mate ? "<b>Das ist leider matt.</b>" : c.isStalemate() ? "<b>Patt!</b> Der Gegner hat keinen erlaubten Zug, steht aber nicht im Schach. Das ist nur remis." : "<b>Das ist nur remis.</b>"; draw(); return true;
  }
  async function mine(from, to, promotion) {
    c.move({ from, to, promotion }); hint = null; note = ""; n++; state = "wait"; const my = ++turn, ok = () => alive && my === turn; draw(); if (ended()) return;
    try {
      const r = await analyse(c.fen(), { depth: 16, movetime: 700, alive: ok }); if (!ok() || !r) return;
      const mineNow = 100 - chance(r.lines[0]);
      if (win ? mineNow < 75 : mineNow < 25) { state = "bad"; const x = new Chess(c.fen()); note = `<b>Vorsicht, damit ist ${win ? "der Gewinn" : "das Remis"} weg.</b> Der Gegner spielt ${esc(fmt(x.move(uci(r.best)).san))}. Nimm den Zug zurück und versuch es anders.`; draw(); return; }
      await new Promise((f) => setTimeout(f, 350)); if (!ok()) return;
      c.move(uci(r.best)); state = "play"; if (ended()) return;
      if (!win && n >= 15) return done("Du hast 15 Züge lang gehalten, das ist remis.");
      draw();
    } catch (e) { toast(e.message); }
  }
  $("aside", view).onclick = async (e) => { const a = e.target.closest("button")?.dataset.act;
    if (a === "list") location.hash = "#/aufgaben";
    if (a === "again") { turn++; c = new Chess(g.fen); state = "play"; note = ""; hint = null; helped = false; n = 0; draw(); }
    if (a === "back") { turn++; helped = true; do c.undo(); while (c.turn() !== me); state = "play"; note = ""; n--; draw(); }
    if (a === "tip" && state === "play") { helped = true; const my = turn, fen = c.fen(), r = await analyse(fen, { depth: 18, movetime: 900, alive: () => alive && my === turn }).catch((x) => toast(x.message)); if (!r || my !== turn || !alive) return; const l = r.lines[0], x = new Chess(fen); hint = [l.move.slice(0, 2), l.move.slice(2, 4)]; note = `<b>Tipp:</b> ${esc(fmt(x.move(uci(l.move)).san))}. ${l.mate ? "" : esc(whyGood(fen, l))}`; draw(); } };
  const hush = talkPanel($("#ask", view), { sb: ctx.sb, key: id, note: "Eine Frage mitten im Endspiel zählt als Hilfe.", chips: ["Wie gehe ich hier vor?", "Was ist mein nächstes Ziel?"], onAsk: () => { if (state !== "done") helped = true; }, context: () => ({ place: "endspiel", fen: c.fen(), me, info: `${g.name}. Ziel: ${win ? "gewinnen" : "remis halten"}. ${g.text}`, over: c.isGameOver() }) });
  draw(); return () => { alive = false; hush(); board.destroy(); };
}
