import L1 from "./data/L1.json";
import L2 from "./data/L2.json";
import L3 from "./data/L3.json";
import L4 from "./data/L4.json";
import L5 from "./data/L5.json";
import L6 from "./data/L6.json";
import L7 from "./data/L7.json";
import L8 from "./data/L8.json";
import L9 from "./data/L9.json";
import L10 from "./data/L10.json";

/* =====================================================================
   HIDDEN TRIGGER MARKERS (14 Dec 2026, Gavin: "Perp triggers the sprites' voice / reaction / sound as he progresses; the references stay under the
   visuals, unseen"). One data file per level: src/triggers/data/L1..L10.json (L1-5 = Mk 1, L6-10 = Paris).
   - kind "pass":  bound to a sprite (bind = its hazard kind, or "oldman" = one of the old fellas / Old Bo; optional `off` shifts the trigger before / after the sprite). Fires ONCE per pass when Perp rides past that sprite (same window the old near-miss
                   trigger used: from lead px before it to 24 px past it, within reach px sideways). It REPLACES the old hard-coded near-miss trigger 1:1.
   - kind "point": a fixed spot on the street (y, x). Fires once when Perp reaches it. Used for the Paris level-start boss call.
   - kind "sfx":   plays one SoundName from the SFX pool (never cuts a voice). kind "loop": fades a sound loop in/out under the voices.
   - kind "engine": reference only (the engine still fires these: old fellas, the 12/21 stinger deck); drawn grey in the owner overlay.
   Every voice marker only REQUESTS a line from the voice director: one voice at a time, per-level gaps, cooldowns and the rare 1-in-8 overlap all still
   apply, lines always play in full. "extra" markers also obey the level's lpmCap (lines per minute), so markers never raise the current rate.
   Markers are invisible to players. The owner overlay (Owner PIN, or ?dev=1) draws them as dots with labels and can nudge them on this device only.
   ===================================================================== */
export type MarkerKind = "pass" | "point" | "sfx" | "loop" | "engine";
export interface Marker {
  id: string; kind: MarkerKind; label: string; enabled: boolean;
  y: number; x?: number; bind?: string; ch?: string; clip?: number;
  lead?: number; reach?: number; extra?: boolean; onceAt?: string;
  /** data-level offset (px) from the bound sprite: negative = before it (approach), positive = after it (parting line). Owner nudges (dy) add to it. */
  off?: number;
  sfx?: string; src?: string; gain?: number; holdS?: number;
}
export interface LevelMarkers { level: number; lpmCap: number; note?: string; markers: Marker[] }
const DATA: Record<number, LevelMarkers> = { 1: L1, 2: L2, 3: L3, 4: L4, 5: L5, 6: L6, 7: L7, 8: L8, 9: L9, 10: L10 } as unknown as Record<number, LevelMarkers>;
export function levelMarkers(level: number): LevelMarkers { return DATA[Math.max(1, Math.min(10, Math.round(level)))] || { level, lpmCap: 7, markers: [] }; }
export function allMarkerData(): Record<number, LevelMarkers> { return DATA; }

/* ---- device-only nudges (owner overlay). Never leave this phone; `tune_markers.mjs` locks an export into the data files. ---- */
export interface MarkerOvr { dy?: number; dx?: number; lead?: number; enabled?: boolean }
const OVR_KEY = "pb_owner_markers_v1", SHOW_KEY = "pb_owner_markers_show_v1";
const CL = (v: unknown, a: number, b: number): number | undefined => { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n * 10) / 10)) : undefined; };
let ovr: Record<string, MarkerOvr> = {};
try { const j = JSON.parse(window.localStorage.getItem(OVR_KEY) || "{}") as Record<string, MarkerOvr>; if (j && typeof j === "object") for (const [k, v] of Object.entries(j)) ovr[k] = sanitizeOvr(v); } catch { ovr = {}; }
function sanitizeOvr(v: MarkerOvr): MarkerOvr {
  const o: MarkerOvr = {}; if (!v || typeof v !== "object") return o;
  const dy = CL(v.dy, -300, 300), dx = CL(v.dx, -40, 40), lead = CL(v.lead, 0, 300);
  if (dy !== undefined) o.dy = dy; if (dx !== undefined) o.dx = dx; if (lead !== undefined) o.lead = lead; if (typeof v.enabled === "boolean") o.enabled = v.enabled;
  return o;
}
const subs = new Set<() => void>();
export function onMarkersChange(fn: () => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }
const emit = (): void => { subs.forEach((f) => { try { f(); } catch { /* ignore */ } }); };
export function getOvr(id: string): MarkerOvr { return ovr[id] || {}; }
export function setOvr(id: string, patch: MarkerOvr): void {
  ovr[id] = sanitizeOvr({ ...(ovr[id] || {}), ...patch });
  try { window.localStorage.setItem(OVR_KEY, JSON.stringify(ovr)); } catch { /* storage unavailable */ }
  emit();
}
export function resetOvr(): void { ovr = {}; try { window.localStorage.removeItem(OVR_KEY); } catch { /* ignore */ } emit(); }
export function hasOvr(): boolean { return Object.keys(ovr).length > 0; }
/** the marker as the game uses it: data file + this device's nudges (dy/dx move it along / across the street) */
export interface EffMarker extends Marker { dy: number; dx: number; lead: number; reach: number }
export function effective(m: Marker): EffMarker {
  const o = ovr[m.id] || {};
  return { ...m, enabled: o.enabled ?? m.enabled, dy: (o.dy ?? 0) + (m.off ?? 0), dx: o.dx ?? 0, lead: o.lead ?? m.lead ?? 0, reach: m.reach ?? 20 };
}
export function exportMarkersJson(): string {
  const out: Record<string, MarkerOvr> = {}; for (const [k, v] of Object.entries(ovr)) if (Object.keys(v).length) out[k] = v;
  return JSON.stringify({ markers: out });
}

/* ---- owner overlay switch: needs the Owner PIN session (or ?dev=1). Players never see it. ---- */
const DEV = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("dev") === "1";
let ownerOk = DEV;
export function markersOwnerOk(on: boolean): void { ownerOk = on || DEV; }
export function markerOverlayOn(): boolean {
  if (!ownerOk) return false;
  try { return window.localStorage.getItem(SHOW_KEY) === "1"; } catch { return false; }
}
export function setMarkerOverlay(on: boolean): void { try { if (on) window.localStorage.setItem(SHOW_KEY, "1"); else window.localStorage.removeItem(SHOW_KEY); } catch { /* ignore */ } emit(); }
if (DEV) { try { if (new URLSearchParams(window.location.search).get("markers") === "1") window.localStorage.setItem(SHOW_KEY, "1"); } catch { /* ignore */ } }
if (typeof window !== "undefined" && !DEV) {
  try { if (window.localStorage.getItem(SHOW_KEY) === "1") fetch("/api/session", { credentials: "include" }).then((r) => r.json()).then((j: { role?: string }) => { ownerOk = j.role === "owner"; }).catch(() => { ownerOk = false; }); } catch { /* ignore */ }
}

/* ---- sound-loop marker ("crowd swell"): fades a loop in, holds, fades out; sits under any voice (same -9 dB duck) ---- */
let loopEl: HTMLAudioElement | null = null, loopTimer = 0;
export function stopMarkerLoop(): void {
  if (loopTimer) { window.clearInterval(loopTimer); loopTimer = 0; }
  if (loopEl) { try { loopEl.pause(); } catch { /* gone */ } loopEl = null; }
}
export function startMarkerLoop(m: EffMarker, voiceOn: () => boolean, duck: () => number, soundOn: () => boolean): void {
  if (!m.src) return;
  stopMarkerLoop();
  try {
    const el = new Audio(m.src); el.loop = true; el.volume = 0; loopEl = el;
    const peak = Math.min(1, Math.max(0, m.gain ?? 0.5)), hold = Math.max(1, m.holdS ?? 6), fade = 1.5, t0 = performance.now();
    void el.play().catch(() => { /* autoplay blocked: skip quietly */ });
    loopTimer = window.setInterval(() => {
      const t = (performance.now() - t0) / 1000, k = t < fade ? t / fade : t < fade + hold ? 1 : Math.max(0, 1 - (t - fade - hold) / fade);
      el.volume = soundOn() ? Math.min(1, peak * k * (voiceOn() ? duck() : 1)) : 0;
      if (t > hold + fade * 2) stopMarkerLoop();
    }, 80);
  } catch { /* audio unavailable */ }
}
