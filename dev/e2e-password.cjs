// Prueft "Passwort vergessen". Aufruf: node e2e-password.cjs <Einladungscode> <Bilderordner>
const { chromium } = require("./brett.cjs"), assert = require("assert"), U = "http://localhost:8080/";
(async () => {
  const br = await chromium.launch(), errs = [], open = async () => { const p = await (await br.newContext()).newPage(); p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(8000); return p; };
  let p = await open(); await p.goto(U + "#/start/" + process.argv[2]);
  for (const [k, v] of [["username", "Pwd"], ["email", "pwd@t.de"], ["password", "altesPasswort"]]) await p.fill(`[name=${k}]`, v);
  await p.click("form button"); await p.waitForSelector("text=800 Elo");
  p = await open(); await p.goto(U); await p.click("text=Passwort vergessen?"); await p.waitForSelector("text=Link schicken"); await p.fill("[name=email]", "gibtsnicht@t.de"); await p.click("text=Link schicken"); await p.waitForSelector("text=Schau in dein Postfach"); assert.equal(await (await fetch(U + "test/mail")).text(), "");
  await p.click("text=Zurück zur Anmeldung"); await p.click("text=Passwort vergessen?"); await p.waitForSelector("text=Link schicken"); await p.fill("[name=email]", "pwd@t.de"); await p.click("text=Link schicken"); await p.waitForSelector("text=Schau in dein Postfach"); console.log("ok gleiche Antwort fuer fremde Adressen");
  const link = await (await fetch(U + "test/mail")).text(); assert.ok(link.startsWith(U + "#access_token="));
  p = await open(); await p.goto(link); await p.waitForSelector("h1:has-text('Neues Passwort')"); assert.equal(await p.evaluate(() => location.hash), "#/neues-passwort"); await p.screenshot({ path: process.argv[3] + "/passwort.png" });
  await p.fill("[name=a]", "neuesPasswort"); await p.fill("[name=b]", "anders123"); await p.click("form button"); await p.waitForSelector("text=sind verschieden"); await p.fill("[name=b]", "neuesPasswort"); await p.click("form button"); await p.waitForSelector("text=800 Elo"); console.log("ok neues Passwort gesetzt");
  p = await open(); await p.goto(U); const login = async (pw) => { await p.fill("[name=email]", "pwd@t.de"); await p.fill("[name=password]", pw); await p.click("form button"); }; await login("altesPasswort"); await p.waitForSelector("text=stimmt nicht"); await login("neuesPasswort"); await p.waitForSelector("text=800 Elo"); console.log("ok altes gilt nicht mehr, neues schon");
  p = await open(); await p.goto(U + "#error=access_denied&error_code=otp_expired&error_description=x"); await p.waitForSelector("text=Der Link ist abgelaufen"); assert.deepEqual(errs, []); console.log("PASSWORT OK"); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
