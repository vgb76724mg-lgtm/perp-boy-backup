import { chatterMul, levelGap, overlapChance, overlapMinLinesBetween } from "./voiceTune";
import { effective, levelMarkers, stopMarkerLoop } from "../triggers/markers";
import type { EffMarker, LevelMarkers } from "../triggers/markers";
import { ownerCfg, voiceSlotOf } from "../tune/ownerConfig";
/* =====================================================================
   VOICE DIRECTOR (shared by Mk 1 L1-5 and Paris L6-10). "Fishing bait" voice lines:
   - every engine voice queue (old guys, Karens, Tinfoil, French cast, Bo, Gav...) only REQUESTS a line here;
   - the director alone decides who speaks: one voice at a time (the 12/21 stinger counts as a voice),
     a global start-to-start gap, a breather after each line, per-character cooldowns,
     a no-repeat shuffle bag per character, priority (boss/story pre-empt or queue ahead, crowd fills quiet windows only),
     stale drop (crowd ~1.5 s) and a per-level "big line" budget spread along the street.
   - it also raises its OWN triggers per character: crash into them, near miss, paper delivered next to them, level start.
   All numbers live in the tables below so pacing can be tuned in one place.
   ===================================================================== */

export type Prio = 0 | 1 | 2; // 0 crowd / ambient, 1 street character, 2 boss / story
export type Trigger = "proximity" | "nearmiss" | "crash" | "paper" | "boss" | "story" | "fart" | "levelstart" | "levelclear" | "chain" | "score" | "marker" | "filler";
export type World = "mk1" | "paris";

export interface CharDef { clips: number[]; prio: Prio; cd: number; shuffle: boolean; label: string }

/* ---------- pacing (SOUND_BIBLE: one line at a time, ~0.6 s breather; Mk 1 L5 ran ~1 line / 3 s which felt busy) ---------- */
export const DIRECTOR = {
  GAP_S: 4.0,        // min start-to-start between two lines (street characters + crowd)
  GAP_BOSS_S: 2.8,   // boss / story lines may come in a little sooner
  BREATH_S: 0.6,     // min silence after a line ends (VOICE_GAP_MS)
  CHAIN_BREATH_S: 0.35, // a story follow-up ("He's NOT!", "Er... smell fish?") lands right after its setup
  STALE_S: [1.5, 4.5, 8.0] as number[], // crowd dropped after 1.5 s, characters 4.5 s, boss / story 8 s
  CHAIN_STALE_S: 4.0,
  UNHEARD_STALE_S: [4.0, 6.0, 8.0] as number[],
  PREEMPT_AFTER_S: 0.7, // a waiting boss line may cut a crowd line that has played this long
  MAX_PENDING: 6,
};

/* ---------- bait budget: target number of "big" lines (prio >= 1) per level, spread along its length ---------- */
export const BAIT_BUDGET: Record<World, number[]> = {
  mk1: [11, 11, 12, 12, 13],  // L1..L5 (15 Dec: raised from 6/7/9/10/11 so the extra Bo / Karen / Tinfoil triggers are not budget-blocked; Gavin: L1-5 too quiet)
  paris: [10, 11, 12, 12, 13], // L6..L10
};
/* ---------- breathing room per level (14 Dec 2026, Gavin: "Space out the voice lines on Mk 1 Level 5") ----------
   Min start-to-start gap (seconds) between two lines on that level, for every priority. 0 = the DIRECTOR gaps above.
   Waiting lines are kept alive until the gap opens (see expire), so a longer gap never loses a character's first line.
   Reference: live Mk 1 plays one line per ~8-9 s on every level. Mk 1 L5 target ~10-14 s. */
export const LEVEL_GAP_S: Record<World, number[]> = {
  mk1: [4, 4, 4, 4, 4],         // L1..L5 (15 Dec: one line every ~4-5 s at Normal; was 0/0/0/8/11)
  paris: [8, 8, 8, 8, 8],       // L6..L10
};
export const BAIT_SPREAD = 0.45; // a big line needs >= 45% of (length / budget) of road since the last big line (boss lines exempt)

/* ---------- cast tables (clip index = voice-bus index in each world's catalog) ---------- */
export const MK1_CAST: Record<string, CharDef> = {
  oldbo: { clips: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], prio: 2, cd: 3, shuffle: false, label: "Old Bo (old fellas)" }, // keeps Mk 1's own 6-statement bag + hairy-legs rule
  karen: { clips: [12, 13, 14], prio: 1, cd: 3.5, shuffle: true, label: "Karen FASCIST!" }, // cd 6 -> 3.5 (15 Dec): lets her approach / pass / parting triggers each speak
  tinfoil: { clips: [15, 16], prio: 1, cd: 3.5, shuffle: false, label: "Tinfoil Guy" },
  itch: { clips: [17], prio: 1, cd: 1.8, shuffle: false, label: "Gav: Itch! (dog trigger)" }, // t1983u: every dog trigger, 1.8 s anti-double-fire cooldown
};
export const PARIS_CAST: Record<string, CharDef> = {
  gilets: { clips: [0, 1], prio: 1, cd: 9, shuffle: true, label: "Gilets jaunes" },
  waiter: { clips: [2, 3], prio: 1, cd: 9, shuffle: true, label: "Waiter" },
  gendarme: { clips: [4, 5], prio: 1, cd: 9, shuffle: true, label: "Gendarme" },
  peddler: { clips: [6, 7], prio: 1, cd: 9, shuffle: true, label: "Peddler" },
  lebiro: { clips: [8, 9, 20, 29, 30, 31, 32, 33, 45, 47, 55, 57, 58], prio: 2, cd: 10, shuffle: false, label: "Madame Le Biro" },
  mackerel: { clips: [10, 11, 21, 34, 35, 54], prio: 2, cd: 10, shuffle: false, label: "Monsieur Mackerel" },
  rabble: { clips: [12, 13, 14, 15, 16, 46, 56], prio: 0, cd: 7, shuffle: false, label: "Rabble (heckles)" },
  street: { clips: [48, 49, 50, 52, 53], prio: 0, cd: 7, shuffle: false, label: "Street / Parisians" },
  perp: { clips: [17, 18, 19, 41, 42, 51], prio: 1, cd: 9, shuffle: false, label: "Perp Boy" },
  bo: { clips: [22, 23, 24, 25, 26, 27], prio: 2, cd: 10, shuffle: true, label: "Bo By-then (France)" },
  smellfish: { clips: [28], prio: 2, cd: 14, shuffle: false, label: "Er... smell fish? (gag)" },
  karen: { clips: [36, 37, 38], prio: 1, cd: 6, shuffle: true, label: "Karen FASCIST!" },
  tinfoil: { clips: [39, 40], prio: 1, cd: 8, shuffle: false, label: "Tinfoil Guy" },
  oldtimer: { clips: [43, 44], prio: 1, cd: 10, shuffle: false, label: "Old-timer (During the war)" },
  gav: { clips: [59, 60, 61, 62, 63, 64], prio: 1, cd: 8, shuffle: false, label: "Gav" },
  itch: { clips: [65, 66], prio: 2, cd: 6, shuffle: false, label: "Itch (van dog call)" },
};
/* Shuffle pools: lines that are interchangeable for a trigger (context-specific lines are never swapped). */
const PARIS_POOLS: Record<string, number[]> = {
  gilets: [0, 1], waiter: [2, 3], gendarme: [4, 5], peddler: [6, 7], bo: [22, 23, 24, 25, 26, 27], karen: [36, 37, 38],
  rabble: [12, 13, 14, 15, 16], mackerel: [21, 10, 11], lebiro: [8, 9, 20], tinfoil: [39, 40], perp: [17, 18, 19],
};
const MK1_POOLS: Record<string, number[]> = { karen: [12, 13, 14], tinfoil: [15, 16] };
/* Bo pacing (Gavin 14 Dec 22:19 / 22:23): Bo = "bo" (Bo By-then, Paris) and "oldbo" (the old fellas = Old Bo, Mk 1).
   Owner dial: minimum seconds between two Bo line STARTS, per level. Early levels + the final level use the base gap; the middle levels are longer.
   A Bo trigger that fires inside the gap is skipped silently (never queued). Other characters unaffected. */
export const BO_LINE_COOLDOWN_S: { mk1: number[]; paris: number[] } = {
  mk1:   [15, 15, 15, 45, 15], // L1 L2 L3 L4 L5(final)
  paris: [15, 15, 15, 45, 15], // L6 L7 L8 L9 L10(final)
};
/* Owner dial "Bo chatter" (Settings, Owner PIN): per-level Bo gap in seconds, saved on this phone only. null = the default above. */
export const BO_CHATTER_KEY = "pb_owner_bo_chatter_v1";
export const BO_CHATTER_MIN = 8, BO_CHATTER_MAX = 60;
let boDial: Array<number | null> = Array(10).fill(null);
try { const j = JSON.parse(window.localStorage.getItem(BO_CHATTER_KEY) || "null") as unknown; if (Array.isArray(j)) boDial = boDial.map((_, i) => { const v = j[i]; return typeof v === "number" && Number.isFinite(v) ? Math.min(BO_CHATTER_MAX, Math.max(BO_CHATTER_MIN, v)) : null; }); } catch { /* storage unavailable */ }
const boDialSubs = new Set<() => void>();
export function onBoChatterChange(f: () => void): () => void { boDialSubs.add(f); return () => { boDialSubs.delete(f); }; }
function boDialSave(): void { try { if (boDial.some((v) => v !== null)) window.localStorage.setItem(BO_CHATTER_KEY, JSON.stringify(boDial)); else window.localStorage.removeItem(BO_CHATTER_KEY); } catch { /* ignore */ } boDialSubs.forEach((f) => { try { f(); } catch { /* ignore */ } }); }
export function boDefaultS(lvl: number): number { const L = Math.max(1, Math.min(10, Math.round(lvl))); return L <= 5 ? BO_LINE_COOLDOWN_S.mk1[L - 1] : BO_LINE_COOLDOWN_S.paris[L - 6]; }
export function boChatterS(lvl: number): number { const L = Math.max(1, Math.min(10, Math.round(lvl))); return boDial[L - 1] ?? boDefaultS(L); }
/** set one level (lvl 1-10) or all levels (lvl 0); null = back to default */
export function setBoChatter(lvl: number, v: number | null): void {
  const c = v === null ? null : Math.min(BO_CHATTER_MAX, Math.max(BO_CHATTER_MIN, Math.round(v)));
  if (lvl === 0) boDial = boDial.map(() => c); else { const L = Math.max(1, Math.min(10, Math.round(lvl))); boDial[L - 1] = c; }
  boDialSave();
}
export function boChatterCustom(): boolean { return boDial.some((v) => v !== null); }
export function boCooldownS(w: World, lvl: number): number { const a = w === "mk1" ? BO_LINE_COOLDOWN_S.mk1 : BO_LINE_COOLDOWN_S.paris; const i = w === "mk1" ? lvl - 1 : lvl - 6; const dv = boDial[w === "mk1" ? Math.max(0, Math.min(4, i)) : 5 + Math.max(0, Math.min(4, i))]; return dv ?? a[Math.max(0, Math.min(a.length - 1, i))]; }
/* FASCIST chant thinning (Gavin 14 Dec 23:42: "Start to Thin the 'Fascist' lap after the start of lvl 2").
   Main game only. L1 unchanged. From L2 the Karen / Leftie "FASCIST!" requests are kept less and less often, level by level,
   and the gaps are filled by the crowd loops layer (audio/crowdLoops.ts). Owner dial "Fascist chant thinning" 0..100 % (default 100 = the full curve below;
   0 = no thinning). Audio only: the Karens still appear and shout their bubbles exactly as before. */
export const FASCIST_KEEP: number[] = [1, 0.75, 0.55, 0.4, 0.3]; // main L1..L5 chance a FASCIST! request is kept at full thinning
const FASCIST_THIN_KEY = "pb_owner_fascist_thin_v1";
let fascistThin = 100;
try { const raw = window.localStorage.getItem(FASCIST_THIN_KEY); if (raw !== null && Number.isFinite(Number(raw))) fascistThin = Math.min(100, Math.max(0, Number(raw))); } catch { /* storage unavailable */ }
export function fascistThinPct(): number { return fascistThin; }
export function setFascistThinPct(v: number): void { fascistThin = Math.min(100, Math.max(0, Math.round(v))); try { window.localStorage.setItem(FASCIST_THIN_KEY, String(fascistThin)); } catch { /* ignore */ } }
export function fascistKeep(w: World, lvl: number): number {
  if (w !== "mk1" || lvl < 2) return 1;
  const k = FASCIST_KEEP[Math.max(0, Math.min(4, lvl - 1))];
  return 1 - (fascistThin / 100) * (1 - k);
}
/* BO CADENCE (fix 14 Dec: Gavin "Not heard Bo at all"): on the hook levels a Bo line is REQUESTED every Bo-chatter gap (default 15 s on L1-L3)
   through the normal voice queue, so Bo is heard even where his fellas stand far apart (L2 has one, near the end). Same shuffle bag, same one-at-a-time rules. */
export const BO_CADENCE_LEVELS: Record<World, number[]> = { mk1: [1, 2, 3], paris: [6] };

export const isBo = (ch: string): boolean => ch === "bo" || ch === "oldbo";
/* Mk 1 Old Bo: 6 agreed statements, clip n and n+6 are the same statement in two takes. */
const OLDBO_STATEMENTS = [0, 1, 2, 3, 4, 5];
/* Story follow-ups that land right after their setup line */
const PARIS_CHAIN = new Set<number>([28, 57, 58, 66]);

/* Hazard / NPC kinds -> character (for the director's own crash / near-miss / paper triggers) */
const PARIS_KIND: Record<string, string> = { plasterer: "gilets", pubmate: "waiter", cop: "gendarme", trolley: "peddler", skater: "peddler", antifaWall: "rabble", karen: "karen", tinfoil: "tinfoil", tracksuit: "perp" };
const PARIS_MAN = ["mackerel", "lebiro", "waiter", "lebiro"];
const MK1_KIND: Record<string, string> = { karen: "karen", tinfoil: "tinfoil" };

/* ---------- COMIC OVERLAP ("interrupt for a laugh"): the ONE place to tune it ----------
   Normal rule: one voice at a time, every line plays to its natural end. The odd deliberate exception: a heckler / boss line may start OVER the line that is
   playing, partway through. Both lines still play in full (nothing is stopped, faded or trimmed); the interrupting line goes out on its own second voice
   output (lane 2). Never more than 2 voices at once; never back-to-back; at most about 1 line in 8. */
export const OVERLAP = {
  ENABLED: true,
  CHANCE: 0.125,            // chance that a line is "armed" for an overlap (needs MIN_LINES_BETWEEN clean lines since the last one)
  MIN_LINES_BETWEEN: 7,     // lines since the last overlap before another may arm -> at most 1 overlap in 8 lines, never back-to-back
  START_FRAC: [0.30, 0.55] as [number, number], // the interrupter may start this far through the current line (fraction of its duration)
  MIN_TAIL_S: 0.45,         // the current line must still have this much left, so it is a real overlap (and never a cut)
  MIN_LINE_S: 1.0,          // very short lines are never overlapped
  WINDOW_S: 1.4,            // how long after the start point a waiting interrupter is still accepted
  /* [line that is playing, character that barges in]. Mk 1 / Paris cast keys (see MK1_CAST / PARIS_CAST) */
  PAIRS: {
    mk1: [["karen", "oldbo"], ["oldbo", "karen"], ["tinfoil", "oldbo"], ["oldbo", "tinfoil"]] as Array<[string, string]>,
    paris: [
      ["rabble", "mackerel"], ["rabble", "lebiro"], ["rabble", "bo"], ["street", "lebiro"], ["street", "mackerel"],
      ["karen", "bo"], ["karen", "mackerel"], ["karen", "lebiro"], ["mackerel", "karen"], ["lebiro", "karen"], ["bo", "karen"],
      ["tinfoil", "bo"], ["gilets", "lebiro"], ["gendarme", "mackerel"], ["waiter", "lebiro"], ["peddler", "mackerel"], ["oldtimer", "bo"],
      ["mackerel", "rabble"], ["lebiro", "rabble"], ["bo", "rabble"],
    ] as Array<[string, string]>,
  },
};

export interface VReq { ch: string; clip: number; vol: number; trig: Trigger; prio: Prio; t: number; chain: boolean; forced: boolean }
export interface VLog { ov?: boolean; t: number; w: World; lvl: number; ch: string; clip: number; file: string; trig: Trigger; prio: Prio }

interface Ent { kind: string; x: number; y: number }
interface GLike { px: number; py: number; lives: number; deliveries: number; length: number; hz: Ent[]; oldMen: Array<{ kind: number; x: number; y: number }>; stage: { id: number; lvl?: number }; voiceQ?: number[]; manSeen?: number }

function w2i(w: World, lvl: number): number { const i = w === "mk1" ? lvl - 1 : lvl - 6; return Math.max(0, Math.min(4, i)); }

export class VoiceDirector {
  w: World; cast: Record<string, CharDef>; pools: Record<string, number[]>; byClip = new Map<number, string>(); files: string[];
  pending: VReq[] = [];
  bags = new Map<string, number[]>(); lastLine = new Map<string, number>(); lastAt = new Map<string, number>();
  heard = new Set<string>();
  lastStart = -1e9; lastEnd = -1e9; curPrio: Prio = 0; curStart = 0; busy = false;
  sinceOv = 99; ovPlan: { at: number; endAt: number; ch: string; clip: number } | null = null; ovActive = false;
  lvl = 0; len = 2500; bigUsed = 0; lastBigPy = -1e9;
  prevLives = -1; prevDel = -1; started = false; passed = new WeakSet<object>();
  /** where each old fella spawned (they drift along the pavement), so an "oldman" marker can find its fella */
  omY0 = new WeakMap<object, number>();
  /* hidden trigger markers (src/triggers): per-level data, fired ids, bound live sprites, recent line starts (for the lpm cap) */
  mk: LevelMarkers = { level: 0, lpmCap: 7, markers: [] }; mkFired = new Set<string>(); mkHz = new Map<string, unknown>(); starts: number[] = [];
  /** UI hook for sfx / loop markers */
  fx: ((m: EffMarker) => void) | null = null;
  constructor(w: World, files: string[]) {
    this.w = w; this.files = files;
    this.cast = w === "mk1" ? MK1_CAST : PARIS_CAST;
    this.pools = w === "mk1" ? MK1_POOLS : PARIS_POOLS;
    for (const [ch, d] of Object.entries(this.cast)) for (const c of d.clips) if (!this.byClip.has(c)) this.byClip.set(c, ch);
    try { const wd = window as unknown as { __pbDirector?: Record<string, VoiceDirector> }; (wd.__pbDirector = wd.__pbDirector || {})[w] = this; } catch { /* no window */ }
  }
  /** new level (or restart): reset per-level budget + coverage, keep the shuffle bags (no repeats across runs) */
  level(lvl: number, len: number): void {
    this.lvl = lvl; this.len = Math.max(400, len); this.bigUsed = 0; this.lastBigPy = -1e9; this.heard.clear();
    this.pending = []; this.ovPlan = null; this.prevLives = -1; this.prevDel = -1; this.started = false; this.passed = new WeakSet<object>();
    this.lvlStartAt = -1; this.lapSaid.clear(); this.slotPlays.clear(); this.lapShuffle(); this.mk = levelMarkers(lvl); this.mkFired.clear(); this.mkHz.clear(); this.starts = []; stopMarkerLoop();
  }
  /** owner per-level gap x player chatter multiplier, read live so a Settings change applies straight away */
  get lvlGap(): number { const gi = w2i(this.w, this.lvl); return levelGap(this.w === "mk1" ? gi + 1 : gi + 6) * chatterMul(); }
  get baseGapMul(): number { return chatterMul(); }
  /** lines wait up to this long while the level gap holds them back */
  holdS(): number { const g = Math.max(this.lvlGap, DIRECTOR.GAP_S * this.baseGapMul); return g > DIRECTOR.GAP_S ? g + 4 : 0; }
  budget(): number { const b = BAIT_BUDGET[this.w]; const i = this.w === "mk1" ? this.lvl - 1 : this.lvl - 6; return b[Math.max(0, Math.min(b.length - 1, i))] || 10; }
  /** an engine queue (or a director trigger) asks for a line. clip = the engine's choice; ch = character when no clip is given */
  request(o: { clip?: number; ch?: string; vol?: number; trig: Trigger; now: number; forced?: boolean }): void {
    const ch = o.ch || (o.clip !== undefined ? this.byClip.get(o.clip) : undefined);
    if (!ch) return;
    const d = this.cast[ch]; if (!d) return;
    if (!this.slotOk(ch)) { const w = window as unknown as { __pbSlotBlocked?: number }; w.__pbSlotBlocked = (w.__pbSlotBlocked || 0) + 1; return; } // per-sprite PIN switch / max-per-lap dial
    if (ch === "karen" && fascistKeep(this.w, this.lvl) < 1 && Math.random() >= fascistKeep(this.w, this.lvl)) {
      const w = window as unknown as { __pbFascistThinned?: number }; w.__pbFascistThinned = (w.__pbFascistThinned || 0) + 1; return;
    }
    if (isBo(ch) && o.now - (this.lastAt.get(ch) ?? -1e9) < boCooldownS(this.w, this.lvl) * 1000 && !this.streetQuiet(o.now)) {
      const w = window as unknown as { __pbBoSkipped?: number }; w.__pbBoSkipped = (w.__pbBoSkipped || 0) + 1; return; // Bo cooldown: skip silently
    }
    let clip = o.clip;
    if (clip === undefined) { const pool = this.pools[ch]; if (!pool) return; clip = pool[0]; }
    const chain = this.w === "paris" && PARIS_CHAIN.has(clip);
    const r: VReq = { ch, clip, vol: o.vol ?? 1, trig: o.trig, prio: chain ? 2 : d.prio, t: o.now, chain, forced: !!o.forced };
    // one pending request per character (newest wins), story chains always kept
    const wq = window as unknown as { __pbVoiceReq?: Array<[number, string, number, string]> };
    (wq.__pbVoiceReq = wq.__pbVoiceReq || []).push([Math.round(o.now), ch, this.lvl, o.trig]);
    this.pending = this.pending.filter((p: VReq) => p.ch !== ch || p.chain);
    this.pending.push(r);
    if (this.pending.length > DIRECTOR.MAX_PENDING) this.pending.sort((a: VReq, b: VReq) => b.prio - a.prio || b.t - a.t).length = DIRECTOR.MAX_PENDING;
  }
  /** no-repeat shuffle bag for interchangeable lines; never the same line twice in a row, even across a reshuffle */
  draw(ch: string, want: number, forced: boolean): number {
    if (ch === "oldbo" && this.w === "mk1") return this.drawOldBo(want);
    const pool = this.pools[ch];
    if (forced && this.w === "mk1" && pool && pool.length > 1 && pool.includes(want) && this.lastLine.get(ch) === want) want = pool.find((c: number) => c !== want) as number; // 15 Dec: a forced engine cue (Tinfoil told/wake) never repeats the line just played
    if (forced || !pool || !pool.includes(want)) return want;
    let bag = this.bags.get(ch) || [];
    if (bag.length === 0) {
      bag = pool.slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
      const last = this.lastLine.get(ch);
      if (bag.length > 1 && bag[0] === last) { const t = bag[0]; bag[0] = bag[1]; bag[1] = t; }
    }
    let c = bag.shift() as number;
    if (this.w === "mk1" && this.lapSaid.has(this.lapKey(ch, c))) { const k = bag.findIndex((x: number) => !this.lapSaid.has(this.lapKey(ch, x))); if (k >= 0) { const alt = bag[k]; bag[k] = c; c = alt; } }
    if (this.w === "mk1" && c === this.lastLine.get(ch) && pool.length > 1) { const alt = pool.find((x: number) => x !== c) as number; const k = bag.indexOf(alt); if (k >= 0) bag[k] = c; c = alt; } // 15 Dec: never the same line twice in a row, even when a forced cue played it without using the bag
    this.bags.set(ch, bag); return c;
  }
  /** Old Bo shuffle bag over the 6 statements: every statement once before any repeat, never the same statement twice in a row across a refill. Takes alternate per statement. */
  oldboBag: number[] = []; oldboLast = -1; oldboTake: boolean[] = [false, false, false, false, false, false];
  drawOldBo(want: number): number {
    if (this.oldboBag.length === 0) {
      this.oldboBag = OLDBO_STATEMENTS.slice();
      for (let i = this.oldboBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = this.oldboBag[i]; this.oldboBag[i] = this.oldboBag[j]; this.oldboBag[j] = t; }
      if (this.oldboBag[0] === this.oldboLast) { const t = this.oldboBag[0]; this.oldboBag[0] = this.oldboBag[1]; this.oldboBag[1] = t; }
    }
    let st = this.oldboBag.shift() as number;
    if (this.lapSaid.has("oldbo:" + st)) { const k = this.oldboBag.findIndex((x: number) => !this.lapSaid.has("oldbo:" + x)); if (k >= 0) { const alt = this.oldboBag[k]; this.oldboBag[k] = st; st = alt; } }
    this.oldboLast = st;
    this.oldboTake[st] = !this.oldboTake[st];
    void want;
    return st + (this.oldboTake[st] ? 6 : 0);
  }
  expire(now: number): void {
    // a character's FIRST line of the level waits a little longer (UNHEARD_STALE_S) so everyone gets heard; repeats use the normal stale times
    this.pending = this.pending.filter((p: VReq) => now - p.t <= Math.max(this.holdS(), p.chain ? DIRECTOR.CHAIN_STALE_S : !this.heard.has(p.ch) ? Math.max(DIRECTOR.UNHEARD_STALE_S[p.prio], DIRECTOR.STALE_S[p.prio]) : DIRECTOR.STALE_S[p.prio]) * 1000);
  }
  /** (retired) a boss line used to pause a crowd line that was playing. Voices are never cut now: the boss waits its turn (or takes the comic overlap path). */
  wantsPreempt(_now: number): boolean { return false; }
  /** a primary line really started on lane 1: arm (or not) a rare comic overlap for it. durS = its natural length incl. playback rate */
  planOverlap(r: VReq, now: number, durS: number): void {
    this.sinceOv += 1; this.ovPlan = null;
    if (!OVERLAP.ENABLED || this.ovActive || durS < OVERLAP.MIN_LINE_S || this.sinceOv < overlapMinLinesBetween()) return;
    if (!OVERLAP.PAIRS[this.w].some((pr: [string, string]) => pr[0] === r.ch)) return;
    const w = window as unknown as { __pbOverlapChance?: number };
    void w; if (Math.random() >= overlapChance()) return;
    const f = OVERLAP.START_FRAC[0] + Math.random() * (OVERLAP.START_FRAC[1] - OVERLAP.START_FRAC[0]);
    this.ovPlan = { at: now + f * durS * 1000, endAt: now + durS * 1000, ch: r.ch, clip: r.clip };
  }
  /** an armed overlap: once the start point is reached, take a waiting heckler / boss from the configured pairs (or null). Caller starts it on lane 2. */
  pickOverlap(now: number): VReq | null {
    const pl = this.ovPlan; if (!pl || this.ovActive) return null;
    if (now < pl.at) return null;
    if (now > pl.at + OVERLAP.WINDOW_S * 1000 || pl.endAt - now < OVERLAP.MIN_TAIL_S * 1000) { this.ovPlan = null; return null; }
    const pairs = OVERLAP.PAIRS[this.w];
    const cands = this.pending.filter((p: VReq) => !p.chain && p.clip !== pl.clip && pairs.some((pr: [string, string]) => pr[0] === pl.ch && pr[1] === p.ch) && now - (this.lastAt.get(p.ch) ?? -1e9) >= this.cast[p.ch].cd * 1000);
    if (cands.length === 0) return null;
    cands.sort((a: VReq, b: VReq) => (b.prio - a.prio) || (a.t - b.t));
    const r = cands[0];
    this.pending = this.pending.filter((p: VReq) => p !== r);
    this.ovPlan = null;
    const oc = this.draw(r.ch, r.clip, r.forced);
    if (this.lapRepeat(r.ch, oc)) return null;
    return { ...r, clip: oc };
  }
  /** the overlap line really started on lane 2 */
  overlapStarted(r: VReq, now: number): void {
    this.slotCount(r.ch); this.ovActive = true; this.sinceOv = 0; this.lastAt.set(r.ch, now); this.lastLine.set(r.ch, r.clip); this.heard.add(r.ch); this.starts.push(now); this.lapSaid.add(this.lapKey(r.ch, r.clip));
    const L: VLog = { ov: true, t: Math.round(now), w: this.w, lvl: this.lvl, ch: r.ch, clip: r.clip, file: this.files[r.clip] || "?", trig: r.trig, prio: r.prio };
    const win = window as unknown as { __pbVoiceLog?: VLog[] };
    (win.__pbVoiceLog = win.__pbVoiceLog || []).push(L);
  }
  overlapEnded(now: number): void { this.ovActive = false; this.lastEnd = Math.max(this.lastEnd, now); }
  /** pick the line to play now (or null). busy = a voice or the stinger is on the bus */
  next(now: number, py: number, busy: boolean): VReq | null {
    this.busy = busy;
    this.expire(now);
    if (busy || this.pending.length === 0) return null;
    const sinceStart = (now - this.lastStart) / 1000, sinceEnd = (now - this.lastEnd) / 1000;
    const spread = BAIT_SPREAD * this.len / this.budget();
    const unheardWaiting = this.pending.some((p: VReq) => !this.heard.has(p.ch));
    const ok = (p: VReq): boolean => {
      if (p.chain) return sinceEnd >= DIRECTOR.CHAIN_BREATH_S;
      if (unheardWaiting && this.heard.has(p.ch) && now - p.t < ownerCfg("voice.staleBlockMs", 5000)) return false; // someone new is waiting: repeat speakers hold back
      if (sinceEnd < DIRECTOR.BREATH_S) return false;
      if (sinceStart < Math.max(this.lvlGap, (p.prio === 2 ? DIRECTOR.GAP_BOSS_S : DIRECTOR.GAP_S) * this.baseGapMul)) return false;
      const d = this.cast[p.ch];
      if (!this.slotOk(p.ch)) return false;
      if (now - (this.lastAt.get(p.ch) ?? -1e9) < d.cd * 1000) return false;
      if (isBo(p.ch) && now - (this.lastAt.get(p.ch) ?? -1e9) < boCooldownS(this.w, this.lvl) * 1000 && !this.streetQuiet(now)) return false;
      if (p.prio === 1 && (this.bigUsed >= this.budget() + 2 || py - this.lastBigPy < spread)) return false;
      if (p.prio === 1 && p.ch !== "itch" && this.lastLine.get(p.ch) === p.clip && !this.pools[p.ch]) return false; // a forced line never twice in a row
      return true;
    };
    const cands = this.pending.filter(ok);
    if (cands.length === 0) return null;
    // story follow-ups first, then anyone not heard yet this level (so every character gets its moment), then priority, then oldest
    cands.sort((a: VReq, b: VReq) => (Number(b.chain) - Number(a.chain)) || (Number(!this.heard.has(b.ch)) - Number(!this.heard.has(a.ch))) || (b.prio - a.prio) || (a.t - b.t));
    const r = cands[0];
    const clip = this.draw(r.ch, r.clip, r.forced || r.chain);
    if (this.lapRepeat(r.ch, clip)) { this.pending = this.pending.filter((p: VReq) => p !== r); return this.next(now, py, busy); } // already heard this lap: drop, try the next waiting line
    this.pending = this.pending.filter((p: VReq) => p !== r);
    return { ...r, clip };
  }
  /** the line really started (playVoice returned true) */
  started_(r: VReq, now: number, py: number): void {
    this.slotCount(r.ch); this.lastStart = now; this.curStart = now; this.curPrio = r.prio; this.busy = true;
    this.lastAt.set(r.ch, now); this.lastLine.set(r.ch, r.clip); this.heard.add(r.ch); this.lapSaid.add(this.lapKey(r.ch, r.clip));
    if (r.prio >= 1 && !r.chain) { this.bigUsed += 1; if (r.prio === 1) this.lastBigPy = py; }
    const L: VLog = { t: Math.round(now), w: this.w, lvl: this.lvl, ch: r.ch, clip: r.clip, file: this.files[r.clip] || "?", trig: r.trig, prio: r.prio };
    const win = window as unknown as { __pbVoiceLog?: VLog[] };
    (win.__pbVoiceLog = win.__pbVoiceLog || []).push(L);
  }
  ended(now: number): void { this.lastEnd = now; this.busy = false; }
  /** the stinger (or any other voice-bus sound) counts as a voice */
  external(now: number, on: boolean): void { if (on) { this.lastStart = now; this.curStart = now; this.curPrio = 2; this.busy = true; } else { this.lastEnd = now; this.busy = false; } }
  /** quiet window check for things like the stinger */
  quiet(now: number): boolean { return !this.busy && this.pending.length === 0 && (now - this.lastEnd) / 1000 >= DIRECTOR.BREATH_S; }
  clear(): void { this.pending = []; }

  /* NO-REPEAT-PER-LAP (Gavin 17 Dec 2026: no voice line or word constantly repeating all the way through a level or lap).
     Main game (Mk 1) only: each distinct line may be heard at most ONCE per level / lap. Old Bo's two takes of one statement count as the same line;
     Karen's three "FASCIST!" takes all say the same word, so Karen shouts FASCIST! at most once per lap. A request whose line was already heard
     this lap is dropped silently (never queued). Paris (Mk 2) is unchanged. Reset on every new level / restart. */
  lapSaid = new Set<string>();
  itchLastAt = -1e9;
  /* PER-SPRITE VOICE SLOTS (17 Dec 2026): owner on/off switch + max plays per lap for each character slot (src/tune/ownerConfig VOICE_SLOTS). */
  slotPlays = new Map<string, number>();
  slotOk(ch: string): boolean {
    const sl = voiceSlotOf(ch); if (!sl) return true;
    if (ownerCfg("vslot." + sl + ".on", 1) < 0.5) return false;
    return (this.slotPlays.get(sl) || 0) < ownerCfg("vslot." + sl + ".max", 99);
  }
  slotCount(ch: string): void { const sl = voiceSlotOf(ch); if (sl) this.slotPlays.set(sl, (this.slotPlays.get(sl) || 0) + 1); }
  /** LAP SHUFFLE (Gavin t1922u): every new lap reshuffles each character's remaining line bag (and Old Bo's statement bag),
      still never starting on the line just heard. */
  lapShuffle(): void {
    const mix = (a: number[]): void => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } };
    for (const [ch, bag] of this.bags) { mix(bag); const last = this.lastLine.get(ch); if (bag.length > 1 && bag[0] === last) { const t = bag[0]; bag[0] = bag[1]; bag[1] = t; } }
    mix(this.oldboBag); if (this.oldboBag.length > 1 && this.oldboBag[0] === this.oldboLast) { const t = this.oldboBag[0]; this.oldboBag[0] = this.oldboBag[1]; this.oldboBag[1] = t; }
    const w = window as unknown as { __pbLapShuffles?: number }; w.__pbLapShuffles = (w.__pbLapShuffles || 0) + 1;
  }
  lapKey(ch: string, clip: number): string { return ch === "oldbo" ? "oldbo:" + (clip % 6) : ch === "karen" ? "karen:fascist" : ch + ":" + clip; }
  lapRepeat(ch: string, clip: number): boolean {
    if (this.w !== "mk1") return false;
    // 18 Dec 2026 (OLL-273): the t1983u "Itch! on EVERY dog trigger" exemption let Gav shout "Itch!" 4-5 times in one L1 lap.
    // Gavin's standing rule: no line or word constantly repeats through a level / lap. "Itch!" is now once per lap like every other Mk 1 line.
    if (this.lapSaid.has(this.lapKey(ch, clip))) { const w = window as unknown as { __pbLapRepeatBlocked?: number }; w.__pbLapRepeatBlocked = (w.__pbLapRepeatBlocked || 0) + 1; return true; }
    return false;
  }
  lvlStartAt = -1;
  /** Bo cadence: on the hook levels, if Bo has not started a line for one Bo-chatter gap, ask the queue for his next line (cue only, no visual change). */
  /** QUIET-STREET FALLBACK (17 Dec 2026, OLL-246 "voices stop after ~33 s"). Root cause: the back third of most streets only has Old Bo / Bo triggers,
      and the Bo cooldown (15-45 s) used to DROP those requests (and each marker fires once), so after the last Karen / Tinfoil line (~31-33 s on L1)
      the street went silent to the finish. Now, once no voice has started for the owner dial "voice.boFallbackS" (default 12 s), the street counts as
      quiet: Bo's cooldown yields and the cadence below asks for his next line on EVERY level. Normal pacing (gaps, one voice at a time, breather) is unchanged. */
  streetQuiet(now: number): boolean {
    const from = Math.max(this.lastStart, this.lastEnd, this.lvlStartAt < 0 ? now : this.lvlStartAt);
    return now - from >= ownerCfg("voice.boFallbackS", 12) * 1000;
  }
  boCadence(now: number): void {
    if (this.lvlStartAt < 0) { this.lvlStartAt = now; return; }
    const ch = this.w === "mk1" ? "oldbo" : "bo";
    const gap = boCooldownS(this.w, this.lvl) * 1000;
    const last = this.lastAt.get(ch) ?? this.lvlStartAt;
    const hook = BO_CADENCE_LEVELS[this.w].includes(this.lvl);
    if (!(hook && now - last >= gap + 1500) && !(this.streetQuiet(now) && now - last >= 8000)) return;
    if (this.pending.some((p: VReq) => p.ch === ch)) return;
    const clips = this.cast[ch].clips;
    this.request({ ch, clip: clips[0], trig: "filler", now });
    const w = window as unknown as { __pbBoCadence?: number }; w.__pbBoCadence = (w.__pbBoCadence || 0) + 1;
  }
  /** hidden trigger markers: pass = rides past a bound sprite (replaces the old near-miss trigger), point = fixed spot, sfx / loop = sound hooks. Each fires once per pass. */
  runMarkers(g: GLike, now: number): void {
    const recent = (): number => { const cut = now - 60000; while (this.starts.length && this.starts[0] < cut) this.starts.shift(); return this.starts.length; };
    const log = (m: EffMarker, py: number): void => { const w = window as unknown as { __pbMarkerLog?: Array<{ t: number; id: string; py: number; lvl: number }> }; (w.__pbMarkerLog = w.__pbMarkerLog || []).push({ t: Math.round(now), id: m.id, py: Math.round(py), lvl: this.lvl }); };
    for (const o of g.oldMen) if (!this.omY0.has(o)) this.omY0.set(o, o.y);
    for (const m0 of this.mk.markers) {
      if (m0.kind === "engine" || this.mkFired.has(m0.id)) continue;
      const m = effective(m0); if (!m.enabled) continue;
      if (m.kind === "pass" && m.bind === "oldman") {
        /* Old Bo (the old fellas): rides past the fella -> he gets his next statement from Mk 1's own bag via the normal voice queue (same path as when you meet him) */
        if (this.w !== "mk1" || !g.voiceQ) continue;
        let h = this.mkHz.get(m.id) as Ent | undefined;
        if (!h) { let bd = 60; for (const o of g.oldMen) { const d = Math.abs((this.omY0.get(o) ?? o.y) - m0.y); if (d < bd) { bd = d; h = o as unknown as Ent; } } if (h) this.mkHz.set(m.id, h); }
        if (!h) continue;
        const ahead = h.y + m.dy - g.py;
        if ((h as { boHeld?: boolean }).boHeld && ahead > -24) continue; // held back (one Old Bo on screen at a time): not drawn, so he does not speak
        if (ahead < m.lead && ahead > -24) {
          this.mkFired.add(m.id);
          if (Math.abs(h.x + m.dx - g.px) < m.reach && (!m.extra || recent() < this.mk.lpmCap)) { g.voiceQ.push(Math.max(2, g.manSeen ?? 2)); log(m, g.py); }
        } else if (ahead <= -24) this.mkFired.add(m.id);
        continue;
      }
      if (m.kind === "pass") {
        if (!m.bind || !m.ch || !this.pools[m.ch]) continue;
        let h = this.mkHz.get(m.id) as Ent | undefined;
        if (!h) { let bd = 8; for (const e of g.hz as unknown as Array<Ent & { y0?: number; x0?: number }>) { if (e.kind !== m.bind) continue; const d = Math.abs((e.y0 ?? e.y) - m0.y) + Math.abs((e.x0 ?? e.x) - (m0.x ?? e.x)) * 0.1; if (d < bd) { bd = d; h = e; } } if (h) this.mkHz.set(m.id, h); }
        if (!h) continue;
        const ahead = h.y + m.dy - g.py;
        if (ahead < m.lead && ahead > -24) {
          this.mkFired.add(m.id);
          if (Math.abs(h.x + m.dx - g.px) < m.reach && (!m.extra || recent() < this.mk.lpmCap)) { this.request({ ch: m.ch, clip: m.clip ?? this.pools[m.ch][0], trig: "marker", now }); log(m, g.py); }
        } else if (ahead <= -24) this.mkFired.add(m.id);
      } else if (m.kind === "point") {
        if (g.py < m.y + m.dy - m.lead) continue;
        this.mkFired.add(m.id);
        if (g.py > m.y + m.dy + 400) continue; // a respawn / jump far past it: skip
        if (m.ch && m.clip !== undefined && (!m.extra || recent() < this.mk.lpmCap)) { this.request({ ch: m.ch === "boss" ? (this.byClip.get(m.clip) || m.ch) : m.ch, clip: m.clip, trig: m.onceAt === "start" ? "levelstart" : "marker", now }); log(m, g.py); }
      } else if (m.kind === "sfx" || m.kind === "loop") {
        if (g.py < m.y + m.dy - m.lead) continue;
        this.mkFired.add(m.id);
        if (g.py > m.y + m.dy + 400) continue;
        if (this.fx) { this.fx(m); log(m, g.py); }
      }
    }
  }
  /** the director's own per-character triggers: crash into them, near miss, paper delivered next to them, level start */
  scan(g: GLike, now: number): void {
    const kindMap = this.w === "mk1" ? MK1_KIND : PARIS_KIND;
    const near = (maxD: number): string | null => {
      let best: string | null = null, bd = maxD;
      for (const h of g.hz) { const ch = kindMap[h.kind]; if (!ch) continue; const d = Math.hypot(h.x - g.px, (h.y - g.py) * 0.7); if (d < bd) { bd = d; best = ch; } }
      if (this.w === "paris") for (const m of g.oldMen) { const ch = PARIS_MAN[m.kind % PARIS_MAN.length]; const d = Math.hypot(m.x - g.px, (m.y - g.py) * 0.7); if (d < bd) { bd = d; best = ch; } }
      return best;
    };
    if (!this.started && g.py > 40) {
      this.started = true;
      const pres = new Set<string>();
      for (const h of g.hz) { const ch = kindMap[h.kind]; if (ch) pres.add(ch); }
      for (const m of g.oldMen) pres.add(this.w === "paris" ? PARIS_MAN[m.kind % PARIS_MAN.length] : "oldbo");
      const wp = window as unknown as { __pbVoicePresent?: Record<number, string[]> };
      (wp.__pbVoicePresent = wp.__pbVoicePresent || {})[this.lvl] = [...pres];
      // level start: Paris boss calls its street = the "Lx-start" point marker (src/triggers/data); Mk 1 keeps its original quiet start
    }
    if (this.prevLives >= 0 && g.lives < this.prevLives) { const ch = near(46); if (ch && this.pools[ch]) this.request({ ch, clip: this.pools[ch][0], trig: "crash", now }); }
    this.prevLives = g.lives;
    if (this.prevDel >= 0 && g.deliveries > this.prevDel) { const ch = near(80); if (ch && this.pools[ch] && ch !== "rabble") this.request({ ch, clip: this.pools[ch][0], trig: "paper", now }); }
    this.prevDel = g.deliveries;
    this.boCadence(now);
    this.runMarkers(g, now);
  }
}

/* ---------- RABBLE groundwork: ONE dense crowd bed that swells as you ride up to the protest and fades as you pass ----------
   Drop the picked crowd take here (e.g. "/assets/audio/rabble_bed_fr.mp3") and the Paris player loops it on its own fader
   into the music duck (so voices still cut through). null = no bed yet (current rabble clips play as director heckles). */
export const CROWD_BED_SRC: string | null = null;
export const CROWD_BED_MAX = 0.55; // bed gain at the protest (before the duck)
/** distance-based bed gain: 0 far away -> CROWD_BED_MAX at the protest wall, fading out ~250 after you pass */
export function crowdBedGain(g: { py: number; hz: Ent[] }): number {
  let best = 0;
  for (const h of g.hz) {
    if (h.kind !== "antifaWall" && h.kind !== "antifaMega" && h.kind !== "antifaSign") continue;
    const a = h.y - g.py;
    const k = a >= 0 ? Math.max(0, 1 - a / 420) : Math.max(0, 1 + a / 250);
    best = Math.max(best, k * k);
  }
  return best * CROWD_BED_MAX;
}

/** trigger label for a Paris engine request (for the voice log / priority story) */
export function parisTrig(i: number): Trigger {
  if (i >= 22 && i <= 27) return "boss";
  if ((i >= 29 && i <= 35) || i === 54 || i === 55 || i === 45) return "boss";
  if (i === 47 || (i >= 56 && i <= 58)) return "story";
  if (i === 61 || i === 63) return "fart";
  if (i === 59) return "crash";
  if (i === 60) return "score";
  if (i === 65 || i === 66) return "story";
  return "proximity";
}
