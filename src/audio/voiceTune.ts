/* VOICE TUNING (14 Dec 2026). Reads src/audio/voice_tuning.json at BUILD time (our side only; no server endpoint, nothing in /host).
   Every value is validated and clamped here, so a missing or bad entry falls back to the default.
   The player's "Voice chatter" setting (Quiet / Normal / Busy) multiplies the gaps; it is saved in localStorage.
   Nothing here ever shortens, trims or cuts a line: it only changes WHEN a line may start, and the mix levels. */
import raw from "./voice_tuning.json";

export type Chatter = "quiet" | "normal" | "busy";
export const CHATTER_KEY = "pb_voice_chatter_v1";
export const CHATTER_ORDER: Chatter[] = ["quiet", "normal", "busy"];

export interface VoiceTuning {
  gaps: number[];                 // L1..L10 min start-to-start gap (s); 0 = the director's own gaps (4.0 s, boss 2.8 s)
  overlapChance: number;          // 0..0.125
  overlapMinLinesBetween: number; // >= 7 (keeps overlaps at most ~1 in 8 and never back-to-back)
  voiceGainDb: number;            // -6..+6
  musicDuckDb: number;            // -20..0 (default -9)
  sfxDipDb: number;               // -12..0 (default -6)
  chatter: Record<Chatter, number>; // gap multipliers, each 0.3..3
}
export const DEFAULT_TUNING: VoiceTuning = {
  gaps: [0, 0, 0, 8, 11, 8, 8, 8, 8, 8],
  overlapChance: 0.125, overlapMinLinesBetween: 7,
  voiceGainDb: 0, musicDuckDb: -9, sfxDipDb: -6,
  chatter: { quiet: 1.6, normal: 1, busy: 0.65 },
};
const clampN = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const num = (v: unknown): number | null => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : null; };

export function sanitizeTuning(input: unknown): VoiceTuning {
  const d = DEFAULT_TUNING;
  const o = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const g = o.gaps && typeof o.gaps === "object" ? (o.gaps as Record<string, unknown>) : {};
  const gaps = d.gaps.map((def: number, i: number) => { const n = Array.isArray(o.gaps) ? num(o.gaps[i]) : num(g["L" + (i + 1)]); return n === null ? def : Math.round(clampN(n, 0, 30) * 10) / 10; });
  const pick = (k: string, def: number, a: number, b: number): number => { const n = num(o[k]); return n === null ? def : clampN(n, a, b); };
  const ch = o.chatter && typeof o.chatter === "object" ? (o.chatter as Record<string, unknown>) : {};
  const mul = (k: Chatter): number => { const n = num(ch[k]); return n === null ? d.chatter[k] : clampN(n, 0.3, 3); };
  const mb = num(o.overlapMinLinesBetween);
  return {
    gaps,
    overlapChance: pick("overlapChance", d.overlapChance, 0, 0.125),
    overlapMinLinesBetween: mb === null ? d.overlapMinLinesBetween : Math.max(7, Math.round(mb)),
    voiceGainDb: pick("voiceGainDb", d.voiceGainDb, -6, 6),
    musicDuckDb: pick("musicDuckDb", d.musicDuckDb, -20, 0),
    sfxDipDb: pick("sfxDipDb", d.sfxDipDb, -12, 0),
    chatter: { quiet: mul("quiet"), normal: mul("normal"), busy: mul("busy") },
  };
}

export const BAKED_TUNING: VoiceTuning = sanitizeTuning(raw);
/* Hidden owner sliders (Settings, Owner PIN): a device-only override kept in localStorage. It never leaves this device. */
export const OWNER_TUNE_KEY = "pb_owner_voice_tune_v1";
function readOwner(): Partial<Record<string, unknown>> | null {
  try { const v = window.localStorage.getItem(OWNER_TUNE_KEY); if (!v) return null; const j = JSON.parse(v) as Record<string, unknown>; return j && typeof j === "object" ? j : null; } catch { return null; }
}
function mergeOwner(): VoiceTuning {
  const o = readOwner(); if (!o) return BAKED_TUNING;
  const b = BAKED_TUNING;
  const gapsObj: Record<string, unknown> = {}; b.gaps.forEach((g: number, i: number) => { gapsObj["L" + (i + 1)] = g; });
  const og = o.gaps && typeof o.gaps === "object" ? (o.gaps as Record<string, unknown>) : {};
  return sanitizeTuning({ ...b, ...o, gaps: { ...gapsObj, ...og }, chatter: b.chatter });
}
export let TUNING: VoiceTuning = mergeOwner();
export function hasOwnerOverride(): boolean { return readOwner() !== null; }
const tuneListeners = new Set<() => void>();
export function onTuningChange(f: () => void): () => void { tuneListeners.add(f); return () => { tuneListeners.delete(f); }; }
const tuneEmit = (): void => { TUNING = mergeOwner(); tuneListeners.forEach((f) => { try { f(); } catch { /* ignore */ } }); };
/** Save the owner sliders on this device only (values are clamped). */
export function saveOwnerTuning(t: { gaps: number[]; overlapChance: number; voiceGainDb: number; musicDuckDb: number; sfxDipDb: number }): void {
  const gaps: Record<string, number> = {}; t.gaps.forEach((g: number, i: number) => { gaps["L" + (i + 1)] = g; });
  const clean = sanitizeTuning({ ...t, gaps, overlapMinLinesBetween: BAKED_TUNING.overlapMinLinesBetween, chatter: BAKED_TUNING.chatter });
  const cg: Record<string, number> = {}; clean.gaps.forEach((g: number, i: number) => { cg["L" + (i + 1)] = g; });
  try { window.localStorage.setItem(OWNER_TUNE_KEY, JSON.stringify({ gaps: cg, overlapChance: clean.overlapChance, voiceGainDb: clean.voiceGainDb, musicDuckDb: clean.musicDuckDb, sfxDipDb: clean.sfxDipDb })); } catch { /* ignore */ }
  tuneEmit();
}
export function resetOwnerTuning(): void { try { window.localStorage.removeItem(OWNER_TUNE_KEY); } catch { /* ignore */ } tuneEmit(); }
/** Short JSON for the tune script: ./tune.sh '<json>' locks these values in for everyone. */
export function exportTuningJson(): string {
  const t = TUNING; const gaps: Record<string, number> = {}; t.gaps.forEach((g: number, i: number) => { gaps["L" + (i + 1)] = g; });
  return JSON.stringify({ gaps, overlapChance: t.overlapChance, voiceGainDb: t.voiceGainDb, musicDuckDb: t.musicDuckDb, sfxDipDb: t.sfxDipDb });
}
export const dbToGain = (db: number): number => Math.pow(10, db / 20);

let chatter: Chatter = "normal";
try { const v = window.localStorage.getItem(CHATTER_KEY); if (v === "quiet" || v === "busy" || v === "normal") chatter = v; } catch { /* storage unavailable */ }
const listeners = new Set<() => void>();
export function onChatterChange(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
export function getChatter(): Chatter { return chatter; }
export function setChatter(c: Chatter): void { chatter = c; try { window.localStorage.setItem(CHATTER_KEY, c); } catch { /* ignore */ } listeners.forEach((f) => { try { f(); } catch { /* ignore */ } }); }
export function chatterMul(): number { return TUNING.chatter[chatter]; }
/** tuned gap for a merged level (1-10), before the chatter multiplier */
export function levelGap(lvl: number): number { return TUNING.gaps[Math.max(0, Math.min(9, lvl - 1))] ?? 0; }
export function overlapChance(): number {
  const w = window as unknown as { __pbOverlapChance?: number };
  return Math.min(0.125, w.__pbOverlapChance ?? TUNING.overlapChance); // test hook may force an overlap; never above the 1-in-8 ceiling
}
export function overlapMinLinesBetween(): number { return Math.max(7, TUNING.overlapMinLinesBetween); }
export function voiceGainMul(): number { return dbToGain(TUNING.voiceGainDb); }
export function musicDuckGain(): number { return dbToGain(TUNING.musicDuckDb); }
export function sfxDipGain(): number { return dbToGain(TUNING.sfxDipDb); }
