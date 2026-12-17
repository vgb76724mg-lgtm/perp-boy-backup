/* CROWD LOOPS layer (Gavin 14 Dec 23:42: "drop other un used laps (the good ones we are not using)").
   Own layer: its own lane into the master limiter, connected to the rest only by reading play state (level, playing, sound on, voice on).
   Main game L2-L5 only: the rabble crowd heckles rabble_01..05 (original toolbox edge-tts crowd takes) are never used in the main game.
   They play one at a time, at random from a no-repeat shuffle bag, in the gaps the thinned FASCIST! chant leaves. Never in L1. Paris unchanged.
   Level: matched to the new loops level (L2 bluegrass -15.2 LUFS x0.8), sitting ~3 dB under it, follows the owner "Loops level" dial,
   and ducks under any voice (musicDuckDb, default -9 dB) so Bo and the cast stay on top. */
import { dbToGain, musicDuckGain } from "./voiceTune";
import { loopsLevelDb } from "./loopsLevel";
import { ownerCfg } from "../tune/ownerConfig";

export const CROWD_LOOP_FILES = ["rabble_01.mp3", "rabble_02.mp3", "rabble_03.mp3", "rabble_04.mp3", "rabble_05.mp3"];
const CROWD_LUFS: Record<string, number> = { "rabble_01.mp3": -15.1, "rabble_02.mp3": -15.2, "rabble_03.mp3": -15.1, "rabble_04.mp3": -15.2, "rabble_05.mp3": -15.7 };
const MUSIC_PATH_GAIN = 0.16 * 5.0;   // music bus 0.16 x track fader BGM_GAIN 5.0 (same as the gameplay loops)
const UNDER_LOOPS_DB = -3;
const GAP_S: [number, number] = [3.5, 7.5];

export interface CrowdHost { level: () => number; playing: () => boolean; soundOn: () => boolean; voiceOn: () => boolean }

export class CrowdLoopsLayer {
  private ac: AudioContext; private host: CrowdHost; private lane: GainNode; private duck: GainNode;
  private bufs = new Map<string, AudioBuffer>(); private bag: string[] = []; private last = "";
  private nextAt = 0; private busyUntil = 0; private curLevel = 0; private paris: boolean;
  log: Array<{ t: number; file: string; lvl: number }> = [];
  constructor(ac: AudioContext, limiter: AudioNode, host: CrowdHost, paris: boolean) {
    this.ac = ac; this.host = host; this.paris = paris;
    this.lane = ac.createGain(); this.lane.gain.value = 1;
    this.duck = ac.createGain(); this.duck.gain.value = 1;
    this.lane.connect(this.duck); this.duck.connect(limiter);
    if (!paris) {
      window.setInterval(() => this.tick(), 250);
      (window as unknown as { __pbCrowdLoops?: unknown }).__pbCrowdLoops = this.log;
    }
  }
  private draw(): string {
    if (this.bag.length === 0) {
      this.bag = CROWD_LOOP_FILES.slice();
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
      if (this.bag.length > 1 && this.bag[0] === this.last) { [this.bag[0], this.bag[1]] = [this.bag[1], this.bag[0]]; }
    }
    const f = this.bag.shift() as string; this.last = f; return f;
  }
  private async load(f: string): Promise<AudioBuffer | null> {
    const hit = this.bufs.get(f); if (hit) return hit;
    try { const r = await fetch("/assets/audio/" + f); const b = await this.ac.decodeAudioData(await r.arrayBuffer()); this.bufs.set(f, b); return b; } catch { return null; }
  }
  private tick(): void {
    try {
      const lvl = this.host.level();
      const on = !this.paris && lvl >= 2 && lvl <= 5 && this.host.playing() && this.host.soundOn() && !document.hidden && this.ac.state === "running";
      const now = this.ac.currentTime;
      const dWant = this.host.voiceOn() ? musicDuckGain() : 1;
      if (Math.abs(this.duck.gain.value - dWant) > 0.01) this.duck.gain.setTargetAtTime(dWant, now, 0.08);
      if (lvl !== this.curLevel) { this.curLevel = lvl; this.nextAt = now + 2.5; }
      if (!on) return;
      for (const f of CROWD_LOOP_FILES) if (!this.bufs.has(f)) void this.load(f);
      if (now < this.nextAt || now < this.busyUntil || this.host.voiceOn()) return; // waits for a gap between voices, never talks over one
      const f = this.draw(); const b = this.bufs.get(f); if (!b) { this.nextAt = now + 1; return; }
      const src = this.ac.createBufferSource(); src.buffer = b;
      const g = this.ac.createGain();
      const match = Math.pow(10, (-15.2 - (CROWD_LUFS[f] ?? -15.2)) / 20);
      g.gain.value = MUSIC_PATH_GAIN * 0.8 * match * dbToGain(UNDER_LOOPS_DB + loopsLevelDb() + ownerCfg("levels.crowdDb"));
      const pan = this.ac.createStereoPanner ? this.ac.createStereoPanner() : null;
      if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.8; src.connect(g); g.connect(pan); pan.connect(this.lane); } else { src.connect(g); g.connect(this.lane); }
      src.start();
      this.busyUntil = now + b.duration;
      this.nextAt = this.busyUntil + GAP_S[0] + Math.random() * (GAP_S[1] - GAP_S[0]);
      this.log.push({ t: Math.round(performance.now()), file: f, lvl });
      src.onended = () => { try { src.disconnect(); g.disconnect(); pan?.disconnect(); } catch { /* gone */ } };
    } catch { /* audio unavailable */ }
  }
}
