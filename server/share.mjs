// PERP BOY "Share my score" (The Daily Perp): POST /api/share, GET /s/<id> (landing + OG tags), GET /s/<id>.jpg, GET /media/*.mp4 (range).
// Rule: no follow ask anywhere in here (cards, OG tags, captions and the landing page stay follow-free).
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { sql } from "./db.mjs";

const ID_RE = /^[A-Za-z0-9]{10}$/;
const MAX_IMG = 350_000;
const PARIS = 6;
const LEVEL_NAMES = ["Easy Street", "Market Morning", "Brick Lane", "Pub Run", "Chaos Street"];
const hits = new Map();
let lastPrune = 0;

const clampInt = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => Math.max(0, Math.floor(n)).toLocaleString("en-US");
// Level-matched headlines, in step with src/shareC/edition.ts (L1 suit, L2-5 gown, Paris L6-10).
const EDITION_HEADLINES = {
  suit: [["BO BY-THEN", "SUITED &amp; BOOTED"], ["SUIT YOURSELF,", "BO!"], ["BO'S BIG DAY", "OUT: CHAOS"]],
  gown: [["BO'S PANTS:", "DOWN!"], ["GOWN &amp; OUT!", "BO'S BAD DAY"], ["POLKA-DOT", "PANIC!"]],
  paris: [["SACRÉ BLEU,", "BO!"], ["OOH LA LA!", "BO IN PARIS"], ["ZUT ALORS!", "PANTS AU REVOIR"]],
};
export function editionHeadline(level, score, cleared) {
  if (cleared) return "FULL ROUND<br>DELIVERED!";
  const set = level <= 1 ? EDITION_HEADLINES.suit : level >= 6 ? EDITION_HEADLINES.paris : EDITION_HEADLINES.gown;
  const h = set[Math.floor(Math.max(0, score || 0) / 10) % set.length];
  return h[0] + "<br>" + h[1];
}
export const placeFor = (level) => (level >= PARIS ? "Paris" : LEVEL_NAMES[level - 1] || "the High Street");

function limited(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 10 * 60_000) { hits.set(ip, { t: now, n: 1 }); if (hits.size > 5000) hits.clear(); return false; }
  h.n += 1;
  return h.n > 30;
}

async function getShare(id) {
  if (!ID_RE.test(id)) return null;
  try {
    const rows = await sql("select id, score, level, papers, papers_total, cleared, image is not null as has_image from shares where id = $1", [id]);
    return rows[0] || null;
  } catch { return null; }
}

function json(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(payload));
}

async function createShare(req, res, body, origin) {
  if (limited(req)) return json(res, 429, { error: "slow-down" });
  const id = String(body.id || "");
  if (!ID_RE.test(id)) return json(res, 400, { error: "bad-id" });
  let image = null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.img || ""));
  if (m) {
    const buf = Buffer.from(m[1], "base64");
    if (buf.length > 1000 && buf.length <= MAX_IMG && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) image = buf;
  }
  const level = clampInt(body.level, 1, 10);
  const total = clampInt(body.total, 0, 99);
  await sql(
    "insert into shares (id, score, level, papers, papers_total, cleared, image) values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do update set image = coalesce(shares.image, excluded.image)",
    [id, clampInt(body.score, 0, 9_999_999), level, clampInt(body.papers, 0, total || 99), total, body.clear === true, image],
  );
  if (Date.now() - lastPrune > 86_400_000) {
    lastPrune = Date.now();
    // keep every row forever; only very old card images are dropped (the link then shows the default card)
    void sql("update shares set image = null where image is not null and created_at < now() - interval '365 days'").catch(() => undefined);
  }
  return json(res, 200, { id, url: origin + "/s/" + id, image: image !== null });
}

function landingHtml(origin, id, row) {
  const known = !!row;
  const score = known ? fmt(row.score) : "";
  const level = known ? row.level : 0;
  const place = known ? placeFor(level) : "";
  const headline = editionHeadline(known ? Number(row.level) : 2, known ? Number(row.score) : 0, known && row.cleared);
  const title = known ? score + " pts on PERP BOY: " + (row.cleared ? "the full round, delivered!" : "Bo's pants: DOWN!") : "PERP BOY: Bo's pants: DOWN!";
  const desc = known ? "A rider scored " + score + " on Level " + level + " (" + place + "). Beat that. Free on your phone, no download." : "Deliver the news, dodge the protesters. Free on your phone, no download.";
  const img = known && row.has_image ? origin + "/s/" + id + ".jpg" : origin + "/og-perp-boy.png";
  const lede = known ? "A rider scored <b>" + score + "</b> on Level " + level + " &middot; " + esc(place) + ". Can you beat it?" : "Deliver the news. Dodge the protesters. Can you beat the high score?";
  const url = origin + "/s/" + (ID_RE.test(id) ? id : "");
  const date = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/London" }).toUpperCase();
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    "<title>" + esc(title) + "</title>" +
    '<meta name="description" content="' + esc(desc) + '">' +
    '<meta property="og:type" content="website"><meta property="og:site_name" content="PERP BOY">' +
    '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '">' +
    '<meta property="og:url" content="' + esc(url) + '"><meta property="og:image" content="' + esc(img) + '">' +
    '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="' + (known && row.has_image ? 628 : 630) + '">' +
    '<meta property="og:image:alt" content="The Daily Perp front page: ' + esc(title) + '">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) + '">' +
    '<meta name="twitter:description" content="' + esc(desc) + '"><meta name="twitter:image" content="' + esc(img) + '">' +
    "<style>" +
    "@font-face{font-family:Frak;src:url(/share/fonts/fraktur.ttf);font-display:swap}@font-face{font-family:Abril;src:url(/share/fonts/abril.ttf);font-display:swap}@font-face{font-family:Anton;src:url(/share/fonts/anton.ttf);font-display:swap}@font-face{font-family:Osw;src:url(/share/fonts/oswald.ttf);font-display:swap}@font-face{font-family:OldI;src:url(/share/fonts/oldstd-italic.ttf);font-display:swap}@font-face{font-family:OldB;src:url(/share/fonts/oldstd-bold.ttf);font-display:swap}" +
    "*{box-sizing:border-box;margin:0;padding:0}html,body{background:#d9c99f}body{min-height:100svh;background:radial-gradient(ellipse at 50% 30%,#efe4c8,#e0d1aa 70%,#cdbb8c);color:#16110a;font-family:OldI,Georgia,serif;-webkit-font-smoothing:antialiased}" +
    ".w{max-width:480px;margin:0 auto;padding:10px 14px 18px}.mast{text-align:center;font:46px/1 Frak,serif;margin-top:4px}.dl{margin-top:6px;border-top:3px solid #16110a;border-bottom:1px solid #16110a;padding:3px 0;display:flex;justify-content:space-between;font:10px OldB,serif;letter-spacing:.1em}" +
    ".hl{font:44px/.95 Abril,serif;margin-top:8px}.lede{font:16px/1.25 OldI,serif;border-top:2px solid #16110a;margin-top:8px;padding-top:6px}.lede b{font-family:Anton,sans-serif;font-weight:400;font-size:19px;letter-spacing:.02em}" +
    ".vid{position:relative;margin-top:10px;border:3px solid #16110a;background:#000;aspect-ratio:16/9;overflow:hidden}.vid video{width:100%;height:100%;display:block;object-fit:cover}" +
    ".snd{position:absolute;right:8px;bottom:8px;border:2px solid #ffd23f;background:rgba(10,10,10,.75);color:#ffd23f;font:13px Osw,sans-serif;font-weight:700;letter-spacing:.08em;padding:6px 10px;border-radius:999px}" +
    ".play{display:flex;align-items:center;justify-content:center;margin-top:12px;height:80px;border-radius:6px;background:#16110a;border:4px solid #16110a;box-shadow:0 5px 0 #7a1010;color:#ffd23f;font:42px Anton,Impact,sans-serif;letter-spacing:.06em;text-decoration:none}" +
    ".skip{display:flex;justify-content:space-between;align-items:center;margin-top:12px;font:13px Osw,sans-serif;font-weight:700;letter-spacing:.1em}.skip a{color:#c1121f;text-decoration:none;border:2px solid #c1121f;border-radius:999px;padding:5px 12px}" +
    ".cap{margin-top:3px;font:11px/1.2 OldI,serif}" +
    "</style></head><body><div class=\"w\">" +
    '<div class="mast">The Daily Perp</div><div class="dl"><span>' + esc(date) + "</span><span>" + (known ? "SHARED SCORE EDITION" : "LATE EDITION") + "</span><span>PRICE: 1 DIGNITY</span></div>" +
    '<div class="hl">' + headline + '</div><div class="lede" data-testid="lede">' + lede + "</div>" +
    '<a class="play" id="go" data-testid="play-now" href="/play?ref=s">&#9658; PLAY NOW</a>' +
    '<div class="vid"><video id="ad" data-testid="advert" src="/media/advert-latest.mp4" autoplay muted playsinline webkit-playsinline preload="auto"' + (known && row.has_image ? ' poster="/s/' + esc(id) + '.jpg"' : "") + '></video><button class="snd" id="snd" type="button">&#128264; TAP FOR SOUND</button></div>' +
    '<div class="cap">Latest dispatch from the street. Free to play, no download.</div>' +
    '<div class="skip"><span id="cd">GAME STARTS IN 15</span><a id="skip" href="/play?ref=s">SKIP &#9658;</a></div>' +
    "</div><script>(function(){var gone=false;function go(){if(gone)return;gone=true;location.replace('/play?ref=s')}" +
    "var v=document.getElementById('ad'),s=document.getElementById('snd'),cd=document.getElementById('cd'),left=15;" +
    "s.onclick=function(){try{v.muted=false;v.currentTime=v.currentTime;var p=v.play();if(p&&p.catch)p.catch(function(){});s.style.display='none'}catch(e){}};" +
    "v.addEventListener('click',function(){s.onclick()});v.addEventListener('ended',go);v.addEventListener('error',function(){});" +
    "var t=setInterval(function(){left-=1;if(left<=0){clearInterval(t);go();return}cd.textContent='GAME STARTS IN '+left},1000);" +
    "})();<\/script><noscript><p style=\"text-align:center;padding:10px\"><a href=\"/play\">Play PERP BOY</a></p></noscript></body></html>";
}

async function sendMp4(req, res, file) {
  let info;
  try { info = await stat(file); } catch { res.writeHead(404); res.end("missing"); return; }
  const etag = '"' + info.size.toString(16) + "-" + Math.floor(info.mtimeMs).toString(16) + '"';
  const base = { "content-type": "video/mp4", "accept-ranges": "bytes", etag, "cache-control": "public, max-age=300" };
  if (req.headers["if-none-match"] === etag) { res.writeHead(304, base); res.end(); return; }
  const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
  if (range && (range[1] !== "" || range[2] !== "")) {
    let start = range[1] === "" ? info.size - Number(range[2]) : Number(range[1]);
    let end = range[1] === "" || range[2] === "" ? info.size - 1 : Number(range[2]);
    start = Math.max(0, start); end = Math.min(info.size - 1, end);
    if (start > end) { res.writeHead(416, { "content-range": "bytes */" + info.size }); res.end(); return; }
    res.writeHead(206, { ...base, "content-range": "bytes " + start + "-" + end + "/" + info.size, "content-length": end - start + 1 });
    if (req.method === "HEAD") { res.end(); return; }
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...base, "content-length": info.size });
  if (req.method === "HEAD") { res.end(); return; }
  createReadStream(file).pipe(res);
}

/** Returns true when the request was handled here. */
export async function handleShare(req, res, url, { dist, origin, readBody }) {
  const p = url.pathname;
  if (req.method === "POST" && p === "/api/share") {
    await createShare(req, res, await readBody(req), origin);
    return true;
  }
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (p.startsWith("/media/") && p.endsWith(".mp4")) {
    const name = path.basename(p);
    if (!/^[a-z0-9._-]+\.mp4$/i.test(name)) return false;
    await sendMp4(req, res, path.join(dist, "media", name));
    return true;
  }
  const img = /^\/s\/([^/]+)\.jpg$/.exec(p);
  if (img) {
    let buf = null;
    if (ID_RE.test(img[1])) {
      try { const rows = await sql("select image from shares where id = $1 and image is not null", [img[1]]); if (rows[0]) buf = Buffer.from(rows[0].image); } catch { buf = null; }
    }
    if (!buf) { res.writeHead(302, { location: "/og-perp-boy.png", "cache-control": "no-cache" }); res.end(); return true; }
    res.writeHead(200, { "content-type": "image/jpeg", "content-length": buf.length, "cache-control": "public, max-age=31536000, immutable" });
    res.end(req.method === "HEAD" ? undefined : buf);
    return true;
  }
  const page = /^\/s\/([^/]*)\/?$/.exec(p);
  if (page) {
    const row = await getShare(page[1]);
    const body = Buffer.from(landingHtml(origin, page[1], row), "utf8");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": body.length, "cache-control": "public, max-age=300" });
    res.end(req.method === "HEAD" ? undefined : body);
    return true;
  }
  return false;
}
