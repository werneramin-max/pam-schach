// Aktualisiert sich die App von selbst? Eigener kleiner Server mit zehn Minuten Zwischenspeicher wie GitHub Pages, ohne Datenbank.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert"), site = path.join(__dirname, "../site");
let v = 1; const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const server = http.createServer((q, r) => {
  const p = q.url.split("?")[0], f = path.join(site, p === "/" ? "index.html" : path.normalize(p)); if (!fs.existsSync(f) || (v > 1 && p === "/logo-192.png")) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f); if (p === "/look.js") b += `\nwindow.fassung=${v};`;
  r.writeHead(200, { "content-type": type[path.extname(f)] ?? "application/octet-stream", "cache-control": "max-age=600", "last-modified": new Date(1.7e12 + v * 6e4).toUTCString() }); r.end(q.method === "HEAD" ? undefined : b);
}).listen(8124, async () => {
  const U = "http://localhost:8124/", br = await chromium.launch();
  try {
    const p = await (await br.newContext()).newPage(); let loads = 0; p.on("load", () => { if (p.url().startsWith(U)) loads++; });
    const is = (n) => p.waitForFunction((n) => window.fassung === n && document.querySelector("form"), n, { timeout: 9000 }), back = () => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.goto(U); await is(1); await p.waitForTimeout(700); assert.equal(loads, 1); console.log("ok frisch: kein unnoetiges Neuladen");
    v = 2; await p.goto("about:blank"); await p.goto(U); await is(2); await p.waitForTimeout(700); assert.equal(loads, 3); console.log("ok beim Oeffnen aktualisiert, keine Schleife");
    v = 3; await back(); await is(3); await p.waitForTimeout(700); console.log("ok beim Zurueckkommen aktualisiert");
    v = 4; await p.fill("[name=email]", "x"); await back(); await p.waitForTimeout(900); assert.equal(await p.evaluate(() => window.fassung), 3); await p.fill("[name=email]", ""); await p.evaluate(() => history.replaceState(null, "", "#/partie/1")); await back(); await p.waitForTimeout(900); assert.equal(await p.evaluate(() => window.fassung), 3); console.log("ok nicht beim Tippen, nicht in einer Partie");
    console.log("AKTUELL OK");
  } catch (e) { console.error(e); process.exitCode = 1; } finally { await br.close(); server.close(); }
});
