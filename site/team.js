import { createBoard } from "./board.js";
import { Chess } from "./vendor/chess.js";
import { BOTS, botMove } from "./bots.js";
import { after, takenHtml, leadBar } from "./lead.js";
import { showAnalysis } from "./analysis.js";
import { sayHtml, saying, sayClick } from "./say.js";
import { crown } from "./crown.js";
// Zu zweit gegen einen Bot: a und b ziehen abwechselnd fuer dieselbe Farbe. Die Partie liegt auf dem Server, ohne Elo.
// Den Zug des Bots rechnet der Browser, der gerade gezogen hat. Meldet er sich nicht, springt nach acht Sekunden der andere ein.
export const teamTurn = (t) => (t.moves.length % 2 === 0) !== (t.color === "w") ? "bot" : (t.moves.length >> 1) % 2 ? "b" : "a";
const early = (t) => ((t.moves.length + (t.color === "w" ? 1 : 0) >> 1) + (t.me === "a" ? 1 : 0)) >> 1 < 2; // selbst noch keine zwei Zuege: Abbruch statt Aufgabe
export async function teamView(ctx, id) {
  const { view, rpc, sb, toast, run, esc, REASONS, CONTROLS, drawMoves, replay, goTo } = ctx, $ = (s) => view.querySelector(s), get = () => rpc("team_get", { p_id: id });
  let t = await get(), positions = [], shown = 0, flipped = false, alive = true, busy = false, pending = false, thinking = false, offset = 0, over = null;
  if (!ctx.here()) return () => {};
  if (!t) { view.innerHTML = '<div class="panel auth"><h1>Partie nicht verfügbar</h1><p>Diese Team-Partie gibt es nicht mehr.</p><a href="#/">Zur Startseite</a></div>'; return () => {}; }
  const bot = BOTS[t.level - 1], mate = t.me === "a" ? t.b : t.a, foe = t.color === "w" ? "b" : "w";
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2>Zu zweit gegen ${bot.name}</h2><p class="small muted">Du und ${esc(mate)} zieht abwechselnd. Ohne Elo.</p><div id="status" aria-live="polite"></div><div class="moves"></div>${CONTROLS}${sayHtml}<div class="btns" id="acts"></div><div id="analysis"></div></aside></div>`;
  const board = createBoard($(".board"), mine), lead = leadBar($(".lead"), () => alive);
  const king = crown({ view, rpc, toast, esc, alive: () => alive, redraw: () => draw(), get: () => positions[shown] && { fen: positions[shown].fen, me: t.color, on: t.score === null && !over && !pending && shown === positions.length - 1 && teamTurn(t) !== "bot" } });
  function draw() {
    const white = (t.color === "w") !== flipped, end = t.score !== null, who = teamTurn(t), live = shown === positions.length - 1;
    board.set(over ? { ...over, white, me: t.color } : { ...positions[shown], white, me: t.color, arrows: king.arrows(), movable: !end && !pending && live && who === t.me, premove: false });
    const row = (c) => `<div class="name">${c === foe ? `${bot.name} <span class="muted">etwa ${bot.elo}</span>` : `Du und ${esc(mate)}${saying(t.says, true)}${saying(t.says, false)}`}${takenHtml(over ?? positions[shown], c)}</div>`;
    $("#top").innerHTML = row(white ? "b" : "w"); $("#bottom").innerHTML = row(white ? "w" : "b");
    lead((over ?? positions[shown]).fen, { [t.color]: "Ihr", [foe]: bot.name }, end);
    $("#status").innerHTML = end ? `<p class="result">${t.score === 1 ? "Ihr habt gewonnen" : t.score ? "Remis" : "Ihr habt verloren"}: ${REASONS[t.reason] ?? ""}</p>` : `<p>${who === t.me ? "<b>Du bist am Zug.</b>" : who === "bot" ? `${bot.name} überlegt …` : `<b>${esc(mate)}</b> ist am Zug.`}</p>`;
    const acts = end ? `${t.moves.length > 1 ? '<button class="main" data-act="analyse">Partie analysieren</button>' : ""}<button data-act="home">Zur Startseite</button>` : `<button data-act="quit">${early(t) ? "Abbrechen" : "Aufgeben"}</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(t.moves, shown); king.update();
  }
  function accept(n) {
    const live = !positions.length || shown >= positions.length - 1 || pending, same = positions.length === n.moves.length + 1 && String(t.moves) === String(n.moves);
    offset = Date.parse(n.now) - Date.now(); t = n; if (!same) positions = replay(t.moves); if (live) shown = t.moves.length; draw(); think();
  }
  async function refresh() {
    if (busy || pending) return; busy = true;
    try { const n = await get(); if (alive && !pending) { if (!n) { toast("Die Partie wurde abgebrochen."); location.hash = "#/"; } else if (n.moves.length >= t.moves.length) accept(n); } } catch { /* naechster Versuch gleich */ }
    busy = false;
  }
  async function submit(ply, { from, to, promotion }) {
    const { data, error } = await sb.functions.invoke("move", { body: { team: id, ply, from, to, promotion } });
    if (error) throw new Error("Der Zug kam nicht an. Bitte noch einmal ziehen."); if (data.error) throw new Error(data.error);
  }
  async function mine(from, to, promotion) {
    const ply = t.moves.length, c = new Chess(positions[ply].fen); let m; try { m = c.move({ from, to, promotion }); } catch { return; }
    pending = true; positions.push(after(positions[ply], m, c.fen())); shown = ply + 1; t = { ...t, moves: [...t.moves, m.san] }; draw();
    try { await submit(ply, { from, to, promotion }); pending = false; think(); }
    catch (e) { toast(e.message); t = { ...t, moves: t.moves.slice(0, ply) }; positions.length = ply + 1; shown = ply; pending = false; if (alive) draw(); }
    if (alive) refresh();
  }
  async function think() {
    if (thinking || pending || t.score !== null || teamTurn(t) !== "bot" || new Chess(positions.at(-1).fen).isGameOver()) return;
    const ply = t.moves.length, last = ply && ((ply - 1) >> 1) % 2 ? "b" : "a", still = () => alive && t.moves.length === ply && t.score === null; // wer hat gerade gezogen?
    if (last !== t.me && Date.now() + offset - Date.parse(t.at) < 8000) return;
    thinking = true;
    try { const at = Date.now(), m = await botMove(t.level, positions.at(-1).fen, still); await new Promise((r) => setTimeout(r, Math.max(0, 700 - (Date.now() - at)))); if (m && still()) await submit(ply, { from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); } catch { /* der andere war schneller, oder gleich noch einmal */ }
    thinking = false; if (alive) refresh();
  }
  const go = (n) => { over = null; shown = Math.max(0, Math.min(t.moves.length, n)); draw(); };
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (sayClick(b, (n) => run(null, async () => { await rpc("say", { p_game: id, p_n: n }); await refresh(); }))) return;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, t.moves.length));
    if (d.act === "home") location.hash = "#/";
    if (d.act === "analyse") { b.disabled = true; showAnalysis($("#analysis"), t.moves, t.color, (x) => { over = x; draw(); }, () => alive, { we: true, foe: bot.name }); }
    if (d.act === "quit" && (early(t) || confirm("Partie für euch beide aufgeben?"))) run(b, async () => { const gone = early(t); await rpc("team_quit", { p_id: id }); if (gone) location.hash = "#/"; else await refresh(); }); };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys); let n = 0; const timer = setInterval(() => { if (!document.hidden && (t.score === null || n++ < 200)) refresh(); }, 1500);
  accept(t);
  return () => { alive = false; clearInterval(timer); removeEventListener("keydown", keys); board.destroy(); };
}
