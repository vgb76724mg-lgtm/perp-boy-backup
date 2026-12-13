/* PARIS PANIC v2 Settings: difficulty tuning + music / SFX prefs, saved in localStorage.
   levelMusic is a per-level map (levelId -> track id) so a multi-level World Tour remembers each level's track. */
import type { StageConfig, HzSpawn } from "./types";

/* FIVE numbered difficulty tiers (1 easiest ... 5 hardest). #3 NORMAL is the default and is the untouched stage (= Mk 1 Level 5 handling; Paris L1 matches Mk 1 L5, L2-L5 ramp up).
   Old localStorage strings migrate: "easy" -> 2, "hard" -> 3, "difficult" -> 4. */
export type Difficulty = 1 | 2 | 3 | 4 | 5;
export interface DiffTune {
  id: Difficulty; label: string; sub: string; tag: string;
  speedMul: number;   // rider cruise / min / max speed multiplier
  keep: number;       // fraction of hazards, chasers and cars kept
  lives: number;
  chaseMul: number;   // old-man chase + dog speed multiplier
  invuln: number;     // seconds of hit invulnerability after a crash
  throwAssist: number; // mailbox / doormat / kiosque hit-box multiplier
}
export const DIFFS: Record<Difficulty, DiffTune> = {
  1: { id: 1, label: "CHILL",  sub: "Stroll In Paris",     tag: "6 lives · 74% speed · far fewer hazards · big throw assist", speedMul: 0.74, keep: 0.45, lives: 6, chaseMul: 0.60, invuln: 4.2, throwAssist: 1.80 },
  2: { id: 2, label: "EASY",   sub: "Softer Street Cruise", tag: "5 lives · 86% speed · fewer hazards · wider throw assist",    speedMul: 0.86, keep: 0.62, lives: 5, chaseMul: 0.76, invuln: 3.6, throwAssist: 1.50 },
  3: { id: 3, label: "NORMAL", sub: "Picks Up From Mk 1 L5", tag: "3 lives · Mk 1 Level 5 speed + handling (default)",          speedMul: 1.00, keep: 1.00, lives: 3, chaseMul: 1.00, invuln: 2.6, throwAssist: 1.00 },
  4: { id: 4, label: "HARD",   sub: "Full Paris Chaos",    tag: "3 lives · 108% speed · faster chasers · shorter grace",       speedMul: 1.08, keep: 1.00, lives: 3, chaseMul: 1.12, invuln: 2.2, throwAssist: 0.92 },
  5: { id: 5, label: "CHAOS",  sub: "Pure Panique",        tag: "3 lives · 118% speed · fast chasers · tiny assist",           speedMul: 1.18, keep: 1.00, lives: 3, chaseMul: 1.25, invuln: 1.8, throwAssist: 0.85 },
};
export const DIFF_ORDER: Difficulty[] = [1, 2, 3, 4, 5];
export const DEFAULT_DIFF: Difficulty = 3;
/** old saves stored "easy" | "hard" | "difficult"; new saves store 1-5. Anything else falls back to the default tier 3 */
export function migrateDiff(v: unknown): Difficulty {
  if (v === "easy") return 2;
  if (v === "hard") return 3;
  if (v === "difficult") return 4;
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5) return n as Difficulty;
  return DEFAULT_DIFF;
}

export interface MusicTrack { id: string; label: string; paris?: boolean; }
/* every option is either a bundled MP3 (RIDE_CLIPS id), the built-in Web Audio synth, or silence: nothing can 404 */
export const MUSIC_TRACKS: MusicTrack[] = [
  { id: "paris_accordion", label: "Accordion Bounce", paris: true },
  { id: "paris_house_funk", label: "French House Funk", paris: true },
  { id: "paris_anthem_rock", label: "Paris Anthem Rock", paris: true },
  { id: "paris_garage_punk", label: "Paris Garage-Punk", paris: true },
  { id: "paris_twilight_synth", label: "Twilight Synthwave", paris: true },
  { id: "musketeer", label: "12/21 v2 Vocals" },
  { id: "mintbeat", label: "Red Right Hand (Mk 1)" },
  { id: "bluegrass", label: "Banjo Chase" },
  { id: "pogues", label: "Pogues Punk" },
  { id: "synth", label: "Retro Synth" },
  { id: "mute", label: "Mute Music" },
];

export interface GameSettings { diff: Difficulty; music: boolean; sfx: boolean; levelMusic: Record<string, string>; }
const KEY = "pb_paris_settings_v1";
export const DEFAULT_SETTINGS: GameSettings = { diff: DEFAULT_DIFF, music: true, sfx: true, levelMusic: {} };

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, levelMusic: {} };
    const o = JSON.parse(raw) as { diff?: unknown; music?: unknown; sfx?: unknown; levelMusic?: unknown };
    const diff: Difficulty = migrateDiff(o.diff);
    const lm: Record<string, string> = {};
    if (o.levelMusic && typeof o.levelMusic === "object") {
      for (const [k, v] of Object.entries(o.levelMusic)) if (MUSIC_TRACKS.some((t) => t.id === v)) lm[k] = v as string;
    }
    return { diff, music: o.music !== false, sfx: o.sfx !== false, levelMusic: lm };
  } catch { return { ...DEFAULT_SETTINGS, levelMusic: {} }; }
}
export function saveSettings(s: GameSettings): void { try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

/* live tuning the engine reads (set from the Settings menu) */
export let DIFF: DiffTune = DIFFS[loadSettings().diff];
export function setDiffTune(d: Difficulty): void { DIFF = DIFFS[d]; }

/* levelMusic is keyed by the level id (paris_l1 ... paris_l5), so every level remembers its own track */
export function levelKey(st: StageConfig): string { return st.key || String(st.id); }
export function trackFor(levelMusic: Record<string, string>, st: StageConfig): string {
  return levelMusic[levelKey(st)] || st.bgm;
}
export function levelTitle(st: StageConfig): string { return "L" + ((st.lvl || st.id) + 5) + " " + st.name; }

/* evenly thin a list down to keep fraction (deterministic, so every run at a difficulty feels the same) */
export function thin<T>(list: T[], keep: number, min: number = 0): T[] {
  if (keep >= 1) return list.slice();
  const out = list.filter((_: T, i: number) => Math.floor((i + 1) * keep) > Math.floor(i * keep));
  for (let i = 0; out.length < Math.min(min, list.length) && i < list.length; i++) if (!out.includes(list[i])) out.push(list[i]);
  return out;
}
/* keeps at least one Life of Brian rabble (antifaWall) so the signature set-piece is always in */
export function thinHz<T extends { kind: string; y: number }>(list: T[], keep: number): T[] {
  if (keep >= 1) return list.slice();
  const sorted = list.slice().sort((a: T, b: T) => a.y - b.y);
  const out = thin(sorted, keep);
  if (!out.some((h: T) => h.kind === "antifaWall")) { const w = sorted.find((h: T) => h.kind === "antifaWall"); if (w) out.push(w); }
  return out;
}
export function applyDifficulty(st: StageConfig, t: DiffTune): StageConfig {
  if (t.id === 3) return st; /* tier 3 NORMAL = the untouched stage = Mk 1 Level 5 handling */
  return {
    ...st,
    baseSpeed: st.baseSpeed * t.speedMul, minSpeed: st.minSpeed * t.speedMul, maxSpeed: st.maxSpeed * t.speedMul,
    lives: t.lives, dogSpeed: st.dogSpeed * t.chaseMul,
    dogLots: thin(st.dogLots, t.keep, 1), cars: thin(st.cars, t.keep, 1), oldMen: thin(st.oldMen, t.keep, 2),
    hazards: thinHz<HzSpawn>(st.hazards, t.keep),
    turds: thin(st.turds, t.keep, 1),
  };
}
