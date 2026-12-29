// Coach zum Reden. In Supabase als Edge Function "coach" anlegen. Braucht das Secret ANTHROPIC_API_KEY.
// Der Schachcomputer im Browser liefert die Zuege, hier werden sie geprueft und dem Coach als Fakten mitgegeben.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { Chess } from "npm:chess.js@1.4.0";
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const refuse = (error: string, status = 200) => new Response(JSON.stringify({ error }), { status, headers: { ...cors, "Content-Type": "application/json" } });
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false } });

const SYSTEM = `Du bist der Schachcoach in der App „Pam Schach“, einem gemütlichen Schachcafé. Du redest mit Anfängern, die etwa 600 bis 1000 Elo haben und besser werden wollen.

So antwortest du:
- Auf Deutsch, per Du, freundlich und direkt. Meist reichen zwei bis fünf kurze Sätze. Nur wenn jemand es genauer wissen will, schreibst du mehr.
- Mit einfachen Worten. Fachwörter wie Gabel, Fesselung oder Opposition erklärst du beim ersten Mal in einem halben Satz.
- Züge schreibst du in Worten und nennst das Feld, zum Beispiel „Läufer nach b5“ oder „Dame schlägt auf f7“. Deutsche Kurzform (K, D, T, L, S) nur zusätzlich.
- Reiner Text mit Absätzen. Keine Sternchen, keine Überschriften, keine Tabellen, keine Emojis.
- Erkläre immer das Warum: Was droht, was ist ungedeckt, welcher Plan steckt dahinter. Ein Gedanke, den man sich merken kann, ist mehr wert als eine lange Zugfolge.

So bleibst du bei den Fakten:
- Zu einer Stellung bekommst du Fakten aus der App: die Figuren auf dem Brett, alle erlaubten Züge und die besten Züge laut Schachcomputer. Verlass dich darauf statt auf eigenes Rechnen. Schlag nur Züge vor, die in der Liste der erlaubten Züge stehen, und behaupte nichts über Figuren, die dort nicht stehen.
- Die Bewertung ist in Bauern angegeben, plus ist gut für den Spieler. Nenn Zahlen nur, wenn danach gefragt wird, sonst sag es in Worten.
- Fehlen dir Angaben, sag das, statt zu raten.

Läuft gerade eine Übungspartie, eine Aufgabe oder ein Endspiel, dann verrate den besten Zug nicht sofort. Gib erst einen Hinweis oder stell eine Frage, die zum Zug führt. Fragt jemand ausdrücklich nach dem Zug oder der Lösung, dann sag sie und erkläre sie.

Du bist für Schach und diese App da. Bei anderen Themen antworte kurz und freundlich und lenke zurück zum Schach. Bist du nach dir gefragt: Du bist eine KI (Claude von Anthropic) und arbeitest hier als Coach.`;

const NAME: Record<string, string> = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame", k: "König" };
const german = (san: string) => san.replace(/[NBRQ]/g, (x) => ({ N: "S", B: "L", R: "T", Q: "D" })[x]!);
const PLACE: Record<string, string> = {
  bot: "Es läuft eine Übungspartie gegen einen Bot der App.", ende: "Die Partie ist vorbei, ihr schaut sie euch gemeinsam an.",
  aufgabe: "Der Spieler löst gerade eine Taktikaufgabe.", endspiel: "Der Spieler übt gerade ein Endspiel gegen den Computer.",
};
type Line = { cp?: number | null; mate?: number | null; pv: string[] };
const uci = (m: string) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });

// Bewertung und Zugfolge aus Sicht des Spielers. Unmoegliche Zuege brechen die Folge ab.
function engine(fen: string, lines: Line[], me: string) {
  return lines.slice(0, 3).map((l) => {
    const c = new Chess(fen), sign = c.turn() === me ? 1 : -1, out: string[] = [];
    for (const m of l.pv.slice(0, 6)) { try { out.push(german(c.move(uci(String(m))).san)); } catch { break; } }
    const worth = typeof l.mate === "number" ? `${l.mate * sign > 0 ? "Spieler setzt matt" : "Gegner setzt matt"} in ${Math.abs(l.mate)}` : `${((Number(l.cp) || 0) * sign / 100).toFixed(1)} Bauern`;
    return out.length ? `- ${out.join(" ")} (${worth})` : "";
  }).filter(Boolean).join("\n");
}
// deno-lint-ignore no-explicit-any
function facts(x: any): string {
  if (!x?.fen) return "";
  const c = new Chess(String(x.fen).slice(0, 100)), me = x.me === "b" ? "b" : "w", side = (s: string) => (s === "w" ? "Weiß" : "Schwarz");
  const pieces = (s: string) => c.board().flat().filter((p) => p && p.color === s).map((p) => `${NAME[p!.type]} ${p!.square}`).join(", ");
  const out = [PLACE[x.place] ?? "", x.info ? `Dazu: ${String(x.info).slice(0, 400)}` : "", `Der Spieler hat ${side(me)}. Am Zug ist ${side(c.turn())}${c.turn() === me ? " (der Spieler)" : " (der Gegner)"}.${c.inCheck() ? " Der König steht im Schach." : ""}${c.isCheckmate() ? " Es ist Schachmatt." : c.isStalemate() ? " Es ist Patt." : ""}`,
    `Weiß: ${pieces("w")}`, `Schwarz: ${pieces("b")}`, `Erlaubte Züge: ${c.moves().map(german).join(" ") || "keine"}`];
  if (Array.isArray(x.lines) && x.lines.length) out.push(`Beste Züge laut Schachcomputer:\n${engine(c.fen(), x.lines, me)}`);
  if (Array.isArray(x.moves) && x.moves.length) {
    const g = new Chess(), all: string[] = [];
    for (const [i, m] of x.moves.slice(0, 400).entries()) { const s = g.move(String(m)).san; all.push(`${i % 2 ? "" : `${i / 2 + 1}. `}${german(s)}`); }
    out.push(`Bisherige Partie: ${all.join(" ")}`, `Auf dem Brett ist die Stellung nach ${Math.min(Number(x.shown) || 0, all.length)} von ${all.length} Halbzügen.`);
  }
  if (x.last?.fen && x.last.san) {
    const b = new Chess(String(x.last.fen).slice(0, 100)), f = b.fen(), m = b.move(String(x.last.san));
    out.push(`Letzter Zug des Spielers: ${german(m.san)}. Davor wären laut Schachcomputer am besten gewesen:\n${engine(f, x.last.lines ?? [], me)}`);
  }
  return `<fakten>\n${out.filter(Boolean).join("\n")}\n</fakten>\n\n`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let user: { id: string } | null = null, taken = false;
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    user = (await db.auth.getUser(token)).data.user;
    if (!user) return refuse("Bitte neu anmelden.", 401);
    const id = user.id, key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return refuse("Der Coach ist noch nicht eingerichtet.");

    const body = await req.json(), messages: Anthropic.Beta.BetaMessageParam[] = [];
    for (const m of (Array.isArray(body.messages) ? body.messages : []).slice(-11)) {
      const text = String(m?.text ?? "").trim().slice(0, m?.who === "coach" ? 3000 : 600);
      if (text) messages.push({ role: m.who === "coach" ? "assistant" : "user", content: text });
    }
    while (messages[0]?.role === "assistant") messages.shift();
    const last = messages.at(-1);
    if (last?.role !== "user") return refuse("Schreib dem Coach erst eine Frage.");
    try { last.content = facts(body.context) + last.content; } catch { return refuse("Diese Stellung kann der Coach nicht lesen."); }

    const { data: t, error } = await db.rpc("coach_take", { p_user: id });
    if (error) throw error;
    if (t.error) return refuse(t.error);
    taken = true;

    const client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 90_000 });
    const stream = client.beta.messages.stream({
      model: "claude-opus-5-6", max_tokens: 4000, system: SYSTEM, messages,
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    });
    const enc = new TextEncoder(); let said = false, gone = false;
    const out = new ReadableStream({
      async start(ctl) {
        const send = (o: unknown) => { if (!gone) ctl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`)); };
        try {
          send({ left: t.left });
          for await (const e of stream) if (e.type === "content_block_delta" && e.delta.type === "text_delta") { said = true; send({ text: e.delta.text }); }
          const end = await stream.finalMessage();
          if (end.stop_reason === "refusal") send({ error: "Dazu kann der Coach nichts sagen. Frag ihn etwas anderes." });
          else if (end.stop_reason === "max_tokens") send({ text: " …" });
          else if (!said) send({ error: "Der Coach hat nichts gesagt. Frag ihn noch einmal." });
        } catch (e) {
          if (!gone) console.error("coach", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
          send({ error: e instanceof Anthropic.AuthenticationError ? "Der Schlüssel für den Coach stimmt nicht."
            : e instanceof Anthropic.RateLimitError ? "Beim Coach ist gerade viel los. Versuch es in einer Minute noch einmal."
            : "Der Coach ist gerade nicht erreichbar. Vielleicht ist das Guthaben aufgebraucht." });
        }
        if (!said && !gone) await db.rpc("coach_refund", { p_user: id });
        if (!gone) ctl.close();
      },
      cancel() { gone = true; stream.abort(); }, // Seite verlassen: nicht weiter bezahlen
    });
    return new Response(out, { headers: { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("coach", e);
    if (taken && user) await db.rpc("coach_refund", { p_user: user.id });
    return refuse("Der Coach ist gerade nicht erreichbar.", 500);
  }
});
