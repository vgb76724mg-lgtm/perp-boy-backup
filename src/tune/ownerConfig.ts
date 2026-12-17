/* OWNER CONFIG (central dial registry, 17 Dec 2026; Gavin: "future proof ... additional adjustability").
   ONE place for every new tunable: loading screen, Paris preload, advert slot, voice safety timing, music / crowd / stinger levels,
   sprite dials and spare blank trip-line slots. Each dial is a plain number (toggles are 0/1) with a default, a range and a group.
   Layers read a value with ownerCfg("id") (a named cue); nothing here imports game, audio or level code, so a layer can be
   added, swapped or removed without touching any other layer. Owner changes come from the PIN-protected Tools dock and are
   saved on THIS device only (localStorage). Players never see this; with no override every dial returns its baked default.
   Adding a dial later = one new line in DIALS (or fill a spare slot) + read it where it is used. No refactor needed. */
export type DialGroup = "loading" | "preload" | "advert" | "voice" | "levels" | "sprites" | "spare";
export interface DialDef { id: string; label: string; group: DialGroup; min: number; max: number; step: number; unit: string; def: number; toggle?: boolean; spare?: boolean }

export const DIALS: DialDef[] = [
  // loading screen layer (src/loading)
  { id: "loading.minShowMs", label: "Loading screen: shortest show time", group: "loading", min: 0, max: 6000, step: 100, unit: " ms", def: 1200 },
  { id: "loading.maxWaitMs", label: "Loading screen: give up waiting after", group: "loading", min: 1500, max: 20000, step: 500, unit: " ms", def: 6000 },
  // preload layer
  { id: "preload.on", label: "Preload Paris during Mk 1", group: "preload", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "preload.startAtLevel", label: "Start Paris preload from Mk 1 level", group: "preload", min: 1, max: 5, step: 1, unit: "", def: 1 },
  // advert slot layer (plug-and-play)
  { id: "advert.on", label: "Advert slot on the loading screen", group: "advert", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "advert.holdMs", label: "Advert slot: hold the card at least", group: "advert", min: 0, max: 10000, step: 250, unit: " ms", def: 0 },
  // voice safety timing (director lane)
  { id: "voice.watchdogGraceMs", label: "Voice watchdog grace after a clip's end", group: "voice", min: 500, max: 5000, step: 100, unit: " ms", def: 1500 },
  { id: "voice.staleBlockMs", label: "Waiting newcomer may hold repeat speakers for", group: "voice", min: 0, max: 8000, step: 250, unit: " ms", def: 2500 },
  { id: "voice.boFallbackS", label: "Bo fallback: ask for a Bo line if he has been quiet for", group: "voice", min: 8, max: 90, step: 1, unit: " s", def: 30 },
  // levels (dB offsets on top of the matched mix)
  { id: "levels.crowdDb", label: "Crowd loops (rabble) level", group: "levels", min: -12, max: 6, step: 0.5, unit: " dB", def: 0 },
  { id: "levels.stingerDb", label: "12/21 stinger level", group: "levels", min: -12, max: 6, step: 0.5, unit: " dB", def: 0 },
  { id: "levels.glassDb", label: "Glass-smash SFX level (Levels 3 and 5)", group: "levels", min: -12, max: 6, step: 0.5, unit: " dB", def: 0 },
  { id: "levels.glassOn", label: "Glass-smash SFX on (Levels 3 and 5)", group: "levels", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  // sprite dials (future sprite adjuster plugs in here; defaults = no change)
  { id: "sprites.scale", label: "Sprite scale (future)", group: "sprites", min: 0.5, max: 1.5, step: 0.05, unit: "x", def: 1 },
  { id: "sprites.speed", label: "Sprite walk speed (future)", group: "sprites", min: 0.5, max: 1.5, step: 0.05, unit: "x", def: 1 },
  { id: "sprites.spawn", label: "Sprite spawn rate (future)", group: "sprites", min: 0.5, max: 1.5, step: 0.05, unit: "x", def: 1 },
  // spare blank trip-line slots: unwired, ready to be named and read by a future layer
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: "spare." + n, label: "Spare trip-line " + n + " (not wired)", group: "spare" as DialGroup, min: 0, max: 100, step: 1, unit: "", def: 0, spare: true })),
];

const KEY = "pb_owner_cfg_v1";
const byId = new Map(DIALS.map((d) => [d.id, d]));
let ovr: Record<string, number> = {};
try { const raw = window.localStorage.getItem(KEY); if (raw) ovr = JSON.parse(raw) as Record<string, number>; } catch { /* storage unavailable */ }
const subs = new Set<() => void>();
const clamp = (d: DialDef, v: number): number => Math.min(d.max, Math.max(d.min, v));

/** read a dial (named cue). Unknown ids return the fallback (0 by default), so a reader never crashes. */
export function ownerCfg(id: string, fallback = 0): number {
  const d = byId.get(id); if (!d) return fallback;
  const v = ovr[id];
  return typeof v === "number" && Number.isFinite(v) ? clamp(d, v) : d.def;
}
export function ownerCfgOn(id: string): boolean { return ownerCfg(id) >= 0.5; }
export function ownerCfgCustom(id: string): boolean { return typeof ovr[id] === "number"; }
/** owner sets a dial (null = back to the baked default). Saved on this device only. */
export function setOwnerCfg(id: string, v: number | null): void {
  const d = byId.get(id); if (!d) return;
  if (v === null || !Number.isFinite(v)) delete ovr[id]; else ovr[id] = clamp(d, v);
  try { if (Object.keys(ovr).length) window.localStorage.setItem(KEY, JSON.stringify(ovr)); else window.localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  subs.forEach((f) => { try { f(); } catch { /* ignore */ } });
}
export function resetOwnerCfg(group?: DialGroup): void {
  for (const d of DIALS) if (!group || d.group === group) delete ovr[d.id];
  try { if (Object.keys(ovr).length) window.localStorage.setItem(KEY, JSON.stringify(ovr)); else window.localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  subs.forEach((f) => { try { f(); } catch { /* ignore */ } });
}
export function onOwnerCfgChange(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }
export function exportOwnerCfgJson(): string { return JSON.stringify(ovr, null, 1); }
export const dbGain = (db: number): number => Math.pow(10, db / 20);
