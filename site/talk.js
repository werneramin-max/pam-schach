import { analyse } from "./engine.js";
// Gespraech mit dem Coach. Die Verlaeufe bleiben nur, bis die Seite neu geladen wird.
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), chats = new Map();
// context() liefert { place, fen, me, moves, shown, info, last: { fen, san } } oder null fuer ein freies Gespraech
export function talkPanel(el, { sb, key, context = () => null, chips, note = "", onAsk = () => {} }) {
  if (!chats.has(key)) chats.set(key, []);
  const log = chats.get(key); let busy = false, alive = true, left = null, stop = null;
  el.innerHTML = `<section class="ask"><h2>Frag den Coach</h2>${note ? `<p class="small muted">${note}</p>` : ""}<div class="chat" role="log" aria-live="polite" aria-label="Gespräch mit dem Coach"></div><div class="asks"></div><form><input name="q" maxlength="600" autocomplete="off" placeholder="Deine Frage" aria-label="Deine Frage an den Coach" enterkeyhint="send"><button class="main">Fragen</button></form><p class="small muted left" role="status"></p></section>`;
  const $ = (s) => el.querySelector(s), box = $(".chat");
  function draw() {
    box.innerHTML = log.map((m) => `<div class="say ${m.who}${m.bad ? " bad" : ""}">${m.text ? esc(m.text).replace(/\n{2,}/g, "<br><br>").replace(/\n/g, "<br>") : '<span class="muted">Der Coach überlegt …</span>'}</div>`).join("");
    box.hidden = !log.length; box.scrollTop = box.scrollHeight;
    $(".asks").innerHTML = busy || log.length ? "" : chips.map((c) => `<button type="button">${c}</button>`).join("");
    $("form button").disabled = busy; $(".left").textContent = left === null ? "" : `Heute noch ${left} ${left === 1 ? "Frage" : "Fragen"}`;
  }
  // Der Schachcomputer rechnet, der Coach erklaert
  async function facts() {
    const x = context(); if (!x) return null;
    const look = async (fen) => (await analyse(fen, { depth: 16, movetime: 900, multipv: 3, alive: () => alive }).catch(() => null))?.lines.map(({ cp, mate, pv }) => ({ cp, mate, pv: pv.slice(0, 6) })) ?? [];
    return { ...x, lines: x.over ? [] : await look(x.fen), last: x.last ? { ...x.last, lines: await look(x.last.fen) } : null };
  }
  async function ask(q) {
    q = q.trim(); if (!q || busy) return; busy = true; onAsk();
    const old = log.filter((m) => !m.bad && m.text), mine = { who: "me", text: q }, a = { who: "coach", text: "" }; log.push(mine, a); $("[name=q]").value = ""; draw();
    try {
      const { data, error } = await sb.functions.invoke("coach", { body: { messages: [...old, mine], context: await facts() } });
      if (error) throw new Error("Der Coach ist gerade nicht erreichbar."); if (data.error) throw new Error(data.error);
      const r = data.body.getReader(), dec = new TextDecoder(); let buf = ""; stop = () => r.cancel().catch(() => {}); if (!alive) { stop(); return; }
      for (;;) {
        const { done, value } = await r.read(); if (done) break; buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n"); buf = parts.pop();
        for (const p of parts) { const d = JSON.parse(p.slice(6)); if (d.error) throw new Error(d.error); if (d.left !== undefined) left = d.left; if (d.text) a.text += d.text; }
        if (alive) draw();
      }
      if (alive && !a.text) throw new Error("Die Verbindung ist abgebrochen. Frag ihn noch einmal.");
    } catch (e) { if (a.text) log.push({ who: "coach", text: e.message, bad: true }); else { a.text = e.message; a.bad = mine.bad = true; } }
    finally { stop = null; busy = false; if (!a.text) log.splice(log.indexOf(mine), 2); if (alive) draw(); }
  }
  $("form").onsubmit = (e) => { e.preventDefault(); ask($("[name=q]").value); };
  $(".asks").onclick = (e) => { const b = e.target.closest("button"); if (b) ask(b.textContent); };
  el.onclick = (e) => e.stopPropagation(); el.onkeydown = (e) => e.stopPropagation(); // Pfeiltasten im Textfeld bewegen nicht das Brett
  draw(); return () => { alive = false; stop?.(); };
}
