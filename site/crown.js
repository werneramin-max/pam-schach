import { Chess } from "./vendor/chess.js";
import { analyse } from "./engine.js";
import { whyGood } from "./coach.js";
import { fmt } from "./notation.js";
// Nur fuer den Rang Koenig: ein unauffaelliger Knopf neben dem Brett zeigt die drei besten Zuege. Nie, wenn es um Elo geht.
// get() = { fen, me, on }; on = ungewertete Partie laeuft und man sieht die aktuelle Stellung. redraw() zeichnet das Brett neu.
export function crown({ view, rpc, get, redraw, alive, toast, esc }) {
  let king = false, tip = null, busy = false; const aside = view.querySelector(".game aside"), btn = document.createElement("button"), box = document.createElement("div");
  btn.className = "crown"; btn.type = "button"; btn.hidden = true; btn.textContent = "♔"; btn.setAttribute("aria-label", "Die drei besten Züge zeigen"); box.className = "talk"; box.hidden = true;
  aside.prepend(btn); aside.querySelector("#status").after(box);
  const fresh = () => { const s = get(); return king && s?.on && tip?.fen === s.fen ? tip : null; };
  function update() { const s = get(), t = fresh(); btn.hidden = !king || !s?.on; if (box.hidden !== !t || (t && box.dataset.k !== t.fen)) { box.hidden = !t; box.innerHTML = t?.html ?? ""; box.dataset.k = t?.fen ?? ""; } }
  btn.onclick = async (e) => {
    e.stopPropagation(); if (busy) return; if (fresh()) { tip = null; redraw(); return; }
    const s = get(), now = () => alive() && get()?.on && get().fen === s.fen; if (!king || !s?.on) return;
    if (s.fen.split(" ")[1] !== s.me) return toast("Warte, bis du am Zug bist.");
    busy = true; btn.classList.add("busy");
    try {
      const r = await analyse(s.fen, { depth: 16, movetime: 1200, multipv: 3, alive: now }); if (!r?.lines.length || !now()) return;
      const worth = (l) => l.mate != null ? `Matt in ${Math.abs(l.mate)}${l.mate < 0 ? " gegen dich" : ""}` : `${l.cp > 5 ? "+" : l.cp < -5 ? "−" : "±"}${(Math.abs(l.cp) / 100).toFixed(1).replace(".", ",")}`; // aus deiner Sicht
      tip = { fen: s.fen, arrows: r.lines.map((l, n) => ({ from: l.move.slice(0, 2), to: l.move.slice(2, 4), c: n ? "y" : "g" })).reverse(),
        html: `<b>Die besten Züge</b><ol>${r.lines.map((l) => `<li>${esc(fmt(new Chess(s.fen).move({ from: l.move.slice(0, 2), to: l.move.slice(2, 4), promotion: l.move[4] }).san))} <span class="muted">${worth(l)}</span></li>`).join("")}</ol><span class="small">${esc(whyGood(s.fen, r.lines[0]))}</span>` };
      redraw();
    } catch (x) { if (alive()) toast(x.message); } finally { busy = false; btn.classList.remove("busy"); }
  };
  // Strg+K (am Mac auch Cmd+K) wirkt wie der Knopf. Ohne sichtbaren Knopf bleibt die Taste dem Browser.
  const keys = (e) => { if (!alive()) return removeEventListener("keydown", keys); if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k" || btn.hidden) return; e.preventDefault(); if (!e.repeat) btn.click(); };
  addEventListener("keydown", keys);
  rpc("home").then((d) => { king = d.me.rank === 3; if (alive()) update(); }).catch(() => {});
  return { update, arrows: () => fresh()?.arrows ?? null };
}
