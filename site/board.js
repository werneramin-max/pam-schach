import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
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

// Brett mit Klicken, Ziehen, Tastatur, Premoves und Pfeilen. set() zeigt eine Stellung, onMove meldet einen erlaubten Zug.
export function createBoard(board, onMove) {
  let st = null, sel = null, key = "", drag = null, skipClick = false, pre = null, marks = [], right = null, dead = false;
  const own = (sq) => new Chess(st.fen).get(sq)?.color === st.me;
  const ready = () => (st?.movable || st?.premove) && !$(".promo", board);
  function targets(c) {
    if (!sel) return new Set();
    return new Set(st.movable ? c.moves({ square: sel, verbose: true }).map((m) => m.to) : reach(c.get(sel).type, st.me, sel));
  }
  function arrows() {
    const mid = (sq) => { const [x, y] = xy(sq); return st.white ? [x * 100 + 50, 750 - y * 100] : [750 - x * 100, y * 100 + 50]; };
    const all = [...(st.arrows ?? []), ...marks]; if (!all.length) return "";
    return `<svg class="arrows" viewBox="0 0 800 800" aria-hidden="true">${all.map(({ from, to, c = "y" }) => {
      const [x1, y1] = mid(from); if (from === to) return `<circle class="a-${c}" cx="${x1}" cy="${y1}" r="43" fill="none" stroke-width="8"/>`;
      const [x2, y2] = mid(to), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, hx = x2 - ux * 42, hy = y2 - uy * 42;
      return `<g class="a-${c}"><line x1="${x1 + ux * 30}" y1="${y1 + uy * 30}" x2="${hx}" y2="${hy}" stroke-width="19"/><polygon points="${x2 - ux * 2},${y2 - uy * 2} ${hx - uy * 27},${hy + ux * 27} ${hx + uy * 27},${hy - ux * 27}" stroke="none"/></g>`; }).join("")}</svg>`;
  }
  function draw() {
    if (dead) return;
    const c = new Chess(st.fen), to = targets(c);
    const k = JSON.stringify([st, sel, pre, marks]); if (k === key) return; key = k;
    const focus = board.contains(document.activeElement) && document.activeElement.dataset.sq;
    let html = "";
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = st.white ? f : 7 - f, rank = st.white ? 8 - r : r + 1, sq = "abcdefgh"[file] + rank, x = c.get(sq);
      const cls = ["sq", (file + rank) % 2 ? "d" : ""];
      if (sq === st.from || sq === st.to) cls.push("last");
      if (st.hint?.includes(sq)) cls.push("hint");
      if (pre && (sq === pre.from || sq === pre.to)) cls.push("pre");
      if (sq === sel) cls.push("sel");
      if (to.has(sq)) cls.push(st.movable ? "to" : "pto", ...(x ? ["cap"] : []));
      if (x?.type === "k" && x.color === c.turn() && c.inCheck()) cls.push("check");
      if (drag?.ghost && sq === drag.from) cls.push("drag");
      html += `<button class="${cls.join(" ")}" data-sq="${sq}" aria-label="${sq}${x ? `, ${NAMES[x.type]} ${x.color === "w" ? "weiß" : "schwarz"}` : ""}${to.has(sq) ? ", Zug möglich" : ""}">${x ? piece(x.type, x.color) : ""}${f === 0 ? `<i class="co r">${rank}</i>` : ""}${r === 7 ? `<i class="co f">${"abcdefgh"[file]}</i>` : ""}</button>`;
    }
    const promo = $(".promo", board); board.innerHTML = html + arrows(); if (promo) board.append(promo);
    if (focus) $(`[data-sq=${focus}]`, board)?.focus({ preventScroll: true });
  }
  function tryMove(from, to) {
    if (!st.movable) {
      if (!reach(new Chess(st.fen).get(from)?.type, st.me, from).includes(to)) return false;
      pre = { from, to, ply: plyOf(st.fen) }; sel = null; draw(); return true;
    }
    const ms = new Chess(st.fen).moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!ms.length) return false;
    sel = null; draw();
    if (!ms[0].promotion) { onMove(from, to); return true; }
    const box = document.createElement("div"); box.className = "promo";
    box.innerHTML = ["q", "r", "b", "n"].map((t) => `<button data-p="${t}" aria-label="${NAMES[t]}">${piece(t, st.me)}</button>`).join("");
    box.onclick = (e) => { e.stopPropagation(); const t = e.target.closest("button")?.dataset.p; box.remove(); if (t) onMove(from, to, t); };
    board.append(box); $("button", box).focus(); return true;
  }
  function firePremove() { // Nur, wenn genau der eine Gegnerzug dazwischenliegt
    const p = pre; pre = null;
    if (p.ply + 1 !== plyOf(st.fen)) return draw();
    const m = new Chess(st.fen).moves({ square: p.from, verbose: true }).find((x) => x.to === p.to); draw();
    if (m) setTimeout(() => { if (!dead && st.movable && p.ply + 1 === plyOf(st.fen)) onMove(p.from, p.to, m.promotion && "q"); }, 0);
  }
  const at = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".sq")?.dataset.sq;
  board.onclick = (e) => {
    if (skipClick) { skipClick = false; return; }
    const sq = e.target.closest(".sq")?.dataset.sq; if (!sq || !st) return;
    marks = [];
    if (!ready()) return draw();
    if (sel && sel !== sq && tryMove(sel, sq)) return;
    pre = null; sel = own(sq) && sel !== sq ? sq : null; draw();
  };
  board.oncontextmenu = (e) => e.preventDefault();
  board.onpointerdown = (e) => {
    skipClick = false; const sq = e.target.closest(".sq")?.dataset.sq; if (!sq || !st) return;
    if (e.button === 2) { right = sq; if (pre || sel) { pre = sel = null; draw(); } return; }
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
      const changed = !st || next.fen !== st.fen; st = next;
      if (changed) { marks = []; $(".promo", board)?.remove(); }
      if (sel && (!(st.movable || st.premove) || !own(sel))) sel = null;
      if (pre && st.movable) return firePremove();
      if (pre && (!st.premove || pre.ply !== plyOf(st.fen))) pre = null;
      draw();
    },
    redraw() { key = ""; draw(); },
    destroy() { dead = true; drag?.ghost?.remove(); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); },
  };
}
