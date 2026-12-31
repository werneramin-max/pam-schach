import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
import { look } from "./look.js";
import { analyse } from "./engine.js";
import { chance } from "./coach.js";
// Geschlagene Figuren und die Anzeige, wer besser steht.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 }, ONE = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame" }, MANY = { p: "Bauern", n: "Springer", b: "Läufer", r: "Türme", q: "Damen" };
// Naechste Stellung der Partie. taken sammelt die geschlagenen Figuren, zum Beispiel "bpwn": schwarzer Bauer, weisser Springer.
export const after = (prev, x, fen) => ({ fen, from: x.from, to: x.to, taken: prev.taken + (x.captured ? (x.color === "w" ? "b" : "w") + x.captured : "") });
// Materialvorsprung von Weiss, gezaehlt auf dem Brett. So stimmt er auch nach einer Umwandlung.
export const material = (fen) => [...fen.split(" ")[0]].reduce((n, c) => n + (WORTH[c.toLowerCase()] ?? 0) * (c === c.toLowerCase() ? -1 : 1), 0);
export function takenHtml(p, color) { // was color geschlagen hat
  if (p.taken === undefined) return '<div class="taken"></div>';
  const foe = color === "w" ? "b" : "w", all = (p.taken.match(/../g) ?? []).filter((x) => x[0] === foe).map((x) => x[1]), plus = material(p.fen) * (color === "w" ? 1 : -1);
  const groups = [..."qrbnp"].map((t) => [t, all.filter((x) => x === t).length]).filter(([, n]) => n);
  const text = groups.length ? `Geschlagen: ${groups.map(([t, n]) => `${n} ${n > 1 ? MANY[t] : ONE[t]}`).join(", ")}` : "Noch nichts geschlagen", lead = plus > 0 ? `${plus} ${plus > 1 ? "Punkte" : "Punkt"} mehr auf dem Brett` : "";
  return `<div class="taken" role="img" aria-label="${text}${lead ? `. ${lead}` : ""}" title="${text}${lead ? `. ${lead}` : ""}">${groups.map(([t, n]) => `<span>${piece(t, foe)}${n > 1 ? n : ""}</span>`).join("")}${plus > 0 ? `<b>+${plus}</b>` : ""}</div>`;
}
// Balken ueber dem Brett. names = { w, b }, "Du" wird richtig gebeugt.
const seen = new Map();
export function leadBar(el, alive) {
  let now = "";
  const say = (cp, mate, names) => {
    const who = names[(mate ?? cp) > 0 ? "w" : "b"], du = who === "Du", n = Math.abs(cp);
    if (mate != null) return `${who} ${du ? "kannst" : "kann"} in ${Math.abs(mate)} ${Math.abs(mate) > 1 ? "Zügen" : "Zug"} matt setzen`;
    if (n < 50) return "Ausgeglichen";
    return `${who} ${du ? "stehst" : "steht"} ${n < 150 ? "etwas besser" : n < 400 ? "deutlich besser" : "auf Gewinn"} (+${(n / 100).toFixed(1).replace(".", ",")})`;
  };
  const paint = (r, names) => { el.innerHTML = `<i style="width:${r.share}%"></i><span>${r.end ?? ""}</span>`; el.classList.remove("wait"); if (!r.end) el.lastChild.textContent = say(r.cp, r.mate, names); };
  return async (fen, names, on, force) => { // force: auch wenn der Balken in den Einstellungen aus ist
    el.hidden = !on || (!look.lead && !force); if (el.hidden) { now = ""; return; }
    if (fen === now) return; now = fen;
    if (!seen.has(fen)) {
      const c = new Chess(fen), white = c.turn() === "w";
      if (c.isGameOver()) seen.set(fen, c.isCheckmate() ? { share: white ? 0 : 100, end: "Schachmatt" } : { share: 50, end: "Remis" });
      else {
        el.classList.add("wait"); if (!el.innerHTML) el.innerHTML = '<i style="width:50%"></i><span>Wird berechnet …</span>';
        let r; try { r = await analyse(fen, { depth: 12, movetime: 350, alive: () => alive() && now === fen }); } catch { if (now === fen) { now = ""; el.hidden = true; } return; }
        const l = r?.lines[0]; if (!l) return;
        const s = white ? 1 : -1, share = chance(l); // die Engine rechnet aus Sicht der Seite am Zug
        if (seen.size > 400) seen.clear(); seen.set(fen, { share: Math.round(white ? share : 100 - share), cp: (l.cp ?? 0) * s, mate: l.mate == null ? null : l.mate * s });
      }
    }
    if (alive() && now === fen) paint(seen.get(fen), names);
  };
}
