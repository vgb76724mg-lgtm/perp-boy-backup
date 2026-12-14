import { createHmac } from "node:crypto";
import { sql } from "./db.mjs";

/** Persistent funnel analytics (Postgres). Every write is fire-and-forget and can never break the game. */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|curl|wget|python|node-fetch|axios|go-http|java\/|okhttp|headless|lighthouse|pingdom|uptime|monitor|render\/|scrapy|httpclient|libwww|validator/i;
const MOBILE = /Mobi|Android|iPhone|iPad|iPod/i;

export function classify(req) {
  const ua = String(req.headers["user-agent"] || "");
  const test = ua.includes("PBTEST");
  const bot = !test && (ua === "" || BOT.test(ua));
  return { ua, test, bot, device: MOBILE.test(ua) ? "mobile" : "desktop" };
}

function clientIp(req) {
  const cf = String(req.headers["cf-connecting-ip"] || "").trim();
  const xff = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return cf || xff || req.socket.remoteAddress || "local";
}

export function visitorHash(req, key) {
  const c = classify(req);
  return createHmac("sha256", key).update("visitor:" + clientIp(req) + "|" + c.ua).digest("hex").slice(0, 16);
}

export async function record(kind, req, key, extra = {}) {
  try {
    const c = classify(req);
    const k = kind === "view" && c.bot ? "bot_view" : kind;
    await sql(
      "insert into play_events (kind, device, visitor, pass_id, level, test, note) values ($1, $2, $3, $4, $5, $6, $7)",
      [k, c.device, visitorHash(req, key), extra.passId ?? null, extra.level ?? null, c.test, k === "bot_view" ? c.ua.slice(0, 60) : (extra.note ?? null)],
    );
  } catch (error) {
    console.error("analytics: record failed:", error?.message ?? error);
  }
}

export async function addPlaySeconds(n) {
  try {
    if (n > 0) {
      await sql(
        "insert into play_counters (name, value) values ('total_play_seconds', $1) on conflict (name) do update set value = play_counters.value + excluded.value",
        [n],
      );
    }
  } catch (error) {
    console.error("analytics: seconds failed:", error?.message ?? error);
  }
}

function london(ts) {
  if (!ts) return null;
  const d = new Date(ts);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZoneName: "short" }).format(d);
}

const n = (v) => Number(v ?? 0);

export async function pruneOld() {
  try {
    await sql("delete from play_events where at < now() - interval '180 days'");
  } catch (error) {
    console.error("analytics: prune failed:", error?.message ?? error);
  }
}

export async function readStats(publicLabel) {
  const t = (await sql(
    "select " +
      "count(*) filter (where kind = 'view' and not test)::int as page_views, " +
      "count(distinct visitor) filter (where kind = 'view' and not test)::int as unique_visitors, " +
      "count(*) filter (where kind = 'bot_view' and not test)::int as bot_views, " +
      "count(*) filter (where kind = 'start' and not test)::int as game_starts, " +
      "count(distinct pass_id) filter (where kind = 'start' and not test)::int as unique_players, " +
      "count(*) filter (where kind = 'clear' and not test)::int as levels_cleared, " +
      "count(*) filter (where kind = 'clear' and level = 5 and not test)::int as full_clears, " +
      "count(*) filter (where kind = 'timeup' and not test)::int as hit_free_time_wall, " +
      "count(*) filter (where kind = 'follow' and not test)::int as follow_unlocks, " +
      "count(*) filter (where test)::int as test_events, " +
      "count(*) filter (where kind = 'view' and not test and at > now() - interval '24 hours')::int as views_24h, " +
      "count(*) filter (where kind = 'start' and not test and at > now() - interval '24 hours')::int as starts_24h, " +
      "count(*) filter (where kind = 'view' and not test and at > now() - interval '7 days')::int as views_7d, " +
      "count(*) filter (where kind = 'start' and not test and at > now() - interval '7 days')::int as starts_7d, " +
      "max(at) filter (where kind = 'start' and not test) as last_played_at, " +
      "max(at) filter (where kind = 'view' and not test) as last_view_at, " +
      "min(at) filter (where not test) as counting_since " +
      "from play_events",
  ))[0] ?? {};
  const secs = n((await sql("select value from play_counters where name = 'total_play_seconds'"))[0]?.value);
  const byLevel = await sql("select level, count(*)::int as c from play_events where kind = 'clear' and not test group by level order by level");
  const recentPlays = await sql("select at, device, level, substr(visitor, 1, 6) as player from play_events where kind = 'start' and not test order by at desc limit 20");
  const recentActivity = await sql("select at, kind, device, level, substr(visitor, 1, 6) as player from play_events where kind in ('view','start','clear','timeup','follow') and not test order by at desc limit 20");
  const legacy = (await sql(
    "select count(*)::int as devices, count(*) filter (where unlocked_unlimited)::int as unlocked, count(*) filter (where plays_used > 0 or seconds_used > 0)::int as devices_that_played, coalesce(sum(levels_completed), 0)::int as levels, min(created_at) as first_at, max(created_at) as last_at from passes where label = $1",
    [publicLabel],
  ))[0] ?? {};
  // Traffic toolbox: shares / unlocks / extra lives / installs / sms-returns etc., split by where the player came from (src).
  const traffic = await sql("select kind, coalesce(note, 'direct') as src, count(*)::int as c from play_events where kind in ('share','unlock_share','unlock_sponsor','follow','extra_life','install','sms_return','arrive','adopt','install_tip','text_link','copy_link','sponsor_view','share_lock') and not test group by 1, 2 order by 1, 3 desc");
  const fmt = (r) => ({ at: r.at, atLondon: london(r.at), device: r.device, level: r.level, player: r.player, ...(r.kind ? { kind: r.kind } : {}) });
  const starts = n(t.game_starts);
  const visitors = n(t.unique_visitors);
  return {
    generatedAt: new Date().toISOString(),
    generatedAtLondon: london(new Date()),
    note: "Real human traffic only: bots/crawlers, HEAD checks and the owner are excluded. Counting began at countingSince; legacy shows the older pass-table history.",
    traffic: traffic.map((r) => ({ kind: r.kind, src: r.src, count: n(r.c) })),
    pageViews: n(t.page_views),
    uniqueVisitors: visitors,
    gameStarts: starts,
    uniquePlayers: n(t.unique_players),
    levelsCleared: n(t.levels_cleared),
    fullClears: n(t.full_clears),
    levelsClearedByLevel: Object.fromEntries(byLevel.map((r) => [String(r.level), n(r.c)])),
    hitFreeTimeWall: n(t.hit_free_time_wall),
    followUnlocks: n(t.follow_unlocks),
    totalPlayMinutes: Math.round((secs / 60) * 10) / 10,
    botViews: n(t.bot_views),
    last24h: { pageViews: n(t.views_24h), gameStarts: n(t.starts_24h) },
    last7d: { pageViews: n(t.views_7d), gameStarts: n(t.starts_7d) },
    viewToStartPercent: visitors > 0 ? Math.round((Math.min(n(t.unique_players), visitors) / visitors) * 100) : null,
    lastPlayedAt: t.last_played_at ?? null,
    lastPlayedAtLondon: london(t.last_played_at),
    lastViewAtLondon: london(t.last_view_at),
    countingSince: t.counting_since ?? null,
    countingSinceLondon: london(t.counting_since),
    testEventsExcluded: n(t.test_events),
    recentPlays: recentPlays.map(fmt),
    recentActivity: recentActivity.map(fmt),
    legacy: {
      devicesThatClaimedAPass: n(legacy.devices),
      devicesThatPlayedInCurrentWindow: n(legacy.devices_that_played),
      followUnlocks: n(legacy.unlocked),
      levelsClearedAllTime: n(legacy.levels),
      firstClaimAtLondon: london(legacy.first_at),
      lastClaimAtLondon: london(legacy.last_at),
    },
  };
}
