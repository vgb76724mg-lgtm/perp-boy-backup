import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "./db.mjs";
import { record, addPlaySeconds, readStats, pruneOld } from "./analytics.mjs";
import { handleShare } from "./share.mjs";
import { attachTvRelay } from "./tvRelay.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const UNUSED_DAYS = 7;
const COOKIE = "perp_pass";
const PUBLIC_LABEL = "Public X Drop";
const DEFAULT_FREE_PLAYS = 5;
const DEFAULT_FREE_MINUTES = 15;
const DROP_PER_IP_PER_HOUR = Number(process.env.PB_TEST_DROP_PER_IP) > 0 && process.env.RENDER !== "true" ? Number(process.env.PB_TEST_DROP_PER_IP) : 40; // local tests may raise it; never set on Render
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

/**
 * 24-hour free-play refill, PUBLIC-DROP passes only (private invite passes never match the label filter).
 * Window starts at the first play of a window (plays_reset_at), else claimed_at. Once 24h have passed and at least
 * one play was used, the visitor gets fresh free plays and a pass closed only for running out of plays is re-opened.
 * VIP (unlocked_unlimited) passes are never touched.
 */
async function maybeResetDaily(id) {
  if (!id) return;
  await sql(
    `update passes set plays_used = 0, seconds_used = 0, last_tick_at = null, plays_reset_at = now(),
       status = case when status = 'expired' and levels_completed < 10 then 'active' else status end
     where id = $1 and label = $2 and unlocked_unlimited = false and status <> 'revoked' and levels_completed < 10
       and (plays_used > 0 or seconds_used > 0)
       and now() >= coalesce(plays_reset_at, claimed_at, created_at) + interval '24 hours'`,
    [id, PUBLIC_LABEL],
  );
}

/** A 24h unlock (follow / share / sponsor) lapses back to the free-time meter; permanent VIPs (unlock_until null) never lapse. */
async function expireUnlock(id) {
  if (!id) return;
  await sql("update passes set unlocked_unlimited = false where id = $1 and label = $2 and unlocked_unlimited = true and unlock_until is not null and unlock_until < now()", [id, PUBLIC_LABEL]);
}

async function sessionFrom(req) {
  const pidC = await passIdFromCookie(req);
  await expireUnlock(pidC);
  await maybeResetDaily(pidC);
  const key = await cookieKey();
  const payload = unsign(readCookie(req, COOKIE), key);
  if (!payload) return { role: "none" };
  if (payload.r === "owner") return { role: "owner" };
  if (payload.r !== "pass" || !payload.id || !payload.d) return { role: "none" };
  const rows = await sql("select id, status, levels_completed, device_secret, plays_used, max_plays, seconds_used, label, unlocked_unlimited, followed, unlock_kind, unlock_until, (coalesce(plays_reset_at, claimed_at, created_at) + interval '24 hours') as next_reset_at from passes where id = $1", [payload.id]);
  const pass = rows[0];
  if (!pass || pass.device_secret !== payload.d) return { role: "none" };
  const plays = { playsUsed: Number(pass.plays_used), maxPlays: Number(pass.max_plays) };
  const extras = await followExtras(pass);
  const timed = pass.label === PUBLIC_LABEL;
  const freeSecs = await freeSeconds();
  let outOfPlays = !extras.unlimited && plays.playsUsed >= plays.maxPlays;
  if (timed) {
    outOfPlays = !extras.unlimited && Number(pass.seconds_used) >= freeSecs;
    plays.secondsUsed = Number(pass.seconds_used);
    plays.freeSeconds = freeSecs;
  }
  Object.assign(plays, extras);
  if (timed) Object.assign(plays, { followed: pass.followed === true, everUnlocked: pass.followed === true || pass.unlock_kind != null || (pass.unlocked_unlimited === true && pass.unlock_until == null), ...(pass.unlock_until ? { unlockUntil: new Date(pass.unlock_until).toISOString() } : {}) });
  if (pass.label === PUBLIC_LABEL && !extras.unlimited && (plays.playsUsed > 0 || Number(pass.seconds_used) > 0) && pass.next_reset_at) plays.nextResetAt = new Date(pass.next_reset_at).toISOString();
  if (pass.status === "expired" || pass.levels_completed >= 10) {
    if (pass.status !== "expired") await sql("update passes set status = 'expired' where id = $1", [pass.id]);
    return { role: "tester", status: "expired", levelsCompleted: Number(pass.levels_completed), expired: true, ...plays, outOfPlays: outOfPlays && Number(pass.levels_completed) < 10 };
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
    unlockedUnlimited: row.unlocked_unlimited === true,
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


/** PLAY ON TV link slot (future /tv mode): URL + on/off, saved in app_settings by the owner on /host. Default empty + off. */
async function tvSlot() {
  let v = {};
  try { v = JSON.parse((await readSetting("link_slot_tv")) || "{}"); } catch { v = {}; }
  const url = typeof v.url === "string" ? v.url : "";
  return { url, enabled: v.enabled === true };
}
function cleanSlotUrl(raw) {
  const u = String(raw || "").trim();
  if (u === "") return "";
  if (/^\/(?!\/)[^\s"'<>]*$/.test(u) && u.length <= 300) return u;
  try { const x = new URL(u); if ((x.protocol === "https:" || x.protocol === "http:") && u.length <= 500) return u; } catch { /* bad */ }
  return null;
}

async function readSetting(name) {
  const rows = await sql("select value from app_settings where name = $1", [name]);
  return rows[0] ? String(rows[0].value) : "";
}

function cleanHandle(raw) {
  const h = String(raw || "").trim().replace(/^@+/, "");
  return /^[A-Za-z0-9_]{1,15}$/.test(h) ? h : "";
}

function cleanPostUrl(raw) {
  const v = String(raw || "").trim();
  if (v === "") return "";
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || !/^(www\.|mobile\.)?(x|twitter)\.com$/i.test(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** x_handle from /host (app_settings) wins; the X_HANDLE env var is the fallback. Never a hardcoded default. */
async function xConfig() {
  const dbHandle = cleanHandle(await readSetting("x_handle"));
  const envHandle = cleanHandle(process.env.X_HANDLE);
  const pinned = cleanPostUrl(await readSetting("x_pinned_post_url")) || "";
  return { xHandle: dbHandle || envHandle, xHandleSource: dbHandle ? "host" : envHandle ? "env" : "none", xPinnedPostUrl: pinned };
}

// 24h unlock window (a local test can shorten it; never set on Render)
const UNLOCK_SECS = Number(process.env.PB_TEST_UNLOCK_SECONDS) > 0 && process.env.RENDER !== "true" ? Math.floor(Number(process.env.PB_TEST_UNLOCK_SECONDS)) : 86400;

async function freeSeconds() {
  const testSecs = Number(process.env.PB_TEST_FREE_SECONDS); // local tests only; never set on Render
  if (testSecs > 0 && process.env.RENDER !== "true") return testSecs;
  const n = Number(await readSetting("public_drop_free_minutes"));
  return (n === 30 ? 30 : DEFAULT_FREE_MINUTES) * 60;
}

async function freePlays() {
  const n = Number(await readSetting("public_drop_free_plays"));
  return n === 10 ? 10 : DEFAULT_FREE_PLAYS;
}

/** What the client needs to draw the follow-unlock UI. Follow overlay is only ever for public-drop passes. */
async function followExtras(row) {
  const cfg = await xConfig();
  return {
    unlimited: row?.unlocked_unlimited === true,
    publicDrop: row?.label === PUBLIC_LABEL,
    xHandle: cfg.xHandle,
    xPinnedPostUrl: cfg.xPinnedPostUrl,
  };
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
  const rows = await sql("select count(*)::int as claimed, count(*) filter (where created_at > now() - interval '1 hour')::int as last_hour, count(*) filter (where unlocked_unlimited)::int as unlocked from passes where label = $1", [PUBLIC_LABEL]);
  const cfg = await xConfig();
  return {
    claimed: Number(rows[0]?.claimed ?? 0),
    lastHour: Number(rows[0]?.last_hour ?? 0),
    unlockedUnlimited: Number(rows[0]?.unlocked ?? 0),
    xHandle: cfg.xHandle,
    xHandleSource: cfg.xHandleSource,
    xPinnedPostUrl: cfg.xPinnedPostUrl,
    freePlays: await freePlays(),
    freeMinutes: (await freeSeconds()) / 60,
  };
}

async function saveSetting(name, value) {
  await sql(
    "insert into app_settings (name, value, updated_at) values ($1, $2, now()) on conflict (name) do update set value = excluded.value, updated_at = now()",
    [name, value],
  );
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/session") {
    await expireStale();
    const session = await sessionFrom(req);
    return json(res, 200, session);
  }
  if (req.method === "GET" && url.pathname === "/api/stats") {
    const given = String(req.headers["x-stats-token"] || "");
    const tokenOk = pinsMatch(given, process.env.STATS_TOKEN?.trim() ?? "");
    const ownerOk = tokenOk ? false : (await sessionFrom(req)).role === "owner";
    if (!tokenOk && !ownerOk) return json(res, 401, { error: "owner" });
    return json(res, 200, await readStats(PUBLIC_LABEL));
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
    if (pass.status === "expired" || Number(pass.levels_completed) >= 10) {
      const spent = Number(pass.plays_used) >= Number(pass.max_plays) && Number(pass.levels_completed) < 10;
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
        return json(res, 200, { ok: true, resumed: true, status: session.status, levelsCompleted: session.levelsCompleted, playsUsed: session.playsUsed, maxPlays: session.maxPlays, unlimited: session.unlimited === true, publicDrop: session.publicDrop === true, xHandle: session.xHandle, xPinnedPostUrl: session.xPinnedPostUrl, ...(session.nextResetAt ? { nextResetAt: session.nextResetAt } : {}) });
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
      [id, sha256(token), device, await freePlays(), PUBLIC_LABEL, hash, DROP_PER_IP_PER_HOUR, DROP_GLOBAL_PER_HOUR],
    );
    if (!made[0]) return json(res, 429, { ok: false, reason: "rate_limited" });
    return json(res, 200, { ok: true, status: "active", levelsCompleted: 0, playsUsed: Number(made[0].plays_used), maxPlays: Number(made[0].max_plays), ...(await followExtras({ label: PUBLIC_LABEL, unlocked_unlimited: false })) }, writeCookie(req, sign({ r: "pass", id, d: device }, key)));
  }

  // TRAFFIC TOOLBOX: 24h unlock by SHARE (every later day) or SPONSOR CARD (first unlock only, non-X door). Trust-based.
  if (req.method === "POST" && url.pathname === "/api/unlock") {
    const pid = await passIdFromCookie(req);
    if (!pid) return json(res, 401, { ok: false, reason: "no-pass" });
    const kind = body.kind === "sponsor" ? "sponsor" : body.kind === "share" ? "share" : "";
    if (!kind) return json(res, 400, { ok: false, reason: "kind" });
    const rows = await sql("select label, status, unlocked_unlimited, followed, unlock_kind from passes where id = $1", [pid]);
    const p = rows[0];
    if (!p || p.label !== PUBLIC_LABEL) return json(res, 403, { ok: false, reason: "not-public-drop" });
    if (p.status === "revoked") return json(res, 403, { ok: false, reason: "revoked" });
    if (kind === "sponsor" && (p.followed || p.unlock_kind)) return json(res, 409, { ok: false, reason: "share-needed" });
    await sql(
      "update passes set unlocked_unlimited = true, unlocked_at = coalesce(unlocked_at, now()), unlock_until = now() + (" + UNLOCK_SECS + " * interval '1 second'), unlock_kind = $2, " +
        "status = case when status = 'expired' and levels_completed < 10 then 'active' else status end where id = $1 and label = $3 and status <> 'revoked'",
      [pid, kind, PUBLIC_LABEL]);
    void record("unlock_" + kind, req, await cookieKey(), { passId: pid, note: String(body.src || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 24) || null });
    return json(res, 200, { ok: true, unlimited: true });
  }
  // Source logging into the PRIVATE counter only (shown behind the owner PIN / stats token).
  if (req.method === "POST" && url.pathname === "/api/event") {
    const kinds = ["share", "extra_life", "install", "sms_return", "arrive", "install_tip", "text_link", "copy_link", "sponsor_view", "share_lock"];
    const kind = String(body.kind || "");
    if (!kinds.includes(kind)) return json(res, 400, { ok: false });
    const pid = await passIdFromCookie(req);
    const lv = Number(body.level);
    void record(kind, req, await cookieKey(), { passId: pid || null, level: body.level != null && Number.isFinite(lv) ? Math.floor(lv) : null, note: String(body.src || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 24) || null });
    return json(res, 200, { ok: true });
  }
  // DEVICE CARRY-OVER: Safari and the installed app have separate cookie jars, so the install tip hands the app a signed link code.
  if (req.method === "GET" && url.pathname === "/api/device/link") {
    const key = await cookieKey();
    const p = unsign(readCookie(req, COOKIE), key);
    if (p?.r !== "pass" || !p.id || !p.d) return json(res, 401, { ok: false });
    return json(res, 200, { ok: true, code: sign({ r: "link", id: p.id, d: p.d }, key) });
  }
  if (req.method === "POST" && url.pathname === "/api/device/adopt") {
    const key = await cookieKey();
    const p = unsign(String(body.code || ""), key);
    if (p?.r !== "link" || !p.id || !p.d) return json(res, 400, { ok: false, reason: "bad-code" });
    const rows = await sql("select device_secret, status from passes where id = $1", [p.id]);
    if (!rows[0] || rows[0].device_secret !== p.d || rows[0].status === "revoked") return json(res, 400, { ok: false, reason: "bad-code" });
    const cur = unsign(readCookie(req, COOKIE), key);
    if (cur?.r === "owner") return json(res, 200, { ok: true, owner: true });
    if (cur?.r === "pass" && cur.id === p.id) return json(res, 200, { ok: true, same: true });
    void record("adopt", req, key, { passId: p.id, note: String(body.src || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 24) || null });
    return json(res, 200, { ok: true, adopted: true }, writeCookie(req, sign({ r: "pass", id: p.id, d: p.d }, key)));
  }

  // FOLLOW · PLAY FREE: flips ONE public-drop pass to unlimited plays (idempotent). Private /p passes and the owner gate never match the label filter.
  if (req.method === "POST" && url.pathname === "/api/public-drop/unlock-follow") {
    const pid = await passIdFromCookie(req);
    if (!pid) return json(res, 401, { ok: false, reason: "no-pass" });
    const rows = await sql("select id, status, levels_completed, label, unlocked_unlimited, device_secret, followed from passes where id = $1", [pid]);
    const p = rows[0];
    const payload = unsign(readCookie(req, COOKIE), await cookieKey());
    if (!p || p.device_secret !== payload?.d) return json(res, 401, { ok: false, reason: "no-pass" });
    if (p.label !== PUBLIC_LABEL) return json(res, 403, { ok: false, reason: "not-public-drop" });
    if (p.status === "revoked") return json(res, 403, { ok: false, reason: "revoked" });
    if (p.followed === true && !p.unlocked_unlimited) return json(res, 409, { ok: false, reason: "share-needed" }); // later days need ONE share
    const cfg = await xConfig();
    if (cfg.xHandle === "") return json(res, 409, { ok: false, reason: "not-configured" });
    // a pass that was closed only because its free plays ran out is re-opened; a pass that finished all 5 levels stays finished
    await sql(
      `update passes set unlocked_unlimited = true, unlocked_at = coalesce(unlocked_at, now()),
         unlock_until = now() + (${UNLOCK_SECS} * interval '1 second'), followed = true, unlock_kind = 'follow',
         status = case when status = 'expired' and levels_completed < 10 then 'active' else status end
       where id = $1 and label = $2 and status <> 'revoked'`,
      [pid, PUBLIC_LABEL],
    );
    if (!p.unlocked_unlimited) void record("follow", req, await cookieKey(), { passId: pid, note: String(body.src || "").slice(0, 24) || null });
    return json(res, 200, { ok: true, unlimited: true, xHandle: cfg.xHandle, xPinnedPostUrl: cfg.xPinnedPostUrl });
  }

  if (req.method === "POST" && url.pathname === "/api/pass/progress") {
    const session = await sessionFrom(req);
    if (session.role === "tester" && (session.expired || session.status !== "active")) {
      return json(res, 200, { expired: true, levelsCompleted: session.levelsCompleted || 10 });
    }
    if (session.role !== "tester" || !session.passId) return json(res, 401, { error: "no-pass" });
    const level = Math.floor(Number(body.level));
    if (level !== session.levelsCompleted + 1 || level < 1 || level > 10) {
      return json(res, 200, { ok: true, levelsCompleted: session.levelsCompleted, expired: false });
    }
    let next = session.levelsCompleted + 1;
    // 10-LEVEL MERGE: a private tester pass finishes after Level 10; a public-drop pass never ends on a full clear (its 15-min meter is the only limit) and starts a fresh 1-10 run
    const status = next >= 10 && session.publicDrop !== true ? "expired" : "active";
    if (next >= 10 && session.publicDrop === true) next = 0;
    await sql("update passes set levels_completed = $2, status = $3 where id = $1 and status = 'active'", [session.passId, next, status]);
    void record("clear", req, await cookieKey(), { passId: session.passId, level: next });
    return json(res, 200, { ok: true, levelsCompleted: next, expired: status === "expired" });
  }

  if (req.method === "POST" && url.pathname === "/api/pass/play") {
    const session = await sessionFrom(req);
    if (session.role === "owner") return json(res, 200, { ok: true, owner: true, unlimited: true });
    if (session.role !== "tester") return json(res, 401, { ok: false, reason: "no-pass" });
    const xtra = { unlimited: session.unlimited === true, publicDrop: session.publicDrop === true, xHandle: session.xHandle, xPinnedPostUrl: session.xPinnedPostUrl, ...(session.nextResetAt ? { nextResetAt: session.nextResetAt } : {}) };
    const pid = session.passId || (await passIdFromCookie(req));
    if (!pid) return json(res, 200, { ok: false, reason: session.status === "revoked" ? "revoked" : "complete", playsUsed: session.playsUsed, maxPlays: session.maxPlays, playsRemaining: 0, ...xtra });
    // atomic: only an active pass with plays left is incremented, so a refresh or a second tab can never get a 6th play
    const bumped = await sql(
      "update passes set plays_used = plays_used + 1 where id = $1 and status = 'active' and levels_completed < 10 and (unlocked_unlimited or (label = $2 and seconds_used < $3::int) or (label is distinct from $2 and plays_used < max_plays)) returning plays_used, max_plays, unlocked_unlimited, seconds_used, label",
      [pid, PUBLIC_LABEL, await freeSeconds()],
    );
    if (bumped[0]) await sql("update passes set plays_reset_at = now() where id = $1 and label = $2 and plays_reset_at is null", [pid, PUBLIC_LABEL]);
    if (bumped[0]) {
      const used = Number(bumped[0].plays_used);
      const max = Number(bumped[0].max_plays);
      const unl = bumped[0].unlocked_unlimited === true;
      void record("start", req, await cookieKey(), { passId: pid });
      const timeInfo = bumped[0].label === PUBLIC_LABEL ? { secondsUsed: Number(bumped[0].seconds_used), freeSeconds: await freeSeconds() } : {};
      return json(res, 200, { ok: true, playsUsed: used, maxPlays: max, playsRemaining: unl ? null : max - used, ...xtra, ...timeInfo, unlimited: unl });
    }
    const rows = await sql("select status, levels_completed, plays_used, max_plays, seconds_used, unlocked_unlimited, label, (coalesce(plays_reset_at, claimed_at, created_at) + interval '24 hours') as next_reset_at from passes where id = $1", [pid]);
    const p = rows[0];
    if (p && p.label === PUBLIC_LABEL) {
      const freeSecs = await freeSeconds();
      if (p.unlocked_unlimited !== true && p.status === "active" && Number(p.seconds_used) >= freeSecs) {
        if (p.next_reset_at) xtra.nextResetAt = new Date(p.next_reset_at).toISOString();
        return json(res, 200, { ok: false, reason: "out_of_plays", playsUsed: Number(p.plays_used), maxPlays: Number(p.max_plays), playsRemaining: 0, secondsUsed: Number(p.seconds_used), freeSeconds: freeSecs, ...xtra });
      }
    }
    if (p && p.label === PUBLIC_LABEL && p.unlocked_unlimited !== true && Number(p.plays_used) > 0 && p.next_reset_at) xtra.nextResetAt = new Date(p.next_reset_at).toISOString();
    else delete xtra.nextResetAt;
    const used = Number(p?.plays_used ?? 0);
    const max = Number(p?.max_plays ?? 5);
    if (p && p.label !== PUBLIC_LABEL && p.unlocked_unlimited !== true && p.status === "active" && used >= max) {
      await sql("update passes set status = 'expired' where id = $1 and status = 'active'", [pid]);
      return json(res, 200, { ok: false, reason: "out_of_plays", playsUsed: used, maxPlays: max, playsRemaining: 0, ...xtra });
    }
    if (p && p.label !== PUBLIC_LABEL && p.unlocked_unlimited !== true && used >= max && Number(p.levels_completed) < 10) {
      return json(res, 200, { ok: false, reason: "out_of_plays", playsUsed: used, maxPlays: max, playsRemaining: 0, ...xtra });
    }
    return json(res, 200, { ok: false, reason: p?.status === "revoked" ? "revoked" : "complete", playsUsed: used, maxPlays: max, playsRemaining: Math.max(0, max - used), ...xtra });
  }

  // Active-play-time meter for the 15-minute free allowance. The client reports seconds of real gameplay;
  // the server caps each report by the wall-clock time since the last one, so the meter can't be inflated or skipped by a script.
  if (req.method === "POST" && url.pathname === "/api/pass/tick") {
    const session = await sessionFrom(req);
    if (session.role === "owner") return json(res, 200, { ok: true, owner: true });
    if (session.role !== "tester" || !session.passId) return json(res, 401, { ok: false, reason: "no-pass" });
    if (session.unlimited === true || session.publicDrop !== true) return json(res, 200, { ok: true, unlimited: session.unlimited === true });
    const claim = Math.max(0, Math.min(20, Math.floor(Number(body.seconds)) || 0));
    const free = await freeSeconds();
    const rows = await sql(
      "with old as (select seconds_used as s from passes where id = $1) " +
        "update passes set seconds_used = least($4::int, seconds_used + least($2::int, greatest(0, ceil(extract(epoch from (now() - coalesce(last_tick_at, now() - interval '5 seconds'))))::int + 1))), last_tick_at = now() " +
        "where id = $1 and label = $3 and status = 'active' and unlocked_unlimited = false " +
        "returning seconds_used, (select s from old) as before, (coalesce(plays_reset_at, claimed_at, created_at) + interval '24 hours') as next_reset_at",
      [session.passId, claim, PUBLIC_LABEL, free],
    );
    if (!rows[0]) return json(res, 200, { ok: true });
    const after = Number(rows[0].seconds_used);
    const before = Number(rows[0].before);
    if (after > before && !String(req.headers["user-agent"] || "").includes("PBTEST")) void addPlaySeconds(after - before);
    const outOfTime = after >= free;
    if (outOfTime && before < free) void record("timeup", req, await cookieKey(), { passId: session.passId });
    return json(res, 200, { ok: true, secondsUsed: after, freeSeconds: free, outOfTime, ...(outOfTime && rows[0].next_reset_at ? { nextResetAt: new Date(rows[0].next_reset_at).toISOString() } : {}) });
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
    const rows = await sql("select id, status, levels_completed, plays_used, max_plays, label, unlocked_unlimited, created_at, claimed_at, expires_at from passes order by created_at desc limit 300");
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

  if (req.method === "POST" && url.pathname === "/api/host/follow-settings") {
    if ("xHandle" in body) {
      const raw = String(body.xHandle || "").trim();
      const handle = cleanHandle(raw);
      if (raw.replace(/^@+/, "") !== "" && handle === "") return json(res, 400, { error: "bad-handle" });
      await saveSetting("x_handle", handle);
    }
    if ("xPinnedPostUrl" in body) {
      const post = cleanPostUrl(body.xPinnedPostUrl);
      if (post === null) return json(res, 400, { error: "bad-post-url" });
      await saveSetting("x_pinned_post_url", post);
    }
    if ("freeMinutes" in body) {
      const m = Number(body.freeMinutes);
      if (m !== 15 && m !== 30) return json(res, 400, { error: "bad-free-minutes" });
      await saveSetting("public_drop_free_minutes", String(m));
    }
    if ("freePlays" in body) {
      const n = Number(body.freePlays);
      if (n !== 5 && n !== 10) return json(res, 400, { error: "bad-free-plays" });
      await saveSetting("public_drop_free_plays", String(n));
    }
    return json(res, 200, { enabled: await dropEnabled(), ...(await dropStats()), link: publicOrigin(req) + "/play" });
  }

  if (req.method === "GET" && url.pathname === "/api/host/link-slots") {
    return json(res, 200, { tv: await tvSlot() });
  }
  if (req.method === "POST" && url.pathname === "/api/host/link-slots") {
    const cur = await tvSlot();
    const next = { url: cur.url, enabled: cur.enabled };
    if ("url" in body) {
      const u = cleanSlotUrl(body.url);
      if (u === null) return json(res, 400, { error: "bad-url" });
      next.url = u;
    }
    if ("enabled" in body) next.enabled = body.enabled === true;
    if (next.enabled && next.url === "") next.enabled = false;
    await saveSetting("link_slot_tv", JSON.stringify(next));
    return json(res, 200, { tv: next });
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
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".ttf": "font/ttf",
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
  if (url.pathname === "/robots.txt" && (req.method === "GET" || req.method === "HEAD")) {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" });
    res.end(req.method === "HEAD" ? undefined : "User-agent: *\nAllow: /\n");
    return;
  }
  // Bare domain root (no private-invite ?pass=) goes to the public game instead of the "PRIVATE PREVIEW / invite-only" gate.
  if (url.pathname === "/" && !url.searchParams.has("pass") && url.searchParams.get("drop") !== "x" && (req.method === "GET" || req.method === "HEAD")) {
    res.writeHead(302, { location: "/play" + (url.search || ""), "cache-control": "no-store" });
    res.end();
    return;
  }
  if (url.pathname === "/play" || url.pathname === "/play/" || (url.pathname === "/" && url.searchParams.get("drop") === "x")) {
    await serveIndex(req, res, path.join(dist, "index.html"), "/play");
    return;
  }
  // /app info page: FREE PLAY, FREE APP DOWNLOAD, TV MODE coming soon (static, text in code)
  if (url.pathname === "/app" || url.pathname === "/app/") {
    await serveIndex(req, res, path.join(dist, "app.html"), "/app");
    return;
  }
  // TV MODE v1: the big screen (/tv) and the phone controller (/pad, alias /controller) are the same SPA, routed in src/main.tsx
  if (/^\/(tv|pad|controller)\/?$/.test(url.pathname)) {
    await serveIndex(req, res, path.join(dist, "index.html"), url.pathname.replace(/\/$/, ""));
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

async function trackView(req) {
  try {
    const key = await cookieKey();
    const cookie = unsign(readCookie(req, COOKIE), key);
    if (cookie?.r === "owner") return;
    await record("view", req, key);
  } catch {
    /* analytics must never affect the page */
  }
}

const port = Number(process.env.PORT) || 8787;
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    if (await handleShare(req, res, url, { dist, origin: publicOrigin(req), readBody })) return;
    // PWA: the manifest carries a signed link code (?c=) so the installed app opens on the SAME pass/timer as the browser.
    if (req.method === "GET" && url.pathname === "/manifest.webmanifest") {
      const c = String(url.searchParams.get("c") || "");
      const m = { name: "PERP BOY", short_name: "PERP BOY", id: "/play", start_url: "/play?src=app" + (/^[A-Za-z0-9._~-]{10,400}$/.test(c) ? "&claim=" + encodeURIComponent(c) : ""), scope: "/", display: "standalone", orientation: "portrait", background_color: "#07090f", theme_color: "#07090f",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }, { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" }, { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
      res.writeHead(200, { "content-type": "application/manifest+json", "cache-control": "no-cache" });
      res.end(JSON.stringify(m));
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/link-slots") {
      const tv = await tvSlot();
      const body = JSON.stringify({ tv: { show: tv.enabled && tv.url !== "", url: tv.enabled ? tv.url : "" } });
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(body);
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    if (req.method === "GET" && (url.pathname === "/play" || url.pathname === "/play/" || url.pathname === "/")) void trackView(req);
    if (req.method === "GET" && (url.pathname === "/app" || url.pathname === "/app/")) void trackView(req);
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
void pruneOld();
attachTvRelay(server); // TV MODE v1 WebSocket relay at /ws/tv
server.listen(port, "0.0.0.0", () => {
  console.log("perp-boy listening on http://127.0.0.1:" + port);
});
