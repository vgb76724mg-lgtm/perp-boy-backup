import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "./db.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const UNUSED_DAYS = 7;
const COOKIE = "perp_pass";
const PUBLIC_LABEL = "Public X Drop";
const DROP_PLAYS = 5;
const DROP_PER_IP_PER_HOUR = 5;
const DROP_GLOBAL_PER_HOUR = 1000;

function ownerPin() {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function pinsMatch(input, expected) {
  if (!expected || !String(input)) return false;
  const a = createHash("sha256").update(String(input)).digest();
  const b = createHash("sha256").update(String(expected)).digest();
  return timingSafeEqual(a, b);
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64url");
}

async function cookieKey() {
  const rows = await sql("select value from app_secrets where name = $1", ["cookie_key"]);
  if (rows[0]?.value) return rows[0].value;
  const value = b64url(randomBytes(32));
  await sql(
    "insert into app_secrets (name, value) values ($1, $2) on conflict (name) do nothing",
    ["cookie_key", value],
  );
  const again = await sql("select value from app_secrets where name = $1", ["cookie_key"]);
  return again[0].value;
}

function sign(payload, key) {
  const body = b64url(JSON.stringify(payload));
  const mac = createHmac("sha256", key).update(body).digest("base64url");
  return body + "." + mac;
}

function unsign(token, key) {
  if (!token || !token.includes(".")) return null;
  const [body, mac] = token.split(".");
  const expect = createHmac("sha256", key).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expect);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function writeCookie(req, value) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const secure = proto === "https";
  const bits = [
    COOKIE + "=" + encodeURIComponent(value),
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=2592000",
  ];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

function clearCookie(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  return COOKIE + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + (proto === "https" ? "; Secure" : "");
}

function sameSiteWrite(req) {
  const site = req.headers["sec-fetch-site"];
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = req.headers.origin;
  return Boolean(origin) && origin !== "null";
}

async function expireStale() {
  await sql("update passes set status = 'expired' where status = 'unused' and expires_at < now()");
}

async function sessionFrom(req) {
  const key = await cookieKey();
  const payload = unsign(readCookie(req, COOKIE), key);
  if (!payload) return { role: "none" };
  if (payload.r === "owner") return { role: "owner" };
  if (payload.r !== "pass" || !payload.id || !payload.d) return { role: "none" };
  const rows = await sql("select id, status, levels_completed, device_secret, plays_used, max_plays from passes where id = $1", [payload.id]);
  const pass = rows[0];
  if (!pass || pass.device_secret !== payload.d) return { role: "none" };
  const plays = { playsUsed: Number(pass.plays_used), maxPlays: Number(pass.max_plays) };
  const outOfPlays = plays.playsUsed >= plays.maxPlays;
  if (pass.status === "expired" || pass.levels_completed >= 5) {
    if (pass.status !== "expired") await sql("update passes set status = 'expired' where id = $1", [pass.id]);
    return { role: "tester", status: "expired", levelsCompleted: Number(pass.levels_completed), expired: true, ...plays, outOfPlays: outOfPlays && Number(pass.levels_completed) < 5 };
  }
  if (pass.status === "revoked") return { role: "tester", status: "revoked", levelsCompleted: Number(pass.levels_completed), ...plays };
  return { role: "tester", status: "active", levelsCompleted: Number(pass.levels_completed), passId: pass.id, ...plays, outOfPlays };
}

function publicPass(row) {
  return {
    id: row.id,
    status: row.status,
    levelsCompleted: Number(row.levels_completed),
    playsUsed: Number(row.plays_used),
    maxPlays: Number(row.max_plays),
    label: row.label || null,
    createdAt: row.created_at,
    claimedAt: row.claimed_at,
    expiresAt: row.expires_at,
  };
}

async function passIdFromCookie(req) {
  const payload = unsign(readCookie(req, COOKIE), await cookieKey());
  return payload && payload.r === "pass" && payload.id ? payload.id : "";
}

const fails = new Map();

async function dropEnabled() {
  const rows = await sql("select value from app_settings where name = 'public_drop_enabled'");
  return rows.length === 0 ? true : rows[0].value !== "false";
}

function clientIp(req) {
  const cf = String(req.headers["cf-connecting-ip"] || "").trim();
  const xff = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return cf || xff || req.socket.remoteAddress || "local";
}

async function ipHash(req) {
  const key = await cookieKey();
  return createHmac("sha256", key).update("public-drop-ip:" + clientIp(req)).digest("hex").slice(0, 32);
}

async function dropStats() {
  const rows = await sql("select count(*)::int as claimed, count(*) filter (where created_at > now() - interval '1 hour')::int as last_hour from passes where label = $1", [PUBLIC_LABEL]);
  return { claimed: Number(rows[0]?.claimed ?? 0), lastHour: Number(rows[0]?.last_hour ?? 0) };
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/session") {
    await expireStale();
    const session = await sessionFrom(req);
    return json(res, 200, session);
  }
  if (!sameSiteWrite(req)) return json(res, 403, { error: "cross-site" });
  const body = await readBody(req);

  if (req.method === "POST" && url.pathname === "/api/pass/claim") {
    await expireStale();
    const token = String(body.token || "");
    if (token.length < 20) return json(res, 400, { error: "missing" });
    const hash = sha256(token);
    const key = await cookieKey();
    const existingCookie = unsign(readCookie(req, COOKIE), key);
    if (existingCookie?.r === "owner") return json(res, 200, { ok: true, owner: true });
    const found = await sql("select id, status, levels_completed, device_secret, expires_at, plays_used, max_plays from passes where token_hash = $1", [hash]);
    const pass = found[0];
    if (!pass) return json(res, 404, { error: "unknown" });
    if (pass.status === "expired" || Number(pass.levels_completed) >= 5) {
      const spent = Number(pass.plays_used) >= Number(pass.max_plays) && Number(pass.levels_completed) < 5;
      return json(res, 200, { ok: false, reason: spent ? "out_of_plays" : "complete", levelsCompleted: Number(pass.levels_completed), playsUsed: Number(pass.plays_used), maxPlays: Number(pass.max_plays) });
    }
    if (pass.status === "revoked") return json(res, 200, { ok: false, reason: "revoked" });
    if (pass.status === "active") {
      if (existingCookie && existingCookie.r === "pass" && existingCookie.id === pass.id && existingCookie.d === pass.device_secret) {
        return json(res, 200, { ok: true, status: "active", levelsCompleted: Number(pass.levels_completed), playsUsed: Number(pass.plays_used), maxPlays: Number(pass.max_plays) }, writeCookie(req, sign({ r: "pass", id: pass.id, d: pass.device_secret }, key)));
      }
      return json(res, 200, { ok: false, reason: "claimed" });
    }
    const device = b64url(randomBytes(32));
    const claimed = await sql(
      "update passes set status = 'active', device_secret = $2, claimed_at = now() where id = $1 and status = 'unused' and expires_at > now() returning id, levels_completed, plays_used, max_plays",
      [pass.id, device],
    );
    if (!claimed[0]) {
      const again = await sql("select status from passes where id = $1", [pass.id]);
      const status = again[0]?.status;
      if (status === "expired") return json(res, 200, { ok: false, reason: "expired" });
      return json(res, 200, { ok: false, reason: "claimed" });
    }
    const cookie = sign({ r: "pass", id: pass.id, d: device }, key);
    return json(res, 200, { ok: true, status: "active", levelsCompleted: 0, playsUsed: Number(claimed[0].plays_used), maxPlays: Number(claimed[0].max_plays) }, writeCookie(req, cookie));
  }

  if (req.method === "POST" && url.pathname === "/api/public-drop/claim") {
    const key = await cookieKey();
    const existing = unsign(readCookie(req, COOKIE), key);
    if (existing?.r === "owner") return json(res, 200, { ok: true, owner: true });
    // a device that already holds a real pass resumes it: re-tapping /play never mints extra plays
    if (existing?.r === "pass") {
      const session = await sessionFrom(req);
      if (session.role === "tester") {
        return json(res, 200, { ok: true, resumed: true, status: session.status, levelsCompleted: session.levelsCompleted, playsUsed: session.playsUsed, maxPlays: session.maxPlays });
      }
    }
    if (!(await dropEnabled())) return json(res, 200, { ok: false, reason: "paused" });
    const hash = await ipHash(req);
    const id = b64url(randomBytes(12));
    const token = b64url(randomBytes(32));
    const device = b64url(randomBytes(32));
    const made = await sql(
      `insert into passes (id, token_hash, status, levels_completed, device_secret, claimed_at, expires_at, max_plays, label, claim_ip_hash)
       select $1::text, $2::text, 'active', 0, $3::text, now(), now() + interval '30 days', $4::int, $5::text, $6::text
       where (select count(*) from passes where label = $5::text and claim_ip_hash = $6::text and created_at > now() - interval '1 hour') < $7::int
         and (select count(*) from passes where label = $5::text and created_at > now() - interval '1 hour') < $8::int
       returning id, plays_used, max_plays`,
      [id, sha256(token), device, DROP_PLAYS, PUBLIC_LABEL, hash, DROP_PER_IP_PER_HOUR, DROP_GLOBAL_PER_HOUR],
    );
    if (!made[0]) return json(res, 429, { ok: false, reason: "rate_limited" });
    return json(res, 200, { ok: true, status: "active", levelsCompleted: 0, playsUsed: Number(made[0].plays_used), maxPlays: Number(made[0].max_plays) }, writeCookie(req, sign({ r: "pass", id, d: device }, key)));
  }

  if (req.method === "POST" && url.pathname === "/api/pass/progress") {
    const session = await sessionFrom(req);
    if (session.role === "tester" && (session.expired || session.status !== "active")) {
      return json(res, 200, { expired: true, levelsCompleted: session.levelsCompleted || 5 });
    }
    if (session.role !== "tester" || !session.passId) return json(res, 401, { error: "no-pass" });
    const level = Math.floor(Number(body.level));
    if (level !== session.levelsCompleted + 1 || level < 1 || level > 5) {
      return json(res, 200, { ok: true, levelsCompleted: session.levelsCompleted, expired: false });
    }
    const next = session.levelsCompleted + 1;
    const status = next >= 5 ? "expired" : "active";
    await sql("update passes set levels_completed = $2, status = $3 where id = $1 and status = 'active'", [session.passId, next, status]);
    return json(res, 200, { ok: true, levelsCompleted: next, expired: status === "expired" });
  }

  if (req.method === "POST" && url.pathname === "/api/pass/play") {
    const session = await sessionFrom(req);
    if (session.role === "owner") return json(res, 200, { ok: true, owner: true, unlimited: true });
    if (session.role !== "tester") return json(res, 401, { ok: false, reason: "no-pass" });
    const pid = session.passId || (await passIdFromCookie(req));
    if (!pid) return json(res, 200, { ok: false, reason: session.status === "revoked" ? "revoked" : "complete", playsUsed: session.playsUsed, maxPlays: session.maxPlays, playsRemaining: 0 });
    // atomic: only an active pass with plays left is incremented, so a refresh or a second tab can never get a 6th play
    const bumped = await sql(
      "update passes set plays_used = plays_used + 1 where id = $1 and status = 'active' and levels_completed < 5 and plays_used < max_plays returning plays_used, max_plays",
      [pid],
    );
    if (bumped[0]) {
      const used = Number(bumped[0].plays_used);
      const max = Number(bumped[0].max_plays);
      return json(res, 200, { ok: true, playsUsed: used, maxPlays: max, playsRemaining: max - used });
    }
    const rows = await sql("select status, levels_completed, plays_used, max_plays from passes where id = $1", [pid]);
    const p = rows[0];
    const used = Number(p?.plays_used ?? 0);
    const max = Number(p?.max_plays ?? 5);
    if (p && p.status === "active" && used >= max) {
      await sql("update passes set status = 'expired' where id = $1 and status = 'active'", [pid]);
      return json(res, 200, { ok: false, reason: "out_of_plays", playsUsed: used, maxPlays: max, playsRemaining: 0 });
    }
    if (p && used >= max && Number(p.levels_completed) < 5) {
      return json(res, 200, { ok: false, reason: "out_of_plays", playsUsed: used, maxPlays: max, playsRemaining: 0 });
    }
    return json(res, 200, { ok: false, reason: p?.status === "revoked" ? "revoked" : "complete", playsUsed: used, maxPlays: max, playsRemaining: Math.max(0, max - used) });
  }

  if (req.method === "POST" && url.pathname === "/api/host/login") {
    const ip = req.socket.remoteAddress || "local";
    const block = fails.get(ip) || { n: 0, until: 0 };
    if (block.until > Date.now()) return json(res, 429, { error: "slow" });
    if (!pinsMatch(body.pin || "", ownerPin())) {
      block.n += 1;
      if (block.n >= 8) block.until = Date.now() + 30000;
      fails.set(ip, block);
      return json(res, 401, { error: "pin" });
    }
    fails.delete(ip);
    const key = await cookieKey();
    return json(res, 200, { ok: true }, writeCookie(req, sign({ r: "owner" }, key)));
  }

  const owner = await sessionFrom(req);
  if (owner.role !== "owner") return json(res, 401, { error: "owner" });

  if (req.method === "POST" && url.pathname === "/api/host/passes") {
    const count = [1, 5, 10].includes(Number(body.count)) ? Number(body.count) : 1;
    const maxPlays = Math.min(99, Math.max(1, Math.floor(Number(body.maxPlays)) || 5));
    const made = [];
    for (let i = 0; i < count; i++) {
      const id = b64url(randomBytes(12));
      const token = b64url(randomBytes(32));
      await sql(
        "insert into passes (id, token_hash, status, expires_at, max_plays) values ($1, $2, 'unused', now() + ($3::int * interval '1 day'), $4)",
        [id, sha256(token), UNUSED_DAYS, maxPlays],
      );
      made.push({ id, token, maxPlays });
    }
    return json(res, 200, { passes: made });
  }

  if (req.method === "GET" && url.pathname === "/api/host/passes") {
    await expireStale();
    const rows = await sql("select id, status, levels_completed, plays_used, max_plays, label, created_at, claimed_at, expires_at from passes order by created_at desc limit 300");
    return json(res, 200, { passes: rows.map(publicPass) });
  }

  if (req.method === "GET" && url.pathname === "/api/host/public-drop") {
    return json(res, 200, { enabled: await dropEnabled(), ...(await dropStats()), link: publicOrigin(req) + "/play" });
  }

  if (req.method === "POST" && url.pathname === "/api/host/public-drop") {
    const next = typeof body.enabled === "boolean" ? body.enabled : !(await dropEnabled());
    await sql(
      "insert into app_settings (name, value, updated_at) values ('public_drop_enabled', $1, now()) on conflict (name) do update set value = excluded.value, updated_at = now()",
      [next ? "true" : "false"],
    );
    return json(res, 200, { enabled: next, ...(await dropStats()), link: publicOrigin(req) + "/play" });
  }

  if (req.method === "POST" && url.pathname === "/api/host/revoke") {
    await sql("update passes set status = 'revoked' where id = $1 and status in ('unused', 'active')", [String(body.id || "")]);
    return json(res, 200, { ok: true });
  }

  if (req.method === "POST" && url.pathname === "/api/host/revoke-all") {
    await sql("update passes set status = 'revoked' where status in ('unused', 'active')");
    return json(res, 200, { ok: true });
  }

  if (req.method === "POST" && url.pathname === "/api/host/logout") {
    return json(res, 200, { ok: true }, clearCookie(req));
  }

  return json(res, 404, { error: "no-route" });
}

function json(res, status, payload, cookie) {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (cookie) headers["set-cookie"] = cookie;
  res.writeHead(status, headers);
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size < 1_000_000) chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function insideDist(file) {
  const resolved = path.resolve(file);
  return resolved === dist || resolved.startsWith(dist + path.sep);
}

const GROK_ORIGIN = "https://perp-boy.apps.grok.bot";

function publicOrigin(req) {
  const fwdProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const fwdHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
  const host = fwdHost || String(req.headers.host || "");
  if (!/^[a-z0-9.-]+(:[0-9]{1,5})?$/i.test(host)) return (process.env.RENDER_EXTERNAL_URL || "").replace(/\/$/, "");
  const proto = fwdProto === "https" || fwdProto === "http" ? fwdProto : /^(localhost|127\.|\[?::1)/.test(host) ? "http" : "https";
  return proto + "://" + host;
}

async function serveIndex(req, res, file, canonicalPath = "/") {
  const origin = publicOrigin(req);
  let html = await readFile(file, "utf8");
  html = html.split(GROK_ORIGIN).join(origin);
  if (!html.includes('property="og:url"')) {
    html = html.replace("</head>", '    <meta property="og:url" content="' + origin + canonicalPath + '" />\n    <meta property="og:site_name" content="PERP BOY" />\n  </head>');
  }
  const body = Buffer.from(html, "utf8");
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "content-length": body.length,
    "cache-control": "no-store",
  });
  res.end(req.method === "HEAD" ? undefined : body);
}

async function serveStatic(req, res, url) {
  if (url.pathname === "/play" || url.pathname === "/play/" || (url.pathname === "/" && url.searchParams.get("drop") === "x")) {
    await serveIndex(req, res, path.join(dist, "index.html"), "/play");
    return;
  }
  const decoded = decodeURIComponent(url.pathname);
  const rel = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  let file = path.join(dist, rel === path.sep ? "index.html" : rel);
  if (!insideDist(file)) {
    res.writeHead(403);
    res.end("no");
    return;
  }
  try {
    const info = await stat(file);
    if (info.isDirectory()) file = path.join(file, "index.html");
  } catch {
    file = path.join(dist, "index.html");
  }
  if (!insideDist(file)) {
    res.writeHead(403);
    res.end("no");
    return;
  }
  try {
    const info = await stat(file);
    const ext = path.extname(file);
    if (ext === ".html") {
      await serveIndex(req, res, file);
      return;
    }
    res.writeHead(200, {
      "content-type": types[ext] || "application/octet-stream",
      "content-length": info.size,
      "cache-control": ext === ".html" ? "no-store" : "public, max-age=3600",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404);
    res.end("missing");
  }
}

const port = Number(process.env.PORT) || 8787;
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res, url);
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end("error");
  }
});

await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [path.join(root, "scripts/migrate.mjs")], { cwd: root, stdio: "inherit" });
  child.on("error", reject);
  child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("migrate failed"))));
});
await sql("select 1");
server.listen(port, "0.0.0.0", () => {
  console.log("perp-boy listening on http://127.0.0.1:" + port);
});
