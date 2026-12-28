// Prueft geschlagene Figuren und "wer steht besser". Aufruf: node e2e-lead.cjs <Code1,Code2,Code3> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert"), U = "http://localhost:8080/", out = process.argv[3];
(async () => {
  const br = await chromium.launch(), errs = [], codes = process.argv[2].split(",");
  const user = async (n, i) => { const p = await (await br.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: i ? "light" : "dark" })).newPage(); p.setDefaultTimeout(12000); p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept());
    await p.goto(U + "#/start/" + codes[i]); for (const [k, v] of [["username", n], ["email", n + "@t.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v); await p.click("form button"); await p.waitForSelector("text=800 Elo"); return p; };
  const a = await user("Leo", 0), b = await user("Lena", 1), c = await user("Lars", 2);
  const rpc = (p, f, x = {}) => p.evaluate(async ([f, x]) => { const { SUPABASE_KEY: k } = await import("/config.js"), t = JSON.parse(Object.entries(localStorage).find(([n]) => /auth-token/.test(n))[1]).access_token; return (await fetch("/rest/v1/rpc/" + f, { method: "POST", headers: { apikey: k, authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify(x) })).json().catch(() => null); }, [f, x]);
  const label = (p, w) => p.locator(`#${w} .taken`).getAttribute("aria-label");
  // Zaehlung: en passant, Umwandlung, Schlagen einer umgewandelten Dame
  const t = await a.evaluate(async () => { const { after, material } = await import("/lead.js"), { Chess } = await import("/vendor/chess.js"); const run = (ms) => { const c = new Chess(); let p = { taken: "" }; for (const m of ms) p = after(p, c.move(m), c.fen()); return [p.taken, material(p.fen)]; };
    return [run(["e4", "a6", "e5", "d5", "exd6"]), run(["h4", "g5", "hxg5", "h6", "gxh6", "Nf6", "h7", "Rg8", "hxg8=Q"]), run(["h4", "g5", "hxg5", "h6", "gxh6", "Nf6", "h7", "Rg8", "hxg8=Q", "Nxg8"])]; });
  assert.deepEqual(t, [["bp", 1], ["bpbpbr", 15], ["bpbpbrwq", 6]]); console.log("ok Zählung mit en passant und Umwandlung");
  // Uebungspartie mit vorbereiteter Stellung
  await a.goto(U + "#/bots"); await a.waitForSelector("text=Neue Partie"); await a.evaluate(() => { const id = JSON.parse(Object.entries(localStorage).find(([n]) => /auth-token/.test(n))[1]).user.id; localStorage.setItem("pam-bot-" + id, JSON.stringify({ id: crypto.randomUUID(), level: 3, color: "w", coach: false, placement: false, moves: ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qe5+", "Be2", "Qxe2+", "Ngxe2", "a6"] })); });
  await a.goto(U + "#/bot"); await a.waitForSelector(".lead >> text=/Du stehst (auf Gewinn|deutlich besser) \\(\\+/"); assert.equal(await label(a, "bottom"), "Geschlagen: 1 Dame, 1 Bauer. 6 Punkte mehr auf dem Brett"); assert.equal(await label(a, "top"), "Geschlagen: 1 Läufer, 1 Bauer"); console.log("ok Übungspartie:", await a.textContent(".lead")); await a.screenshot({ path: out + "/vorsprung.png" });
  await a.click("[data-go=start]"); await a.waitForSelector(".lead >> text=Ausgeglichen"); assert.equal(await label(a, "bottom"), "Noch nichts geschlagen");
  await a.goto(U + "#/einstellungen"); await a.uncheck("[data-tick=lead]"); await a.goto(U + "#/bot"); await a.waitForSelector("#bottom .taken b"); await a.waitForTimeout(800); assert.equal(await a.locator(".lead").isVisible(), false); await a.goto(U + "#/einstellungen"); await a.check("[data-tick=lead]"); console.log("ok Abschalten");
  // Gewertet gegen Bot und Einstufung: Figuren ja, Computer nein
  await a.goto(U + "#/bots"); await a.check("[name=mode][value=rated]"); await a.click("[data-level='1']"); await a.waitForSelector("text=Gewertete Partie"); await a.waitForTimeout(1200); assert.equal(await a.locator(".lead").isVisible(), false); assert.equal(await a.locator(".taken").count(), 2); await a.click("text=Abbrechen");
  // Duell: Spieler sehen nur Figuren, Zuschauer auch die Bewertung, nach dem Ende alle
  const gid = await rpc(c, "accept_challenge", { p_id: await rpc(b, "create_challenge", { p_to: "Lars", p_rated: false, p_color: "w", p_minutes: null, p_inc: 0 }) }); await rpc(a, "friend_add", { p_name: "Lena" }); await rpc(b, "friend_add", { p_name: "Leo" }); await rpc(b, "friend_add", { p_name: "Lars" }); await rpc(c, "friend_add", { p_name: "Lena" });
  await Promise.all([b.goto(U + "#/partie/" + gid), c.goto(U + "#/partie/" + gid), a.goto(U + "#/zuschauen/" + gid)]);
  const mv = async (p, f, t) => { await p.waitForSelector("text=Du bist am Zug."); await p.click(`[data-sq=${f}]`); await p.click(`[data-sq=${t}].to`); };
  await mv(b, "e2", "e4"); await mv(c, "d7", "d5"); await mv(b, "e4", "d5"); await mv(c, "d8", "d5"); await mv(b, "b1", "c3"); await mv(c, "d5", "a2"); await mv(b, "a1", "a2");
  await a.waitForSelector(".lead >> text=/Lena steht .*\\(\\+/"); await a.waitForFunction(() => /1 Dame, 1 Bauer/.test(document.querySelector("#bottom .taken").ariaLabel)); await c.waitForFunction(() => /1 Dame, 1 Bauer. 8 Punkte mehr/.test(document.querySelector("#top .taken").ariaLabel)); assert.match(await label(c, "bottom"), /^Geschlagen: 2 Bauern$/);
  for (const p of [b, c]) assert.equal(await p.locator(".lead").isVisible(), false); assert.equal(await rpc(b, "watch_game", { p_id: gid }), null); console.log("ok Duell: nur Zuschauer sieht die Bewertung:", await a.textContent(".lead")); await a.screenshot({ path: out + "/vorsprung-zuschauen.png" });
  await c.click("[data-act=resign]"); await c.waitForSelector(".lead >> text=/Lena steht/"); await b.waitForSelector(".lead >> text=/Du stehst/"); console.log("ok Nach dem Ende für beide");
  await b.setViewportSize({ width: 390, height: 844 }); assert.equal(await b.evaluate(() => document.documentElement.scrollWidth), 390); await b.screenshot({ path: out + "/vorsprung-handy.png" });
  assert.deepEqual(errs, []); console.log("VORSPRUNG OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
