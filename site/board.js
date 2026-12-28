import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
export const NAMES = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame", k: "König" };
const $ = (s, el) => el.querySelector(s);

// Brett mit Klicken, Ziehen und Tastatur. set() zeigt eine Stellung, onMove meldet einen erlaubten Zug.
export function createBoard(board, onMove) {
  let st = null, sel = null, key = "", drag = null, skipClick = false;
  function draw() {
    const c = new Chess(st.fen), targets = new Map(sel ? c.moves({ square: sel, verbose: true }).map((m) => [m.to, m]) : []);
    const k = JSON.stringify([st, sel]); if (k === key) return; key = k;
    const focus = board.contains(document.activeElement) && document.activeElement.dataset.sq;
    let html = "";
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = st.white ? f : 7 - f, rank = st.white ? 8 - r : r + 1, sq = "abcdefgh"[file] + rank, x = c.get(sq);
      const cls = ["sq", (file + rank) % 2 ? "d" : ""];
      if (sq === st.from || sq === st.to) cls.push("last");
      if (st.hint?.includes(sq)) cls.push("hint");
      if (sq === sel) cls.push("sel");
      if (targets.has(sq)) cls.push("to", ...(targets.get(sq).captured ? ["cap"] : []));
      if (x?.type === "k" && x.color === c.turn() && c.inCheck()) cls.push("check");
      html += `<button class="${cls.join(" ")}" data-sq="${sq}" aria-label="${sq}${x ? `, ${NAMES[x.type]} ${x.color === "w" ? "weiß" : "schwarz"}` : ""}${targets.has(sq) ? ", Zug möglich" : ""}">${x ? piece(x.type, x.color) : ""}${f === 0 ? `<i class="co r">${rank}</i>` : ""}${r === 7 ? `<i class="co f">${"abcdefgh"[file]}</i>` : ""}</button>`;
    }
    const promo = $(".promo", board); board.innerHTML = html; if (promo) board.append(promo);
    if (focus) $(`[data-sq=${focus}]`, board)?.focus({ preventScroll: true });
  }
  function tryMove(from, to) {
    const ms = new Chess(st.fen).moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!ms.length) return false;
    sel = null; draw();
    if (!ms[0].promotion) { onMove(from, to); return true; }
    const box = document.createElement("div"); box.className = "promo";
    box.innerHTML = ["q", "r", "b", "n"].map((t) => `<button data-p="${t}" aria-label="${NAMES[t]}">${piece(t, st.me)}</button>`).join("");
    box.onclick = (e) => { e.stopPropagation(); const t = e.target.closest("button")?.dataset.p; box.remove(); if (t) onMove(from, to, t); };
    board.append(box); $("button", box).focus(); return true;
  }
  const own = (sq) => new Chess(st.fen).get(sq)?.color === st.me;
  const ready = () => st?.movable && !$(".promo", board);
  board.onclick = (e) => {
    if (skipClick) { skipClick = false; return; }
    const sq = e.target.closest(".sq")?.dataset.sq; if (!sq || !ready()) return;
    if (sel && sel !== sq && tryMove(sel, sq)) return;
    sel = own(sq) && sel !== sq ? sq : null; draw();
  };
  board.onpointerdown = (e) => { skipClick = false; const el = e.target.closest(".sq"); if (e.button || !el || !ready() || !own(el.dataset.sq)) return; drag = { from: el.dataset.sq, x: e.clientX, y: e.clientY }; };
  const move = (e) => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      sel = drag.from; draw(); const el = $(`[data-sq=${sel}]`, board), s = el.clientWidth; el.classList.add("drag");
      drag.ghost = $("svg", el).cloneNode(true); drag.ghost.classList.add("ghost"); drag.ghost.style.width = drag.ghost.style.height = `${s}px`; drag.s = s; document.body.append(drag.ghost);
    }
    drag.ghost.style.left = `${e.clientX - drag.s / 2}px`; drag.ghost.style.top = `${e.clientY - drag.s / 2}px`;
  };
  const up = (e) => {
    if (!drag) return; const d = drag; drag = null; if (!d.ghost) return;
    d.ghost.remove(); skipClick = true; setTimeout(() => { skipClick = false; }, 0); key = "";
    const to = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".sq")?.dataset.sq;
    if (e.type === "pointerup" && to && to !== d.from && ready() && tryMove(d.from, to)) return;
    sel = null; draw();
  };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  return {
    // { fen, from, to, white: Weiss unten?, me: "w"|"b", movable, hint: [Felder] }
    set(next) { if (!st || next.fen !== st.fen || !next.movable) { sel = null; $(".promo", board)?.remove(); } st = next; draw(); },
    destroy() { drag?.ghost?.remove(); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); },
  };
}
