/* TRAFFIC TOOLBOX (client core): where players came from, private source logging, device carry-over, platform sniffing.
   Reusable across every Perp Boy game: copy src/traffic/ + the server routes in TRAFFIC_TOOLBOX.md. */
const SRC_KEY = "pb_src_v1";
const clean = (s: string): string => s.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);

/** First-touch arrival source, kept for this device: x / app / sms / wa / mail / mate / s (share landing) / direct / <utm_source>. */
export function arrivalSrc(): string {
  try {
    const q = new URLSearchParams(window.location.search);
    const ref = document.referrer || "";
    let s = clean(q.get("src") || q.get("utm_source") || "");
    if (!s && q.get("ref") === "s") s = "s";
    if (!s && /(^|\/\/)(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)/i.test(ref)) s = "x";
    if (s === "twitter") s = "x";
    const first = localStorage.getItem(SRC_KEY);
    if (!first && s) localStorage.setItem(SRC_KEY, s);
    return s || first || "direct";
  } catch { return "direct"; }
}
/** True when this player arrived from X (referrer t.co/x.com, utm_source=x/twitter, or our X share landing page). */
export function fromX(): boolean {
  try {
    const first = localStorage.getItem(SRC_KEY) || "";
    return first === "x" || first === "s" || inAppBrowser() === "X";
  } catch { return false; }
}
/** 15 Dec: players whose tracked first-touch source is X (t.co / x.com / twitter.com referrer, src=x / twitter / xreply, or X's in-app browser) only ever see X buttons: the non-X doors (share with a mate, sponsor card) are hidden for them. Everyone else sees everything as before. */
export function xOnlyPlayer(): boolean {
  try {
    const first = localStorage.getItem(SRC_KEY) || "";
    return first === "x" || first === "xreply" || first === "twitter" || inAppBrowser() === "X";
  } catch { return false; }
}
export function currentSrc(): string { try { return localStorage.getItem(SRC_KEY) || "direct"; } catch { return "direct"; } }

/** Fire-and-forget event into the private counter (never public, never blocks play). */
export function logEvent(kind: string, extra: { src?: string; level?: number } = {}): void {
  try {
    void fetch("/api/event", { method: "POST", credentials: "include", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, src: extra.src ?? currentSrc(), level: extra.level }) }).catch(() => undefined);
  } catch { /* never breaks the game */ }
}

export function isStandalone(): boolean {
  try { return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true; } catch { return false; }
}
/** In-app browsers can't install a home-screen app; returns a friendly name or "". */
export function inAppBrowser(): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/Twitter|TwitterAndroid|\bX\/\d/i.test(ua)) return "X";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "Facebook";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) return "TikTok";
  if (/Snapchat/i.test(ua)) return "Snapchat";
  if (/LinkedInApp/i.test(ua)) return "LinkedIn";
  if (/\bLine\//i.test(ua)) return "LINE";
  if (/; wv\)/.test(ua) && /Android/.test(ua)) return "this app";
  return "";
}
export type Platform = "ios" | "android" | "desktop";
export function platform(): Platform {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

/* ---------- device carry-over (Safari -> installed app, X in-app -> Safari) ---------- */
let linkCode: Promise<string> | null = null;
export function deviceLinkCode(): Promise<string> {
  return (linkCode ??= fetch("/api/device/link", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)).then((j: { code?: string } | null) => j?.code || "").catch(() => { linkCode = null; return ""; }));
}
/** A /play link that carries this device's pass (timer + unlocks) to another browser or the installed app. */
export async function appLink(src: string): Promise<string> {
  const code = await deviceLinkCode();
  return window.location.origin + "/play?src=" + encodeURIComponent(src) + (code ? "&claim=" + encodeURIComponent(code) : "");
}
/** Point the page's manifest (and URL) at a start_url carrying the link code, so "Add to Home Screen" opens on the same pass. */
export async function primeInstall(): Promise<void> {
  const code = await deviceLinkCode();
  if (!code) return;
  const el = document.querySelector('link[rel="manifest"]');
  if (el) el.setAttribute("href", "/manifest.webmanifest?c=" + encodeURIComponent(code));
  try { // iOS uses the CURRENT url as the home-screen start url
    const u = new URL(window.location.href);
    if (!u.searchParams.get("claim")) { u.searchParams.set("src", "app"); u.searchParams.set("claim", code); history.replaceState(history.state, "", u.pathname + u.search + u.hash); }
  } catch { /* ignore */ }
}
/** On load: adopt a ?claim= code (sets this browser's cookie to the same pass), log the arrival, tidy the URL. */
export async function adoptFromUrl(): Promise<void> {
  const src = arrivalSrc();
  const u = new URL(window.location.href);
  const code = u.searchParams.get("claim");
  const sessionKey = "pb_arrive_logged";
  try {
    if (!sessionStorage.getItem(sessionKey)) {
      sessionStorage.setItem(sessionKey, "1");
      const s = clean(u.searchParams.get("src") || "");
      const hv = clean(u.searchParams.get("v") || "");
      const vt = s === "app" && (hv === "plain" || hv === "nocatch" || hv === "offer") ? "-" + hv : ""; // /app headline variant tag
      if (s === "sms" || s === "wa" || s === "mail") logEvent("sms_return", { src: s });
      else if (s || src !== "direct") logEvent("arrive", { src: (s || src) + vt });
      if (isStandalone() && !localStorage.getItem("pb_installed_logged")) { localStorage.setItem("pb_installed_logged", "1"); logEvent("install", { src: "app" }); }
    }
  } catch { /* storage blocked */ }
  if (code) {
    try { await fetch("/api/device/adopt", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, src: u.searchParams.get("src") || "" }) }); } catch { /* play anyway */ }
    if (!isStandalone()) { u.searchParams.delete("claim"); history.replaceState(history.state, "", u.pathname + (u.search || "") + u.hash); }
  }
}

/* ---------- sharing helpers ---------- */
export const PLAY_TEXT = "Free game: PERP BOY 🐸🚲📰 Deliver the papers, dodge the protesters, mind Bo's pants.";
export async function shareToMate(src: string): Promise<boolean> {
  const url = window.location.origin + "/play?src=" + src;
  const n = navigator as Navigator & { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void> };
  if (n.share) {
    try { await n.share({ title: "PERP BOY", text: PLAY_TEXT, url }); return true; } catch (e) { return (e as Error)?.name !== "AbortError" ? openWa(url) : false; }
  }
  return openWa(url);
}
function openWa(url: string): boolean {
  const w = window.open("https://wa.me/?text=" + encodeURIComponent(PLAY_TEXT + " " + url), "_blank", "noopener");
  if (!w) window.location.href = "https://wa.me/?text=" + encodeURIComponent(PLAY_TEXT + " " + url);
  return true;
}
