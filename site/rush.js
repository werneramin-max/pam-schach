import { Chess } from "./vendor/chess.js";
import { createBoard } from "./board.js";
// Raetsel auf Zeit: drei Minuten, drei Fehler, die Aufgaben werden langsam schwerer. Das Ergebnis meldet der Browser.
const TIME = 180000, LIVES = 3, uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const boardHtml = (rows, esc) => rows.length ? rows.map((r, i) => `<div class="row"><b>${i + 1}.</b><span class="grow">${esc(r.username)}${r.me ? " (du)" : ""}</span><b>${r.best}</b></div>`).join("") : '<p class="muted" style="margin:0">Noch hat niemand gespielt. Leg vor!</p>';
export async function rushView({ view, rpc, esc, toast }, all) {
  const $ = (s) => view.querySelector(s), pool = all.filter((t) => t.moves.length <= 5);
  let t, c, at, shown, score = 0, wrong = 0, end = 0, state = "idle", alive = true, used = new Set(), wait, flash = "", rows = null, record = "";
  view.innerHTML = `<div class="game"><div><div class="player" id="top"><div class="name" id="ask" role="status"></div><div class="clock on" id="time">3:00</div></div><div class="board" role="group" aria-label="Schachbrett"></div></div><aside class="panel"><h2>Rätsel auf Zeit</h2><div id="box"></div></aside></div>`;
  const board = createBoard($(".board"), mine), me = () => t.fen.split(" ")[1];
  function pick() {
    const goal = 550 + score * 35, near = pool.filter((x) => !used.has(x.id)).sort((a, b) => Math.abs(a.r - goal) - Math.abs(b.r - goal)).slice(0, 25);
    t = near[Math.floor(Math.random() * near.length)]; used.add(t.id); c = new Chess(t.fen); at = 0; shown = t.from ? { from: t.from.slice(0, 2), to: t.from.slice(2, 4) } : {};
  }
  function draw() {
    board.set({ fen: c.fen(), ...shown, white: me() === "w", me: me(), movable: state === "play" });
    $("#ask").innerHTML = state === "idle" ? "Bereit?" : state === "done" ? "Vorbei" : `${me() === "w" ? "Weiß" : "Schwarz"} zieht${flash}`;
    const html = state === "idle" ? `<p>Drei Minuten Zeit. Löse so viele Aufgaben, wie du kannst. Sie werden langsam schwerer, und nach drei Fehlern ist Schluss.</p><button class="main go" data-act="start">Los geht's</button>`
      : state === "done" ? `<p class="result">${score} ${score === 1 ? "Aufgabe" : "Aufgaben"} gelöst</p>${record}<div class="btns"><button class="main" data-act="start">Noch einmal</button><button data-act="list">Zur Übersicht</button></div>` : `<div class="tally"><div><b>${score}</b>gelöst</div><div><b>${wrong} von ${LIVES}</b>Fehler</div></div><button data-act="stop">Aufhören</button>`;
    const box = `${html}${state === "play" || state === "wait" ? "" : `<h2 style="margin-top:1.4rem">Bestenliste</h2>${rows ? boardHtml(rows, esc) : '<p class="muted">Wird geladen …</p>'}`}`; if ($("#box").dataset.k !== box) { $("#box").innerHTML = box; $("#box").dataset.k = box; }
  }
  const load = () => rpc("rush_board").then((r) => { rows = r; if (alive) draw(); }).catch(() => {});
  function start() { score = wrong = 0; used = new Set(); record = flash = ""; pick(); end = Date.now() + TIME; state = "play"; draw(); tick(); }
  async function finish() {
    if (state === "done" || state === "idle") return; clearTimeout(wait); state = "done"; record = '<p class="muted">Wird gespeichert …</p>'; draw();
    try { const r = await rpc("rush_save", { p_score: score }); record = `<p>${r.record ? "Das ist dein neuer Rekord!" : `Dein Rekord: ${r.best}`}</p>`; await load(); } catch (e) { record = `<p class="loss">${esc(e.message)}</p>`; toast(e.message); }
    if (alive) draw();
  }
  function tick() {
    if (state !== "play" && state !== "wait") return; const ms = Math.max(0, end - Date.now()), s = Math.ceil(ms / 1000);
    $("#time").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; $("#time").classList.toggle("low", ms < 20000); if (!ms) finish();
  }
  const next = (ms) => { state = "wait"; draw(); wait = setTimeout(() => { flash = ""; pick(); state = "play"; draw(); }, ms); };
  function mine(from, to, promotion) {
    if (Date.now() >= end) return finish();
    const u = from + to + (promotion ?? ""), good = u === t.moves[at], m = c.move({ from, to, promotion }); shown = { from: m.from, to: m.to }; at++;
    if (!good && !c.isCheckmate()) { wrong++; flash = ' <span class="loss">Falsch</span>'; if (wrong >= LIVES) { draw(); return finish(); } return next(700); }
    if (at >= t.moves.length || c.isCheckmate()) { score++; flash = ' <span class="win">Richtig</span>'; return next(250); }
    state = "wait"; draw(); wait = setTimeout(() => { const r = c.move(uci(t.moves[at++])); shown = { from: r.from, to: r.to }; state = "play"; draw(); }, 300);
  }
  $("aside").onclick = (e) => { const a = e.target.closest("button")?.dataset.act; if (a === "start") start(); if (a === "stop") finish(); if (a === "list") location.hash = "#/aufgaben"; };
  t = { fen: new Chess().fen() }; c = new Chess(); shown = {}; draw(); load(); const timer = setInterval(tick, 200);
  return () => { alive = false; clearInterval(timer); clearTimeout(wait); board.destroy(); };
}
