// Trainingsbrett: beide Seiten selbst ziehen oder gegen den Computer, ab jeder Stellung. Zaehlt nirgends.
import { Chess } from "./vendor/chess.js";
import { createBoard, NAMES } from "./board.js";
import { piece } from "./pieces.js";
import { analyse } from "./engine.js";
import { judge, whyGood } from "./coach.js";
import { plan, moreButton } from "./plans.js";
import { BOTS, LADDER, botMove } from "./bots.js";
import { OPENINGS } from "./openings.js";
import { ENDGAMES } from "./tasks.js";
import { fmt, fmtText } from "./notation.js";
import { after, leadBar, takenHtml } from "./lead.js";
const START = new Chess().fen(), SIDE = { w: "Weiß", b: "Schwarz" }, other = (c) => (c === "w" ? "b" : "w"), turnOf = (fen) => fen.split(" ")[1];
const key = (fen) => fen.split(" ").slice(0, 4).join(" "), uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
// Alle Stellungen aus den Eroeffnungen: welche Zuege kommen dort vor, und wie heisst das Ganze?
let known;
function book() {
  if (known) return known; known = new Map();
  const at = (fen) => { const k = key(fen); if (!known.has(k)) known.set(k, { moves: new Map(), lines: [] }); return known.get(k); };
  for (const o of OPENINGS) for (const l of o.lines) { const c = new Chess(); at(c.fen()).lines.push([o, l]);
    for (const m of l.moves) { const x = at(c.fen()).moves, old = x.get(m.san); if (!old?.text) x.set(m.san, { text: m.text, names: old?.names ?? new Set() }); x.get(m.san).names.add(o.name); c.move(m.san); at(c.fen()).lines.push([o, l]); } }
  return known;
}
function nameOf(positions, shown) { // die letzte Stellung, die in einer Eroeffnung vorkommt
  for (let i = shown; i > 0; i--) { const hit = book().get(key(positions[i].fen))?.lines; if (!hit) continue;
    const names = [...new Set(hit.map(([o]) => o.name))], text = hit.length === 1 ? `${names[0]}: ${fmtText(hit[0][1].name)}` : names.length > 3 ? "" : names.join(" oder ");
    return text && (i === shown ? text : `${text}, ab Zug ${(i >> 1) + 1} eigene Wege`); }
  return "";
}
// Prueft eine Stellung und liefert den Grund, warum sie nicht geht
export function problem(fen) {
  const [men, turn] = fen.split(" "), n = (re) => men.match(re)?.length ?? 0;
  if (n(/K/g) !== 1 || n(/k/g) !== 1) return "Jede Seite braucht genau einen König.";
  if (/[pP]/.test(men.split("/")[0] + men.split("/")[7])) return "Bauern können nicht auf der ersten oder letzten Reihe stehen.";
  if (n(/[A-Z]/g) > 16 || n(/[a-z]/g) > 16 || n(/P/g) > 8 || n(/p/g) > 8) return "Das sind zu viele Figuren auf einer Seite.";
  try { new Chess(fen); const f = fen.split(" "); f[1] = other(turn); f[3] = "-"; if (new Chess(f.join(" ")).inCheck()) return `${SIDE[other(turn)]} steht im Schach, aber ${SIDE[turn]} ist am Zug. Das geht nicht.`; } catch { return "Diese Stellung ist nicht möglich."; }
  return "";
}
function parse(text) { // FEN oder eine Zugliste, auch mit deutschen Buchstaben
  const t = text.trim(); if (!t) throw new Error("Füge zuerst eine Stellung oder eine Zugliste ein.");
  if (/^[prnbqk1-8]+(\/[prnbqk1-8]+){7}/i.test(t)) { const f = t.split(/\s+/), full = ["", "w", "-", "-", "0", "1"].map((d, i) => f[i] ?? d).join(" "), bad = problem(full); if (bad) throw new Error(bad); return { start: new Chess(full).fen(), moves: [] }; }
  const c = new Chess(), de = t.replace(/\b0-0-0\b/g, "O-O-O").replace(/\b0-0\b/g, "O-O"), en = de.replace(/(^|[\s.])([SLTD])(?=[a-h1-8x])/g, (_, a, x) => a + { S: "N", L: "B", T: "R", D: "Q" }[x]).replace(/=([SLTD])/g, (_, x) => "=" + { S: "N", L: "B", T: "R", D: "Q" }[x]);
  try { c.loadPgn(en); } catch { throw new Error("Das konnte ich nicht lesen. Es geht eine Stellung als FEN oder eine Zugliste wie 1. e4 e5 2. Sf3."); }
  const moves = c.history(); if (!moves.length) throw new Error("Darin habe ich keine Züge gefunden."); while (c.undo()); return { start: c.fen(), moves };
}
function build(start, moves) { const c = new Chess(start || START), out = [{ fen: c.fen(), taken: "" }], sans = []; for (const m of moves) { const x = c.move(m); sans.push(x.san); out.push(after(out.at(-1), x, c.fen())); } return { positions: out, sans }; }
const differ = (a, b) => { const f = (x) => x.split(" ")[0].replace(/\d/g, (d) => " ".repeat(d)).replaceAll("/", ""), [x, y] = [f(a), f(b)]; let n = 0; for (let i = 0; i < 64; i++) if (x[i] !== y[i]) n++; return n; };

export async function trainingView(ctx, args) {
  const { view, rpc, toast, run, copy, link, esc, CONTROLS, drawMoves, goTo, uid, here } = ctx, $ = (s) => view.querySelector(s), store = `pam-training-${uid}`, openKey = `pam-training-offen-${uid}`;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let s = { start: START, moves: [], shown: 0, mark: 0, side: "x", level: 3, book: true, bar: false, best: false, check: false, hints: true, flipped: false, title: "", old: null };
  const kept = read(store); if (kept) try { build(kept.start, kept.moves); if (!BOTS[kept.level - 1] || !["x", "w", "b"].includes(kept.side)) throw 0; s = { ...s, ...kept }; } catch { /* kaputt: neu anfangen */ }
  let positions = [], alive = true, turn = 0, thinking = false, paused = true, threat = null, last = "", saved = [], edit = null, open = null, timer;
  const looks = new Map();
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" id="play" role="group" aria-label="Schachbrett"></div><div class="board" id="lay" role="group" aria-label="Stellung aufbauen" hidden></div><div class="player" id="bottom"></div></div>
    <aside class="panel train"><h2>Trainingsbrett</h2><div id="normal"><fieldset class="seg"><legend>Wer zieht?</legend>${[["x", "Ich beide"], ["w", "Ich Weiß"], ["b", "Ich Schwarz"]].map(([v, t]) => `<label><input type="radio" name="side" value="${v}"><span>${t}</span></label>`).join("")}</fieldset>
      <div id="foe"><label>Der Computer spielt wie<select name="level">${LADDER.map(([b, i]) => `<option value="${i + 1}">${b.name}, etwa ${b.elo}</option>`).join("")}</select></label><label class="check"><input type="checkbox" name="book"> Bleibt in der Eröffnung, solange es geht</label></div>
      <p class="small muted" id="named"></p><div id="status" aria-live="polite"></div><div id="talk" aria-live="polite"></div><div class="moves"></div>${CONTROLS}<div class="btns" id="acts"></div>
      <details id="pick"><summary>Stellung wählen</summary><label>Eröffnung<select name="line"><option value="">Variante aussuchen …</option>${OPENINGS.map((o) => `<optgroup label="${o.name} (${SIDE[o.color]})">${o.lines.map((l) => `<option value="${l.id}">${esc(fmtText(l.name))}</option>`).join("")}</optgroup>`).join("")}</select></label>
        <label>Endspiel<select name="end"><option value="">Endspiel aussuchen …</option>${ENDGAMES.map((e) => `<option value="${e.id}">${e.name}</option>`).join("")}</select></label><div class="btns"><button data-act="fresh">Grundstellung</button><button data-act="edit">Selbst aufbauen</button></div>
        <label class="gap">Stellung oder Zugliste einfügen<textarea name="text" rows="2" placeholder="1. e4 e5 2. Sf3 oder eine FEN"></textarea></label><button data-act="paste">Laden</button><div id="saved"></div></details>
      <details id="help"><summary>Hilfe einschalten</summary>${[["bar", "Zeigen, wer besser steht"], ["best", "Die drei besten Züge zeigen"], ["check", "Meine Züge prüfen und erklären"], ["hints", "Bekannte Eröffnungszüge zeigen"]].map(([k, t]) => `<label class="check"><input type="checkbox" name="${k}"> ${t}</label>`).join("")}</details>
      <details id="keep"><summary>Merken und teilen</summary><form id="save"><label>Name der Stellung<input name="name" maxlength="60" required autocomplete="off"></label><button>Merken</button></form><div class="btns"><button data-act="link">Link kopieren</button><button data-act="fen">FEN kopieren</button></div><p class="small muted">Den Link kannst du Freunden schicken. Er öffnet genau diese Stellung.</p></details></div><div id="edit" hidden></div></aside></div>`;
  const board = createBoard($("#play"), (from, to, promotion) => play({ from, to, promotion })), lead = leadBar($(".lead"), () => alive);
  const fen = () => positions[s.shown].fen, len = () => s.moves.length, mover = () => turnOf(fen()), mine = () => s.side === "x" || mover() === s.side;
  const over = (f = fen()) => { const c = new Chess(s.start); for (const m of s.moves.slice(0, s.shown)) c.move(m); return c.isCheckmate() ? `Schachmatt. ${SIDE[other(turnOf(f))]} gewinnt.` : c.isStalemate() ? "Patt, also remis." : c.isInsufficientMaterial() ? "Remis: zu wenig Material." : c.isThreefoldRepetition() ? "Dreimal dieselbe Stellung, also remis." : c.isDrawByFiftyMoves() ? "Remis nach der 50-Züge-Regel." : ""; };
  const keep = () => { try { localStorage.setItem(store, JSON.stringify(s)); } catch { /* voll */ } };

  // ---- Keine Hilfe fuer laufende Partien: Laeuft etwas mit Uhr, ruht der Computer. Sonst nur, wenn die Stellung hier der laufenden Partie nahe kommt.
  async function guard() {
    let now;
    try {
      const [h, b] = await Promise.all([rpc("home"), rpc("bot_status")]), act = h.games.filter((g) => g.status === "active"), old = read(openKey) ?? {}, seen = {};
      await Promise.all(act.map(async (g) => { const x = g.base_ms ? null : await rpc("get_game", { p_game: g.id }).then((r) => build("", r.moves).positions.at(-1).fen, () => old[g.id]); if (x) seen[g.id] = x; }));
      localStorage.setItem(openKey, JSON.stringify(seen)); now = { clock: act.some((g) => g.base_ms), unknown: act.some((g) => !g.base_ms && !seen[g.id]), fens: Object.values(seen) };
      if (b.live) now.fens.push(build("", b.live.moves).positions.at(-1).fen);
    } catch { now = open ?? { unknown: true, fens: [] }; }
    if (!alive) return; const was = JSON.stringify(open); open = now; if (was !== JSON.stringify(open)) { draw(); think(); }
  }
  const locked = (f = fen()) => !open ? "wait" : open.clock ? "clock" : open.unknown ? "unknown" : open.fens.some((x) => differ(x, f) <= 10) ? "near" : "";
  const LOCK = { clock: "Du hast gerade eine Partie mit Uhr offen. Solange sie läuft, hilft der Computer hier nicht.", near: "Diese Stellung ist einer Partie von dir zu ähnlich, die gerade läuft. Hier hilft der Computer nicht. Selbst ziehen kannst du trotzdem.", unknown: "Ich kann gerade nicht prüfen, ob du eine Partie offen hast. Darum hilft der Computer im Moment nicht.", wait: "" };

  // ---- Ziehen
  const remember = () => { s.old = { start: s.start, moves: [...s.moves], shown: s.shown, mark: s.mark, title: s.title }; };
  function rebuild() { const r = build(s.start, s.moves); positions = r.positions; s.moves = r.sans; }
  function play(m) {
    const c = new Chess(fen()), x = c.move(m); threat = null; paused = false;
    if (s.side === "x" && s.moves[s.shown] === x.san) s.shown++; // schon bekannte Zugfolge weiter nachspielen
    else { if (s.shown < len()) { remember(); s.moves = s.moves.slice(0, s.shown); positions = positions.slice(0, s.shown + 1); s.mark = Math.min(s.mark, s.shown); } s.moves.push(x.san); positions.push(after(positions.at(-1), x, c.fen())); s.shown = len(); }
    keep(); draw(); think();
  }
  async function think() { // Zug des Computers
    const my = ++turn, ok = () => alive && my === turn; thinking = false;
    if (edit || paused || mine() || over() || locked()) return draw();
    thinking = true; draw();
    try {
      const t = Date.now(), f = fen(), sans = s.book ? [...book().get(key(f))?.moves.keys() ?? []] : []; let m = sans[Math.floor(Math.random() * sans.length)];
      if (!m) { const u = await botMove(s.level, f, ok); if (!u) return; m = uci(u); }
      await new Promise((r) => setTimeout(r, Math.max(0, 600 - (Date.now() - t)))); if (!ok()) return; thinking = false; play(m);
    } catch (e) { if (ok()) { thinking = false; paused = true; toast(e.message); draw(); } }
  }
  function show(n) { turn++; thinking = false; paused = true; threat = null; s.shown = Math.max(0, Math.min(len(), n)); keep(); draw(); }
  function set(x, { title = "", at = x.moves.length, mark = at, first = false } = {}) { // neue Stellung aufs Brett
    const r = build(x.start, x.moves); if (!first && (len() || s.start !== START)) remember();
    turn++; thinking = false; paused = true; threat = null; Object.assign(s, { start: r.positions[0].fen, moves: r.sans, shown: Math.max(0, Math.min(r.sans.length, at)), title }); s.mark = Math.min(mark, len()); positions = r.positions; keep();
  }
  function back() { // einen eigenen Zug zurueck, gegen den Computer samt seiner Antwort
    if (s.shown < 1) return; remember(); let n = s.shown - 1; while (n > 0 && s.side !== "x" && turnOf(positions[n].fen) !== s.side) n--;
    turn++; thinking = false; paused = true; threat = null; s.moves = s.moves.slice(0, n); positions = positions.slice(0, n + 1); s.shown = n; s.mark = Math.min(s.mark, n); keep(); draw();
  }

  // ---- Hilfe des Computers
  async function look(f) {
    if (!looks.has(f)) { if (looks.size > 150) looks.clear(); const r = await analyse(f, { depth: 15, movetime: 800, multipv: 3, alive: () => alive && !edit && positions[s.shown] && (fen() === f || positions[s.shown - 1]?.fen === f) }); if (!r) return null; looks.set(f, r); }
    return looks.get(f);
  }
  const worth = (l, f) => { const w = turnOf(f) === "w" ? 1 : -1; if (l.mate != null) return `Matt in ${Math.abs(l.mate)}`; const n = l.cp * w / 100; return `${n > 0.05 ? "+" : n < -0.05 ? "−" : "±"}${Math.abs(n).toFixed(1).replace(".", ",")}`; };
  let asked = 0;
  async function advise() {
    const my = ++asked, f = fen(), i = s.shown, now = () => alive && my === asked && fen() === f, box = $("#talk"), parts = [], put = () => { if (now()) box.innerHTML = parts.filter(Boolean).map((p) => `<div class="talk">${p}</div>`).join(""); };
    let arrows = threat?.fen === f ? threat.arrows : null; const paint = () => { if (now()) setBoard(arrows); };
    if (threat?.fen === f) parts[0] = threat.html;
    const lock = locked(), helps = s.bar || s.best || s.check || s.side !== "x"; if (lock) { parts[0] = helps ? LOCK[lock] : ""; put(); return; }
    const hit = s.hints && !over() ? book().get(key(f)) : null;
    if (hit?.moves.size) parts[3] = `<b>In den Eröffnungen kommt hier:</b><div class="known">${[...hit.moves].map(([san, x]) => `<button data-san="${esc(san)}" ${mine() ? "" : "disabled"}>${esc(fmt(san))}</button><span class="small">${x.text ? esc(fmtText(x.text)) : `<span class="muted">${[...x.names].slice(0, 3).map(esc).join(", ")}</span>`}</span>`).join("")}</div>`;
    put();
    const color = i ? turnOf(positions[i - 1].fen) : "";
    try {
      if (s.check && i && (s.side === "x" || s.side === color)) {
        const was = positions[i - 1].fen, san = s.moves[i - 1]; parts[1] = '<span class="muted">Der letzte Zug wird geprüft …</span>'; put();
        const b = await look(was), a = over() ? null : await look(f); if (!now() || !b || (!a && !over())) return;
        const j = judge(was, san, b, a); parts[1] = `<b>${esc(fmt(san))}: ${j.grade ?? (b.lines[0].move === positions[i].from + positions[i].to || b.best?.slice(0, 4) === positions[i].from + positions[i].to ? "Bester Zug" : "Gut")}.</b>${j.grade ? ` ${j.loss >= 14 ? `${esc(j.bad)} ` : ""}Besser war ${esc(fmt(j.best))}. ${esc(j.good)}` : ""}`; put();
      }
      if (s.best && !over() && mine()) {
        parts[2] = '<span class="muted">Die besten Züge werden gesucht …</span>'; put(); const r = await look(f); if (!now() || !r) return;
        parts[2] = `<b>Die besten Züge</b><div class="known">${r.lines.map((l) => { const x = new Chess(f).move(uci(l.move)); return `<button data-san="${esc(x.san)}">${esc(fmt(x.san))}</button><span class="small">${worth(l, f)}</span>`; }).join("")}</div><p class="small muted">Plus ist gut für Weiß, Minus für Schwarz. ${esc(whyGood(f, r.lines[0]))}</p>`;
        if (!arrows) arrows = r.lines.map((l, n) => ({ from: l.move.slice(0, 2), to: l.move.slice(2, 4), c: n ? "y" : "g" })).reverse(); put(); paint();
      }
    } catch (e) { if (now()) toast(e.message); }
  }
  async function idea() {
    const f = fen(); if (locked()) return toast(LOCK[locked()] || "Einen Moment noch.");
    const r = await plan(f, () => alive && !edit && fen() === f); if (!r || !alive || edit || fen() !== f) return; threat = { fen: f, html: `${r.html}${r.more ? moreButton : ""}`, more: r.more }; draw(true);
  }
  async function danger() { // Was wuerde der Gegner tun, wenn man jetzt nichts macht?
    const f = fen(), c = new Chess(f); if (locked()) return toast(LOCK[locked()] || "Einen Moment noch.");
    if (c.inCheck()) { threat = { fen: f, html: `<b>${SIDE[c.turn()]} steht im Schach.</b> Darum musst du dich zuerst kümmern.` }; return draw(true); }
    const p = f.split(" "); p[1] = other(p[1]); p[3] = "-"; const g = p.join(" "), r = await analyse(g, { depth: 13, movetime: 700, alive: () => alive && fen() === f }); if (!r?.lines[0] || !alive || fen() !== f) return;
    const l = r.lines[0], x = new Chess(g).move(uci(l.move)); threat = { fen: f, arrows: [{ from: x.from, to: x.to, c: "r" }], html: `<b>Wäre ${SIDE[p[1]]} jetzt am Zug, käme ${esc(fmt(x.san))}.</b> ${esc(whyGood(g, l))}` }; draw(true);
  }

  // ---- Anzeige
  const setBoard = (arrows) => { const white = (s.side !== "b") !== s.flipped, me = s.side === "x" ? mover() : s.side; board.set({ ...positions[s.shown], white, me, arrows, movable: !edit && !thinking && mine() && !over(), premove: false }); };
  function draw(force) {
    if (!alive || edit) return; const end = over(), white = (s.side !== "b") !== s.flipped, bot = BOTS[s.level - 1], who = (c) => s.side === "x" ? SIDE[c] : c === s.side ? "Du" : `${bot.name} <span class="muted">etwa ${bot.elo}</span>`;
    setBoard(threat?.fen === fen() ? threat.arrows : null); const row = (c) => `<div class="name">${who(c)}${takenHtml(positions[s.shown], c)}</div>`; $("#top").innerHTML = row(white ? "b" : "w"); $("#bottom").innerHTML = row(white ? "w" : "b");
    lead(fen(), s.side === "x" ? SIDE : { [s.side]: "Du", [other(s.side)]: bot.name }, s.bar && !locked(), true);
    const name = s.start === START ? nameOf(positions, s.shown) : ""; $("#named").textContent = [s.title, name !== s.title && name].filter(Boolean).join(". ") || "Zieh einfach los. Hier zählt nichts.";
    $("#status").innerHTML = `<p>${end ? `<b>${end}</b>` : thinking ? `${bot.name} überlegt …` : s.side === "x" ? `<b>${SIDE[mover()]} ist am Zug.</b>` : mine() ? "<b>Du bist am Zug.</b>" : `${bot.name} ist am Zug.`}</p>`;
    const base = s.start.split(" "), off = base[1] === "b" ? 1 : 0; drawMoves(s.moves, s.shown, off, +base[5] || 1);
    const acts = `${!mine() && !thinking && !end ? '<button class="main" data-act="reply">Computer ziehen lassen</button>' : ""}${s.shown ? '<button data-act="back">Zug zurücknehmen</button>' : ""}${end ? "" : '<button data-act="threat">Was droht?</button><button data-act="plan">Plan</button>'}${len() > s.mark ? `<button data-act="again">Noch einmal ab ${s.mark ? "Startpunkt" : "Anfang"}</button>` : ""}${s.shown !== s.mark ? '<button data-act="mark">Startpunkt hier setzen</button>' : ""}${s.old ? '<button data-act="old">Vorige Zugfolge zurückholen</button>' : ""}`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    for (const r of view.querySelectorAll("[name=side]")) r.checked = r.value === s.side; $("#foe").hidden = s.side === "x"; $("[name=level]").value = s.level; for (const k of ["book", "bar", "best", "check", "hints"]) $(`[name=${k}]`).checked = s[k];
    const k = JSON.stringify([fen(), s.shown, s.side, s.best, s.check, s.bar, s.hints, locked(), thinking]); if (force || k !== last) { last = k; $("#talk").innerHTML = ""; advise(); }
  }
  const drawSaved = () => { $("#saved").innerHTML = saved.length ? `<h3>Gemerkt</h3>${saved.map((x) => `<div class="row"><div class="grow"><b>${esc(x.name)}</b></div><button data-load="${esc(x.id)}">Öffnen</button><button data-drop="${esc(x.id)}" aria-label="${esc(x.name)} löschen">✕</button></div>`).join("")}` : ""; };
  const loadSaved = () => rpc("board_list").then((r) => { if (alive) { saved = r; drawSaved(); } }).catch(() => {});

  // ---- Stellung selbst aufbauen
  function startEdit() {
    turn++; thinking = false; const c = new Chess(fen()), f = fen().split(" ");
    edit = { men: new Map(c.board().flat().filter(Boolean).map((x) => [x.square, x.color + x.type])), turn: f[1], castle: f[2] !== "-", tool: "wp", held: null }; lay();
  }
  const fenOf = () => { const e = edit.men, rows = []; for (let r = 8; r; r--) { let t = "", gap = 0; for (const x of "abcdefgh") { const m = e.get(x + r); if (!m) { gap++; continue; } t += (gap || "") + (m[0] === "w" ? m[1].toUpperCase() : m[1]); gap = 0; } rows.push(t + (gap || "")); }
    const can = edit.castle ? [["K", "e1", "h1", "w"], ["Q", "e1", "a1", "w"], ["k", "e8", "h8", "b"], ["q", "e8", "a8", "b"]].filter(([, k, r, c]) => e.get(k) === `${c}k` && e.get(r) === `${c}r`).map((x) => x[0]).join("") : ""; return `${rows.join("/")} ${edit.turn} ${can || "-"} - 0 1`; };
  function lay() {
    $("#play").hidden = !!edit; $("#lay").hidden = !edit; $("#normal").hidden = !!edit; $("#edit").hidden = !edit; if (!edit) return; $(".lead").hidden = true; $("#top").innerHTML = $("#bottom").innerHTML = "";
    const white = !s.flipped; let html = "";
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const file = white ? f : 7 - f, rank = white ? 8 - r : r + 1, sq = "abcdefgh"[file] + rank, m = edit.men.get(sq);
      html += `<button class="sq ${(file + rank) % 2 ? "d" : ""} ${edit.held === sq ? "sel" : ""}" data-sq="${sq}" aria-label="${sq}${m ? `, ${NAMES[m[1]]} ${m[0] === "w" ? "weiß" : "schwarz"}` : ""}">${m ? piece(m[1], m[0]) : ""}${f === 0 ? `<i class="co r">${rank}</i>` : ""}${r === 7 ? `<i class="co f">${"abcdefgh"[file]}</i>` : ""}</button>`; }
    $("#lay").innerHTML = html; const bad = problem(fenOf()), tool = (id, inner, label) => `<button data-tool="${id}" aria-pressed="${edit.tool === id}" aria-label="${label}" title="${label}">${inner}</button>`;
    $("#edit").innerHTML = `<p>Such dir eine Figur aus und tippe dann auf die Felder.</p><div class="tools-box">${["w", "b"].map((c) => [..."kqrbnp"].map((t) => tool(c + t, piece(t, c), `${NAMES[t]} ${c === "w" ? "weiß" : "schwarz"}`)).join("")).join("")}</div><div class="btns">${tool("move", "Verschieben", "Verschieben")}${tool("off", "Entfernen", "Entfernen")}</div>
      <fieldset class="seg"><legend>Am Zug</legend>${["w", "b"].map((c) => `<label><input type="radio" name="turn" value="${c}" ${edit.turn === c ? "checked" : ""}><span>${SIDE[c]}</span></label>`).join("")}</fieldset><label class="check"><input type="checkbox" name="castle" ${edit.castle ? "checked" : ""}> Rochade noch erlaubt</label>
      <div class="btns"><button data-act="empty">Brett leeren</button><button data-act="full">Grundstellung</button></div><p class="small ${bad ? "loss" : "muted"}" role="status">${bad || "Die Stellung passt."}</p><div class="btns"><button class="main" data-act="done" ${bad ? "disabled" : ""}>Fertig</button><button data-act="cancel">Abbrechen</button></div>`;
  }
  $("#lay").onclick = (e) => { const sq = e.target.closest(".sq")?.dataset.sq; if (!sq || !edit) return; const { men, tool, held } = edit;
    if (tool === "off") men.delete(sq); else if (tool === "move") { if (held && held !== sq) { men.set(sq, men.get(held)); men.delete(held); edit.held = null; } else edit.held = held ? null : men.has(sq) ? sq : null; }
    else if (men.get(sq) === tool) men.delete(sq); else { if (tool[1] === "k") for (const [k, v] of men) if (v === tool) men.delete(k); men.set(sq, tool); } lay(); $(`#lay [data-sq=${sq}]`)?.focus({ preventScroll: true }); };

  // ---- Bedienung
  const aside = $("aside");
  aside.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset, a = d.act;
    if (d.tool) { edit.tool = d.tool; edit.held = null; return lay(); }
    if (b.id === "flip") { s.flipped = !s.flipped; keep(); return draw(); }
    if (d.ply || d.go) return show(goTo(d, s.shown, len()));
    if (d.san) return mine() && !thinking && play(d.san);
    if (d.load) { const x = saved.find((y) => y.id === d.load); if (!x) return; try { set(x, { title: x.name }); $("#pick").open = false; draw(); } catch { toast("Diese Stellung lässt sich nicht mehr öffnen."); } return; }
    if (d.drop) { const x = saved.find((y) => y.id === d.drop); if (x && confirm(`„${x.name}“ löschen?`)) run(b, async () => { await rpc("board_delete", { p_id: x.id }); saved = saved.filter((y) => y !== x); if (alive) drawSaved(); }); return; }
    if (a === "reply") { paused = false; think(); if (locked() && LOCK[locked()]) toast(LOCK[locked()]); }
    if (a === "back") back();
    if (a === "threat") run(b, danger);
    if (a === "plan") run(b, idea);
    if (a === "more" && threat?.more) { threat = { fen: threat.fen, ...threat.more }; draw(true); }
    if (a === "mark") { s.mark = s.shown; keep(); draw(); toast("Startpunkt gesetzt. Von hier kannst du beliebig oft neu anfangen."); }
    if (a === "again") { remember(); turn++; s.moves = s.moves.slice(0, s.mark); positions = positions.slice(0, s.mark + 1); s.shown = s.mark; threat = null; paused = false; keep(); draw(); think(); }
    if (a === "old") { const o = s.old; remember(); const now = s.old; set(o, { title: o.title, at: o.shown, mark: o.mark, first: true }); s.old = now; keep(); draw(); }
    if (a === "fresh") { set({ start: START, moves: [] }); draw(); }
    if (a === "paste") { const box = $("[name=text]"); try { set(parse(box.value), { title: "Eingefügt" }); box.value = ""; $("#pick").open = false; draw(); } catch (x) { toast(x.message); } }
    if (a === "link") copy(link(`#/training/link/${encodeURIComponent(s.start === START ? "" : s.start)}/${encodeURIComponent(s.moves.join("_"))}/${s.shown}`));
    if (a === "fen") copy(fen());
    if (a === "edit") startEdit();
    if (a === "empty") { edit.men.clear(); lay(); }
    if (a === "full") { edit.men = new Map(new Chess().board().flat().filter(Boolean).map((x) => [x.square, x.color + x.type])); edit.turn = "w"; edit.castle = true; lay(); }
    if (a === "cancel") { edit = null; lay(); draw(); }
    if (a === "done") { const f = fenOf(); edit = null; $("#pick").open = false; lay(); set({ start: f, moves: [] }, { title: f === START ? "" : "Eigene Stellung" }); draw(); } };
  aside.onchange = (e) => { const t = e.target, n = t.name;
    if (n === "turn") { edit.turn = t.value; return lay(); } if (n === "castle") { edit.castle = t.checked; return lay(); }
    if (n === "side") { s.side = t.value; paused = s.shown < len(); } // mitten in einer Zugfolge antwortet der Computer erst auf Wunsch
    else if (n === "level") s.level = +t.value; else if (["book", "bar", "best", "check", "hints"].includes(n)) { s[n] = t.checked; keep(); return draw(true); }
    else if (n === "line") { for (const o of OPENINGS) { const l = o.lines.find((x) => x.id === t.value); if (l) set({ start: START, moves: l.moves.map((m) => m.san) }, { title: `${o.name}: ${fmtText(l.name)}` }); } t.value = ""; $("#pick").open = false; }
    else if (n === "end") { const g = ENDGAMES.find((x) => x.id === t.value); if (g) set({ start: g.fen, moves: [] }, { title: `${g.name}, Ziel: ${g.goal === "win" ? "gewinnen" : "remis halten"}` }); t.value = ""; $("#pick").open = false; } else return;
    keep(); draw(); if (n === "side" || n === "level") think(); };
  $("#save").onsubmit = (e) => { e.preventDefault(); const f = e.target.elements.name; run(e.target.querySelector("button"), async () => { const x = { id: crypto.randomUUID(), name: f.value.trim(), start: s.start === START ? "" : s.start, moves: s.moves.slice(0, s.shown) };
    await rpc("board_save", { p_id: x.id, p_name: x.name, p_start: x.start, p_moves: x.moves }); if (!alive) return; saved = [x, ...saved]; f.value = ""; drawSaved(); toast("Gemerkt. Du findest es unter „Stellung wählen“."); }); };
  const keys = (e) => { if (edit || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === "ArrowLeft") show(s.shown - 1); if (e.key === "ArrowRight") show(s.shown + 1); }; addEventListener("keydown", keys);
  const awake = () => { if (!document.hidden) guard(); }; document.addEventListener("visibilitychange", awake);

  rebuild(); s.shown = Math.min(s.shown, len()); s.mark = Math.min(s.mark, len());
  if (args[0]) { // von einer Lektion, einer Partie oder aus einem Link
    try { const line = OPENINGS.flatMap((o) => o.lines.map((l) => [o, l])).find(([, l]) => l.id === args[0]), ply = args[0] === "link" ? args[3] : args[1], at = /^\d+$/.test(ply ?? "") ? +ply : undefined;
      if (line) set({ start: START, moves: line[1].moves.map((m) => m.san) }, { title: `${line[0].name}: ${fmtText(line[1].name)}`, at });
      else if (args[0] === "link") { const start = decodeURIComponent(args[1] ?? ""), bad = start && problem(start); if (bad) throw 0; set({ start, moves: decodeURIComponent(args[2] ?? "").split("_").filter(Boolean) }, { at }); } else throw 0;
    } catch { toast("Dieser Link lässt sich nicht öffnen."); }
    if (here()) history.replaceState(null, "", "#/training");
  }
  draw(); guard(); timer = setInterval(guard, 20000); loadSaved();
  return () => { alive = false; clearInterval(timer); board.destroy(); removeEventListener("keydown", keys); document.removeEventListener("visibilitychange", awake); };
}
