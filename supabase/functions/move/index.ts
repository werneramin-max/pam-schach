// Prueft jeden Zug auf dem Server. In Supabase als Edge Function "move" anlegen.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { Chess } from "npm:chess.js@1.4.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (error: string | null, status = 200) =>
  new Response(JSON.stringify({ error }), { status, headers: { ...cors, "Content-Type": "application/json" } });

const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false } });

function outcome(c: Chess): [string | null, string | null] {
  if (c.isCheckmate()) return [c.turn() === "w" ? "0-1" : "1-0", "checkmate"];
  if (c.isStalemate()) return ["1/2-1/2", "stalemate"];
  if (c.isInsufficientMaterial()) return ["1/2-1/2", "material"];
  if (c.isThreefoldRepetition()) return ["1/2-1/2", "repetition"];
  if (c.isDrawByFiftyMoves()) return ["1/2-1/2", "fifty"];
  return [null, null];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply("Bitte neu anmelden.", 401);

    const { game, bot, ply, from, to, promotion } = await req.json();
    if (bot) { // gewertete Partie gegen einen Bot: Zuege beider Seiten kommen vom Browser des Spielers
      const { data: l } = await db.from("bot_live").select("color,moves").eq("id", bot).eq("user_id", user.id).maybeSingle();
      if (!l) return reply("Die Partie ist schon beendet.");
      if (l.moves.length !== ply) return reply("Die Stellung hat sich geändert.");
      const c = new Chess();
      for (const san of l.moves) c.move(san);
      let m;
      try { m = c.move({ from, to, promotion }); } catch { return reply("Dieser Zug ist nicht erlaubt."); }
      const [end] = outcome(c);
      const { data, error } = await db.rpc("apply_bot_move", {
        p_id: bot, p_user: user.id, p_ply: ply, p_san: m.san,
        p_score: !end ? null : end === "1/2-1/2" ? 0.5 : (end === "1-0") === (l.color === "w") ? 1 : 0,
      });
      if (error) throw error;
      return new Response(JSON.stringify(data), { headers: { ...cors, "Content-Type": "application/json" } });
    }
    const { data: g } = await db.from("games").select("white,black,moves,status").eq("id", game).maybeSingle();
    if (!g || (g.white !== user.id && g.black !== user.id)) return reply("Partie nicht gefunden.", 404);
    if (g.status !== "active") return reply("Die Partie ist schon beendet.");
    if (g.moves.length !== ply) return reply("Die Stellung hat sich geändert.");
    if (user.id !== (ply % 2 === 0 ? g.white : g.black)) return reply("Du bist nicht am Zug.");

    const chess = new Chess();
    for (const san of g.moves) chess.move(san);
    let move;
    try { move = chess.move({ from, to, promotion }); } catch { return reply("Dieser Zug ist nicht erlaubt."); }
    const [result, reason] = outcome(chess);
    const { data, error } = await db.rpc("apply_move", {
      p_game: game, p_user: user.id, p_ply: ply, p_san: move.san, p_from: move.from, p_to: move.to,
      p_fen: chess.fen(), p_result: result, p_reason: reason,
    });
    if (error) throw error;
    return reply(data);
  } catch (e) {
    console.error(e);
    return reply("Serverfehler, bitte noch einmal versuchen.", 500);
  }
});
