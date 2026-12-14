/* THIRD SOUND LAYER ("filler"), approved by Gavin 14 Dec 2026 ("Mint").
   A quiet, random, sparse bed of street sounds made only from each level's own game sounds (prepped in /workspace/perp_boy_filler_layer).
   Own lane: pocket EQ -> lane gain -> duck gain -> master limiter. It never starts, stops, delays or cuts a voice, the 12/21 stinger or SFX,
   and nothing waits for it. It ducks under any voice (musicDuckDb, default -9 dB) and under the stinger (-6 dB). */
import { TUNING, dbToGain, getChatter, musicDuckGain, onTuningChange } from "./voiceTune";
import spare from "./filler_spare_lines.json";

export interface FillerCfg {
  enabled: boolean;
  gainDb: number;                 // filler level relative to the calibrated "-15 dB under the voices" point
  levelTrimDb: number[];          // per level L1..L10 extra trim
  gapS: [number, number];         // random gap between fragments
  density: number[];              // per level, scales how often fragments play
  duckUnderStingerDb: number;
  pocketDb: number;
}
export const FILLER_DEFAULT: FillerCfg = {
  enabled: true, gainDb: 0, levelTrimDb: [-2, 0, 0, 0, 0, 0, 0, 0, 0, 0], gapS: [0.7, 2.2],
  density: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], duckUnderStingerDb: -6, pocketDb: -5,
};
const OWNER_FILLER_KEY = "pb_owner_filler_v1";
const clampN = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
function baked(): FillerCfg {
  const o = ((TUNING as unknown as { filler?: Partial<FillerCfg> }).filler) || {};
  const d = FILLER_DEFAULT;
  return {
    enabled: typeof o.enabled === "boolean" ? o.enabled : d.enabled,
    gainDb: typeof o.gainDb === "number" ? clampN(o.gainDb, -30, 6) : d.gainDb,
    levelTrimDb: d.levelTrimDb.map((v, i) => (Array.isArray(o.levelTrimDb) && typeof o.levelTrimDb[i] === "number" ? clampN(o.levelTrimDb[i] as number, -30, 6) : v)),
    gapS: Array.isArray(o.gapS) && o.gapS.length === 2 ? [clampN(o.gapS[0], 0.2, 10), clampN(o.gapS[1], 0.3, 20)] : d.gapS,
    density: d.density.map((v, i) => (Array.isArray(o.density) && typeof o.density[i] === "number" ? clampN(o.density[i] as number, 0.1, 3) : v)),
    duckUnderStingerDb: typeof o.duckUnderStingerDb === "number" ? clampN(o.duckUnderStingerDb, -20, 0) : d.duckUnderStingerDb,
    pocketDb: typeof o.pocketDb === "number" ? clampN(o.pocketDb, -12, 0) : d.pocketDb,
  };
}
export interface OwnerFiller { gainDb?: number; off?: boolean }
export function getOwnerFiller(): OwnerFiller { try { const v = window.localStorage.getItem(OWNER_FILLER_KEY); return v ? (JSON.parse(v) as OwnerFiller) : {}; } catch { return {}; } }
const flisteners = new Set<() => void>();
export function onFillerChange(f: () => void): () => void { flisteners.add(f); return () => { flisteners.delete(f); }; }
export function setOwnerFiller(o: OwnerFiller): void { try { window.localStorage.setItem(OWNER_FILLER_KEY, JSON.stringify({ ...getOwnerFiller(), ...o })); } catch { /* storage unavailable */ } flisteners.forEach((f) => f()); }
export function resetOwnerFiller(): void { try { window.localStorage.removeItem(OWNER_FILLER_KEY); } catch { /* ignore */ } flisteners.forEach((f) => f()); }
try { onTuningChange(() => flisteners.forEach((f) => f())); } catch { /* ignore */ }

/** Calibration: fragment files are mastered to -24 dBFS active RMS; 0.42 puts the sparse bed about 15 dB under the voice lines (checked on real gameplay captures). */
const CAL_GAIN = 0.62;

interface Frag { file: string; name: string; dur: number; pitched: boolean; lock: number | null; pr: [number, number]; w: number }
interface SpareLine { ch: string; clip: number; levels?: number[] }

export interface FillerHost {
  level: () => number;                 // merged level 1..10
  playing: () => boolean;              // a run is actually being played (not paused / menus)
  soundOn: () => boolean;
  voiceOn: () => boolean;
  stingerOn: () => boolean;
  requestSpare?: (ch: string, clip: number) => void; // goes through the voice queue
}

export class FillerLayer {
  private ac: AudioContext; private host: FillerHost;
  private lane: GainNode; private duck: GainNode; private eq1: BiquadFilterNode; private eq2: BiquadFilterNode;
  private bufs = new Map<string, AudioBuffer | null>(); private mans = new Map<number, Frag[]>();
  private timer = 0; private bag: Frag[] = []; private bagLevel = 0; private lastName = ""; private sinceWhistle = 9;
  private duckTarget = 1; private levelTarget = -1; private curLevel = 0;
  private nextSpareAt = 0; private lastSpareCheck = 0;
  log: Array<{ t: number; name: string; lvl: number }> = [];
  constructor(ac: AudioContext, limiter: AudioNode, host: FillerHost) {
    this.ac = ac; this.host = host;
    this.eq1 = ac.createBiquadFilter(); this.eq1.type = "peaking"; this.eq1.frequency.value = 1600; this.eq1.Q.value = 0.9;
    this.eq2 = ac.createBiquadFilter(); this.eq2.type = "peaking"; this.eq2.frequency.value = 3100; this.eq2.Q.value = 0.9;
    this.lane = ac.createGain(); this.lane.gain.value = 0;
    this.duck = ac.createGain(); this.duck.gain.value = 1;
    this.eq1.connect(this.eq2); this.eq2.connect(this.lane); this.lane.connect(this.duck); this.duck.connect(limiter);
    this.applyPocket();
    onFillerChange(() => { this.levelTarget = -1; this.applyPocket(); });
    this.timer = window.setInterval(() => this.tick(), 120);
    this.schedule(2.0);
    (window as unknown as { __pbFiller?: unknown }).__pbFiller = this.log;
  }
  private cfg(): FillerCfg { return baked(); }
  private applyPocket(): void { const p = this.cfg().pocketDb; this.eq1.gain.value = p; this.eq2.gain.value = p; }
  private async manifest(lvl: number): Promise<Frag[]> {
    const hit = this.mans.get(lvl); if (hit) return hit;
    try {
      const r = await fetch("/audio/filler/L" + lvl + "/manifest.json"); const j = (await r.json()) as { fragments: Frag[] };
      this.mans.set(lvl, j.fragments); return j.fragments;
    } catch { this.mans.set(lvl, []); return []; }
  }
  private async buf(lvl: number, file: string): Promise<AudioBuffer | null> {
    const k = lvl + "/" + file; if (this.bufs.has(k)) return this.bufs.get(k) || null;
    this.bufs.set(k, null);
    try { const r = await fetch("/audio/filler/L" + lvl + "/" + file); const b = await this.ac.decodeAudioData(await r.arrayBuffer()); this.bufs.set(k, b); return b; } catch { return null; }
  }
  private enabled(): boolean { const o = getOwnerFiller(); return this.cfg().enabled && !o.off; }
  private laneGain(lvl: number): number {
    const c = this.cfg(); const o = getOwnerFiller();
    const quiet = getChatter() === "quiet" ? -3 : 0;
    return CAL_GAIN * dbToGain(c.gainDb + (c.levelTrimDb[lvl - 1] ?? 0) + (typeof o.gainDb === "number" ? clampN(o.gainDb, -30, 6) : 0) + quiet);
  }
  private tick(): void {
    try {
      const lvl = this.host.level();
      const on = this.enabled() && this.host.soundOn() && this.host.playing() && !document.hidden;
      const want = on ? this.laneGain(lvl) : 0;
      const now = this.ac.currentTime;
      if (Math.abs(want - this.levelTarget) > 0.0005) { this.levelTarget = want; this.lane.gain.cancelScheduledValues(now); this.lane.gain.setTargetAtTime(want, now, on ? 0.25 : 0.08); }
      // ducking: under any voice, and under the stinger (both stack); only gain changes, nothing is ever stopped
      let d = 1;
      if (this.host.voiceOn()) d *= musicDuckGain();
      if (this.host.stingerOn()) d *= dbToGain(this.cfg().duckUnderStingerDb);
      if (Math.abs(d - this.duckTarget) > 0.002) {
        const down = d < this.duckTarget; this.duckTarget = d;
        this.duck.gain.cancelScheduledValues(now); this.duck.gain.setValueAtTime(this.duck.gain.value, now);
        this.duck.gain.linearRampToValueAtTime(d, now + (down ? 0.08 : 0.3));
      }
      this.spareCheck(lvl, on);
    } catch { /* audio unavailable */ }
  }
  private schedule(delayS: number): void {
    window.setTimeout(() => { void this.fire(); }, Math.max(50, delayS * 1000));
  }
  private async fire(): Promise<void> {
    const c = this.cfg(); const lvl = this.host.level();
    const ch = getChatter(); const gapMul = (ch === "quiet" ? 1.6 : ch === "busy" ? 0.8 : 1) / (c.density[lvl - 1] ?? 1);
    let gap = (c.gapS[0] + Math.random() * (c.gapS[1] - c.gapS[0])) * gapMul;
    if (Math.random() < 0.18) gap += 1.5 + Math.random() * 2.5; // sometimes a longer breath, so it stays sparse
    this.schedule(gap);
    try {
      if (!this.enabled() || !this.host.soundOn() || !this.host.playing() || document.hidden) return;
      const frags = await this.manifest(lvl); if (!frags.length) return;
      if (this.bagLevel !== lvl || this.bag.length === 0) { this.bag = frags.slice(); this.bagLevel = lvl; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
      let idx = this.bag.findIndex((f) => f.name !== this.lastName && !(f.pitched && this.sinceWhistle < 3));
      if (idx < 0) idx = 0;
      const f = this.bag.splice(idx, 1)[0];
      this.lastName = f.name; this.sinceWhistle = f.pitched ? 0 : this.sinceWhistle + 1;
      const b = await this.buf(lvl, f.file); if (!b) return;
      if (this.host.level() !== lvl || !this.host.playing()) return;
      const src = this.ac.createBufferSource(); src.buffer = b;
      const semis = f.pitched && f.lock !== null ? f.lock + (Math.random() * 0.3 - 0.15) : f.pr[0] + Math.random() * (f.pr[1] - f.pr[0]);
      src.playbackRate.value = Math.pow(2, semis / 12);
      const g = this.ac.createGain(); g.gain.value = dbToGain(-2 + Math.random() * 3);
      const pan = this.ac.createStereoPanner(); pan.pan.value = -0.7 + Math.random() * 1.4;
      src.connect(g); g.connect(pan); pan.connect(this.eq1);
      src.start();
      this.log.push({ t: Math.round(performance.now()), name: f.name, lvl });
      src.onended = () => { try { src.disconnect(); g.disconnect(); pan.disconnect(); } catch { /* gone */ } };
    } catch { /* audio unavailable */ }
  }
  /* Spare voice lines hook: rare random requests that go through the normal voice queue (so they play in full, one at a time, with the usual gaps). */
  private spareCheck(lvl: number, on: boolean): void {
    const lines = ((spare as unknown as { lines?: SpareLine[] }).lines || []).filter((l) => !l.levels || l.levels.includes(lvl));
    if (!lines.length || !on || !this.host.requestSpare) return;
    const now = performance.now() / 1000;
    if (now - this.lastSpareCheck < 5) return;
    this.lastSpareCheck = now;
    if (this.nextSpareAt === 0) { this.nextSpareAt = now + 12 + Math.random() * 15; return; }
    if (now < this.nextSpareAt) return;
    const sp = spare as unknown as { minGapS?: number; chancePerCheck?: number };
    this.nextSpareAt = now + Math.max(10, sp.minGapS ?? 25) + Math.random() * 15;
    if (Math.random() > (sp.chancePerCheck ?? 0.25) + 0.75 * 0) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    this.host.requestSpare(l.ch, l.clip);
  }
  dispose(): void { if (this.timer) window.clearInterval(this.timer); }
}
