import { analyse } from "./engine.js";
// Eigene Bot-Charaktere. Nummer = Platz in dieser Liste und fuer immer fest (gespeicherte Partien), neue Bots kommen hinten dazu.
// Dieselben Elo-Werte stehen in bot_elo() in supabase/etappe-10.sql. Die Abstaende ab 1000 sind mit dev/match-bots.mjs gemessen.
// Die Elo ist geschaetzt. noise/slip machen schwache Bots menschlich ungenau.
export const BOTS = [
  { name: "Krümel", elo: 400, text: "Vergisst gern, was bedroht ist.", noise: 420, slip: 0.38, depth: 3 },
  { name: "Murmel", elo: 600, text: "Kennt die Regeln, übersieht aber viel.", noise: 290, slip: 0.23, depth: 4 },
  { name: "Tilda", elo: 800, text: "Spielt ordentlich und patzt ab und zu.", noise: 190, slip: 0.12, depth: 4 },
  { name: "Ottokar", elo: 1000, text: "Schlägt zu, wenn du etwas stehen lässt.", noise: 140, slip: 0.07, depth: 5 },
  { name: "Wanda", elo: 1400, text: "Sieht kurze Taktiken zuverlässig.", noise: 73, slip: 0.033, depth: 5 },
  { name: "Balduin", elo: 1700, text: "Geduldig und bestraft Ungenauigkeiten.", noise: 38, slip: 0.014, depth: 5 },
  { name: "Sturmine", elo: 2000, text: "Macht nur noch selten Fehler.", noise: 22, slip: 0.005, depth: 6 },
  { name: "Fridolin", elo: 850, text: "Stürmt los und vergisst dabei die Deckung.", noise: 178, slip: 0.107, depth: 4 },
  { name: "Lotti", elo: 900, text: "Holt gern früh die Dame heraus.", noise: 165, slip: 0.095, depth: 4 },
  { name: "Kasimir", elo: 950, text: "Tauscht alles ab, was er kriegen kann.", noise: 152, slip: 0.082, depth: 5 },
  { name: "Henriette", elo: 1050, text: "Verliert nur noch selten einfach so eine Figur.", noise: 130, slip: 0.065, depth: 5 },
  { name: "Anton", elo: 1100, text: "Baut ruhig auf und wartet auf deinen Fehler.", noise: 120, slip: 0.06, depth: 5 },
  { name: "Rosalie", elo: 1150, text: "Findet Gabeln, übersieht aber lange Pläne.", noise: 110, slip: 0.055, depth: 5 },
  { name: "Gregor", elo: 1200, text: "Steht solide und rechnet zwei Züge voraus.", noise: 102, slip: 0.05, depth: 5 },
  { name: "Mathilda", elo: 1250, text: "Nutzt fast jede ungedeckte Figur aus.", noise: 94, slip: 0.045, depth: 5 },
  { name: "Leopold", elo: 1300, text: "Macht Druck und lässt wenig zu.", noise: 86, slip: 0.04, depth: 5 },
  { name: "Viola", elo: 1350, text: "Rechnet genau und verschenkt kaum etwas.", noise: 79, slip: 0.037, depth: 5 },
];
export const LADDER = BOTS.map((b, i) => [b, i]).sort((x, y) => x[0].elo - y[0].elo); // [Bot, Platz], schwach nach stark
export const BOT_PIECE = "pnbrnqkpnbpnbrnrq";
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
export const value = (l) => l.mate != null ? (l.mate > 0 ? 3000 - l.mate : -3000 - l.mate) : l.cp;
export async function botMove(level, fen, alive) {
  const b = BOTS[level - 1];
  const r = await analyse(fen, { depth: b.depth, multipv: 60, alive });
  return r && choose(b, r.lines);
}
export function choose(b, lines) {
  if (Math.random() < b.slip) return lines[Math.floor(Math.random() * lines.length)].move;
  let best = null, top = -Infinity;
  for (const l of lines) { const v = Math.max(-1500, Math.min(1500, value(l))) + gauss() * b.noise; if (v > top) { top = v; best = l.move; } }
  return best;
}
