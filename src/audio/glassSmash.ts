/* GLASS-SMASH SFX layer (17 Dec 2026). Own isolated layer, fuse-board style: its own lane into the master limiter, connected to the rest
   only by reading play state (level, playing, sound on, voice on). Swapping these files or the music beds needs no change anywhere else.
   Sounds: 4 crisp single glass smashes cut from our own synthesised glass-smash layer (procedural noise + shards, no borrowed audio).
   Main game Levels 3 and 5 only, a few sparse hits per lap (random gaps), never the same smash twice in a row, quiet gaps kept.
   Level: sits a little under the music so the 12/21 voices stay on top; ducks under any voice (musicDuckDb) and follows the loops level dial.
   Owner dial "levels.glassDb" (Owner PIN) trims it; "levels.glassOn" switches the layer off. */
import { dbToGain, musicDuckGain } from "./voiceTune";
import { loopsLevelDb } from "./loopsLevel";
import { ownerCfg } from "../tune/ownerConfig";

export const GLASS_FILES = ["sfx_glass_smash_01.wav", "sfx_glass_smash_02.wav", "sfx_glass_smash_03.wav", "sfx_glass_smash_04.wav"];
const MUSIC_PATH_GAIN = 0.16 * 5.0;   // same path gain as the gameplay music loops
const UNDER_MUSIC_DB = -4;          // glass hits sit ~4 dB under the matched music bed
const GAP_S: [number, number] = [6.5, 10.5];
const FIRST_S: [number, number] = [4.0, 6.5];

export interface GlassHost { level: () => number; playing: () => boolean; soundOn: () => boolean; voiceOn: () => boolean }

export class GlassSmashLayer {
  private ac: AudioContext; private host: GlassHost; private lane: GainNode; private duck: GainNode;
  private bufs = new Map<string, AudioBuffer>(); private last = "";
  private nextAt = 0; private curLevel = 0;
  log: Array<{ t: number; file: string; lvl: number }> = [];
  constructor(ac: AudioContext, limiter: AudioNode, host: GlassHost) {
    this.ac = ac; this.host = host;
    this.lane = ac.createGain(); this.lane.gain.value = 1;
    this.duck = ac.createGain(); this.duck.gain.value = 1;
    this.lane.connect(this.duck); this.duck.connect(limiter);
    window.setInterval(() => this.tick(), 200);
    (window as unknown as { __pbGlassSmash?: unknown }).__pbGlassSmash = this.log;
  }
  private draw(): string {
    const pool = GLASS_FILES.filter((f) => f !== this.last);
    const f = pool[Math.floor(Math.random() * pool.length)]; this.last = f; return f;
  }
  private async load(f: string): Promise<void> {
    if (this.bufs.has(f)) return;
    try { const r = await fetch("/audio/" + f); const b = await this.ac.decodeAudioData(await r.arrayBuffer()); this.bufs.set(f, b); } catch { /* sfx unavailable */ }
  }
  private tick(): void {
    try {
      const lvl = this.host.level();
      const on = (lvl === 3 || lvl === 5) && this.host.playing() && this.host.soundOn() && !document.hidden && this.ac.state === "running" && ownerCfg("levels.glassOn", 1) >= 0.5;
      const now = this.ac.currentTime;
      const dWant = this.host.voiceOn() ? musicDuckGain() : 1;
      if (Math.abs(this.duck.gain.value - dWant) > 0.01) this.duck.gain.setTargetAtTime(dWant, now, 0.06);
      if (lvl !== this.curLevel) { this.curLevel = lvl; this.nextAt = now + FIRST_S[0] + Math.random() * (FIRST_S[1] - FIRST_S[0]); }
      if (!on) return;
      for (const f of GLASS_FILES) void this.load(f);
      if (now < this.nextAt) return;
      const f = this.draw(); const b = this.bufs.get(f);
      if (!b) { this.nextAt = now + 1; return; }
      const src = this.ac.createBufferSource(); src.buffer = b;
      const g = this.ac.createGain();
      g.gain.value = MUSIC_PATH_GAIN * 0.8 * dbToGain(UNDER_MUSIC_DB + loopsLevelDb() + ownerCfg("levels.glassDb", 0));
      const pan = this.ac.createStereoPanner ? this.ac.createStereoPanner() : null;
      if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.7; src.connect(g); g.connect(pan); pan.connect(this.lane); } else { src.connect(g); g.connect(this.lane); }
      src.start();
      this.nextAt = now + GAP_S[0] + Math.random() * (GAP_S[1] - GAP_S[0]);
      this.log.push({ t: Math.round(performance.now()), file: f, lvl });
      src.onended = () => { try { src.disconnect(); g.disconnect(); pan?.disconnect(); } catch { /* gone */ } };
    } catch { /* audio unavailable */ }
  }
}
