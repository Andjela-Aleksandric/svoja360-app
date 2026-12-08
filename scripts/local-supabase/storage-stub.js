// Small stand-in for Supabase Storage on macOS, for local development only.
// Every operation goes through storage.objects as the caller's role, so the real RLS policies decide
// who may upload, read or delete. File bytes live on disk under STORAGE_DIR.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { sign, verify, psqlAs, readBody, send } = require("./stub-lib");

const PORT = Number(process.env.STORAGE_PORT || 54333);
const ROOT = path.resolve(process.env.STORAGE_DIR || path.join(__dirname, "../../.local-supabase/storage"));
const TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", gif: "image/gif", pdf: "application/pdf", mp4: "video/mp4", mov: "video/quicktime", gpx: "application/gpx+xml" };

function filePath(bucket, name) {
  if (!bucket || !name || [bucket, ...name.split("/")].some((p) => !p || p === "." || p === "..")) return null;
  return path.join(ROOT, bucket, name);
}

function callerClaims(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "") || req.headers.apikey;
  return verify(token);
}

const fail = (res, code, message) => send(res, code, { statusCode: String(code), error: code === 404 ? "not_found" : "Unauthorized", message });
const denied = (r) => /row-level security|permission denied/.test(r.error);

async function upload(req, res, claims, bucket, name) {
  const target = filePath(bucket, name);
  if (!target) return fail(res, 400, "Invalid key");
  const raw = await readBody(req);
  const type = req.headers["content-type"] || "";
  let bytes = raw;
  if (type.startsWith("multipart/form-data")) {
    const form = await new Response(raw, { headers: { "content-type": type } }).formData();
    const file = [...form.values()].find((v) => typeof v === "object");
    if (!file) return fail(res, 400, "No file in form data");
    bytes = Buffer.from(await file.arrayBuffer());
  }
  const upsert = req.headers["x-upsert"] === "true";
  const r = psqlAs(claims, `insert into storage.objects (bucket_id, name) values (:'b', :'n')
    ${upsert ? "on conflict (bucket_id, name) do update set created_at = now()" : ""} returning id;`, { b: bucket, n: name });
  if (!r.ok) {
    if (/duplicate key/.test(r.error)) return send(res, 409, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
    return send(res, denied(r) ? 403 : 400, { statusCode: denied(r) ? "403" : "400", error: "Unauthorized", message: denied(r) ? "new row violates row-level security policy" : r.error });
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
  send(res, 200, { Id: r.rows[0]?.[0], Key: `${bucket}/${name}` });
}

function visible(claims, bucket, names) {
  const r = psqlAs(claims, `select name from storage.objects where bucket_id = :'b'
    and name in (select jsonb_array_elements_text(:'names'::jsonb));`, { b: bucket, names: JSON.stringify(names) });
  return new Set(r.ok ? r.rows.map(([n]) => n) : []);
}

const signedPath = (bucket, name, expiresIn) =>
  `/object/sign/${bucket}/${name}?token=${sign({ url: `${bucket}/${name}`, exp: Math.floor(Date.now() / 1000) + Number(expiresIn || 60) })}`;

function serveSigned(req, res, bucket, name, token) {
  const claims = verify(token);
  const target = filePath(bucket, name);
  if (!claims || claims.url !== `${bucket}/${name}` || !target || !fs.existsSync(target)) return fail(res, 400, "Invalid or expired signature");
  const ext = name.split(".").pop().toLowerCase();
  res.writeHead(200, { "content-type": TYPES[ext] || "application/octet-stream", "content-length": fs.statSync(target).size, "cache-control": "private, max-age=60" });
  fs.createReadStream(target).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://local");
    const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (url.pathname === "/status") return send(res, 200, { name: "local-storage-stub" });
    if (parts[0] !== "object") return fail(res, 404, "Not available in the local storage stub");

    if (parts[1] === "sign" && req.method === "GET") return serveSigned(req, res, parts[2], parts.slice(3).join("/"), url.searchParams.get("token"));

    const claims = callerClaims(req);
    if (!claims) return fail(res, 403, "Invalid JWT");

    if (parts[1] === "sign" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      const bucket = parts[2];
      if (parts.length > 3) {
        const name = parts.slice(3).join("/");
        if (!visible(claims, bucket, [name]).has(name)) return fail(res, 404, "Object not found");
        return send(res, 200, { signedURL: signedPath(bucket, name, body.expiresIn) });
      }
      const names = Array.isArray(body.paths) ? body.paths : [];
      const ok = visible(claims, bucket, names);
      return send(res, 200, names.map((n) => (ok.has(n)
        ? { error: null, path: n, signedURL: signedPath(bucket, n, body.expiresIn) }
        : { error: "Either the object does not exist or you do not have access to it", path: n, signedURL: null })));
    }

    if (parts[1] === "list" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      const r = psqlAs(claims, `select name, id, created_at from storage.objects where bucket_id = :'b' and name like :'p' || '%' order by name limit 1000;`,
        { b: parts[2], p: body.prefix ? `${body.prefix.replace(/\/$/, "")}/` : "" });
      return send(res, 200, (r.ok ? r.rows : []).map(([name, id, created_at]) => ({ name: name.split("/").pop(), id, created_at, updated_at: created_at, metadata: {} })));
    }

    if (req.method === "POST" && parts.length > 2) return upload(req, res, claims, parts[1], parts.slice(2).join("/"));

    if (req.method === "DELETE" && parts.length === 2) {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      const r = psqlAs(claims, `delete from storage.objects where bucket_id = :'b'
        and name in (select jsonb_array_elements_text(:'names'::jsonb)) returning name;`, { b: parts[1], names: JSON.stringify(body.prefixes || []) });
      if (!r.ok) return fail(res, 400, r.error);
      for (const [name] of r.rows) { const p = filePath(parts[1], name); if (p) fs.rmSync(p, { force: true }); }
      return send(res, 200, r.rows.map(([name]) => ({ name, bucket_id: parts[1] })));
    }

    fail(res, 404, `Not available in the local storage stub: ${req.method} ${url.pathname}`);
  } catch (e) {
    send(res, 500, { statusCode: "500", error: "internal", message: String(e?.message || e) });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`storage stub on ${PORT}, files in ${ROOT}`));
