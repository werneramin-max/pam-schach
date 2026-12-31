// Spielt echte Partien mit zwei Browsern. Aufruf: node e2e.cjs <Einladungscode> <Ordner fuer Bilder>
const { chromium } = require("./brett.cjs"), assert = require("assert"), { execSync } = require("child_process");
const U = "http://localhost:8080/", DB = "postgres://postgres@localhost:5544/postgres", out = process.argv[3];
const sql = (q) => execSync(`psql ${DB} -qAt -c "${q}"`).toString().trim();
(async () => {
  const br = await chromium.launch(), errs = [];
  const user = async (name, code, opts = {}) => {
    const c = await br.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: "dark", ...opts }), p = await c.newPage();
    p.on("pageerror", (e) => errs.push(name + ": " + e.message)); p.on("dialog", (d) => d.accept());
    await p.goto(U + "#/start/" + code);
    for (const [k, v] of [["username", name], ["email", name + "@t.de"], ["password", "geheim123"]]) await p.fill(`[name=${k}]`, v);
    await p.click("form button"); return p;
  };
  const bad = await user("Falsch", "NOPE"); await bad.waitForSelector("text=ungültig"); console.log("ok falscher Code abgelehnt");
  const a = await user("Anna", process.argv[2]); await a.waitForSelector("text=800 Elo");
  if (sql("select rank from profiles where username='Anna'") === "0") sql("update profiles set rank=1 where username='Anna'");
  await a.goto(U + "#/freunde"); await a.click("#code"); const code = await a.textContent("#codes code");
  const b = await user("Ben", code); await b.waitForSelector("text=800 Elo"); console.log("ok zwei Konten");
  const again = await user("Carl", code); await again.waitForSelector("text=schon benutzt"); console.log("ok Code nur einmal");
  const start = async (time = "10,0") => {
    await a.goto(U + "#/"); await b.goto(U + "#/"); await a.waitForSelector("#hello:has-text('Anna')");
    await a.fill("[name=to]", "ben"); await a.check("[name=color][value=w]"); await a.check(`[name=time][value="${time}"]`); await a.check("[name=rated][value='1']"); await a.click("#new .main");
    await b.click("[data-accept]"); await b.waitForSelector(".board .sq"); await a.waitForSelector(".board .sq", { timeout: 9000 });
  };
  const mv = async (p, f, t) => { await p.waitForSelector("text=Du bist am Zug."); await p.click(`[data-sq=${f}]`); await p.click(`[data-sq=${t}].to`); await p.waitForSelector("text=Dein Gegner ist am Zug.", { timeout: 3000 }).catch(() => {}); };
  await start(); console.log("ok Einladung, beide in der Partie");
  assert(await a.$("[data-sq=a1].d") && await a.$("[data-sq=h1]:not(.d)")); console.log("ok a1 dunkel, h1 hell");
  // Ziehen mit der Maus
  const box = async (p, s) => { const r = await p.locator(`[data-sq=${s}]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await a.mouse.move(...await box(a, "e2")); await a.mouse.down(); await a.mouse.move(...await box(a, "e4"), { steps: 5 }); await a.mouse.up();
  await b.waitForSelector("[data-sq=e4] svg"); console.log("ok Drag-and-drop kommt beim Gegner an");
  await mv(b, "e7", "e5"); await mv(a, "d1", "h5"); await mv(b, "b8", "c6"); await mv(a, "f1", "c4");
  await b.waitForSelector("text=Du bist am Zug."); await b.click("[data-sq=g8]"); await b.screenshot({ path: out + "/partie.png" }); await b.click("[data-sq=g8]");
  // Schummelversuche direkt am Server
  const cheat = await b.evaluate(async () => {
    const { SUPABASE_URL: u, SUPABASE_KEY: k } = await import("/config.js"), s = window.supabase.createClient(u, k), id = location.hash.split("/")[2];
    const r = {};
    r.illegal = (await s.functions.invoke("move", { body: { game: id, ply: 5, from: "e8", to: "e1" } })).data.error;
    r.table = (await s.from("games").update({ result: "0-1" }).eq("id", id).select()).error?.code;
    r.elo = (await s.from("profiles").update({ elo: 3000 }).neq("elo", 0).select()).error?.code;
    r.apply = (await s.rpc("apply_move", { p_game: id, p_user: null, p_ply: 5, p_san: "x", p_from: "a1", p_to: "a1", p_fen: "x", p_result: "0-1", p_reason: "x" })).error?.code;
    r.finish = (await s.rpc("finish_game", { p_game: id, p_result: "0-1", p_reason: "x" })).error?.code; return r;
  });
  assert.deepEqual(cheat, { illegal: "Dieser Zug ist nicht erlaubt.", table: "42501", elo: "42501", apply: "42501", finish: "42501" }); console.log("ok Schummelversuche abgelehnt");
  await mv(b, "g8", "f6"); await mv(a, "h5", "f7");
  await a.waitForSelector("text=Du hast gewonnen: Schachmatt"); await b.waitForSelector("text=Du hast verloren: Schachmatt");
  assert.equal(sql("select string_agg(username||elo,',' order by username) from profiles where username in ('Anna','Ben')"), "Anna820,Ben780"); console.log("ok Matt und Elo 820/780");
  await start("5,0"); await mv(a, "e2", "e4"); await mv(b, "e7", "e5"); await a.waitForSelector("text=Du bist am Zug.");
  sql("update games set white_ms=1500 where status='active'"); await a.waitForSelector("text=Du hast verloren: Zeit abgelaufen", { timeout: 15000 }); await b.waitForSelector("text=Du hast gewonnen: Zeit"); console.log("ok Zeitablauf");
  await start(""); await mv(a, "e2", "e4"); await mv(b, "e7", "e5"); await a.click("text=Remis anbieten"); await b.click("text=Remis annehmen"); await a.waitForSelector("text=Remis: Einigung"); console.log("ok Remis, ohne Zeitlimit");
  // Umwandlung, en passant
  await start(); for (const [i, m] of ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6", "a6a5", "d6c7", "a5a4"].entries()) await mv(i % 2 ? b : a, m.slice(0, 2), m.slice(2));
  await a.waitForSelector("text=Du bist am Zug."); await a.click("[data-sq=c7]"); await a.click("[data-sq=b8]"); await a.click("[data-p=n]"); await b.waitForSelector("[aria-label='c-Bauer schlägt auf b8 und wird ein Springer']"); console.log("ok en passant und Umwandlung");
  await b.reload(); await b.waitForSelector("[aria-label='c-Bauer schlägt auf b8 und wird ein Springer']"); await b.click("text=Aufgeben"); await a.waitForSelector("text=Du hast gewonnen: Aufgabe"); console.log("ok Neuladen und Aufgeben");
  // Premove: Ben zieht vor, der Zug kommt sofort nach Annas Zug. Ein unmoeglicher Premove verfaellt.
  await start(); await b.waitForSelector("text=Dein Gegner ist am Zug."); await b.click("[data-sq=e7]"); await b.click("[data-sq=e5].pto"); assert.equal(await b.locator(".sq.pre").count(), 2);
  await mv(a, "e2", "e4"); await a.waitForSelector("[data-sq=e5] svg"); assert.equal(await b.locator(".sq.pre").count(), 0); console.log("ok Premove");
  await b.waitForSelector("text=Dein Gegner ist am Zug."); await b.click("[data-sq=e5]"); await b.click("[data-sq=d4].pto"); await mv(a, "g1", "f3"); await b.waitForSelector("text=Du bist am Zug."); await b.waitForTimeout(400); assert.equal(await b.locator(".sq.pre").count(), 0); await b.waitForSelector("[data-sq=e5] svg");
  await b.mouse.move(...await box(b, "g8")); await b.mouse.down({ button: "right" }); await b.mouse.move(...await box(b, "f6")); await b.mouse.up({ button: "right" }); assert.equal(await b.locator(".arrows polyline").count(), 1); const ends = () => b.$$eval(".arrows polyline", (all) => all.map((l) => l.getAttribute("points").trim().split(" ").length)); assert.deepEqual(await ends(), [3]); const pull = async (f, g) => { await b.mouse.move(...await box(b, f)); await b.mouse.down({ button: "right" }); await b.mouse.move(...await box(b, g)); await b.mouse.up({ button: "right" }); }; await pull("b1", "d2"); await pull("a1", "a4"); await pull("c1", "g5"); await pull("h2", "e3"); assert.deepEqual(await ends(), [3, 3, 2, 2, 2]); await b.screenshot({ path: out + "/pfeil.png" }); await b.click("[data-sq=a4]"); assert.equal(await b.locator(".arrows").count(), 0); console.log("ok unmoeglicher Premove verfaellt, Pfeile");
  await b.click("text=Abbrechen"); await a.waitForSelector("text=Partie abgebrochen"); // Schwarz hatte erst einen Zug
  // Einladung per Link
  await a.goto(U + "#/"); await a.waitForSelector("#hello:has-text('Anna')"); await a.click("#new .main"); await a.waitForSelector("text=Einladung per Link");
  const id = sql("select id from challenges where status='open' and from_user=(select id from profiles where username='Anna')"); await b.goto(U + "#/duell/" + id); await b.click("text=Partie starten"); await b.waitForSelector(".board .sq"); await b.click("text=Abbrechen"); await b.waitForSelector("text=Partie abgebrochen"); console.log("ok Einladung per Link, Abbruch");
  await a.goto(U + "#/laeuft"); await a.waitForSelector("text=Letzte Partien"); await a.waitForTimeout(500); await a.click("#theme"); await a.screenshot({ path: out + "/start-hell.png" });
  await a.goto(U + "#/rangliste"); await a.waitForSelector("tr.me"); await a.screenshot({ path: out + "/rang.png" });
  const m = await br.newContext({ viewport: { width: 390, height: 844 }, storageState: await b.context().storageState() }), mp = await m.newPage(); await mp.goto(U + "#/partie/" + sql("select g.id from games g join profiles p on p.id in (g.white,g.black) where p.username='Anna' order by g.created_at limit 1")); await mp.waitForSelector(".result"); await mp.screenshot({ path: out + "/handy.png" });
  assert.equal(await mp.evaluate(() => document.documentElement.scrollWidth), 390);
  await a.click("text=Einstellungen"); await a.click("text=Abmelden"); await a.fill("[name=email]", "Anna@t.de"); await a.fill("[name=password]", "falsch"); await a.click("form button"); await a.waitForSelector("text=stimmt nicht"); await a.fill("[name=password]", "geheim123"); await a.click("form button"); await a.waitForSelector("text=Deine Figuren"); console.log("ok Ab- und Anmelden");
  assert.deepEqual(errs, []); console.log("ALLES OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
