import { Chess } from "./vendor/chess.js";
import { createBoard } from "./board.js";
import { analyse } from "./engine.js";
import { judge, chance, gain } from "./coach.js";
import { IDEAS, reasons, observe } from "./plan.js";
import { fmt } from "./notation.js";
// Plaene fuer ruhige Stellungen: der Knopf "Plan" neben dem Brett und die Uebung "Pläne finden".
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const say = (fen, m) => esc(fmt(new Chess(fen).move(uci(m)).san)), name = (k) => IDEAS[k][0], rule = (k) => IDEAS[k][1], arrow = (m, c) => ({ from: m.slice(0, 2), to: m.slice(2, 4), c });
const MAN = { p: "deinen Bauern", n: "deinen Springer", b: "deinen Läufer", r: "deinen Turm", q: "deine Dame" };
export const QUESTIONS = `<ol class="ask4"><li><b>Droht mir etwas?</b> Schau, was der letzte Zug des Gegners wollte.</li><li><b>Kann ich etwas gewinnen?</b> Prüf jedes Schach und jedes Schlagen.</li><li><b>Welche meiner Figuren tut am wenigsten?</b> Gib ihr ein besseres Feld.</li><li><b>Wo kann ich Druck machen?</b> Offene Linie, schwacher Bauer oder der König.</li></ol>`;

// Liefert { html, more } fuer die Seite am Zug. html nennt nur die Idee, more = { html, arrows } auch die Zuege.
export async function plan(fen, alive) {
  const c = new Chess(fen), me = c.turn(); if (c.isGameOver()) return null;
  if (c.inCheck()) return { html: "<b>Du stehst im Schach.</b> Darum musst du dich zuerst kümmern." };
  const r = await analyse(fen, { depth: 15, movetime: 1000, multipv: 4, alive }); if (!r?.lines.length || !alive()) return null;
  const top = r.lines[0], first = new Chess(fen).move(uci(top.move)), f = fen.split(" "); f[1] = me === "w" ? "b" : "w"; f[3] = "-"; const pass = f.join(" ");
  const show = (list) => ({ html: list.map((l) => { const why = reasons(fen, l.move)[0]; return `<p><b>${say(fen, l.move)}</b>${why ? `<br>${esc(why.text)}` : ""}</p>`; }).join(""), arrows: list.map((l, i) => arrow(l.move, i ? "y" : "g")).reverse() });
  if (top.mate > 0 || gain(fen, top.pv) >= 2) return { html: "<b>Hier brauchst du keinen Plan, hier geht gerade etwas direkt.</b><p>Prüf jedes Schach, jedes Schlagen und jede Drohung. Eins davon lohnt sich.</p>", more: show([top]) };
  const t = (await analyse(pass, { depth: 12, movetime: 500, alive }))?.lines[0]; if (!alive()) return null; let warn = "";
  if (t && (t.mate > 0 || gain(pass, t.pv) >= 2)) { const x = new Chess(pass).move(uci(t.move)); warn = `<p><b>Pass zuerst auf:</b> ${t.mate > 0 ? "Dein Gegner droht, dich mattzusetzen." : x.captured ? `Dein Gegner möchte ${MAN[x.captured]} auf ${x.to} schlagen.` : `Dein Gegner droht ${esc(fmt(x.san))} und gewinnt dann Material.`}</p>`; }
  const good = r.lines.filter((l, i) => chance(top) - chance(l) < 5 && r.lines.findIndex((x) => x.move === l.move) === i), ideas = [...new Set(good.map((l) => reasons(fen, l.move)[0]?.k).filter(Boolean))].slice(0, 2);
  const clear = good.filter((l) => reasons(fen, l.move).length); // ohne Grund hilft ein Zug nicht beim Verstehen
  const seen = observe(fen, me).sort((a, b) => ideas.includes(b.k) - ideas.includes(a.k)).slice(0, 3);
  const notes = seen.length ? `<p><b>Das fällt auf</b></p><ul>${seen.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>` : "";
  const aim = ideas.length ? `<p><b>${ideas.length > 1 ? "Diese Ideen passen" : "Diese Idee passt"} hier</b></p>${ideas.map((k) => `<p><b class="idea">${name(k)}.</b> ${rule(k)}</p>`).join("")}` : first.captured ? "<p><b>Hier lohnt sich ein Tausch.</b> Schau, was du schlagen kannst und wer zurückschlägt.</p>" : "<p>Einen einzelnen klaren Plan sehe ich hier nicht. Frag dich, welche deiner Figuren am wenigsten tut.</p>";
  return { html: warn + notes + aim, more: show((clear.length ? clear : good).slice(0, 3)) };
}
export const moreButton = '<button data-act="more">Züge dazu zeigen</button>';

let cache; export const loadPlans = async () => { if (!cache) { const r = await fetch("plans.json"); if (!r.ok) throw new Error("Die Stellungen konnten nicht geladen werden."); cache = await r.json(); } return cache; };
const mix = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Uebung: erst die Idee waehlen, dann einen Zug dazu spielen, am Ende die Erklaerung.
export async function planView({ view, toast, here }, st, save) {
  const all = await loadPlans(); if (!here()) return () => {}; const $ = (s) => view.querySelector(s);
  view.innerHTML = `<div class="game"><div><div class="player" id="top"><div class="name">Gegner</div></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"><div class="name">Du</div></div></div>
    <aside class="panel"><h2>Pläne finden</h2><p class="small muted" id="count"></p><div class="talk" id="talk" aria-live="polite"></div><div class="foes ideas" id="ideas" role="group" aria-label="Ideen"></div><div class="btns" id="acts"></div><details><summary>Vier Fragen vor jedem Zug</summary>${QUESTIONS}</details></aside></div>`;
  const board = createBoard($(".board"), mine), done = (t) => st[t.id]?.box > 0; let t, fen, shown, arrows, hint, state, helped, note, options, wrong, tries, replay, last = "", alive = true, turn = 0;
  const me = () => t.fen.split(" ")[1];
  function draw() {
    board.set({ fen, ...shown, white: me() === "w", me: me(), movable: state === "move", arrows, hint });
    $("#count").textContent = `${all.filter(done).length} von ${all.length} ohne Hilfe geschafft. Hier gibt es nichts zu schlagen, nur gute Aufbauzüge.`; $("#talk").innerHTML = note;
    $("#ideas").hidden = state !== "idea"; $("#ideas").innerHTML = state === "idea" ? options.map((k) => `<button data-k="${k}" ${wrong.has(k) ? "disabled" : ""}>${name(k)}</button>`).join("") : "";
    $("#acts").innerHTML = state === "done" ? '<button class="main" data-act="next">Nächste Stellung</button><button data-act="again">Von vorn</button><button data-act="train">Aufs Trainingsbrett</button><button data-act="list">Zur Übersicht</button>' : state === "wait" ? "" : '<button data-act="tip">Tipp</button><button data-act="solve">Lösung zeigen</button>' + (state === "move" || wrong.size || hint ? '<button data-act="again">Von vorn</button>' : "") + '<button data-act="list">Zur Übersicht</button>';
  }
  function next() {
    const fresh = all.filter((x) => !done(x) && x.id !== last), due = all.filter((x) => st[x.id]?.due && x.id !== last), from = fresh.length ? fresh : due.length ? due : all.filter((x) => x.id !== last); t = from[Math.floor(Math.random() * from.length)]; last = t.id;
    const ideas = new Set(t.good.flatMap((m) => reasons(t.fen, m).map((r) => r.k))), near = mix(Object.keys(t.not).filter((k) => !ideas.has(k))), rest = mix(Object.keys(IDEAS).filter((k) => !ideas.has(k) && !near.includes(k) && !["walk", "trade"].includes(k)));
    options = mix([t.idea, ...[...near, ...rest].slice(0, 3)]); helped = replay = false; start();
  }
  function again() { if (state === "done") { replay = true; helped = false; } start(); } // nach dem Ende nur noch zur Uebung
  function start() {
    turn++; fen = t.fen; shown = t.from ? { from: t.from.slice(0, 2), to: t.from.slice(2, 4) } : {}; arrows = hint = null; wrong = new Set(); tries = 0; state = "idea";
    note = `<b>Du spielst ${me() === "w" ? "Weiß" : "Schwarz"} und bist am Zug.</b><br>Es droht nichts und es gibt nichts zu gewinnen. Was ist hier dein Plan?`; draw();
  }
  function choose(k) {
    if (k === t.idea) { state = "move"; arrows = hint = null; note = `<b>Richtig: ${name(k)}.</b><p>${rule(k)}</p><b>Spiel jetzt einen Zug, der dazu passt.</b>`; return draw(); }
    helped = true; wrong.add(k); const m = t.not[k]; arrows = m ? [arrow(m, "r")] : null; note = `<b>${name(k)} passt hier nicht so gut.</b><p>${m ? `Das wäre zum Beispiel ${say(t.fen, m)}. Andere Züge sind in dieser Stellung aber besser.` : "Dafür gibt es hier gerade keinen passenden Zug."}</p>Was fällt dir sonst auf?`; draw();
  }
  async function finish(m, text) {
    const c = new Chess(t.fen), x = c.move(uci(m)), why = reasons(t.fen, m), others = t.good.filter((y) => y !== m).map((y) => [y, reasons(t.fen, y)[0]]).filter(([, r]) => r).slice(0, 2), line = new Chess(t.fen);
    fen = c.fen(); shown = { from: x.from, to: x.to }; arrows = hint = null; state = "done";
    note = `<p class="result">${text}</p><p><b>${say(t.fen, m)}</b><br>${why.length ? why.slice(0, 2).map((r) => esc(r.text)).join(" ") : "Der Computer findet den Zug gut. Einen einzelnen klaren Grund sehe ich aber nicht."}</p>${others.length ? `<p><b>Auch gut</b></p>${others.map(([y, r]) => `<p>${say(t.fen, y)}: ${esc(r.text)}</p>`).join("")}` : ""}<p class="small muted">${m === t.best ? "So könnte es weitergehen" : "Der Computer würde so spielen"}: ${t.pv.slice(0, 4).map((y) => esc(fmt(line.move(uci(y)).san))).join(", ")}.</p><p class="small"><b>Merk dir:</b> ${rule(t.idea)}</p>${replay ? '<p class="small muted">Beim Wiederholen ändert sich dein Ergebnis nicht.</p>' : ""}`; draw(); if (replay) return;
    const ok = !helped, id = t.id; try { await save(id, ok); st[id] = { box: ok ? 1 : 0 }; if (alive && t.id === id) draw(); } catch (e) { toast(e.message); }
  }
  async function mine(from, to, promotion) {
    const m = from + to + (promotion ?? ""), c = new Chess(t.fen), x = c.move({ from, to, promotion }), my = ++turn, now = () => alive && my === turn;
    if (t.good.includes(m)) return finish(m, reasons(t.fen, m).some((r) => r.k === t.idea) ? "Guter Plan, guter Zug!" : "Guter Zug, mit einer anderen Idee!");
    state = "wait"; fen = c.fen(); shown = { from, to }; arrows = hint = null; note = `<b>${esc(fmt(x.san))}</b><p class="muted">Ich sehe nach …</p>`; draw();
    try {
      const o = { depth: 14, movetime: 700, alive: now }, a = await analyse(t.fen, o), b = now() && !c.isGameOver() ? await analyse(c.fen(), o) : null; if (!now()) return;
      const j = judge(t.fen, x.san, a, b ?? { lines: [] }); if (j.loss < 5) return finish(m, "Das geht auch!");
      helped = true; tries++; fen = t.fen; shown = {}; state = "move"; note = `<b>${esc(fmt(x.san))} ist hier nicht so gut.</b><p>${esc(j.bad ?? "Der Zug verliert nichts, aber andere Züge bringen dich weiter.")}</p>Gesucht ist die Idee <b>${name(t.idea)}</b>. Versuch es noch einmal.`; draw();
    } catch (e) { if (now()) { state = "move"; fen = t.fen; shown = {}; draw(); toast(e.message); } }
  }
  function tip() {
    helped = true;
    if (state === "idea") { const o = observe(t.fen, me()), hit = o.find((x) => x.k === t.idea), list = (hit ? [hit, ...o.filter((x) => x !== hit)] : o).slice(0, 2); hint = list.filter((x) => x.square).map((x) => x.square); arrows = null; note = `<b>Schau dir das an</b>${list.length ? `<ul>${list.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : `<p>Gesucht ist diese Art von Zug: ${rule(t.idea)}</p>`}Welcher Plan passt dazu?`; }
    else if (hint?.length === 1) { hint = [t.best.slice(0, 2), t.best.slice(2, 4)]; note = "<b>Tipp:</b> Zieh auf das markierte Feld."; } else { hint = [t.best.slice(0, 2)]; arrows = null; note = "<b>Tipp:</b> Zieh mit der markierten Figur."; }
    draw();
  }
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const a = b.dataset.act; if (b.dataset.k && state === "idea") choose(b.dataset.k);
    if (a === "next") next(); if (a === "again") again(); if (a === "list") location.hash = "#/aufgaben"; if (a === "tip") tip(); if (a === "solve") { helped = true; turn++; finish(t.best, `Die Idee: ${name(t.idea)}`); }
    if (a === "train") location.hash = `#/training/link/${encodeURIComponent(t.fen)}//0`; };
  next(); return () => { alive = false; board.destroy(); };
}
