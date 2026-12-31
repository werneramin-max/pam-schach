// Prueft gewertete Bot-Partien. Aufruf: node e2e-rated.cjs <Code1,Code2> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert");
const U = "http://localhost:8080/", out = process.argv[3], codes = process.argv[2].split(",");
(async () => {
  const br = await chromium.launch(), errs = [];
  const join = async (name, code) => { const p = await (await br.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept()); p.setDefaultTimeout(15000);
    await p.goto(U + "#/start/" + code); for (const [k, v] of [["username", name], ["email", name + "@t.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v); await p.click("form button"); await p.waitForSelector("text=800 Elo"); return p; };
  const p = await join("Rita", codes[0]), q = await join("Quirin", codes[1]);
  const call = (pg, path, body) => pg.evaluate(async ([path, body]) => { const t = JSON.parse(Object.entries(localStorage).find(([k]) => /auth-token/.test(k))[1]).access_token; const { SUPABASE_KEY } = await import("/config.js"); const r = await fetch(path, { method: "POST", headers: { apikey: SUPABASE_KEY, authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, data: await r.json().catch(() => null) }; }, [path, body]);
  const rpc = (pg, f, a = {}) => call(pg, "/rest/v1/rpc/" + f, a), move = (pg, bot, ply, from, to) => call(pg, "/functions/v1/move", { bot, ply, from, to }).then((r) => r.data.error);
  const begin = async () => { await p.goto(U + "#/bots"); await p.waitForSelector("text=Neue Partie"); await p.check("[name=mode][value=rated]"); };
  const mv = async (f, t) => { await p.waitForSelector("text=Du bist am Zug."); await p.click(`[data-sq=${f}]`); await p.click(`[data-sq=${t}].to`); };
  const count = (n) => p.waitForFunction((n) => document.querySelectorAll(".moves button").length === n, n);

  await begin(); assert.equal(await p.locator("#coach").isVisible(), false); assert.match(await p.locator(".gain").first().innerText(), /Sieg \+4, Remis −16, Niederlage −36/); await p.screenshot({ path: out + "/gewertet-wahl.png", fullPage: true });
  await p.click("[data-level='1']"); await p.waitForSelector("text=Gewertete Partie"); assert.equal(await p.locator("[data-act=tip],[data-act=coach],[data-act=back]").count(), 0);
  await mv("e2", "e4"); await count(2); await p.waitForSelector("text=Du bist am Zug."); console.log("ok Start ohne Coach, Bot zieht");
  let live; for (let i = 0; i < 50 && live?.moves.length !== 2; i++) { live = (await rpc(p, "bot_status")).data.live; await p.waitForTimeout(100); } assert.equal(live.moves.length, 2);
  await p.evaluate(() => localStorage.removeItem(Object.keys(localStorage).find((k) => k.startsWith("pam-bot-")) ?? "x")); await p.reload(); await count(2); console.log("ok Partie liegt auf dem Server");
  // Schummelversuche
  assert.match(await move(p, live.id, 2, "a1", "a8"), /nicht erlaubt/); assert.match(await move(p, live.id, 0, "d2", "d4"), /geändert/); assert.match(await move(q, live.id, 2, "d2", "d4"), /beendet/);
  assert.match((await rpc(p, "start_rated_bot", { p_level: 1, p_color: "w" })).data.message, /offene gewertete/); assert.match((await rpc(q, "resign_bot", { p_id: live.id })).data.message, /beendet/);
  for (const [f, a] of [["finish_bot", { p_id: live.id, p_score: 1 }], ["apply_bot_move", { p_id: live.id, p_user: live.id, p_ply: 2, p_san: "d4", p_score: 1 }]]) assert.ok((await rpc(p, f, a)).status >= 401, f);
  await rpc(p, "save_bot_game", { p_id: live.id, p_level: 7, p_color: "w", p_moves: ["e4"], p_score: 1, p_placement: false }); assert.equal((await rpc(p, "bot_status")).data.elo, 800); console.log("ok Schummelversuche abgewiesen");
  // Verbindung faellt aus: Zug wird zurueckgenommen, danach geht es weiter
  await p.route("**/functions/v1/move", (r) => r.abort()); await mv("d2", "d4"); await p.waitForSelector("text=kam nicht an"); await p.unroute("**/functions/v1/move"); await count(2);
  let slow = true; await p.route("**/functions/v1/move", async (r) => { if (slow) { slow = false; await new Promise((x) => setTimeout(x, 3000)); } r.continue(); }); await mv("d2", "d4"); await p.waitForTimeout(2200); assert.equal(await p.locator(".moves button").count(), 3); await count(4); await p.unroute("**/functions/v1/move"); console.log("ok Bot antwortet erst nach dem Speichern"); await p.waitForSelector("text=Du bist am Zug."); console.log("ok Verbindungsabbruch");
  await p.click("[data-act=resign]"); await p.waitForSelector("text=Deine Elo: 764 (−36)"); await p.screenshot({ path: out + "/gewertet-ende.png" }); console.log("ok Aufgeben kostet 36");
  // Neuer Bot (Viola, 1350) zaehlt mit seiner Elo, unbekannte Nummern nicht
  for (const l of [0, 18, null]) assert.match((await rpc(q, "start_rated_bot", { p_level: l, p_color: "w" })).data.message, /gibt es nicht/);
  const vio = (await rpc(q, "start_rated_bot", { p_level: 17, p_color: "w" })).data; assert.equal(await move(q, vio, 0, "e2", "e4"), null); assert.equal(await move(q, vio, 1, "e7", "e5"), null); assert.equal(await move(q, vio, 2, "d2", "d4"), null); assert.equal((await rpc(q, "resign_bot", { p_id: vio })).data.elo, 798); console.log("ok neuer Bot gewertet");
  // Sieg durch Schaefermatt, letzter Zug in der App
  const id = (await rpc(p, "start_rated_bot", { p_level: 1, p_color: "w" })).data; let n = 0;
  for (const [f, t] of [["e2", "e4"], ["e7", "e5"], ["d1", "h5"], ["b8", "c6"], ["f1", "c4"], ["g8", "f6"]]) assert.equal(await move(p, id, n++, f, t), null);
  await p.goto(U + "#/bots"); await p.click("[data-live]"); await count(6); await mv("h5", "f7"); await p.waitForSelector("text=Du hast gewonnen: Schachmatt"); await p.waitForSelector("text=Deine Elo: 768 (+4)"); await p.waitForSelector("[data-act=analyse]"); console.log("ok Matt bringt 4");
  // Niederlage als Schwarz und Abbruch ohne Wertung
  const id2 = (await rpc(q, "start_rated_bot", { p_level: 7, p_color: "b" })).data; n = 0; let r; for (const [f, t] of [["e2", "e4"], ["e7", "e5"], ["d1", "h5"], ["b8", "c6"], ["f1", "c4"], ["g8", "f6"], ["h5", "f7"]]) r = await call(q, "/functions/v1/move", { bot: id2, ply: n++, from: f, to: t }); assert.deepEqual([r.data.over, r.data.delta], [true, 0]);
  await begin(); await p.click("[data-level='3']"); await p.click("text=Abbrechen"); await p.waitForSelector("text=Letzte Bot-Partien"); assert.equal((await rpc(p, "bot_status")).data.elo, 768); assert.equal(await p.locator("text=, gewertet").count(), 2); console.log("ok Abbruch vor dem Start kostet nichts");
  await p.goto(U + "#/rangliste"); await p.waitForSelector("tr.me"); assert.equal((await p.locator("tr.me").innerText()).replace(/\s+/g, " ").trim(), "2 Rita 768 1 0 1"); console.log("ok Rangliste");
  const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await p.context().storageState() }), mp = await m.newPage(); await mp.goto(U + "#/bots"); await mp.check("[name=mode][value=rated]"); assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth), 390); await mp.screenshot({ path: out + "/gewertet-handy.png" });
  assert.deepEqual(errs, []); console.log("GEWERTET OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
