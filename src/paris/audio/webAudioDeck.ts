/* PARIS WEB AUDIO DECK (18 Dec 2026):
   Sample-accurate, gap-free Web Audio API playback for Paris music loops and voice clips.
   - Eliminates iOS Safari HTML5 <audio loop> seam stutters on short 11-12s Paris loops.
   - Trims leading/trailing MP3 encoder silence via sample scan so every lap wraps cleanly.
   - Eliminates the 67-element HTML5 <audio> unlockBatch CoreMedia storm on Level 6 start.
   - Preserves exact pause/tab-hide/pagehide offset hold and resume-in-place. */

const rawCache = new Map<string, ArrayBuffer>();
const decodedCache = new WeakMap<AudioContext, Map<string, AudioBuffer>>();
const inflightDecode = new WeakMap<AudioContext, Map<string, Promise<AudioBuffer | null>>>();
const loopBoundsCache = new WeakMap<AudioBuffer, { loopStart: number; loopEnd: number }>();

/** Same URL rule as paris/audio/GameAudio & parisAssets so fetches hit the exact cache entry. */
export function parisAudioUrl(src: string): string {
  return /music_(musketeer|red_right)/.test(src) ? src : src + "?v=ft1";
}

/** Store already-fetched MP3 bytes (from ParisLoading / background preload) so decodeAudioData needs zero network. */
export function cacheAudioBytes(url: string, buf: ArrayBuffer): void {
  if (buf && buf.byteLength > 0) rawCache.set(url, buf);
}

function ctxMap<V>(wm: WeakMap<AudioContext, Map<string, V>>, ac: AudioContext): Map<string, V> {
  let m = wm.get(ac);
  if (!m) { m = new Map<string, V>(); wm.set(ac, m); }
  return m;
}

export function getDecodedSync(ac: AudioContext, url: string): AudioBuffer | null {
  return ctxMap(decodedCache, ac).get(url) || null;
}

export function getDecodedBuffer(ac: AudioContext, url: string): Promise<AudioBuffer | null> {
  const dm = ctxMap(decodedCache, ac);
  const hit = dm.get(url);
  if (hit) return Promise.resolve(hit);
  const im = ctxMap(inflightDecode, ac);
  const pend = im.get(url);
  if (pend) return pend;
  const p = (async (): Promise<AudioBuffer | null> => {
    try {
      let raw = rawCache.get(url);
      if (!raw) {
        const res = await fetch(url, { credentials: "same-origin" });
        if (!res.ok) return null;
        raw = await res.arrayBuffer();
        rawCache.set(url, raw);
      }
      // decodeAudioData detaches the passed ArrayBuffer, so pass a copy
      const copy = raw.slice(0);
      const ab = await ac.decodeAudioData(copy);
      dm.set(url, ab);
      return ab;
    } catch {
      return null;
    } finally {
      im.delete(url);
    }
  })();
  im.set(url, p);
  return p;
}

/** Trim leading/trailing MP3 encoder delay & trailing frame padding (< -48 dB) for a sample-accurate seamless loop. */
export function trimLoopBounds(buf: AudioBuffer): { loopStart: number; loopEnd: number } {
  const cached = loopBoundsCache.get(buf);
  if (cached) return cached;
  const sr = buf.sampleRate;
  const len = buf.length;
  const chs = buf.numberOfChannels;
  const thresh = 0.004; // ~ -48 dB
  const maxScan = Math.min(Math.floor(sr * 0.35), Math.floor(len * 0.15));
  let startSample = 0;
  let endSample = len;
  outerStart: for (let i = 0; i < maxScan; i++) {
    for (let c = 0; c < chs; c++) {
      if (Math.abs(buf.getChannelData(c)[i]) >= thresh) { startSample = i; break outerStart; }
    }
  }
  outerEnd: for (let i = len - 1; i >= len - maxScan; i--) {
    for (let c = 0; c < chs; c++) {
      if (Math.abs(buf.getChannelData(c)[i]) >= thresh) { endSample = i + 1; break outerEnd; }
    }
  }
  const loopStart = startSample / sr;
  const loopEnd = endSample > startSample + sr * 0.5 ? endSample / sr : buf.duration;
  const res = { loopStart, loopEnd };
  loopBoundsCache.set(buf, res);
  return res;
}

interface TrackSlot {
  url: string;
  src: AudioBufferSourceNode | null;
  startedAt: number;
  offset: number;
  loopStart: number;
  loopEnd: number;
}

export class WebAudioLoopDeck {
  private slots = new Map<string, TrackSlot>();

  register(mode: string, url: string): void {
    if (!this.slots.has(mode)) {
      this.slots.set(mode, { url, src: null, startedAt: 0, offset: 0, loopStart: 0, loopEnd: 0 });
    }
  }

  preload(ac: AudioContext, mode: string, url?: string): Promise<AudioBuffer | null> {
    if (url) this.register(mode, url);
    const slot = this.slots.get(mode);
    if (!slot) return Promise.resolve(null);
    return getDecodedBuffer(ac, slot.url);
  }

  hasBuffer(ac: AudioContext, mode: string): boolean {
    const slot = this.slots.get(mode);
    return Boolean(slot && getDecodedSync(ac, slot.url));
  }

  isPlaying(mode: string): boolean {
    const slot = this.slots.get(mode);
    return Boolean(slot && slot.src);
  }

  resetTop(mode: string): void {
    const slot = this.slots.get(mode);
    if (slot) slot.offset = slot.loopStart;
  }

  play(ac: AudioContext, mode: string, outNode: AudioNode, fromTop = false): boolean {
    const slot = this.slots.get(mode);
    if (!slot) return false;
    const buf = getDecodedSync(ac, slot.url);
    if (!buf) {
      void getDecodedBuffer(ac, slot.url);
      return false;
    }
    if (slot.src && !fromTop) return true; // already playing seamlessly
    if (slot.src) this.stopNode(slot);
    const { loopStart, loopEnd } = trimLoopBounds(buf);
    slot.loopStart = loopStart;
    slot.loopEnd = loopEnd;
    const loopDur = Math.max(0.1, loopEnd - loopStart);
    const startOff = fromTop
      ? loopStart
      : (slot.offset >= loopStart && slot.offset < loopEnd ? slot.offset : loopStart);
    try {
      const node = ac.createBufferSource();
      node.buffer = buf;
      node.loop = true;
      node.loopStart = loopStart;
      node.loopEnd = loopEnd;
      node.connect(outNode);
      node.start(0, startOff);
      slot.src = node;
      slot.startedAt = ac.currentTime;
      slot.offset = startOff;
      // keep loopDur referenced for offset math
      void loopDur;
      return true;
    } catch {
      slot.src = null;
      return false;
    }
  }

  pause(ac: AudioContext, mode: string): void {
    const slot = this.slots.get(mode);
    if (!slot || !slot.src) return;
    const loopDur = Math.max(0.1, slot.loopEnd - slot.loopStart);
    const elapsed = Math.max(0, ac.currentTime - slot.startedAt);
    slot.offset = slot.loopStart + (((slot.offset - slot.loopStart) + elapsed) % loopDur);
    this.stopNode(slot);
  }

  pauseAll(ac: AudioContext): void {
    for (const mode of this.slots.keys()) this.pause(ac, mode);
  }

  currentOffset(ac: AudioContext, mode: string): number {
    const slot = this.slots.get(mode);
    if (!slot) return 0;
    if (!slot.src) return slot.offset;
    const loopDur = Math.max(0.1, slot.loopEnd - slot.loopStart);
    const elapsed = Math.max(0, ac.currentTime - slot.startedAt);
    return slot.loopStart + (((slot.offset - slot.loopStart) + elapsed) % loopDur);
  }

  bounds(mode: string): { loopStart: number; loopEnd: number } {
    const slot = this.slots.get(mode);
    return slot ? { loopStart: slot.loopStart, loopEnd: slot.loopEnd } : { loopStart: 0, loopEnd: 0 };
  }

  dispose(): void {
    for (const slot of this.slots.values()) this.stopNode(slot);
  }

  private stopNode(slot: TrackSlot): void {
    const n = slot.src;
    slot.src = null;
    if (!n) return;
    try { n.stop(); } catch { /* already stopped */ }
    try { n.disconnect(); } catch { /* already disconnected */ }
  }
}
