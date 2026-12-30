// Nur zum Testen: ersetzt Supabase lokal (Login-Attrappe, echtes Postgres, PostgREST und die echte Edge Function).
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import pg from "pg";
const { DB, SECRET, PORT = 8080, REST = 3999, FN = 8000 } = process.env, db = new pg.Pool({ connectionString: DB });
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (c) => { const h = b({ alg: "HS256", typ: "JWT" }) + "." + b({ exp: Math.floor(Date.now() / 1e3) + 86400, ...c }); return h + "." + crypto.createHmac("sha256", SECRET).update(h).digest("base64url"); };
const anon = jwt({ role: "anon" }), site = path.resolve(import.meta.dirname, "../site");
if (process.argv[2] === "service") { console.log(jwt({ role: "service_role" })); process.exit(); }
const proxy = (req, res, port, url) => req.pipe(http.request({ port, path: url, method: req.method, headers: { ...req.headers, ...(!req.headers.authorization && { authorization: `Bearer ${anon}` }) } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).on("error", () => { res.writeHead(502); res.end(); }));
let mail = ""; // letzter Link aus "Passwort vergessen"
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x"), json = (s, o) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  if (u.pathname.startsWith("/rest/v1")) return proxy(req, res, REST, req.url.slice(8));
  if (u.pathname.startsWith("/functions/v1/coach")) return proxy(req, res, 8001, "/");
  if (u.pathname.startsWith("/functions/v1/move")) return proxy(req, res, FN, "/");
  if (u.pathname.startsWith("/auth/v1/")) {
    let body = ""; for await (const c of req) body += c; const d = body ? JSON.parse(body) : {}, p = u.pathname.slice(9);
    const user = (r) => ({ id: r.id, aud: "authenticated", role: "authenticated", email: r.email, user_metadata: {}, app_metadata: {} });
    const sess = (r) => ({ access_token: jwt({ sub: r.id, role: "authenticated" }), token_type: "bearer", expires_in: 86400, refresh_token: r.id, user: user(r) });
    try {
      if (p === "recover") { const x = (await db.query("select * from auth.users where email=$1", [d.email])).rows[0]; mail = x ? `${u.searchParams.get("redirect_to")}#access_token=${sess(x).access_token}&expires_in=3600&refresh_token=${x.id}&token_type=bearer&type=recovery` : ""; return json(200, {}); }
      if (p === "signup") return json(200, sess((await db.query("insert into auth.users(email,pw,raw_user_meta_data) values($1,$2,$3) returning *", [d.email, d.password, d.data])).rows[0]));
      if (p === "token" && d.refresh_token) { const r = (await db.query("select * from auth.users where id=$1", [d.refresh_token])).rows[0]; return r ? json(200, sess(r)) : json(400, { code: "refresh_token_not_found", error_code: "refresh_token_not_found", msg: "x" }); }
      if (p === "token") { const r = (await db.query("select * from auth.users where email=$1 and pw=$2", [d.email, d.password])).rows[0]; return r ? json(200, sess(r)) : json(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "x" }); }
      if (p === "user") { const [h, c, s] = (req.headers.authorization ?? "").slice(7).split("."); if (crypto.createHmac("sha256", SECRET).update(h + "." + c).digest("base64url") !== s) return json(401, { msg: "bad" }); if (req.method === "PUT") await db.query("update auth.users set pw=$1 where id=$2", [d.password, JSON.parse(Buffer.from(c, "base64url")).sub]); return json(200, user({ id: JSON.parse(Buffer.from(c, "base64url")).sub })); }
    } catch (e) { return json(500, { code: "unexpected_failure", msg: e.message }); }
    return json(200, {});
  }
  if (u.pathname === "/test/mail") return res.end(mail);
  if (u.pathname === "/config.js") { res.writeHead(200, { "content-type": "text/javascript" }); return res.end(`export const SUPABASE_URL=location.origin,SUPABASE_KEY="${anon}"`); }
  const f = path.join(site, u.pathname === "/" ? "index.html" : path.normalize(u.pathname));
  if (!f.startsWith(site) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".wasm": "application/wasm" }[path.extname(f)] ?? "application/json" }); fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log("http://localhost:" + PORT));
