// Prueft Bots, Coach, Analyse und Einstufung. Aufruf: node e2e-bots.cjs <Einladungscode> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert");
const U = "http://localhost:8080/", out = process.argv[3];
(async () => {
  const br = await chromium.launch(), errs = [], p = await (await br.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" })).newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept()); p.setDefaultTimeout(20000);
  await p.goto(U + "#/start/" + process.argv[2]);
  for (const [k, v] of [["username", "Botti"], ["email", "botti@t.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v);
  await p.click("form button"); await p.waitForSelector("text=800 Elo");
  await p.goto(U + "#/bots"); await p.waitForSelector("text=Partie 1 von 2"); await p.screenshot({ path: out + "/bots.png", fullPage: true });
  // Leiter: schwach nach stark, gleiche Werte wie auf dem Server
  const fs = require("fs"), elos = [...fs.readFileSync(__dirname + "/../site/bots.js", "utf8").matchAll(/elo: (\d+)/g)].map((m) => +m[1]), server = fs.readFileSync(__dirname + "/../supabase/etappe-10.sql", "utf8").match(/array\[([^\]]+)\]/)[1].split(",").map(Number); assert.deepEqual(elos, server);
  const shown = await p.locator("[data-level]").evaluateAll((l) => l.map((b) => [+b.dataset.level, +b.parentElement.querySelector(".muted").textContent.match(/\d+/)[0]])); assert.equal(shown.length, 17); shown.forEach(([l, e], i) => { assert.equal(elos[l - 1], e); assert(!i || e > shown[i - 1][1]); }); console.log("ok 17 Bots, nach Elo sortiert");
  const mv = async (f, t) => { await p.waitForSelector("text=Du bist am Zug."); await p.click(`[data-sq=${f}]`); await p.click(`[data-sq=${t}].to`); };
  // Coach: Tipp in zwei Stufen
  await p.click("[data-level='1']"); await p.waitForSelector("[data-act=tip]"); await p.click("[data-act=tip]"); await p.waitForSelector(".sq.hint"); await p.click("[data-act=tip]"); await p.waitForFunction(() => document.querySelectorAll(".sq.hint").length === 2); console.log("ok Tipp:", await p.textContent("#talk"));
  // Dame einstellen: vorbereitete Stellung, Coach muss warnen, Bot wartet
  const set = async (moves, extra = {}) => { await p.goto(U + "#/bots"); await p.waitForSelector("text=Neue Partie"); await p.evaluate(([m, x]) => { const k = Object.keys(localStorage).find((k) => k.startsWith("pam-bot-")); localStorage.setItem(k, JSON.stringify({ id: crypto.randomUUID(), level: 1, color: "w", coach: true, placement: false, moves: m, ...x })); }, [moves, extra]); await p.goto(U + "#/bot"); await p.waitForSelector("text=Du bist am Zug."); };
  await set(["e4", "e5", "Qh5", "Nc6"]); await mv("h5", "g5"); await p.waitForSelector("text=Schau noch einmal hin"); console.log("ok Warnung:", await p.textContent("#talk"));
  await p.waitForSelector("text=Du entscheidest"); assert.match(await p.textContent("#talk"), /Dame.*ungedeckt.*mit der Dame/); await p.screenshot({ path: out + "/coach.png" });
  await p.click("#talk [data-act=back]"); await p.waitForSelector("[data-sq=h5] svg"); assert.equal(await p.locator(".moves button").count(), 4); console.log("ok Zurücknehmen");
  await p.reload(); await p.waitForSelector("[data-sq=h5] svg"); console.log("ok Partie überlebt Neuladen");
  await p.click("[data-act=coach]"); assert.equal(await p.locator("[data-act=tip]").count(), 0); await mv("f1", "c4"); await p.waitForFunction(() => document.querySelectorAll(".moves button").length === 6); console.log("ok Coach aus, Bot zieht");
  // Matt und Analyse
  await set(["e4", "e5", "Qh5", "Nc6", "Qg5", "a6", "Qh5", "a5", "Bc4", "Nf6"]); await mv("h5", "f7"); await p.waitForSelector("text=Du hast gewonnen: Schachmatt");
  await p.click("[data-act=analyse]"); await p.waitForSelector("text=Das kannst du verbessern", { timeout: 40000 }); await p.click(".spot button >> nth=0"); await p.waitForSelector("text=Was ist passiert?"); assert.equal(await p.locator(".arrows polyline").count(), 2); console.log("ok Analyse:", await p.textContent(".why")); await p.screenshot({ path: out + "/analyse.png", fullPage: true }); await p.click("[data-play=bad]"); await p.waitForSelector("#cap:has-text('2. Gegner')");
  // Einstufung: kein Coach, zwei Niederlagen ergeben 500
  for (const n of [1, 2]) {
    await p.goto(U + "#/bots"); await p.click("[data-place]"); await p.waitForSelector("text=Einstufung"); assert.equal(await p.locator("[data-act=tip],[data-act=coach],[data-act=back]").count(), 0);
    for (const [f, t] of n === 1 ? [["e2", "e4"], ["d2", "d4"]] : [["a7", "a6"], ["h7", "h6"]]) await mv(f, t); await p.waitForFunction(() => document.querySelectorAll(".moves button").length > 3); await p.click("[data-act=resign]"); await p.waitForSelector(n === 1 ? "text=Eine Partie fehlt noch" : "text=etwa 500 Elo");
  }
  await p.goto(U + "#/"); await p.waitForSelector("text=500 Elo"); await p.goto(U + "#/bots"); await p.waitForSelector("text=Letzte Bot-Partien"); assert.equal(await p.locator("[data-place]").count(), 0); await p.click("[data-old='0']"); await p.waitForSelector("text=Du hast verloren"); console.log("ok Einstufung 500, alte Partie ansehen");
  const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await p.context().storageState() }), mp = await m.newPage(); await mp.goto(U + "#/bots"); await mp.waitForSelector("text=Neue Partie"); assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth), 390); await mp.screenshot({ path: out + "/bots-handy.png" });
  assert.deepEqual(errs, []); console.log("BOTS OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
