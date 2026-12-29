// Rechnet Musik und Geraeusche als WAV aus, zum Pruefen von Lautstaerke und Klang. Aufruf: node ton-probe.cjs <Ordner>
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), site = path.join(__dirname, "../site"), out = process.argv[2];
(async () => {
  const srv = http.createServer((q, r) => { if (q.url === "/") { r.setHeader("content-type", "text/html"); return r.end("<!doctype html><body>"); } r.setHeader("content-type", "text/javascript"); r.end(fs.readFileSync(path.join(site, path.normalize(q.url)))); }).listen(8123);
  const b = await chromium.launch(), p = await b.newPage(); await p.goto("http://localhost:8123/");
  const names = process.argv[3]?.split(",") ?? await p.evaluate(async () => [...Object.keys((await import("/sound.js")).TRACKS), ...Object.keys((await import("/sound.js")).KNOCKS ?? {}).map((k) => "geraeusche-" + k)]);
  for (const name of names) {
    const [pcm, t] = await p.evaluate(async (name) => {
      const { studio, player, EFFECTS, ton, loadKnock } = await import("/sound.js"), fx = name.startsWith("geraeusche"), len = fx ? 14 : 45, c = new OfflineAudioContext(1, 44100 * len, 44100), s = studio(c), start = performance.now();
      if (fx) { ton.knock = name.split("-")[1]; await loadKnock(s); } if (fx) Object.values(EFFECTS).forEach((f, i) => f(s, c.destination, 0.1 + i * 2)); else { const pl = player(s, c.destination, name); for (let t = 0.1; t < len;) t += pl.next(t); }
      const d = (await c.startRendering()).getChannelData(0), i16 = new Int16Array(d.length); let peak = 0; for (let i = 0; i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i])); i16[i] = Math.max(-1, Math.min(1, d[i])) * 32767; }
      let s2 = ""; const u = new Uint8Array(i16.buffer); for (let i = 0; i < u.length; i += 32768) s2 += String.fromCharCode(...u.subarray(i, i + 32768)); return [btoa(s2), { spitze: +peak.toFixed(2), rechenanteil: +((performance.now() - start) / 1000 / len).toFixed(3) }];
    }, name);
    const raw = Buffer.from(pcm, "base64"), h = Buffer.alloc(44); h.write("RIFF"); h.writeUInt32LE(36 + raw.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(raw.length, 40);
    fs.writeFileSync(path.join(out, name + ".wav"), Buffer.concat([h, raw])); console.log(name, t);
  }
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
