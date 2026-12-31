// Prueft die Freundesliste mit drei Konten. Aufruf: node e2e-friends.cjs <Code1,Code2,Code3> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert"), U = "http://localhost:8080/", out = process.argv[3];
(async () => {
  const br = await chromium.launch(), errs = [], codes = process.argv[2].split(",");
  const user = async (n, i) => { const p = await (await br.newContext({ viewport: { width: 1280, height: 1000 }, colorScheme: "dark" })).newPage(); p.setDefaultTimeout(9000); p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept()); await p.goto(U + "#/start/" + codes[i]); for (const [k, v] of [["username", n], ["email", n + "@f.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v); await p.click("form button"); await p.waitForSelector("text=800 Elo"); return p; };
  const [a, b, c] = await Promise.all(["Fanny", "Fritz", "Fiona"].map(user));
  const tab = (p, id) => p.click("#tab-" + id);
  await Promise.all([a, b, c].map((p) => tab(p, "freunde")));
  const add = async (p, n) => { await p.fill("#add input", n); await p.click("#add button"); };
  await add(a, "niemand"); await a.waitForSelector("text=Diesen Spieler gibt es nicht."); await add(a, "fanny"); await a.waitForSelector("text=Das bist du selbst."); assert.equal(await a.locator("#pick button").count(), 0);
  await add(a, "fritz"); await a.waitForSelector("#friends >> text=Anfrage verschickt"); await b.waitForSelector("text=möchte mit dir befreundet sein"); assert.equal(await a.locator("#pick button").count(), 0); await b.screenshot({ path: out + "/anfrage.png" }); console.log("ok Anfrage kommt an, noch keine Freunde");
  await b.click("[data-friend=Fanny]"); await tab(b, "neu"); await tab(a, "neu"); await b.waitForSelector("#pick [data-to=Fanny][aria-pressed=true]"); await a.waitForSelector("#pick [data-to=Fritz][aria-pressed=true]"); assert.equal(await a.inputValue("[name=to]"), "Fritz"); console.log("ok befreundet und vorausgewaehlt");
  await add(c, "Fanny"); await a.click("[data-friend=Fiona]"); await a.waitForSelector("#pick [data-to=Fiona]"); assert.equal(await a.inputValue("[name=to]"), "Fritz"); // Auswahl springt nicht um
  await a.click("#pick [data-to='']"); assert.equal(await a.inputValue("[name=to]"), ""); await a.click("#pick [data-to=Fritz]"); await a.screenshot({ path: out + "/freunde.png" });
  await a.click("#new .main"); await b.click("[data-accept]"); await a.waitForSelector(".board .sq"); await a.click("text=Remis anbieten"); await b.click("text=Remis annehmen"); await a.waitForSelector("text=Remis: Einigung"); console.log("ok Partie ohne Namen eintippen");
  await a.goto(U + "#/"); await a.waitForSelector("#pick button"); assert.equal(await a.locator("#pick button").first().getAttribute("data-to"), "Fritz"); await tab(a, "freunde");
  await a.click("[data-unfriend=Fritz]"); await a.waitForSelector("[data-friend=Fritz]"); await b.goto(U + "#/bots"); await b.goto(U + "#/freunde"); await b.waitForSelector("[data-friend=Fanny]"); assert.equal(await b.locator("#pick button").count(), 0); console.log("ok beendet, als Mitspieler vorgeschlagen");
  await a.click("[data-friend=Fritz]"); await b.click("[data-unfriend=Fanny]"); await a.waitForSelector("[data-friend=Fritz]", { timeout: 9000 }); console.log("ok Ablehnen");
  const hack = await b.evaluate(async () => { const { SUPABASE_URL: u, SUPABASE_KEY: k } = await import("/config.js"), s = window.supabase.createClient(u, k); return [(await s.from("friends").select("*")).data?.length, !!(await s.from("friends").insert({ from_user: crypto.randomUUID(), to_user: crypto.randomUUID(), accepted: true })).error, !!(await s.from("friends").update({ accepted: true }).eq("accepted", false)).error]; }); assert.deepEqual(hack, [0, true, true]); console.log("ok fremde Freundschaften unsichtbar, nicht faelschbar");
  await a.setViewportSize({ width: 390, height: 844 }); assert.equal(await a.evaluate(() => document.documentElement.scrollWidth), 390); await a.screenshot({ path: out + "/freunde-handy.png" });
  assert.deepEqual(errs, []); console.log("FREUNDE OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
