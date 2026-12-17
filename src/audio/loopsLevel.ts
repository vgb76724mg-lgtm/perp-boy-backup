/* LOOPS LEVEL layer (Gavin 14 Dec 23:45: "Decrease sound on lvl 2 by 20% and set all volumes laps at same or similar (decibels) as lvl 2 - 20").
   Own layer: only scales the per-track music-loop faders (gameplay music loops, main + Paris). Voices, the stinger, SFX and the filler are untouched.
   Each loop gets a fixed match trim so its integrated loudness lands on L2's bluegrass (-15.2 LUFS) and then x0.8 (-1.9 dB) = -17.1 LUFS.
   Owner dial "Loops level" (Owner PIN, saved on this phone only): dB offset on top of the matched level, default 0 dB = the new matched level. */
export const LOOPS_L2_LUFS = -15.2;
export const LOOPS_CUT = 0.8; // -20 %
export const LOOP_LUFS: Record<string, number> = {
  bluegrass: -15.2, musketeer: -15.2, pogues: -15.2, mintbeat: -15.2, wasp: -15.3, punk: -15.4,
  paris_accordion: -15.4, paris_house_funk: -15.3, paris_anthem_rock: -15.2, paris_garage_punk: -14.6, paris_twilight_synth: -15.0,
};
// "musketeer" is the Paris ride key for music_track_1221_v2_vocals (-15.1 LUFS)
const PARIS_MUSKETEER_LUFS = -15.1;
export function loopMatchGain(key: string, paris: boolean): number {
  const lufs = paris && key === "musketeer" ? PARIS_MUSKETEER_LUFS : (LOOP_LUFS[key] ?? LOOPS_L2_LUFS);
  return LOOPS_CUT * Math.pow(10, (LOOPS_L2_LUFS - lufs) / 20);
}
const KEY = "pb_owner_loops_level_v1";
export const LOOPS_DIAL_MIN = -12, LOOPS_DIAL_MAX = 6;
let dialDb = 0;
try { const v = Number(window.localStorage.getItem(KEY)); if (Number.isFinite(v) && window.localStorage.getItem(KEY) !== null) dialDb = Math.min(LOOPS_DIAL_MAX, Math.max(LOOPS_DIAL_MIN, v)); } catch { /* storage unavailable */ }
const subs = new Set<() => void>();
export function onLoopsLevelChange(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }
export function loopsLevelDb(): number { return dialDb; }
export function setLoopsLevelDb(v: number | null): void {
  dialDb = v === null ? 0 : Math.min(LOOPS_DIAL_MAX, Math.max(LOOPS_DIAL_MIN, Math.round(v * 2) / 2));
  try { if (dialDb === 0) window.localStorage.removeItem(KEY); else window.localStorage.setItem(KEY, String(dialDb)); } catch { /* storage unavailable */ }
  subs.forEach((f) => { try { f(); } catch { /* ignore */ } });
}
/** final multiplier for a gameplay music loop's fader */
export function loopsGain(key: string, paris: boolean): number { return loopMatchGain(key, paris) * Math.pow(10, dialDb / 20); }
