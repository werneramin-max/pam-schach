// Prueft das Zuschauen bei Freunden. Aufruf: node e2e-watch.cjs <Code1,Code2,Code3> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert"), U = "http://localhost:8080/", out = process.argv[3];
(async () => {
  const br = await chromium.launch(), errs = [], codes = process.argv[2].split(",");
  const user = async (n, i) => { const p = await (await br.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); p.setDefaultTimeout(12000); p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept());
    await p.goto(U + "#/start/" + codes[i]); for (const [k, v] of [["username", n], ["email", n + "@t.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v); await p.click("form button"); await p.waitForSelector("text=800 Elo"); return p; };
  const a = await user("Wilma", 0), b = await user("Willi", 1), c = await user("Xaver", 2); // Wilma schaut Willi zu, Xaver ist mit niemandem befreundet
  const rpc = (p, f, x = {}) => p.evaluate(async ([f, x]) => { const { SUPABASE_KEY: k } = await import("/config.js"), t = JSON.parse(Object.entries(localStorage).find(([n]) => /auth-token/.test(n))[1]).access_token; return (await fetch("/rest/v1/rpc/" + f, { method: "POST", headers: { apikey: k, authorization: "Bearer " + t, "content-type": "application/json" }, body: JSON.stringify(x) })).json().catch(() => null); }, [f, x]);
  const mv = async (p, f, t) => { await p.waitForSelector("text=Du bist am Zug."); await p.click(`[data-sq=${f}]`); await p.click(`[data-sq=${t}].to`); };
  const count = (p, n) => p.waitForFunction((n) => document.querySelectorAll(".moves button").length === n, n);
  await rpc(a, "friend_add", { p_name: "Willi" }); await rpc(b, "friend_add", { p_name: "Wilma" });
  const watch = async (text) => { await a.goto(U + "#/laeuft"); await a.waitForSelector("text=Freunde spielen gerade"); await a.waitForSelector(`#lists >> text=${text}`); await a.screenshot({ path: out + "/zuschauen-start.png" }); await a.click("[data-watch]"); await a.waitForSelector("text=Du schaust zu"); };
  // Uebungspartie: Zuege kommen live an, Zuruecknehmen auch, Zuschauer kann nicht ziehen
  await b.goto(U + "#/bots"); await b.uncheck("#coach"); await b.click("[data-level='3']"); await mv(b, "e2", "e4"); await count(b, 2);
  await watch("Übungspartie"); await count(a, 2); await mv(b, "d2", "d4"); await count(b, 4); await count(a, 4); await a.click("[data-sq=a2]"); assert.equal(await a.locator(".sq.to").count(), 0); await b.click("[data-act=back]"); await count(a, 2);
  const pid = a.url().split("/").pop(); assert.equal(await rpc(c, "watch_game", { p_id: pid }), null); assert.equal((await rpc(c, "friends_live")).games.length, 0);
  await mv(b, "d2", "d4"); await count(b, 4); await b.click("[data-act=resign]"); await a.waitForSelector("text=Tilda hat gewonnen"); console.log("ok Übungspartie live, Fremde sehen nichts");
  await a.goto(U + "#/laeuft"); await a.waitForSelector("text=Laufende Partien"); assert.equal(await a.locator("[data-watch]").count(), 0);
  // Einstufung
  await b.goto(U + "#/bots"); await b.click("[data-place]"); await mv(b, "e2", "e4"); await count(b, 2); await watch("Einstufung"); await count(a, 2); await mv(b, "d2", "d4"); await count(b, 4); await b.click("[data-act=resign]"); await a.waitForSelector("text=hat gewonnen"); console.log("ok Einstufung");
  // Gewertete Bot-Partie
  await b.goto(U + "#/bots"); await b.check("[name=mode][value=rated]"); await b.click("[data-level='1']"); await mv(b, "e2", "e4"); await count(b, 2); await watch("Gewertet gegen einen Bot"); await count(a, 2); await mv(b, "d2", "d4"); await count(b, 4); await b.waitForTimeout(600); await b.click("[data-act=resign]"); await a.waitForSelector("text=Krümel hat gewonnen"); console.log("ok Gewertete Bot-Partie");
  // Duell gegen jemanden, mit dem Wilma nicht befreundet ist, mit Uhr
  const ch = await rpc(b, "create_challenge", { p_to: "Xaver", p_rated: true, p_color: "w", p_minutes: 10, p_inc: 0 }), gid = await rpc(c, "accept_challenge", { p_id: ch });
  await Promise.all([b.goto(U + "#/partie/" + gid), c.goto(U + "#/partie/" + gid)]); await mv(b, "e2", "e4"); await mv(c, "e7", "e5"); await watch("Xaver"); await count(a, 2); await mv(b, "g1", "f3"); await count(a, 3); await a.waitForSelector(".clock.on[data-c=b]"); await a.screenshot({ path: out + "/zuschauen.png" });
  await a.click("[data-go='-1']"); await mv(c, "b8", "c6"); await count(a, 4); assert.equal(await a.getAttribute(".moves .cur", "data-ply"), "2"); console.log("ok Duell mit Uhr, Zurückblättern bleibt stehen");
  // Abschalten: Gegner will keine Zuschauer
  await rpc(c, "set_watchable", { p_on: false }); await a.waitForSelector("text=Hier geht es nicht weiter"); assert.equal((await rpc(a, "friends_live")).games.length, 0); await rpc(c, "set_watchable", { p_on: true });
  await b.goto(U + "#/freunde"); await b.waitForSelector("#friends .row"); await b.uncheck("#watchable"); await b.waitForSelector("text=Niemand kann dir"); assert.equal(await rpc(a, "watch_game", { p_id: gid }), null); await b.reload(); await b.waitForFunction(() => !document.querySelector("#watchable").checked); await b.check("#watchable"); await b.waitForSelector("text=können dir jetzt"); console.log("ok Abschalten");
  await a.goto(U + "#/"); await a.goto(U + "#/zuschauen/" + gid); await count(a, 4); await b.goto(U + "#/partie/" + gid); await b.waitForSelector("[data-act=resign]"); await b.click("[data-act=resign]"); await a.waitForSelector("text=Xaver hat gewonnen: Aufgabe");
  await rpc(b, "share_bot", { p_id: gid, p_level: 1, p_color: "w", p_moves: ["<img>"], p_placement: false, p_score: null }); assert.equal((await rpc(a, "friends_live")).games.length, 0);
  await a.setViewportSize({ width: 390, height: 844 }); assert.equal(await a.evaluate(() => document.documentElement.scrollWidth), 390); await a.screenshot({ path: out + "/zuschauen-handy.png" });
  await rpc(a, "friend_remove", { p_name: "Willi" }); assert.equal(await rpc(a, "watch_game", { p_id: gid }), null); console.log("ok Nach Ende der Freundschaft nichts mehr sichtbar");
  assert.deepEqual(errs, []); console.log("ZUSCHAUEN OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
