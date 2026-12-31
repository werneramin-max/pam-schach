// Prueft den Eroeffnungstrainer. Aufruf: node e2e-learn.cjs <Einladungscode> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert"), { execSync } = require("child_process");
const U = "http://localhost:8080/", out = process.argv[3], sql = (q) => execSync(`psql postgres://postgres@localhost:5544/postgres -qAt -c "${q}"`).toString().trim();
(async () => {
  const br = await chromium.launch(), errs = [], p = await (await br.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" })).newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept()); p.setDefaultTimeout(9000);
  await p.goto(U + "#/start/" + process.argv[2]);
  for (const [k, v] of [["username", "Lerni"], ["email", "lerni@t.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v);
  await p.click("form button"); await p.waitForSelector("text=800 Elo"); await p.click("nav >> text=Eröffnungen"); await p.waitForSelector("text=0 von 6 sitzen"); assert.equal(await p.locator("[data-opening]").count(), 21); assert.equal(await p.locator("[data-to^='#/lernen/'][data-to$='/ueben']").count(), 98); await p.screenshot({ path: out + "/lernen.png", fullPage: true });
  const mv = async (m) => { await p.click(`[data-sq=${m.slice(0, 2)}]`); await p.click(`[data-sq=${m.slice(2)}].to`); };
  const trap = ["e2e4", "g1f3", "f3e5", "d1e2", "e5c6"];
  await p.click("[data-opening=italienisch] summary"); await p.click("[data-to='#/lernen/it-russisch-falle']"); await p.waitForSelector("text=Spiel jetzt Bauer nach e4");
  await mv("d2d4"); await p.waitForSelector("text=In dieser Variante kommt Bauer nach e4"); assert.equal(await p.locator(".moves button").count(), 0);
  for (const [i, m] of trap.entries()) { await p.waitForFunction((n) => document.querySelectorAll(".moves button").length === n && document.querySelectorAll(".sq.hint").length === 2, i * 2); if (i === 3) await p.screenshot({ path: out + "/lektion.png" }); await mv(m); }
  await p.waitForSelector("text=Geschafft!"); console.log("ok Lernen mit Erklaerung");
  const drill = async (fail) => { for (const [i, m] of trap.entries()) { await p.waitForFunction((n) => document.querySelectorAll(".moves button").length === n && document.querySelector("#talk")?.textContent.includes("Welcher Zug"), i * 2); assert.equal(await p.locator(".sq.hint").count(), 0); if (fail && i === 1) { await mv("b1c3"); await p.waitForSelector("text=Tipp: Es zieht der Springer"); await mv("b1c3"); await p.waitForSelector(".sq.hint"); } await mv(m); } };
  await p.click("[data-act=drill]"); await drill(true); await p.waitForSelector("text=2 Fehler"); await p.goto(U + "#/lernen"); await p.waitForSelector("text=Noch einmal üben"); await p.screenshot({ path: out + "/lernen-offen.png" }); console.log("ok Fehler, bleibt faellig");
  await p.click("text=1 Variante wiederholen"); await drill(false); await p.waitForSelector("text=Fehlerfrei!"); await p.waitForSelector("text=eingeplant");
  assert.equal(sql("select box||':'||round(extract(epoch from due-now())/86400) from learn_progress where line='it-russisch-falle'"), "1:1"); console.log("ok fehlerfrei, morgen wieder");
  await p.click("[data-act=again]"); await drill(false); await p.waitForSelector("text=eingeplant"); assert.equal(sql("select box from learn_progress where line='it-russisch-falle'"), "1"); console.log("ok zu frueh geuebt zaehlt nicht doppelt");
  await p.click("[data-act=bot]"); await p.waitForFunction(() => document.querySelectorAll(".moves button").length === 10); console.log("ok weiter gegen Bot");
  await p.goto(U + "#/lernen/ck-klassisch"); await p.waitForSelector("text=Spiel jetzt Bauer nach c6"); assert(await p.locator(".board .sq").first().getAttribute("data-sq") === "h1"); console.log("ok Schwarz unten, Gegner beginnt");
  const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await p.context().storageState() }), mp = await m.newPage(); await mp.goto(U + "#/lernen"); await mp.waitForSelector("text=1 von 6 sitzen"); assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth), 390); await mp.goto(U + "#/lernen/ck-klassisch"); await mp.waitForSelector("text=Spiel jetzt Bauer nach c6"); await mp.screenshot({ path: out + "/lektion-handy.png" });
  await mp.goto(U + "#/lernen"); await mp.waitForSelector(".opening[open]"); await mp.screenshot({ path: out + "/lernen-handy.png" }); // die letzte bleibt offen
  await p.goto(U + "#/lernen/si-najdorf"); await p.waitForSelector("text=Spiel jetzt Bauer nach c5"); await p.goto(U + "#/lernen/gr-abtausch/ueben"); await p.waitForSelector("text=Welcher Zug"); console.log("ok neue Eroeffnungen");
  assert.deepEqual(errs, []); console.log("LERNEN OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
