import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
import { play } from "./sound.js";
export const NAMES = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame", k: "König" };
const $ = (s, el) => el.querySelector(s);
const xy = (sq) => [sq.charCodeAt(0) - 97, +sq[1] - 1];
const plyOf = (fen) => { const p = fen.split(" "); return p[5] * 2 + (p[1] === "b" ? 1 : 0); };
// Felder, auf die eine Figur grundsaetzlich ziehen koennte. Fuer Premoves, die Stellung kann sich ja noch aendern.
function reach(type, color, from) {
  const [x, y] = xy(from), out = [], up = color === "w" ? 1 : -1;
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    const dx = a - x, dy = b - y, ax = Math.abs(dx), ay = Math.abs(dy); if (!ax && !ay) continue;
    const line = !ax || !ay, diag = ax === ay;
    if ({ n: ax * ay === 2, b: diag, r: line, q: line || diag, k: (ax < 2 && ay < 2) || (!dy && ax === 2 && x === 4 && y === (up > 0 ? 0 : 7)), p: (dy === up && ax < 2) || (!dx && dy === 2 * up && y === (up > 0 ? 1 : 6)) }[type]) out.push("abcdefgh"[a] + (b + 1));
  }
  return out;
}

// Welches Geraeusch gehoert zum Schritt von einer Stellung zur naechsten? Nur vorwaerts, Zurueckblaettern bleibt still.
function noise(was, now) {
  const step = plyOf(now.fen) - plyOf(was); if (step < 1 || step > 2) return;
  const c = new Chess(now.fen), n = (fen, re) => fen.split(" ")[0].match(re)?.length ?? 0;
  play(c.isGameOver() ? "end" : c.inCheck() ? "check" : n(now.fen, /[a-z]/gi) < n(was, /[a-z]/gi) ? "take" : n(now.fen, /p/gi) < n(was, /p/gi) ? "queen"
    : now.to && c.get(now.to)?.type === "k" && Math.abs(xy(now.from)[0] - xy(now.to)[0]) === 2 ? "castle" : "move");
}

// Brett mit Klicken, Ziehen, Tastatur, Premoves und Pfeilen. set() zeigt eine Stellung, onMove meldet einen erlaubten Zug.
export function createBoard(board, onMove) {
  let st = null, sel = null, key = "", drag = null, skipClick = false, pre = [], base = 0, firing = false, tap = null, redrawn = false, marks = [], right = null, dead = false;
  // pre = vorausgeplante Zuege der Reihe nach, base = Halbzug, auf den der erste wartet. look() = Figuren, als waeren sie schon gezogen.
  function look() {
    const at = new Map(new Chess(st.fen).board().flat().filter(Boolean).map((x) => [x.square, x]));
    for (const m of pre) {
      const x = at.get(m.from); if (x?.color !== st.me) continue;
      at.delete(m.from); at.set(m.to, { type: m.promotion ?? x.type, color: x.color });
      const [a, b] = [xy(m.from)[0], xy(m.to)[0]], rook = (b > a ? "h" : "a") + m.from[1]; // Rochade: der Turm geht mit
      if (x.type === "k" && Math.abs(a - b) === 2 && at.get(rook)?.type === "r") { at.set((b > a ? "f" : "d") + m.from[1], at.get(rook)); at.delete(rook); }
    }
    return at;
  }
  const own = (sq) => look().get(sq)?.color === st.me;
  const ready = () => (st?.movable || st?.premove) && !$(".promo", board);
  function targets(c) {
    if (!sel) return new Set();
    return new Set(st.movable ? c.moves({ square: sel, verbose: true }).map((m) => m.to) : reach(look().get(sel).type, st.me, sel));
  }
  function arrows() {
    const mid = (sq) => { const [x, y] = xy(sq); return st.white ? [x * 100 + 50, 750 - y * 100] : [750 - x * 100, y * 100 + 50]; };
    const all = [...(st.arrows ?? []), ...marks]; if (!all.length) return "";
    return `<svg class="arrows" viewBox="0 0 800 800" aria-hidden="true">${all.map(({ from, to, c = "y" }) => {
      const [x1, y1] = mid(from); if (from === to) return `<circle class="a-${c}" cx="${x1}" cy="${y1}" r="43" fill="none" stroke-width="8"/>`;
      const [x2, y2] = mid(to), dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1), knight = dx + dy === 300 && dx && dy; // Springerzug: erst zwei Felder gerade, dann um die Ecke
      const [ex, ey] = !knight ? [x1, y1] : dx > dy ? [x2, y1] : [x1, y2], unit = (ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay); return [(bx - ax) / d, (by - ay) / d]; };
      const [sx, sy] = knight ? unit(x1, y1, ex, ey) : unit(x1, y1, x2, y2), [ux, uy] = unit(ex, ey, x2, y2), hx = x2 - ux * 42, hy = y2 - uy * 42;
      return `<g class="a-${c}"><polyline points="${x1 + sx * 30},${y1 + sy * 30} ${knight ? `${ex},${ey} ` : ""}${hx},${hy}" fill="none" stroke-width="19"/><polygon points="${x2 - ux * 2},${y2 - uy * 2} ${hx - uy * 27},${hy + ux * 27} ${hx + uy * 27},${hy - ux * 27}" stroke="none"/></g>`; }).join("")}</svg>`;
  }
  function draw() {
    if (dead) return;
    const c = new Chess(st.fen), to = targets(c), at = look();
    const k = JSON.stringify([st, sel, pre, marks]); if (k === key) return; key = k; redrawn = true;
    const focus = board.contains(document.activeElement) && document.activeElement.dataset.sq;
    let html = "";
    const by = st.to && c.get(st.to)?.color, foe = !!by && !!st.me && by !== st.me; // letzter Zug kam vom Gegner: rot
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = st.white ? f : 7 - f, rank = st.white ? 8 - r : r + 1, sq = "abcdefgh"[file] + rank, x = at.get(sq);
      const cls = ["sq", (file + rank) % 2 ? "d" : ""];
      if (sq === st.from || sq === st.to) cls.push("last", ...(foe ? ["foe"] : []));
      if (st.hint?.includes(sq)) cls.push("hint");
      if (pre.some((m) => sq === m.from || sq === m.to)) cls.push("pre");
      if (sq === sel) cls.push("sel");
      if (to.has(sq)) cls.push(st.movable ? "to" : "pto", ...(x ? ["cap"] : []));
      if (!pre.length && x?.type === "k" && x.color === c.turn() && c.inCheck()) cls.push("check");
      if (drag?.ghost && sq === drag.from) cls.push("drag");
      html += `<button class="${cls.join(" ")}" data-sq="${sq}" aria-label="${sq}${x ? `, ${NAMES[x.type]} ${x.color === "w" ? "weiß" : "schwarz"}` : ""}${to.has(sq) ? ", Zug möglich" : ""}">${x ? piece(x.type, x.color) : ""}${f === 0 ? `<i class="co r">${rank}</i>` : ""}${r === 7 ? `<i class="co f">${"abcdefgh"[file]}</i>` : ""}</button>`;
    }
    const promo = $(".promo", board); board.innerHTML = html + arrows(); if (promo) board.append(promo);
    if (focus) $(`[data-sq=${focus}]`, board)?.focus({ preventScroll: true });
  }
  function tryMove(from, to) {
    if (!st.movable) {
      const type = look().get(from)?.type; if (!reach(type, st.me, from).includes(to)) return false;
      sel = null; if (type === "p" && (to[1] === "1" || to[1] === "8")) { draw(); choose(from, to); } else plan({ from, to }); return true;
    }
    const ms = new Chess(st.fen).moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!ms.length) return false;
    sel = null; draw();
    if (!ms[0].promotion) { onMove(from, to); return true; }
    choose(from, to); return true;
  }
  function plan(m) { if (!pre.length) base = plyOf(st.fen); pre.push(m); play("pre"); draw(); }
  function choose(from, to) {
    const box = document.createElement("div"); box.className = "promo"; box.dataset.from = from;
    box.innerHTML = ["q", "r", "b", "n"].map((t) => `<button data-p="${t}" aria-label="${NAMES[t]}">${piece(t, st.me)}</button>`).join("");
    box.onclick = (e) => { e.stopPropagation(); const t = e.target.closest("button")?.dataset.p; box.remove(); if (!t) return;
      if (!st.movable || pre.length) { if ((st.premove || st.movable) && look().get(from)?.type === "p" && own(from)) plan({ from, to, promotion: t }); return; }
      if (new Chess(st.fen).moves({ square: from, verbose: true }).some((m) => m.to === to)) onMove(from, to, t); else draw(); };
    board.append(box); $("button", box).focus();
  }
  function firePremove() { // Nur, wenn genau der eine Gegnerzug dazwischenliegt
    if (firing) return draw();
    const p = pre[0], legal = () => base + 1 === plyOf(st.fen) && new Chess(st.fen).moves({ square: p.from, verbose: true }).find((x) => x.to === p.to);
    if (!legal()) { pre = []; return draw(); } // geht der naechste nicht, verfallen alle
    firing = true; draw();
    setTimeout(() => { firing = false; if (dead || pre[0] !== p) return; const m = st.movable && legal(); if (!m) { pre = []; return draw(); } pre.shift(); base += 2; onMove(p.from, p.to, m.promotion && (p.promotion ?? "q")); }, 0);
  }
  const at = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".sq")?.dataset.sq;
  board.onclick = (e) => {
    if (skipClick) { skipClick = false; return; }
    press(e.target.closest(".sq")?.dataset.sq);
  };
  function press(sq) {
    if (!sq || !st) return;
    marks = [];
    if (!ready()) return draw();
    if (sel && sel !== sq && tryMove(sel, sq)) return;
    if (own(sq) && sel !== sq) sel = sq; else { if (!sel) pre = []; sel = null; } // ins Leere tippen: erst Auswahl weg, dann alle Premoves
    draw();
  }
  board.oncontextmenu = (e) => e.preventDefault();
  board.onpointerdown = (e) => {
    skipClick = false; const sq = e.target.closest(".sq")?.dataset.sq; if (!sq || !st) return;
    if (e.button === 2) { right = sq; if (pre.length || sel) { pre = []; sel = null; draw(); } return; }
    tap = e.button ? null : sq; redrawn = false;
    if (e.button || !ready() || !own(sq)) return;
    drag = { from: sq, x: e.clientX, y: e.clientY };
  };
  const move = (e) => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      const el = $(`[data-sq=${drag.from}]`, board), svg = el && $("svg", el); if (!svg) { drag = null; return; }
      drag.s = el.clientWidth; drag.ghost = svg.cloneNode(true); drag.ghost.classList.add("ghost"); drag.ghost.style.width = drag.ghost.style.height = `${drag.s}px`; document.body.append(drag.ghost);
      sel = drag.from; marks = []; draw();
    }
    drag.ghost.style.left = `${e.clientX - drag.s / 2}px`; drag.ghost.style.top = `${e.clientY - drag.s / 2}px`;
  };
  const up = (e) => {
    if (right && e.button === 2) {
      const from = right, to = at(e); right = null;
      if (to && board.contains(document.elementFromPoint(e.clientX, e.clientY))) { const i = marks.findIndex((m) => m.from === from && m.to === to); if (i >= 0) marks.splice(i, 1); else marks.push({ from, to }); draw(); }
      return;
    }
    const t = tap; tap = null;
    if (t && !drag?.ghost && redrawn && e.type === "pointerup" && at(e) === t) { drag = null; press(t); skipClick = true; setTimeout(() => { skipClick = false; }, 0); return; } // Brett wurde beim Druecken neu gezeichnet: der Browser meldet dann keinen Klick
    if (!drag) return; const d = drag; drag = null; if (!d.ghost) return;
    d.ghost.remove(); skipClick = true; setTimeout(() => { skipClick = false; }, 0); key = "";
    const to = at(e);
    if (e.type === "pointerup" && to && to !== d.from && ready() && own(d.from) && tryMove(d.from, to)) return;
    sel = null; draw();
  };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  return {
    // { fen, from, to, white: Weiss unten?, me: "w"|"b", movable, premove, hint: [Felder], arrows: [{from,to,c}] }
    set(next) {
      const was = st?.fen, changed = next.fen !== was; st = next;
      if (changed) { marks = []; if (was) noise(was, st); }
      if (pre.length && !st.movable && (!st.premove || base !== plyOf(st.fen))) pre = [];
      const box = $(".promo", board); if (box && (changed || !(st.movable || st.premove)) && !((st.movable || st.premove) && look().get(box.dataset.from)?.type === "p" && own(box.dataset.from))) box.remove(); // beim Aussuchen darf der Gegner ziehen
      if (sel && (!(st.movable || st.premove) || !own(sel))) sel = null;
      if (pre.length && st.movable) return firePremove();
      draw();
    },
    redraw() { key = ""; draw(); },
    destroy() { dead = true; drag?.ghost?.remove(); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); },
  };
}
