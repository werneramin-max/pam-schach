// Nur zum Testen: antwortet wie die Claude API, kostet nichts. /letzte liefert die letzte Anfrage.
import http from "node:http"; let last = null;
http.createServer(async (q, r) => {
  if (q.url === "/letzte") return r.end(JSON.stringify(last));
  let b = ""; for await (const c of q) b += c; last = { url: q.url, beta: q.headers["anthropic-beta"], key: q.headers["x-api-key"], body: JSON.parse(b) };
  const text = JSON.stringify(last.body.messages.at(-1).content);
  if (/KAPUTT/.test(text)) { r.writeHead(400, { "content-type": "application/json" }); return r.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low" } })); }
  r.writeHead(200, { "content-type": "text/event-stream" }); const ev = (type, x) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...x })}\n\n`), no = /VERBOTEN/.test(text);
  ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: last.body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
  if (!no) { ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    for (const t of ["Schau auf ", "den Bauern e5. <b>Er ist", " ungedeckt.\n\n", "Was greift ihn an?"]) { ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: t } }); await new Promise((f) => setTimeout(f, 120)); }
    ev("content_block_stop", { index: 0 }); }
  ev("message_delta", { delta: { stop_reason: no ? "refusal" : "end_turn", stop_sequence: null }, usage: { output_tokens: 20 } }); ev("message_stop", {}); r.end();
}).listen(8002);
