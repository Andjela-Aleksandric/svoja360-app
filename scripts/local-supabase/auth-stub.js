// Minimal stand-in for Supabase Auth on macOS, for local development only.
// Any existing user signs in with code 123456. Coach accounts get an aal2 session with a verified
// TOTP factor, because the MFA screens need the real Supabase Auth (see README).
const http = require("http");
const crypto = require("crypto");
const { sign, verify, psql, readBody, send } = require("./stub-lib");

const PORT = Number(process.env.AUTH_PORT || 9999);
const DEV_CODE = "123456";
const refreshTokens = new Map();

function findUser(where, value) {
  const r = psql(`select u.id, u.email, coalesce(p.full_name, ''), coalesce(p.role, 'client')
    from auth.users u left join public.profiles p on p.id = u.id where ${where} = :'v'`, { v: value });
  if (!r.ok || !r.rows[0]) return null;
  const [id, email, name, role] = r.rows[0];
  return { id, email, name, coach: role === "coach" };
}

const userJson = (u) => ({
  id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: { provider: "email" }, user_metadata: { full_name: u.name }, created_at: "2026-01-01T00:00:00Z",
  factors: u.coach ? [{ id: "00000000-0000-4000-8000-00000000f001", factor_type: "totp", status: "verified", friendly_name: "dev", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" }] : [],
});

function session(u) {
  const now = Math.floor(Date.now() / 1000);
  const refresh_token = crypto.randomBytes(16).toString("hex");
  refreshTokens.set(refresh_token, u.id);
  const access_token = sign({
    sub: u.id, aud: "authenticated", role: "authenticated", email: u.email, aal: u.coach ? "aal2" : "aal1",
    amr: [{ method: "otp", timestamp: now }, ...(u.coach ? [{ method: "totp", timestamp: now }] : [])],
    session_id: crypto.randomUUID(), iat: now, exp: now + 3600,
  });
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token, user: userJson(u) };
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://local");
  const raw = await readBody(req);
  const body = raw.length ? JSON.parse(raw.toString()) : {};
  const bearer = (req.headers.authorization || "").replace(/^Bearer /, "");

  if (url.pathname === "/health") return send(res, 200, { name: "local-auth-stub" });
  if (url.pathname === "/otp") return send(res, 200, {});
  if (url.pathname === "/verify" && req.method === "POST") {
    const u = body.email && findUser("lower(u.email)", String(body.email).toLowerCase());
    if (!u || body.token !== DEV_CODE) return send(res, 403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
    return send(res, 200, session(u));
  }
  if (url.pathname === "/token" && url.searchParams.get("grant_type") === "refresh_token") {
    const id = refreshTokens.get(body.refresh_token);
    refreshTokens.delete(body.refresh_token);
    const u = id && findUser("u.id::text", id);
    return u ? send(res, 200, session(u)) : send(res, 400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
  }
  if (url.pathname === "/user") {
    const claims = verify(bearer);
    const u = claims && findUser("u.id::text", claims.sub);
    return u ? send(res, 200, userJson(u)) : send(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
  }
  if (url.pathname === "/logout") return send(res, 204);
  if (url.pathname.startsWith("/admin/")) return send(res, 501, { msg: "Admin API is not available in the local auth stub" });
  send(res, 404, { code: 404, msg: `Not available in the local auth stub: ${url.pathname}` });
}).listen(PORT, "127.0.0.1", () => console.log(`auth stub on ${PORT}`));
