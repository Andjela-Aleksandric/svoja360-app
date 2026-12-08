// Shared helpers for the macOS dev stubs: HS256 tokens and psql calls with the caller's JWT.
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const path = require("path");

const PGBIN = process.env.PGBIN || "/opt/homebrew/opt/postgresql@16/bin";
const PGPORT = process.env.PGPORT_LOCAL || "54322";
const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error("JWT_SECRET is not set");

const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const hmac = (data) => crypto.createHmac("sha256", SECRET).update(data).digest("base64url");

function sign(payload) {
  const head = b64({ alg: "HS256", typ: "JWT" }), body = b64(payload);
  return `${head}.${body}.${hmac(`${head}.${body}`)}`;
}

function verify(token) {
  const [head, body, sig] = String(token || "").split(".");
  if (!sig || hmac(`${head}.${body}`) !== sig) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString());
  return payload.exp && payload.exp < Date.now() / 1000 ? null : payload;
}

/** Runs SQL through psql. Values go in as psql variables, so psql quotes them, never string building. */
function psql(sql, vars = {}) {
  const args = ["-h", "127.0.0.1", "-p", PGPORT, "-U", "postgres", "-d", "postgres", "-X", "-q", "-At", "-F", "\t", "-v", "ON_ERROR_STOP=1"];
  for (const [k, v] of Object.entries(vars)) args.push("-v", `${k}=${v ?? ""}`);
  const r = spawnSync(path.join(PGBIN, "psql"), args, { input: sql, encoding: "utf8" });
  return { ok: r.status === 0, rows: (r.stdout || "").split("\n").filter(Boolean).map((l) => l.split("\t")), error: (r.stderr || "").trim() };
}

/** Same as psql(), but in a transaction running as the token's role, so RLS applies as in Supabase. */
function psqlAs(claims, sql, vars = {}) {
  const role = ["anon", "authenticated", "service_role"].includes(claims?.role) ? claims.role : "anon";
  return psql(`begin;\nselect set_config('request.jwt.claims', :'claims', true) \\g /dev/null\nset local role ${role};\n${sql}\ncommit;\n`,
    { ...vars, claims: JSON.stringify(claims || { role: "anon" }) });
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

function send(res, code, body, headers = {}) {
  res.writeHead(code, { "content-type": "application/json", ...headers });
  res.end(body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body));
}

module.exports = { sign, verify, hmac, psql, psqlAs, readBody, send };
