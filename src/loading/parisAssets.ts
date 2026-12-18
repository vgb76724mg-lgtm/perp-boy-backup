/* PARIS PRELOAD layer (17 Dec 2026, OLL-255). Own layer: knows only the Paris asset list; talks to the rest through named cues
   ("paris:preload-start", "paris:preload-done", "paris:ready") on window "pb:cue" events, and through parisPreload() progress.
   During Mk 1 it quietly warms the browser cache (and the app's service-worker cache) with the Paris voices, the L6 ride track,
   the 12/21 title track and the Paris sprites, 2 files at a time, pausing while the tab is hidden. When the player reaches Paris
   the loading screen re-checks the same list: anything already warmed resolves instantly, so Mk 1 -> Paris is quick. */
import { NOIR_CLIP, RIDE_CLIPS, VOICE_CLIPS } from "../paris/audio/catalog";
import { preloadParis, warmParisSprites } from "../paris/game/engine";
import { cacheAudioBytes } from "../paris/audio/webAudioDeck";

/** same URL rule as paris/audio/GameAudio (so the cache entry is the one the Paris audio element asks for) */
const au = (src: string): string => (/music_(musketeer|red_right)/.test(src) ? src : src + "?v=ft1");
export function parisAssetUrls(): string[] {
  const l6 = RIDE_CLIPS.find((c) => c.id === "paris_accordion");
  const list = [l6 ? l6.src : "", NOIR_CLIP.src, ...VOICE_CLIPS.map((c) => c.src)].filter(Boolean).map(au);
  return [...new Set(list), "/promo/paris_backdrop.webp"];
}
export function cue(name: string, detail: Record<string, unknown> = {}): void {
  try { window.dispatchEvent(new CustomEvent("pb:cue", { detail: { name, ...detail } })); } catch { /* no window */ }
  try { const w = window as unknown as { __pbCues?: Array<{ t: number; name: string }> }; (w.__pbCues = w.__pbCues || []).push({ t: Math.round(performance.now()), name }); } catch { /* ignore */ }
}

const done = new Set<string>();
const inflight = new Map<string, Promise<void>>();
let bgStarted = false;
function get(url: string): Promise<void> {
  if (done.has(url)) return Promise.resolve();
  const hit = inflight.get(url); if (hit) return hit;
  const p = fetch(url, { credentials: "same-origin" }).then((r) => r.arrayBuffer()).then((ab) => { if (/\.mp3(?:\?|$)/.test(url)) cacheAudioBytes(url, ab); done.add(url); }).catch(() => { done.add(url); /* a missing file must never block the game */ }).finally(() => { inflight.delete(url); });
  inflight.set(url, p); return p;
}
async function run(urls: string[], conc: number, onStep?: (n: number) => void, bg = false): Promise<void> {
  let i = 0; let n = urls.filter((u) => done.has(u)).length; onStep?.(n);
  const worker = async (): Promise<void> => {
    while (i < urls.length) {
      const u = urls[i++]; if (done.has(u)) continue;
      while (bg && document.hidden) await new Promise((r) => setTimeout(r, 500));
      await get(u); n += 1; onStep?.(n);
    }
  };
  await Promise.all(Array.from({ length: conc }, worker));
}
/** background warm-up during Mk 1 (call once; safe to call again) */
export function startParisPreload(): void {
  if (bgStarted) return; bgStarted = true;
  cue("paris:preload-start");
  try { preloadParis(); } catch { /* sprites are best effort */ }
  void run(parisAssetUrls(), 2, undefined, true).then(() => cue("paris:preload-done"));
}
/** foreground check on the loading screen: progress 0..1 */
export function ensureParis(onProgress: (f: number) => void): Promise<void> {
  let sp: Promise<void> = Promise.resolve();
  try { sp = warmParisSprites(); } catch { /* best effort */ }
  const urls = parisAssetUrls();
  return Promise.all([run(urls, 6, (n) => onProgress(Math.min(1, n / urls.length))), sp]).then(() => {});
}
export function parisPreload(): { started: boolean; done: number; total: number } { const urls = parisAssetUrls(); return { started: bgStarted, done: urls.filter((u) => done.has(u)).length, total: urls.length }; }
try { (window as unknown as { __pbParisPreload?: () => unknown }).__pbParisPreload = parisPreload; } catch { /* ignore */ }
