/* STREET CAST LAYER (17 Dec 2026, local polish build). Gavin: t1922u "we rotate all latest visuals of sprites ... and shuffle voices, laps",
   t1927u fairy dog-turd + "Gip!", t1930u lads playing tiggy, t1932u/t1934u busy Alice + Itch, t1935u "These sprites are for the Avenue!".
   - Decoration only: walkers never collide, score or block; they live in the front-garden strip (x -76..-48), outside Perp Boy's lane (x >= -44).
   - Every upgraded caricature (8-frame dots-study walk sheets) steps by DISTANCE walked: frame = floor(dist / frameAdvance) % 8.
   - Regular rotation = one shuffle bag over every latest variant: never the same sprite back-to-back, never two of one on screen; reshuffled every lap.
   - THE AVENUE cast (Alice, tiggy lads, Plasterer Gav + Itch + green T4 van) is an isolated preset: only on the owner-dialled Avenue level (default L1).
   - Reads only ownerConfig dials; engine calls ONE hook (streetCastAdd). Remove the hook line and the layer is gone. Mk 1 (L1-5) only; Paris untouched. */
import { CAST_SHEETS } from "./castManifest";
import type { CastSheet } from "./castManifest";
import { ownerCfg, ownerCfgOn } from "../tune/ownerConfig";
import { AX, AY, DX, DY, W, H } from "../game/types";

type Ctx = CanvasRenderingContext2D;
type Add = (x: number, y: number, f: () => void) => void;
interface LotLike { yL: number; kind: string }
interface CanLike { x: number; y: number; taken?: boolean; scHide?: boolean }
interface HzLike { kind: string; x: number; y: number; scMoved?: boolean }
interface GameLike { itchQ?: number[]; py: number; length: number; stage: { id: number }; lots: LotLike[]; cans?: CanLike[]; hz?: HzLike[] }

const P = (x: number, y: number, h: number, cam: number): [number, number] => [AX + x + (y - cam) * DX, AY + (y - cam) * DY - h];

/* stored-strip px -> game px (people ~50 px tall, the lads a head shorter, Itch knee-high next to Gav) */
const K_PEOPLE = (50 / 448) / 0.25;
const K: Record<string, number> = { lad_stick: 0.38, lad_curly: 0.38, lad_fireworks: 0.38, itch: 0.36, van: 0.33 };
const kOf = (v: string): number => (K[v] ?? K_PEOPLE) * ownerCfg("sprites.scale", 1);

/* regular rotation: Wave 1 (#1-#7), Wave 2 (#9-#13), bonus YouTubers #2/#3, "two fighting, one filming", PVC dog/cat/pig, rah-rah fairy v2 */
export const STREET_VARIANTS = ["dogwalker", "warden", "youtuber1", "granny", "clown", "guarddog", "pups", "cop", "pubmate", "goth", "jogger", "trolley", "youtuber2", "youtuber3", "fight", "pvc_dog", "pvc_cat", "pvc_pig", "fairy"];
/* THE AVENUE roaming groups (fixed scenes: driveway trio + garden-chair Alice) */
export const AVENUE_VARIANTS = ["alice_wave", "alice_itch", "tiggy"];
const SPEED: Record<string, number> = { jogger: 38, granny: 12, trolley: 16, pups: 22, guarddog: 26, fight: 0, fairy: 20, alice_wave: 18, alice_itch: 20 };

const IMG = new Map<string, HTMLImageElement>();
function img(v: string): HTMLImageElement | null {
  let im = IMG.get(v);
  if (!im) { im = new Image(); im.src = "/assets/img/street/" + (v === "van" ? "van_green_t4" : v) + ".png"; IMG.set(v, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
export function preloadStreetCast(): void { for (const v of Object.keys(CAST_SHEETS)) img(v); }

let tint: HTMLCanvasElement | null = null;
/** draw one frame with its anchor (feet) at screen (sx, sy). green = "Gip!" face (0..1) */
function drawFrame(ctx: Ctx, v: string, frame: number, sx: number, sy: number, flip: boolean, green = 0): void {
  const sh: CastSheet | undefined = CAST_SHEETS[v]; const im = img(v); if (!sh || !im) return;
  const n = sh.frames || 8; const f = ((frame % n) + n) % n; const k = kOf(v);
  const dw = sh.fw * k, dh = sh.fh * k;
  const ox = flip ? (sh.fw - sh.ax) * k : sh.ax * k;
  const x0 = sx - ox, y0 = sy - sh.ay * k;
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  let src: CanvasImageSource = im; let sxp = f * sh.fw;
  if (green > 0) {
    tint = tint || document.createElement("canvas"); tint.width = sh.fw; tint.height = sh.fh;
    const tc = tint.getContext("2d"); if (tc) { tc.clearRect(0, 0, sh.fw, sh.fh); tc.drawImage(im, f * sh.fw, 0, sh.fw, sh.fh, 0, 0, sh.fw, sh.fh); tc.globalCompositeOperation = "source-atop"; tc.fillStyle = "rgba(96,196,48," + (0.6 * green).toFixed(2) + ")"; tc.fillRect(0, 0, sh.fw, sh.fh * 0.3); tc.globalCompositeOperation = "source-over"; src = tint; sxp = 0; }
  }
  if (flip) { ctx.translate(Math.round(x0 + dw), Math.round(y0)); ctx.scale(-1, 1); ctx.drawImage(src, sxp, 0, sh.fw, sh.fh, 0, 0, dw, dh); }
  else ctx.drawImage(src, sxp, 0, sh.fw, sh.fh, Math.round(x0), Math.round(y0), dw, dh);
  ctx.restore();
}
const frameAt = (v: string, dist: number): number => { const sh = CAST_SHEETS[v]; if (!sh || !sh.adv) return 0; return Math.floor(dist / kOf(v) / sh.adv) % 8; };
function shadow(ctx: Ctx, sx: number, sy: number, rx: number): void { ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(sx, sy, rx, rx * 0.28, 0, 0, Math.PI * 2); ctx.fill(); }
function speech(ctx: Ctx, s: string, x: number, y: number, fg: string, bg = "#ffffff"): void {
  ctx.save(); ctx.font = "bold 9px monospace"; const w = ctx.measureText(s).width + 8;
  const bx = Math.round(Math.min(W - w - 2, Math.max(2, x - w / 2))), by = Math.round(y - 14);
  ctx.fillStyle = "#000"; ctx.fillRect(bx - 1, by - 1, w + 2, 14); ctx.fillStyle = bg; ctx.fillRect(bx, by, w, 12);
  ctx.beginPath(); ctx.moveTo(x - 3, by + 12); ctx.lineTo(x + 3, by + 12); ctx.lineTo(x, by + 17); ctx.closePath(); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(s, bx + 4, by + 2); ctx.restore();
}

/* ---------------- shuffle bag ---------------- */
export class ShuffleBag {
  items: string[]; bag: string[] = []; last = ""; drawn: string[] = [];
  constructor(items: string[]) { this.items = items.slice(); }
  refill(): void {
    this.bag = this.items.slice();
    for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = this.bag[i]; this.bag[i] = this.bag[j]; this.bag[j] = t; }
    if (this.bag.length > 1 && this.bag[0] === this.last) { const t = this.bag[0]; this.bag[0] = this.bag[1]; this.bag[1] = t; }
  }
  /** next variant: never the one drawn last, never one in "busy" (already on screen) when any other is free */
  next(busy: Set<string>, allowed: (v: string) => boolean = () => true): string | null {
    for (let pass = 0; pass < 2; pass++) {
      if (this.bag.length === 0) this.refill();
      const i = this.bag.findIndex((v) => v !== this.last && !busy.has(v) && allowed(v));
      if (i >= 0) { const v = this.bag.splice(i, 1)[0]; this.last = v; this.drawn.push(v); return v; }
      this.bag = [];
    }
    return null;
  }
}

/* ---------------- state ---------------- */
interface Foot { x: number; y: number; t: number }
interface Walker {
  id: number; v: string; ave: boolean; x: number; y: number; dir: number; spd: number; dist: number; t: number; gip: number; gipCd: number;
  turdY?: number; stepped?: boolean; lastFoot?: number; side?: number; // fairy
  lads?: Array<{ v: string; x: number; y: number; dist: number; fl: boolean; tig: number }>; it?: number; lastTig?: number; // tiggy
  dog?: { x: number; y: number; dist: number }; // alice + Itch
}
interface Scene { kind: "driveway" | "chair"; yL: number; itch: { a: number; dist: number } }
interface St { cued: Set<number>; g: object; lap: number; bag: ShuffleBag; aveBag: ShuffleBag; ws: Walker[]; foot: Foot[]; scenes: Scene[]; last: number; nid: number; gips: number; ave: boolean; spawnLog: string[]; lastPy: number }
let cur: St | null = null;
let lapNo = 0;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
/* PAVEMENT LINE (Gavin t1980u: "the new sprites are not on our pavement .. 10-14 mm to the right").
   The left grey pavement is world x 0..30 (kerb at 30..34), so its centre is x 15; the old garden lane was x -70..-52.
   Owner dial "street.laneX" = lane offset from that centre (world units, + = right), default 0. */
const PAVEMENT_CX = 15;
const laneX = (): number => PAVEMENT_CX + ownerCfg("street.laneX", 0) + rnd(-7, 7);

function newLap(g: GameLike & object, hasGarage: (l: LotLike) => boolean): St {
  lapNo += 1;
  const ave = ownerCfgOn("avenue.on") && g.stage.id === Math.round(ownerCfg("avenue.level", 1));
  const st: St = { cued: new Set<number>(), g, lap: lapNo, bag: new ShuffleBag(STREET_VARIANTS), aveBag: new ShuffleBag(AVENUE_VARIANTS), ws: [], foot: [], scenes: [], last: -1, nid: 1, gips: 0, ave, spawnLog: [], lastPy: g.py };
  st.bag.refill(); st.aveBag.refill();
  if (ave) {
    const lots = g.lots.filter((l) => l.yL > 120);
    const gar = lots.filter(hasGarage), plain = lots.filter((l) => !hasGarage(l));
    const pickLater = (a: LotLike[]): LotLike | undefined => { const half = a.filter((l) => l.yL > g.length * 0.45); return half[Math.floor(Math.random() * half.length)]; };
    const d1 = gar[0], d2 = pickLater(gar);
    for (const d of [d1, d2]) if (d && !st.scenes.some((s) => s.yL === d.yL)) st.scenes.push({ kind: "driveway", yL: d.yL, itch: { a: Math.random() * 6, dist: 0 } });
    const c1 = plain.find((l) => !d1 || Math.abs(l.yL - d1.yL) > 150), c2 = pickLater(plain);
    for (const c of [c1, c2]) if (c && !st.scenes.some((s) => s.yL === c.yL)) st.scenes.push({ kind: "chair", yL: c.yL, itch: { a: 0, dist: 0 } });
  }
  return st;
}

function spawn(st: St, v: string, ave: boolean, y: number, dir: number): Walker {
  const w: Walker = { id: st.nid++, v, ave, x: laneX(), y, dir, spd: (SPEED[v] ?? 24) * rnd(0.85, 1.15), dist: rnd(0, 80), t: 0, gip: 0, gipCd: 0 };
  if (v === "fairy") { w.turdY = y + dir * rnd(35, 70); w.stepped = false; w.lastFoot = 0; w.side = 1; }
  if (v === "tiggy") {
    const names = ["lad_stick", "lad_curly", "lad_fireworks"];
    w.lads = names.map((n, i) => ({ v: n, x: PAVEMENT_CX + ownerCfg("street.laneX", 0) - 1 + (i - 1) * 8, y: y + (i - 1) * 18, dist: rnd(0, 40), fl: false, tig: 0 }));
    w.it = Math.floor(Math.random() * 3); w.spd = 9;
  }
  if (v === "alice_itch") { const lc = PAVEMENT_CX + ownerCfg("street.laneX", 0); w.x = Math.min(lc + 2, w.x); w.dog = { x: Math.min(lc + 11, w.x + 6), y: y + dir * 22, dist: 0 }; }
  st.ws.push(w); st.spawnLog.push(v);
  return w;
}

/* ---------------- per-frame update ---------------- */
function update(st: St, g: GameLike, cam: number, dt: number): void {
  const spdMul = ownerCfg("sprites.speed", 1);
  const regularOn = ownerCfgOn("street.on") && !(st.ave && ownerCfgOn("avenue.only"));
  const aveRoam = st.ave && (ownerCfgOn("avenue.alice") || ownerCfgOn("avenue.tiggy"));
  const gag = ownerCfgOn("street.fairyGip");
  // despawn far behind / far ahead
  st.ws = st.ws.filter((w) => w.y > cam - 140 && w.y < cam + 900);
  const target = Math.round(ownerCfg("street.density", 3) * ownerCfg("sprites.spawn", 1));
  const reg = st.ws.filter((w) => !w.ave).length, av = st.ws.filter((w) => w.ave).length;
  const onScreen = new Set(st.ws.map((w) => w.v));
  const sceneNear = (kind: string): boolean => st.scenes.some((s) => s.kind === kind && s.yL - cam > -260 && s.yL - cam < 760);
  const aliceOut = onScreen.has("alice_wave") || onScreen.has("alice_itch") || sceneNear("chair");
  // seed the first screenful at lap start, then keep topping up just above the top of the screen
  const seeding = st.spawnLog.length === 0;
  const spawnY = (): number => seeding ? cam + rnd(150, 560) : cam + rnd(620, 760);
  if (regularOn) for (let i = reg; i < target; i++) {
    const v = st.bag.next(onScreen); if (!v) break;
    onScreen.add(v); spawn(st, v, false, spawnY(), Math.random() < 0.65 ? -1 : 1);
    if (!seeding) break; // one new face at a time
  }
  if (aveRoam && av < 1) {
    const ok = (v: string): boolean => v === "tiggy" ? ownerCfgOn("avenue.tiggy") : ownerCfgOn("avenue.alice") && !aliceOut && !(v === "alice_itch" && sceneNear("driveway"));
    const v = st.aveBag.next(onScreen, ok); if (v) spawn(st, v, true, spawnY(), Math.random() < 0.5 ? -1 : 1);
  }
  // move
  for (const w of st.ws) {
    w.t += dt; w.gip = Math.max(0, w.gip - dt); w.gipCd = Math.max(0, w.gipCd - dt);
    if (w.v === "fight") { w.dist += dt * 6; continue; }
    if (w.v === "tiggy" && w.lads) { tiggy(w, dt * spdMul); continue; }
    const step = w.spd * spdMul * dt; w.y += w.dir * step; w.dist += step;
    if (w.dog) { const lc = PAVEMENT_CX + ownerCfg("street.laneX", 0); const ty = w.y + w.dir * 22 + Math.sin(w.t * 3) * 4, tx = Math.min(lc + 11, Math.max(lc - 11, w.x + 6 + Math.sin(w.t * 2.2) * 3)); const d = Math.hypot(tx - w.dog.x, ty - w.dog.y); w.dog.x = Math.min(lc + 11, Math.max(lc - 11, w.dog.x + (tx - w.dog.x) * Math.min(1, dt * 4))); w.dog.y += (ty - w.dog.y) * Math.min(1, dt * 4); w.dog.dist += Math.max(step, d * Math.min(1, dt * 4)); }
    if (w.v === "fairy" && gag && w.turdY !== undefined) {
      if (!w.stepped && (w.y - w.turdY) * w.dir >= 0) { w.stepped = true; w.lastFoot = w.dist; (window as unknown as { __pbFairyStepped?: number }).__pbFairyStepped = ((window as unknown as { __pbFairyStepped?: number }).__pbFairyStepped || 0) + 1; }
      if (w.stepped && w.dist - (w.lastFoot || 0) >= 7) { w.lastFoot = w.dist; w.side = -(w.side || 1); st.foot.push({ x: w.x + (w.side || 1) * 2.2, y: w.y, t: 0 }); if (st.foot.length > 60) st.foot.shift(); }
    }
  }
  for (const s of st.scenes) if (s.kind === "driveway") { s.itch.a += dt * 0.9 * spdMul; s.itch.dist += dt * 0.9 * spdMul * 13; }
  // fairy gag: fade footprints, green-faced "Gip!" from anyone who gets a whiff
  const fade = ownerCfg("street.footprintS", 25);
  for (const f of st.foot) f.t += dt;
  st.foot = st.foot.filter((f) => f.t < fade);
  if (gag && ownerCfg("vslot.fairy_gip.on", 1) >= 0.5) {
    const maxGip = ownerCfg("vslot.fairy_gip.max", 4);
    const fairies = st.ws.filter((w) => w.v === "fairy" && w.stepped);
    for (const w of st.ws) {
      if (w.v === "fairy" || w.gipCd > 0 || st.gips >= maxGip) continue;
      const pts: Array<[number, number]> = w.lads ? w.lads.map((l) => [l.x, l.y]) : [[w.x, w.y]];
      const whiff = pts.some(([x, y]) => fairies.some((f) => Math.hypot(f.x - x, f.y - y) < 30) || st.foot.some((f) => f.t < fade * 0.6 && Math.hypot(f.x - x, f.y - y) < 9));
      if (whiff) { w.gip = 1.6; w.gipCd = 9; st.gips += 1; }
    }
  }
}

function tiggy(w: Walker, dt: number): void {
  const L = w.lads; if (!L) return;
  w.y += w.dir * w.spd * dt; // the game drifts slowly along the gardens
  const it = L[w.it || 0];
  let tgt = -1, bd = 1e9;
  L.forEach((l, i) => { if (i !== w.it) { const d = Math.hypot(l.x - it.x, l.y - it.y); if (d < bd) { bd = d; tgt = i; } } });
  L.forEach((l, i) => {
    l.tig = Math.max(0, l.tig - dt);
    let vx = 0, vy = 0;
    if (i === w.it) { const t = L[tgt]; const d = Math.max(1, Math.hypot(t.x - l.x, t.y - l.y)); vx = (t.x - l.x) / d; vy = (t.y - l.y) / d; }
    else { const d = Math.max(1, Math.hypot(l.x - it.x, l.y - it.y)); vx = (l.x - it.x) / d + Math.sin(w.t * 2 + i) * 0.6; vy = (l.y - it.y) / d + Math.cos(w.t * 1.7 + i) * 0.4; const m = Math.max(0.01, Math.hypot(vx, vy)); vx /= m; vy /= m; }
    const frozen = i === w.it && l.tig > 0; // the new "it" counts to three before chasing
    const sp = frozen ? 0 : (i === w.it ? 44 : 40) * dt;
    const lc = PAVEMENT_CX + ownerCfg("street.laneX", 0); l.x = Math.min(lc + 11, Math.max(lc - 13, l.x + vx * sp)); l.y = Math.min(w.y + 55, Math.max(w.y - 55, l.y + vy * sp));
    l.dist += sp; const sdx = vx + vy * DX; if (Math.abs(sdx) > 0.15) l.fl = sdx < 0;
  });
  if (tgt >= 0 && bd < 7 && w.t - (w.lastTig ?? -9) > 3.5) { L[tgt].tig = 1.2; w.it = tgt; w.lastTig = w.t; const ww = window as unknown as { __pbTigs?: number }; ww.__pbTigs = (ww.__pbTigs || 0) + 1; }
}

/* ---------------- draw ---------------- */
function vanDraw(ctx: Ctx, cam: number, yL: number): void {
  const p = P(-26, yL + 106, 0, cam); shadow(ctx, p[0], p[1] - 4, 30);
  drawFrame(ctx, "van", 0, p[0], p[1], true);
}

/* SOLID GREEN T4 VAN (Gavin t1958u): riding into the parked Avenue van is a normal crash, like a parked car.
   Van centre (-26, yL + 106); hit box about +-15 in x and +-26 in y around the drawn van body. */
export const VAN_POS = { x: -26, dy: 106, hx: 15, hy: 26 };
const vanLots = (g: object): number[] => (cur && cur.g === g && cur.ave && ownerCfgOn("avenue.on") && ownerCfgOn("avenue.driveway")) ? cur.scenes.filter((s) => s.kind === "driveway").map((s) => s.yL) : [];
/** true when the rider overlaps a parked Avenue van (the engine then calls crash()). */
export function streetVanHit(g: { px: number; py: number }): boolean {
  return vanLots(g).some((yL) => Math.abs(g.px - VAN_POS.x) < VAN_POS.hx && Math.abs(g.py - (yL + VAN_POS.dy)) < VAN_POS.hy);
}
/** clean drive: the silver bins (cans) standing on an Avenue van driveway are hidden and made harmless for this lap. */
function clearDrives(g: GameLike): void {
  const ys = vanLots(g); if (!ys.length) return;
  for (const cn of g.cans || []) {
    if (cn.scHide) { cn.taken = true; continue; }
    if (ys.some((yL) => cn.y > yL + 40 && cn.y < yL + 150 && cn.x > -55 && cn.x < 0)) { cn.scHide = true; cn.taken = true; }
  }
}

/** THE ONE ENGINE HOOK: called from render() once per frame with the depth-sorted add(). Mk 1 only. */
export function streetCastAdd(ctx: Ctx, g: GameLike & object, cam: number, t: number, paused: boolean, add: Add, hasGarage: (l: LotLike) => boolean): void {
  if (!ownerCfgOn("street.on") && !ownerCfgOn("avenue.on")) return;
  if (!cur || cur.g !== g || g.py < cur.lastPy - 200) cur = newLap(g, hasGarage);
  clearDrives(g);
  const st = cur; st.lastPy = g.py;
  // ITCH VOCAL cue (Gavin t1983u): passing Itch beside Gav's van or beside Garden-chair Alice asks for Gav's "Itch!"
  if (st.ave && g.itchQ) for (const s of st.scenes) { const cy = s.kind === "driveway" ? s.yL + 66 : s.yL + 70; if (!st.cued.has(cy) && g.py > cy - 120 && g.py < cy + 30) { st.cued.add(cy); g.itchQ.push(cy); } }
  const dt = st.last < 0 ? 0 : Math.min(0.1, Math.max(0, t - st.last)); st.last = t;
  if (!paused) update(st, g, cam, dt);
  (window as unknown as { __pbStreet?: unknown }).__pbStreet = { lap: st.lap, avenue: st.ave, walkers: st.ws.map((w) => ({ v: w.v, x: Math.round(w.x * 10) / 10, y: Math.round(w.y), gip: w.gip > 0, stepped: !!w.stepped, lads: w.lads ? w.lads.map((l) => ({ v: l.v, x: Math.round(l.x * 10) / 10, y: Math.round(l.y) })) : undefined, dog: w.dog ? { x: Math.round(w.dog.x * 10) / 10, y: Math.round(w.dog.y) } : undefined })), scenes: st.scenes.map((s) => ({ kind: s.kind, yL: s.yL })), spawnLog: st.spawnLog.slice(), footprints: st.foot.length, gips: st.gips, spawn: (v: string, dy: number, dir = -1) => spawn(st, v, AVENUE_VARIANTS.includes(v), cam + dy, dir) };
  const vis = (y: number): boolean => y - cam > -120 && y - cam < 720;
  // footprints + the turd itself (flat on the ground: drawn first)
  const fade = ownerCfg("street.footprintS", 25);
  if (st.foot.length) add(-200, cam + 2000, () => { for (const f of st.foot) { if (!vis(f.y)) continue; const p = P(f.x, f.y, 0, cam); ctx.fillStyle = "rgba(92,58,22," + (0.85 * (1 - f.t / fade)).toFixed(2) + ")"; ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.8, 1.1, -0.6, 0, Math.PI * 2); ctx.fill(); if (f.t < 3 && Math.floor(f.t * 3) % 2 === 0) { ctx.strokeStyle = "rgba(120,170,40,0.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p[0], p[1] - 3); ctx.quadraticCurveTo(p[0] + 2, p[1] - 6, p[0], p[1] - 9); ctx.stroke(); } } });
  for (const w of st.ws) if (w.v === "fairy" && w.turdY !== undefined && !w.stepped && vis(w.turdY)) { const ty = w.turdY, tx = w.x; add(tx, ty + 0.5, () => { const p = P(tx, ty, 0, cam); ctx.fillStyle = "#5a3a16"; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 1, 3.2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#7a5020"; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 2.6, 2, 1.2, 0, 0, Math.PI * 2); ctx.fill(); }); }
  // Avenue fixed scenes
  for (const s of st.scenes) {
    if (!vis(s.yL + 100)) continue;
    if (s.kind === "driveway" && ownerCfgOn("avenue.driveway")) {
      add(-26, s.yL + 106, () => vanDraw(ctx, cam, s.yL));
      const gy = s.yL + 74, gx = -60; // Gav stands at the near end of the driveway, van behind him; Itch trots rings round him
      const ix = gx + 4 + Math.cos(s.itch.a) * 10, iy = gy - 8 + Math.sin(s.itch.a) * 12;
      const itchFlip = (-Math.sin(s.itch.a) * 12 + Math.cos(s.itch.a) * 14 * DX) < 0;
      add(gx, gy, () => { const p = P(gx, gy, 0, cam); shadow(ctx, p[0], p[1], 9); drawFrame(ctx, "gav", Math.floor(t * 1.2) % 2 === 0 ? 0 : 4, p[0], p[1] - Math.abs(Math.sin(t * 2)) * 0.6, ix + iy * DX < gx + gy * DX); });
      add(ix, iy, () => { const p = P(ix, iy, 0, cam); shadow(ctx, p[0], p[1], 7); drawFrame(ctx, "itch", frameAt("itch", s.itch.dist), p[0], p[1], itchFlip); });
    }
    if (s.kind === "chair" && ownerCfgOn("avenue.alice")) {
      const cx = -66, cy = s.yL + 66;
      add(cx, cy, () => { const p = P(cx, cy, 0, cam); shadow(ctx, p[0], p[1], 10); drawFrame(ctx, "alice_chair", Math.floor(t * 2) % 8, p[0], p[1], false); });
      // ITCH BESIDE ALICE (Gavin t1983u): cleaned Itch sits by Garden-chair Alice, tail-wag idle (frames 0/1), looking at her
      const ix = cx + 17, iy = cy + 4;
      add(ix, iy, () => { const p = P(ix, iy, 0, cam); shadow(ctx, p[0], p[1], 7); drawFrame(ctx, "itch", Math.floor(t * 1.6) % 2, p[0], p[1], true); });
    }
  }
  // walkers
  for (const w of st.ws) {
    if (w.lads) {
      for (const l of w.lads) { if (!vis(l.y)) continue; const L = l; add(L.x, L.y, () => { const p = P(L.x, L.y, 0, cam); shadow(ctx, p[0], p[1], 5); drawFrame(ctx, L.v, frameAt(L.v, L.dist), p[0], p[1] - Math.abs(Math.sin(L.dist * 0.25)) * 1.2, L.fl, w.gip > 0 ? 1 : 0); if (L.tig > 0) speech(ctx, "TIG!", p[0], p[1] - 44, "#c01818", "#ffe94a"); else if (w.gip > 0 && L === w.lads![0]) speech(ctx, "Gip!", p[0], p[1] - 44, "#2a7a10"); }); }
      continue;
    }
    if (!vis(w.y)) continue;
    const W0 = w;
    add(w.x, w.y, () => {
      const p = P(W0.x, W0.y, 0, cam); const v = W0.v === "alice_itch" ? "alice_wave" : W0.v;
      const flip = W0.dir < 0;
      shadow(ctx, p[0], p[1], v === "fight" || v === "dogwalker" || v === "trolley" ? 16 : 8);
      const fr = v === "fight" ? Math.floor(W0.dist) % 8 : frameAt(v, W0.dist);
      drawFrame(ctx, v, fr, p[0], p[1], v === "fight" ? false : flip, W0.gip > 0 ? Math.min(1, W0.gip * 2) : 0);
      const top = p[1] - (CAST_SHEETS[v]?.ay || 100) * kOf(v);
      if (W0.gip > 0) speech(ctx, "Gip!", p[0], top + 2, "#2a7a10");
      if (W0.v === "fairy" && W0.stepped && W0.t % 6 < 1.6) speech(ctx, "Ewww!", p[0], top + 2, "#7a4a10");
    });
    if (w.dog) {
      const D = w.dog;
      add(D.x, D.y, () => {
        const p = P(D.x, D.y, 0, cam); const fl = W0.dir < 0; shadow(ctx, p[0], p[1], 7);
        drawFrame(ctx, "itch", frameAt("itch", D.dist), p[0], p[1], fl);
        // Itch runs with her own lead in her mouth (tan lead + loop handle trailing behind her)
        const sh = CAST_SHEETS.itch, k = kOf("itch");
        const mx = p[0] + (fl ? -1 : 1) * (sh.fw * 0.43) * k, my = p[1] - sh.ay * k + sh.fh * 0.36 * k;
        const back = fl ? 1 : -1; const sw = Math.sin(W0.t * 9) * 2;
        ctx.save(); ctx.strokeStyle = "#b5772c"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(mx, my);
        ctx.quadraticCurveTo(mx + back * 6, my + 10 + sw, mx + back * 12, my + 6 + sw); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(mx + back * 14, my + 6 + sw, 2.6, 1.8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      });
    }
  }
}
void H;
