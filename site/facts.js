import { Chess } from "./vendor/chess.js";
import { german } from "./notation.js";
// Fragetext zum Einfuegen in Claude. Die Stellung wird hier genauso beschrieben wie in supabase/functions/coach.
const NAME = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame", k: "König" }, side = (s) => (s === "w" ? "Weiß" : "Schwarz");
const PLACE = { bot: "Ich spiele gerade eine Übungspartie gegen einen Bot.", ende: "Die Partie ist vorbei, ich schaue sie mir noch einmal an.", aufgabe: "Ich löse gerade eine Taktikaufgabe.", endspiel: "Ich übe gerade ein Endspiel gegen den Computer." };
function engine(fen, lines, me) {
  return lines.map(({ cp, mate, pv }) => {
    const c = new Chess(fen), sign = c.turn() === me ? 1 : -1, out = pv.map((m) => german(c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san));
    return `- ${out.join(" ")} (${typeof mate === "number" ? `${mate * sign > 0 ? "ich setze" : "der Gegner setzt"} matt in ${Math.abs(mate)}` : `${((cp || 0) * sign / 100).toFixed(1)} Bauern`})`;
  }).join("\n");
}
export function prompt(question, x) {
  const out = ["Du bist mein Schachcoach. Ich bin Anfänger. Antworte auf Deutsch, kurz und mit einfachen Worten, und erkläre mir das Warum."];
  if (x) {
    const c = new Chess(x.fen), pieces = (s) => c.board().flat().filter((p) => p?.color === s).map((p) => `${NAME[p.type]} ${p.square}`).join(", ");
    if (x.place !== "ende") out.push("Verrate mir den besten Zug nicht sofort, sondern gib mir erst einen Hinweis. Nur wenn ich direkt danach frage, sag ihn mir.");
    out.push("Verlass dich auf diese Angaben aus meiner Schach-App statt auf eigenes Rechnen, und schlag nur erlaubte Züge vor:", "", `${PLACE[x.place]} ${x.info}`.trim(),
      `Ich habe ${side(x.me)}. Am Zug ist ${side(c.turn())}${c.turn() === x.me ? " (ich)" : " (der Gegner)"}.${c.isCheckmate() ? " Es ist Schachmatt." : c.isStalemate() ? " Es ist Patt." : c.inCheck() ? " Der König steht im Schach." : ""}`,
      `Stellung (FEN): ${x.fen}`, `Weiß: ${pieces("w")}`, `Schwarz: ${pieces("b")}`, `Erlaubte Züge: ${c.moves().map(german).join(" ") || "keine"}`);
    if (x.lines.length) out.push(`Beste Züge laut Schachcomputer (plus ist gut für mich):\n${engine(x.fen, x.lines, x.me)}`);
    if (x.moves?.length) out.push(`Bisherige Partie: ${x.moves.map((m, i) => `${i % 2 ? "" : `${i / 2 + 1}. `}${german(m)}`).join(" ")}`, `Auf dem Brett ist die Stellung nach ${x.shown} von ${x.moves.length} Halbzügen.`);
    if (x.last) out.push(`Mein letzter Zug: ${german(x.last.san)}.${x.last.lines.length ? ` Davor wären am besten gewesen:\n${engine(x.last.fen, x.last.lines, x.me)}` : ""}`);
  }
  return `${out.join("\n")}\n\nMeine Frage: ${question}`;
}
