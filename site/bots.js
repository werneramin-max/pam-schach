import { analyse } from "./engine.js";
// Eigene Bot-Charaktere. Die Elo ist geschaetzt. noise/slip machen schwache Bots menschlich ungenau.
export const BOTS = [
  { name: "Krümel", elo: 400, text: "Vergisst gern, was bedroht ist.", noise: 420, slip: 0.38, depth: 3 },
  { name: "Murmel", elo: 600, text: "Kennt die Regeln, übersieht aber viel.", noise: 290, slip: 0.23, depth: 4 },
  { name: "Tilda", elo: 800, text: "Spielt ordentlich und patzt ab und zu.", noise: 190, slip: 0.12, depth: 4 },
  { name: "Ottokar", elo: 1000, text: "Schlägt zu, wenn du etwas stehen lässt.", noise: 140, slip: 0.07, depth: 5 },
  { name: "Wanda", elo: 1400, text: "Sieht kurze Taktiken zuverlässig.", limit: 1400 },
  { name: "Balduin", elo: 1700, text: "Geduldig und bestraft Ungenauigkeiten.", limit: 1700 },
  { name: "Sturmine", elo: 2000, text: "Macht nur noch selten Fehler.", limit: 2000 },
];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
export const value = (l) => l.mate != null ? (l.mate > 0 ? 3000 - l.mate : -3000 - l.mate) : l.cp;
export async function botMove(level, fen, alive) {
  const b = BOTS[level - 1];
  if (b.limit) return (await analyse(fen, { elo: b.limit, movetime: 400, depth: 14, alive }))?.best;
  const r = await analyse(fen, { depth: b.depth, multipv: 60, alive });
  if (!r) return null;
  if (Math.random() < b.slip) return r.lines[Math.floor(Math.random() * r.lines.length)].move;
  let best = null, top = -Infinity;
  for (const l of r.lines) { const v = Math.max(-1500, Math.min(1500, value(l))) + gauss() * b.noise; if (v > top) { top = v; best = l.move; } }
  return best;
}
