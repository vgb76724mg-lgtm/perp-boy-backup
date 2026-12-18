import { drawBikeRig, rigFromGame, resetBikeRig, newRigState, throwTwist, throwAngle, throwReach, elbow2, noteWheels } from "./bike_rig";
import type { RigPose } from "./bike_rig";
import {
  W, H, AX, AY, DX, DY, AHEAD, LOT, HX0, HX1, HY0, HY1,
  MAIL_X, MAIL_Y, MAT_X0, MAT_X1, MAT_Y0, MAT_Y1,
  PX_MIN, PX_MAX, ROAD_X0, GRAV, HAUNT_WIN_Y, RIDE_KEYS,
} from "./types";
import type {
  Phase, HouseKind, CarKind, SoundName, HoldKey, Pt, StagePalette, CarSpawn, Spot2,
  OldManSpawn, StageConfig, RideKey, HzKind, HzSpawn, MailShift,
} from "./types";
import type { Pup } from "../npcs/pavementPup";
import { spawnPups, updatePups, drawPup, paperHitsPup } from "../npcs/pavementPup";
import { swapSprite } from "../spriteSwap"; // PREVIEW sprite swap registry (drop-in replacements)
import { KAREN_ROTATE, paperHitsKaren } from "../npcs/karen";
import { rollBritish } from "../npcs/parade";
import { drawWheelie, drawCone, drawWorks } from "../npcs/parade";
import { tinfoilCue } from "../npcs/tinfoil";
import { STAGES } from "../levels";
import { PARIS_FASCIST0, PARIS_TF_TOLD, PARIS_TF_WAKE, GAV_VO } from "../audio/catalog";
import { DIFF, applyDifficulty, thinHz } from "./settings";
import type { DiffTune } from "./settings";
/* Owner dial (Gavin 14 Dec 22:23): Old Bo (old fellas) appearances kept per Mk 1 level. null = all (L1-L3 hook, L5 final full). Middle L4 thinned (already 1). Never 0. */
export const BO_PRESENCE_MK1: Record<number, number | null> = { 1: null, 2: null, 3: null, 4: 2, 5: null };
function boThinOldMen<T>(id: number, list: T[]): T[] {
  const keep = BO_PRESENCE_MK1[id];
  if (keep === null || keep === undefined || list.length <= keep) return list;
  const n = Math.max(1, keep), out: T[] = [];
  for (let k = 0; k < n; k++) out.push(list[Math.round(k * (list.length - 1) / Math.max(1, n - 1))]);
  return out.filter((x, i) => out.indexOf(x) === i);
}

export { STAGES, RIDE_KEYS, W, H, AHEAD, AX, AY, DX, DY };
export type { Phase, SoundName, HoldKey, StageConfig, RideKey, Pt };


/* =====================================================================
   PERP BOY — unified 5-level private test build (Levels 1-5). 1985 arcade-style paper route. Isometric 3/4 street:
   x = lateral (screen-horizontal, houses left, road right)
   y = distance along the street (screen diagonal up-right)
   FINAL MINT fren-test candidate: Speed 9 (0.90x), L2 market + L4 high-street makeovers, Antifa NPCs, 1-in-5 FASCIST! Karens,
   White Rabbit (Option A) waits past the Level 5 finish line by the locked LEVEL 6 gate (scenery only; Level 6+ stays paywalled).
   ===================================================================== */


export interface HouseStyle {
  wall: string; side: string; roof: string; roofBack: string; shingle: string; pane: string; glint: string;
  frame: string; door: string; wallH: number; twoStory: boolean; garage: boolean;
}
export const HOUSE_STYLES: Record<HouseKind, HouseStyle> = {
  orange: { wall: "#f4a21c", side: "#c97c10", roof: "#8c4a3c", roofBack: "#6a3428", shingle: "#5a2a20", pane: "#ffd870", glint: "#fff4c0", frame: "#ffffff", door: "#c4141c", wallH: 46, twoStory: false, garage: false },
  blue: { wall: "#7c88ec", side: "#5c66c8", roof: "#9c5040", roofBack: "#743828", shingle: "#5e2a1e", pane: "#ff9a24", glint: "#c85a0c", frame: "#ffffff", door: "#c4141c", wallH: 72, twoStory: true, garage: false },
  yellow: { wall: "#f2d63a", side: "#c8ac1c", roof: "#7a4030", roofBack: "#5a2c20", shingle: "#4a2016", pane: "#ffe9a0", glint: "#ffffff", frame: "#ffffff", door: "#2a6ad0", wallH: 46, twoStory: false, garage: false },
  haunted: { wall: "#55555c", side: "#3c3c42", roof: "#34343a", roofBack: "#222226", shingle: "#121216", pane: "#5a0a0e", glint: "#a01820", frame: "#e02424", door: "#c4141c", wallH: 64, twoStory: true, garage: false },
};

/* ================= Game model ================= */
export interface Input { left: boolean; right: boolean; up: boolean; down: boolean; throwReq: boolean; axis: number; steerMul: number; }
export interface Lot { mx: number; my: number; yL: number; kind: HouseKind; sub: boolean; num: number; matHit: boolean; mailHit: boolean; delivered: boolean; broken: boolean[]; }
export interface Car { kind: CarKind; x: number; y: number; vy: number; active: boolean; honked: boolean; }
export interface Mower { x: number; y: number; dir: number; }
export interface OldMan { crazy: boolean; grump: boolean; kind: number; x: number; y: number; dir: number; spd: number; anim: number; entered: boolean; stun: number; chaseT: number; hits: number; homeX: number; seen: boolean; chasing: boolean; chaser?: boolean; script: number; }
export interface Dog { homeX: number; homeY: number; x: number; y: number; h: number; state: "sit" | "chase" | "back" | "done"; barkT: number; chaseT: number; anim: number; }
export interface Spot { x: number; y: number; taken: boolean; }
export interface Hz { kind: HzKind; x: number; y: number; x0: number; y0: number; hx: number; hy: number; t: number; on: boolean; hit: boolean; cd: number; dir: number; alt: boolean; n: number; pride: boolean; scored: boolean; wobble: number; }
export interface Paper { x: number; y: number; h: number; vx: number; vy: number; vh: number; rot: number; ground: boolean; life: number; done: boolean; onion?: boolean; }
export interface Particle { x: number; y: number; h: number; vx: number; vy: number; vh: number; life: number; color: string; size: number; }
export interface Popup { x: number; y: number; h: number; text: string; color: string; life: number; size?: number; }
export interface Game {
  stage: StageConfig; px: number; py: number; speed: number; lean: number; papers: number; score: number; breakage: number;
  lives: number; deliveries: number; subs: number; invuln: number; throwCd: number; throwAnim: number; pedal: number;
  crashT: number; shake: number; time: number; length: number; bonus: number; newHigh: boolean; chinaEgg: ChinaEgg | null;
  lots: Lot[]; cars: Car[]; mowers: Mower[]; oldMen: OldMan[]; manSeen: number; voiceQ: number[]; shoutQ: number[]; foilQ: Array<"told" | "wake">; fellaQ: number[]; boFired: number[]; dogs: Dog[]; grates: Spot[]; bricks: Spot[]; turds: Spot[]; barriers: Spot[]; bundles: Spot[]; cans: Spot[]; hz: Hz[]; pups: Pup[];
  flying: Paper[]; parts: Particle[]; pops: Popup[]; onions: number;
}
export interface Sprites { head: HTMLCanvasElement; headFront: HTMLCanvasElement; dogSit: HTMLCanvasElement; dogA: HTMLCanvasElement; dogB: HTMLCanvasElement; men: HTMLCanvasElement[][]; }
export interface Drawable { k: number; f: () => void; }

/* Settings-aware run: difficulty-tuned copy of the stage (speed, lives, hazards, chasers) */
export function newRun(st: StageConfig): Game {
  const g = newGame(applyDifficulty(st, DIFF), DIFF.keep);
  if (DIFF.chaseMul !== 1) for (const o of g.oldMen) o.spd *= DIFF.chaseMul;
  return g;
}
/** Change difficulty MID-RUN: swaps the live tune in place (rider speed, lives, chaser/dog speed; invuln + throw-assist read DIFF live), so a Settings tap takes effect immediately.
    Hazard / car layout was thinned when the level started, so full density still needs a restart (the Settings menu offers APPLY & RESTART). */
export function retuneRun(g: Game, base: StageConfig, from: DiffTune, to: DiffTune): void {
  g.stage = { ...g.stage, baseSpeed: base.baseSpeed * to.speedMul, minSpeed: base.minSpeed * to.speedMul, maxSpeed: base.maxSpeed * to.speedMul, dogSpeed: base.dogSpeed * to.chaseMul };
  g.speed *= to.speedMul / from.speedMul;
  g.lives = Math.max(1, Math.min(to.lives, g.lives + (to.lives - from.lives)));
  const cm = to.chaseMul / from.chaseMul;
  if (cm !== 1) for (const o of g.oldMen) o.spd *= cm;
}
export function newGame(st: StageConfig, keepExtras: number = 1): Game {
  const lots: Lot[] = st.lots.map((kind: HouseKind, i: number): Lot => ({
    mx: MAIL_X + st.mailShift.filter((m: MailShift) => m.lot === i).reduce((v: number, m: MailShift) => v + m.dx, 0),
    my: MAIL_Y + st.mailShift.filter((m: MailShift) => m.lot === i).reduce((v: number, m: MailShift) => v + m.dy, 0),
    yL: st.firstLot + i * LOT, kind, sub: kind !== "haunted", num: st.startNumber - i,
    matHit: false, mailHit: false, delivered: false, broken: [false, false, false, false, false, false],
  }));
  const cans: Spot[] = [];
  for (const l of lots) {
    if (l.sub) { for (const cx of st.canX) cans.push({ x: cx, y: l.yL + st.canDY, taken: false }); }
  }
  return {
    stage: st, px: 14, py: 0, speed: st.baseSpeed, lean: 0, papers: st.startPapers, score: 0, breakage: 0,
    lives: st.lives, deliveries: 0, subs: lots.filter((l: Lot) => l.sub).length, invuln: 0, throwCd: 0, throwAnim: 0,
    pedal: 0, crashT: 0, shake: 0, time: 0, length: st.firstLot + st.lots.length * LOT + 60, bonus: 0, newHigh: false,
    chinaEgg: st.id === 5 ? rollChinaEgg() : null,
    lots,
    cars: st.cars.map((c: CarSpawn): Car => ({ kind: c.kind, x: c.oncoming ? 60 : 104, y: c.y, vy: c.oncoming ? -st.carSpeedOncoming : st.carSpeedSame, active: false, honked: false })),
    mowers: st.mowerLots.map((i: number, j: number): Mower => ({ x: -40, y: lots[i].yL + 54 + ((st.mowerNudge && st.mowerNudge[j]) || 0), dir: 1 })),
    oldMen: (st.paris ? st.oldMen : boThinOldMen(st.id, st.oldMen)).map((o: OldManSpawn, i: number): OldMan => ({ crazy: !!o.crazy, grump: !!o.grump, kind: o.kind, x: i % 2 === 0 ? 7 : 23, y: o.y, dir: i % 2 === 0 ? 1 : -1, spd: MAN_SPEED[o.kind] * (o.crazy ? CRAZY_MUL : 1), anim: i * 0.37, entered: false, stun: 0, chaseT: 0, hits: 0, homeX: i % 2 === 0 ? 7 : 23, seen: false, chasing: false, chaser: (st.oldMen.some((q: OldManSpawn) => q.crazy) ? !!o.crazy : i === st.oldMen.length - 1), script: st.id === 5 ? i : -1 })),
    manSeen: 0, voiceQ: [], shoutQ: [], foilQ: [], fellaQ: [], boFired: [],
    dogs: st.dogLots.map((i: number): Dog => ({ homeX: -118, homeY: lots[i].yL + 42, x: -118, y: lots[i].yL + 42, h: 5, state: "sit", barkT: 0, chaseT: 0, anim: 0 })),
    grates: st.grates.map((y: number): Spot => ({ x: 41, y, taken: false })),
    bricks: st.bricks.map((b: Spot2): Spot => ({ x: b.x, y: b.y, taken: false })),
    turds: st.turds.map((b: Spot2): Spot => ({ x: b.x, y: b.y, taken: false })),
    barriers: st.barriers.map((b: Spot2): Spot => ({ x: b.x, y: b.y, taken: false })),
    bundles: st.bundles.map((y: number): Spot => ({ x: 14, y, taken: false }))
      .concat(st.curbBundles.map((b: Spot2): Spot => ({ x: b.x, y: b.y, taken: false }))),
    cans, flying: [], parts: [], pops: [], onions: 0, pups: spawnPups(st.id),
    hz: withVestCops([...st.hazards, ...thinHz(rollBritish(st), keepExtras)].map((h: HzSpawn): Hz => ({ kind: h.kind, x: h.x, y: h.y, x0: h.x, y0: h.y, hx: HZ_BOX[h.kind][0], hy: HZ_BOX[h.kind][1], t: 0, on: false, hit: false, cd: 0, dir: 1, alt: h.kind === "karen" && Math.random() < karenVocal(st.id).chance, n: h.kind === "wheelie" ? Math.floor(Math.random() * 3) : 0, pride: h.kind === "karen" && KAREN_PRIDE.has(st.id + ":" + h.y), scored: false, wobble: 0 }))),
  };
}

/** every Yellow Vest on the street always has a gendarme on his case (survives difficulty thinning), so the hassle satire always lands */
function withVestCops(list: Hz[]): Hz[] {
  for (const v of list.slice()) {
    if (v.kind !== "plasterer") continue;
    if (list.some((c: Hz): boolean => c.kind === "cop" && Math.abs(c.x - v.x) < 40 && Math.abs(c.y - v.y) < 70)) continue;
    const x = v.x - 16, y = v.y + 6;
    list.push({ kind: "cop", x, y, x0: x, y0: y, hx: HZ_BOX.cop[0], hy: HZ_BOX.cop[1], t: 0, on: false, hit: false, cd: 0, dir: 1, alt: false, n: 0, pride: false, scored: false, wobble: 0 });
  }
  return list;
}
export function clamp(v: number, a: number, b: number): number { return Math.max(a, Math.min(b, v)); }
export function fmt(n: number): string { return Math.max(0, Math.floor(n)).toLocaleString("en-US"); }
export function hash(a: number, b: number): number {
  let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
export function pop(g: Game, x: number, y: number, text: string, color: string, h: number = 26, size?: number): void {
  g.pops.push({ x, y, h, text, color, life: 1.2, size });
}
export function burst(g: Game, x: number, y: number, h: number, n: number, colors: string[], spd: number): void {
  for (let i = 0; i < n; i++) {
    g.parts.push({
      x, y, h, vx: (Math.random() - 0.5) * spd * 2, vy: (Math.random() - 0.5) * spd * 2,
      vh: 30 + Math.random() * spd * 1.4, life: 0.5 + Math.random() * 0.6, color: colors[i % colors.length], size: Math.random() < 0.5 ? 2 : 3,
    });
  }
}
export function updateFx(g: Game, dt: number): void {
  for (const q of g.parts) {
    q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.vh * dt; q.vh -= 260 * dt;
    if (q.h < 0) { q.h = 0; q.vh *= -0.3; q.vx *= 0.6; q.vy *= 0.6; }
    q.life -= dt;
  }
  g.parts = g.parts.filter((q: Particle) => q.life > 0);
  for (const p of g.pops) { p.h += 24 * dt; p.life -= dt; }
  g.pops = g.pops.filter((p: Popup) => p.life > 0);
  if (g.shake > 0) g.shake -= dt;
}
export function moveToward(o: { x: number; y: number }, tx: number, ty: number, step: number): void {
  const dx = tx - o.x;
  const dy = ty - o.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= step || d === 0) { o.x = tx; o.y = ty; return; }
  o.x += (dx / d) * step; o.y += (dy / d) * step;
}
export function deliver(g: Game, l: Lot): void { if (!l.delivered) { l.delivered = true; g.deliveries += 1; } }

export function crash(g: Game, sfx: (n: SoundName) => void): void {
  if (g.invuln > 0 || g.crashT > 0) return;
  g.lives -= 1; g.crashT = 0.9; g.invuln = DIFF.invuln; g.shake = 0.35; g.speed = 0;
  burst(g, g.px, g.py, 20, 18, ["#ffd23f", "#ffffff", "#ff4d4d"], 70);
  pop(g, g.px, g.py, "CRASH!", "#ff4d4d", 40);
  sfx("crash");
}

export function thud(g: Game, p: Paper, sfx: (n: SoundName) => void): void {
  burst(g, p.x, p.y, Math.max(4, p.h), 5, ["#ffffff", "#d0d0d0"], 30);
  sfx("thud");
  p.done = true;
}

export function paperCheck(g: Game, p: Paper, sfx: (n: SoundName) => void): void {
  if (PARIS) {
    for (const h of g.hz) {
      if (h.kind === "drum" && !h.scored && Math.abs(p.x - h.x) < 11 * DIFF.throwAssist * ASSIST && Math.abs(p.y - h.y) < 11 * DIFF.throwAssist * ASSIST && p.h < 34) {
        h.scored = true; g.score += 150; deliver(g, g.lots[0]);
        pop(g, h.x, h.y, "+150 KIOSQUE!", "#7dff6a", 40); monAmiDel(g);
        burst(g, h.x, h.y, 24, 12, ["#ffffff", "#7dff6a", "#ffd23f"], 50);
        sfx("ding"); p.done = true; return;
      }
      if ((FR_TALK[h.kind] || h.kind === "antifaSign" || h.kind === "antifaMega") && h.kind !== "antifaWall" && (STUN.get(h) || 0) <= g.time && !p.ground && Math.abs(p.x - h.x) < 10 && Math.abs(p.y - h.y) < 11 && p.h < 40) {
        if (h.kind === "plasterer") { // Yellow Vests are on the friendly side: no points
          pop(g, h.x, h.y, "NO POINTS!", "#e8ff2a", 44); burst(g, h.x, h.y, 8, 8, ["#ffffff", "#e8ff2a"], 35); sfx("thud"); p.done = true; return;
        }
        const left = LEFTIE_HZ.has(h.kind); // leftie / establishment: pays like a La Poste mailbox
        STUN.set(h, g.time + 2.2); g.score += left ? 250 : 150;
        pop(g, h.x, h.y, p.onion ? (left ? "ONION BONK! +250" : "ONION BONK! TEARS! +150") : (left ? "+250" : "BONK! +150"), left ? "#ffd23f" : p.onion ? "#ffd27a" : "#7dff6a", 40);
        burst(g, h.x, h.y, 26, p.onion ? 16 : 12, p.onion ? ["#bff4ff", "#7fd0ff", "#e0a040", "#f4dca0"] : ["#ffffff", "#7dff6a", "#ffd23f"], 50);
        sfx("bonk"); p.done = true; return;
      }
    }
  }
  // Black-Umbrella Wall: a paper knocks the umbrella away for +150 and the wall breaks up
  for (const h of g.hz) {
    if (h.kind === "antifaWall" && !h.hit && Math.abs(p.x - h.x) < 18 && Math.abs(p.y - h.y) < 12 && p.h < 50) {
      h.hit = true; h.cd = 1.4; g.score += PARIS ? 250 : 150;
      pop(g, h.x, h.y, PARIS ? "+250 RABBLE SCATTER!" : "+150 BROLLY!", PARIS ? "#ffd23f" : "#7dff6a", 46);
      if (PARIS) perpSay(g, "WHAT THE FLUFF?!", 17);
      burst(g, h.x, h.y, 34, 14, ["#ffffff", "#7dff6a", "#3e3e52", "#e8202a"], 55);
      sfx("bonk"); p.done = true; return;
    }
  }
  for (const h of g.hz) {
    if ((h.kind === "wheelie" || h.kind === "cone") && h.wobble <= 0 && !p.ground && p.h > 0 && p.h < 46 && Math.abs(p.x - h.x) < 12 && Math.abs(p.y - h.y) < 12) {
      h.wobble = 0.7;
      pop(g, h.x, h.y, "CLATTER!", "#ffd23f", 36);
      sfx("thud");
      p.done = true;
      return;
    }
  }
  if (paperHitsPup(g, p)) { sfx("ding"); p.done = true; return; }
  if (paperHitsKaren(g, p)) { sfx("bonk"); p.done = true; return; }
  // old men: every clean newspaper hit pays +250, like a mailbox
  for (const o of g.oldMen) {
    if (Math.abs(p.x - o.x) < 11 && Math.abs(p.y - o.y) < 12 && p.h < 40) {
      o.hits += 1;
      o.stun = MAN_STUN;
      o.dir = p.vx < 0 ? -1 : 1;
      o.chaseT = 0;
      if (PARIS && o.kind % 4 === 1) { // Madame Le Biro = opposition: knocked back, but NO points
        pop(g, o.x, o.y, "NO POINTS!", "#ffffff", 36); burst(g, o.x, o.y, 8, 10, ["#ffffff", "#ff3b5c"], 40); sfx("thud"); p.done = true; return;
      }
      g.score += 250;
      pop(g, o.x, o.y, PARIS && p.onion ? "ONION BONK! +250" : "+250", PARIS && (o.kind % 4 === 0 || o.kind % 4 === 3) ? "#ffd23f" : "#7dff6a", 36);
      if (PARIS && p.onion) burst(g, o.x, o.y, 22, 14, ["#bff4ff", "#7fd0ff", "#e0a040", "#f4dca0"], 45);
      if (PARIS && !(o.kind % 4 === 0 && mackerelMerde(g, o))) trotterSay(g, o.kind % 4 === 0 ? "BONNET DE DOUCHE!" : "MANGE TOUT!"); // scoring throw on a street local
      burst(g, o.x, o.y, Math.max(6, p.h), 12, ["#ffffff", "#7dff6a", "#ffd23f", "#ff8ad8"], 50);
      sfx("bonk");
      p.done = true;
      return;
    }
  }
  for (const lot of g.lots) {
    const ry = p.y - lot.yL;
    if (ry < -40 || ry > LOT) continue;
    if (!p.ground) {
      if (lot.sub && !lot.mailHit && Math.abs(p.x - lot.mx) < 12 * DIFF.throwAssist * ASSIST && Math.abs(ry - lot.my) < 14 * DIFF.throwAssist * ASSIST && p.h < 38) {
        lot.mailHit = true; g.score += 250; deliver(g, lot);
        pop(g, lot.mx, lot.yL + lot.my, "+250", "#7dff6a", 34);
        burst(g, lot.mx, lot.yL + lot.my, 20, 12, ["#ffffff", "#7dff6a", "#ffd23f"], 50);
        sfx("ding"); p.done = true; return;
      }
      if (p.x <= HX1 && ry >= HY0 && ry <= HY1) {
        if (lot.kind === "haunted") {
          for (let col = 0; col < HAUNT_WIN_Y.length; col++) {
            if (Math.abs(ry - HAUNT_WIN_Y[col]) < 13) {
              const first = p.h > 32 ? 1 : 0;
              const order: number[] = [first, 1 - first];
              for (const row of order) {
                const idx = col * 2 + row;
                if (!lot.broken[idx]) {
                  lot.broken[idx] = true; g.breakage += 100;
                  pop(g, HX1 + 4, lot.yL + HAUNT_WIN_Y[col], "SMASH! +100", "#ff7070", row === 0 ? 30 : 58);
                  burst(g, HX1 + 3, lot.yL + HAUNT_WIN_Y[col], row === 0 ? 18 : 46, 18, ["#bff4ff", "#ffffff", "#6ad8ff"], 45);
                  sfx("smash"); p.done = true; return;
                }
              }
            }
          }
        }
        thud(g, p, sfx); return;
      }
      if (HOUSE_STYLES[lot.kind].garage && p.x <= -50 && p.x > HX1 && ry >= 80 && ry <= 128) { thud(g, p, sfx); return; }
      if (lot.kind === "haunted" && p.x <= HX0 + 33 && ry >= 42 && ry < HY0) { thud(g, p, sfx); return; }
    }
    if (lot.sub && !lot.matHit && p.h < 14 && p.x >= MAT_X0 - 8 * DIFF.throwAssist * ASSIST && p.x <= MAT_X1 + 8 * DIFF.throwAssist * ASSIST && ry >= MAT_Y0 - 11 * DIFF.throwAssist * ASSIST && ry <= MAT_Y1 + 11 * DIFF.throwAssist * ASSIST) {
      lot.matHit = true; g.score += 100; deliver(g, lot);
      pop(g, (MAT_X0 + MAT_X1) / 2, lot.yL + 22, "+100", "#ffd23f", 18);
      pop(g, (MAT_X0 + MAT_X1) / 2, lot.yL + 22, "NICE!", "#5ff0ff", 34);
      burst(g, (MAT_X0 + MAT_X1) / 2, lot.yL + 22, 4, 10, ["#ffffff", "#ffd23f", "#7dff6a"], 40);
      sfx("thwack");
      p.ground = true; p.h = 0; p.vx = 0; p.vy = 0; p.vh = 0; p.life = 1.4; p.x = (MAT_X0 + MAT_X1) / 2; p.y = lot.yL + 22;
      return;
    }
  }
}

export function update(g: Game, inp: Input, dt: number, sfx: (n: SoundName) => void): "clear" | "over" | null {
  const st = g.stage;
  setParis(g);
  g.time += dt;
  if (g.invuln > 0) g.invuln -= dt;
  if (g.throwCd > 0) g.throwCd -= dt;
  if (g.throwAnim > 0) g.throwAnim -= dt;
  updateFx(g, dt);
  const crashed = g.crashT > 0;
  if (crashed) {
    g.crashT -= dt;
    inp.throwReq = false;
    if (g.crashT <= 0 && g.lives <= 0) { sfx("gameover"); return "over"; }
  } else {
    const target = inp.up ? st.maxSpeed : inp.down ? st.minSpeed : st.baseSpeed;
    const diff = target - g.speed;
    g.speed += Math.sign(diff) * Math.min(Math.abs(diff), 100 * dt);
    const digital = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const steer = clamp(inp.axis !== 0 ? inp.axis : digital, -1, 1);
    g.px = clamp(g.px + steer * 85 * inp.steerMul * dt, PX_MIN, PX_MAX);
    g.lean += (steer - g.lean) * Math.min(1, dt * 10);
    g.py += g.speed * dt;
    g.pedal += g.speed * dt;
    if (PARIS) {
      // Bo By-then: proximity approach trigger - each Bo encounter speaks ONCE, right as Perp Boy closes in on him (see boApproach)
      boApproach(g);
      round2Tick(g, sfx);
      messiahForced(g);
      updHassle(g, dt);
    }
    if (inp.throwReq) {
      inp.throwReq = false;
      if (g.throwCd <= 0) {
        if (PARIS && g.onions > 0) {
          // onion ammo takes priority: Perp Boy lobs a spinning French onion until the string runs out
          g.onions -= 1;
          g.flying.push({ x: g.px - 6, y: g.py + 4, h: 24, vx: -165, vy: g.speed, vh: 55, rot: 0, ground: false, life: 0, done: false, onion: true });
          g.throwCd = 0.28; g.throwAnim = 0.25;
          sfx("throw");
        } else if (g.papers > 0) {
          g.papers -= 1;
          g.flying.push({ x: g.px - 6, y: g.py + 4, h: 24, vx: -165, vy: g.speed, vh: 55, rot: 0, ground: false, life: 0, done: false });
          g.throwCd = 0.28; g.throwAnim = 0.25;
          sfx("throw");
        } else {
          // Gavin (13 Dec): removed the big red floating "OUT! GRAB ONIONS!" text over Perp Boy when out of papers (kept the empty-throw sound)
          sfx("empty");
          g.throwCd = 0.4;
        }
      }
    }
  }

  // newspapers: parabolic arc, landing, skid
  for (const p of g.flying) {
    if (!p.ground) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= GRAV * dt; p.rot += 15 * dt;
      paperCheck(g, p, sfx);
      if (!p.done && !p.ground && p.h <= 0) {
        p.h = 0; p.ground = true; p.vx *= 0.45; p.vy *= 0.45; p.life = 1.4;
        burst(g, p.x, p.y, 1, 3, ["#8ad070", "#ffffff"], 18);
        sfx("plop");
      }
    } else {
      const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (sp > 0) {
        const ns = Math.max(0, sp - 240 * dt);
        p.vx *= ns / sp; p.vy *= ns / sp;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += sp * 0.04 * dt;
        paperCheck(g, p, sfx);
      }
      p.life -= dt;
      if (p.life <= 0) p.done = true;
    }
    if (p.x < -260) p.done = true;
  }
  g.flying = g.flying.filter((p: Paper) => !p.done);

  for (const c of g.cars) {
    if (!c.active && c.y - g.py < 460) c.active = true;
    if (c.active) c.y += c.vy * dt;
    if (c.active && !c.honked && c.vy < 0 && c.y > g.py && c.y - g.py < 180 && Math.abs(g.px - c.x) < 26) {
      c.honked = true; sfx("honk"); pop(g, c.x, c.y, "HONK!", "#ffffff", 30);
    }
  }
  for (const m of g.mowers) {
    m.x += m.dir * st.mowerSpeed * dt;
    if (m.x > -10) { m.x = -10; m.dir = -1; }
    if (m.x < -44) { m.x = -44; m.dir = 1; }
    if (Math.random() < dt * 14 && Math.abs(m.y - g.py) < 420) {
      g.parts.push({ x: m.x + m.dir * 6, y: m.y - 4, h: 3, vx: m.dir * (10 + Math.random() * 25), vy: (Math.random() - 0.5) * 30, vh: 50 + Math.random() * 30, life: 0.5, color: Math.random() < 0.5 ? "#8cf06a" : "#3ec84a", size: 2 });
    }
  }
  for (const m of g.oldMen) {
    const mAhead = m.y - g.py;
    if (m.stun > 0) {
      // bonked: dizzy / tumbled aside, harmless until he gets back up
      m.stun -= dt;
      m.chaseT = 0;
      if (m.stun > MAN_STUN - 0.45) m.x += m.dir * -1 * 26 * dt;
      m.x = clamp(m.x, 3, 27);
    } else if (!m.chasing) {
      // waiting on the pavement, pacing back and forth until Pepiboy comes into view
      if (mAhead < 900 && mAhead > -260) {
        if (m.chaser) {
          m.x += m.dir * m.spd * dt;
          if (m.x > 26) { m.x = 26; m.dir = -1; }
          if (m.x < 4) { m.x = 4; m.dir = 1; }
          m.anim += dt * (m.spd / 12);
        } else {
          // Gavin 13 Dec 23:42: ordinary pedestrians walk the pavement at their OWN slow pace in world space (never pulled along with Perp Boy), so he overtakes them and they slide off behind
          const wy = (m.homeX < 15 ? 1 : -1) * m.spd * 0.9;
          m.y += wy * dt;
          m.dir = wy > 0 ? 1 : -1;
          m.anim += dt * (Math.abs(wy) / 12);
        }
      }
      if (!crashed && m.chaser && (manOnScreen(m.x, m.y, g.py) || (m.crazy && mAhead < CRAZY_AGGRO && mAhead > -40))) m.chasing = true;
    } else {
      // chase: shuffles UP the street after Pepiboy along the pavement, holding a fair gap behind him
      if (m.chaseT === 0) m.chaseT = 0.001;
      m.chaseT += dt;
      const gap = g.py - m.y; // > 0 when he is behind Pepiboy
      let vy: number;
      const km = m.crazy ? CRAZY_MUL : 1;
      const hold = CHASE_HOLD_GAP * (m.crazy ? 0.85 : 1);
      if (gap > hold) {
        // behind: hurries to keep near, eases off as he reaches the holding gap (never rubber-bands on top)
        vy = km * (CHASE_UP + (CHASE_CATCH - CHASE_UP) * clamp((gap - hold) / 70, 0, 1));
      } else if (gap > 0) {
        vy = CHASE_DROP * km; // too close behind: eases off so a cruising rider pulls away to a fair gap; still faster than a braked rider (30)
      } else {
        // level with or ahead of Pepiboy: strolls on up the street, slower than a cruise, so a slowing rider drifts into him
        vy = m.crazy ? -CRAZY_CHARGE : m.grump ? GRUMP_STAND : CHASE_AHEAD; // the Crazy Old Fella charges back DOWN the street at Pepiboy instead of strolling away
      }
      if (crashed) vy = Math.min(vy, 20);
      vy *= DIFF.chaseMul;
      m.y += vy * dt;
      // lateral: only closes in on Pepiboy's lane when Pepiboy is on / beside the pavement
      const tx = g.px <= 36 ? clamp(g.px, 4, 26) : m.homeX + 8;
      const dx = tx - m.x;
      if (Math.abs(dx) > 1) {
        m.dir = dx > 0 ? 1 : -1;
        const step = MAN_CHASE[m.kind] * 0.6 * (m.crazy ? CRAZY_MUL : 1) * dt;
        m.x += Math.abs(dx) < step ? dx : m.dir * step;
      } else {
        m.dir = g.px >= m.x ? 1 : -1;
      }
      m.x = clamp(m.x, 3, 27);
      m.anim += dt * (m.crazy ? 3.4 : 1.6);
    }
    // Level 5: speak when you actually meet him, and only from his scripted line (01..06 in order).
    // Other levels: the line fires once his whole sprite is inside the play canvas.
    const meet = g.stage.id === 5 && m.script >= 0 && (m.y - g.py) < 130 && (m.y - g.py) > 20;
    if (!m.seen && (meet || (g.stage.id !== 5 && manOnScreen(m.x, m.y, g.py)))) {
      m.seen = true; m.entered = true;
      g.manSeen += 1;
      if (PARIS) frManSeen(g, m);
      else if (m.script >= 0) g.fellaQ.push(m.script);
      else g.voiceQ.push(g.manSeen);
    }
  }
  for (const d of g.dogs) {
    d.anim += dt;
    const ahead = d.homeY - g.py;
    if (d.state === "sit") {
      if (ahead < st.dogAggro && ahead > -10 && !crashed) { d.state = "chase"; d.barkT = 0; d.chaseT = 0; }
    } else if (d.state === "chase") {
      d.chaseT += dt; d.h = Math.max(0, d.h - 20 * dt);
      moveToward(d, Math.min(g.px, 24), g.py + 8, st.dogSpeed * dt);
      if (d.x < d.homeX) d.x = d.homeX;
      d.barkT -= dt;
      if (d.barkT <= 0) { d.barkT = 0.7; sfx("bark"); }
      if (g.py - d.y > 45 || d.chaseT > 4.5) d.state = "back";
    } else if (d.state === "back") {
      moveToward(d, d.homeX, d.homeY, 50 * dt);
      if (Math.abs(d.x - d.homeX) < 1 && Math.abs(d.y - d.homeY) < 1) { d.state = "done"; d.h = 5; }
    }
  }

  updatePups(g, dt, sfx, crashed, () => crash(g, sfx));
  updHazards(g, dt, sfx, crashed);
  if (!crashed) {
    // paper bundles are collected BEFORE any crash check, so grazing a hazard next to a bale never robs the +5 PAPERS
    for (const b of g.bundles) {
      if (!b.taken && Math.abs(g.px - b.x) < 18 && Math.abs(g.py - b.y) < 18) {
        b.taken = true;
        if (PARIS && PARIS_ONION_Y.has(b.y)) { g.onions = Math.min(20, g.onions + 6); pop(g, b.x, b.y, "+6 STRING ONIONS!", "#d8ff6a", 30); perpSay(g, "AVE SOME ONIONS!", 18); }
        else { g.papers = Math.min(20, g.papers + 5); pop(g, b.x, b.y, PARIS ? "+5 JOURNAUX" : "+5 PAPERS", "#ffffff", 30); }
        burst(g, b.x, b.y, 8, 8, ["#ffffff", "#ffd23f"], 35);
        sfx("pickup");
      }
    }
    jetCheck(g, sfx);
    // dog turds: a skid, not a crash (lose speed, wobble + splat, never costs a life); each one only splats once
    for (const td of g.turds) {
      if (!td.taken && Math.abs(g.px - td.x) < TURD_HX && Math.abs(g.py - td.y) < TURD_HY) {
        td.taken = true;
        g.speed = Math.min(g.speed, 24); g.shake = 0.22;
        pop(g, td.x, td.y, "DOG POOP!", "#d89a5a", 40);
        burst(g, td.x, td.y, 4, 8, ["#7a4a24", "#a8703c", "#5a3418"], 32);
        sfx("plop"); sfx("thud");
      }
    }
    if (g.invuln <= 0) {
      for (const c of g.cars) if (c.active && Math.abs(g.px - c.x) < 14 && Math.abs(g.py - c.y) < 24) crash(g, sfx);
      for (const m of g.mowers) if (Math.abs(g.px - m.x) < 10 && Math.abs(g.py - m.y) < 9) crash(g, sfx);
      for (const o of g.oldMen) {
        if (o.stun <= 0 && Math.abs(g.px - o.x) < 9 && Math.abs(g.py - o.y) < 9) {
          const wasUp = g.crashT <= 0 && g.invuln <= 0;
          crash(g, sfx);
          // he knocks you off, then stands gloating (dizzy) for a moment so he can't chain-crash you
          if (wasUp) { o.stun = MAN_STUN; o.chaseT = 0; }
        }
      }
      for (const d of g.dogs) if (d.state === "chase" && Math.abs(g.px - d.x) < 9 && Math.abs(g.py - d.y) < 9) { d.state = "back"; d.chaseT = 0; crash(g, sfx); } // the dog that bit you retreats at once (like a bonked old man) so it can never bite twice
      for (const gr of g.grates) if (Math.abs(g.px - gr.x) < 8 && Math.abs(g.py - gr.y) < 10) crash(g, sfx);
      for (const bar of g.barriers) {
        if (Math.abs(g.px - bar.x) < BAR_HX && Math.abs(g.py - bar.y) < BAR_HY) {
          const l0 = g.lives;
          crash(g, sfx);
          if (g.lives < l0) { burst(g, bar.x, bar.y, 10, 14, ["#ff8a1c", "#ffffff", "#ffd23f"], 55); pop(g, bar.x, bar.y, "ROADWORKS!", "#ffb050", 56); }
        }
      }
      for (const br of g.bricks) {
        if (Math.abs(g.px - br.x) < BRICK_HX && Math.abs(g.py - br.y) < BRICK_HY) {
          const l0 = g.lives;
          crash(g, sfx);
          if (g.lives < l0) { burst(g, br.x, br.y, 8, 14, ["#d9694a", "#a8402a", "#f0ece0"], 55); pop(g, br.x, br.y, "BRICKS!", "#ff9a6a", 56); }
        }
      }
      hitHazards(g, sfx);
      for (const c of g.cans) {
        if (!c.taken && Math.abs(g.px - c.x) < 8 && Math.abs(g.py - c.y) < 8) { c.taken = true; crash(g, sfx); }
      }
      // SOLID MAILBOXES (all levels): the post + box (x -20..-2) now crashes the bike instead of letting it ride straight through
      for (const lot of g.lots) {
        const mx = lot.mx, my = lot.yL + lot.my;
        if (Math.abs(g.px - (mx - 1)) < 9 && Math.abs(g.py - my) < 6) {
          const l0 = g.lives;
          crash(g, sfx);
          if (g.lives < l0) { pop(g, mx, my, PARIS ? "POSTE!" : "MAILBOX!", "#ffd23f", 56); burst(g, mx, my, 14, 12, ["#c0c0c8", "#ffffff", "#3a7aff"], 50); }
        }
      }
    }
    // finish-line guard: a crash on the exact finish frame (or 0 lives) never awards Level Clear
    if (g.py >= g.length && g.lives > 0 && g.crashT <= 0) {
      g.bonus = g.breakage + g.deliveries * 50 + g.papers * 10 + (g.deliveries === g.subs ? 1000 : 0);
      g.score += g.bonus;
      sfx("fanfare");
      return "clear";
    }
  }
  return null;
}


/* ================= Stage 3 CHAOS STREET hazards (all 12 approved; the White Rabbit is kept out, saved for the paid levels) ================= */
export const HZ_BOX: Record<HzKind, [number, number]> = {
  bin: [11, 7], cones: [10, 7], guard: [7, 6], drum: [7, 7], clown: [6, 6], hydrant: [4, 4], scooter: [8, 11],
  cop: [6, 6], karen: [10, 8], trolley: [7, 7], skater: [6, 6], dopeyPink: [5, 5], dopeyGreen: [5, 5],
  plasterer: [8, 6], dogwalker: [13, 6], warden: [6, 6], youtuber: [6, 6], pubmate: [7, 6], tracksuit: [6, 6], granny: [10, 7], goth: [6, 6], tinfoil: [7, 6],
  antifaSign: [7, 6], antifaMega: [7, 6], antifaWall: [16, 6],
  wheelie: [8, 7], cone: [5, 6], works: [14, 7],
};
export const HZ_LABEL: Record<HzKind, string> = {
  bin: "WHEELIE BIN!", cones: "POTHOLE!", guard: "CHOMP!", drum: "TOO HOT!", clown: "HONK HONK!", hydrant: "HYDRANT!", scooter: "BEEP BEEP!",
  cop: "NICKED!", karen: "MANAGER!!", trolley: "TROLLEY!", skater: "WIPEOUT!", dopeyPink: "OI! WATCH IT!", dopeyGreen: "OI! WATCH IT!",
  plasterer: "SPLAT! FRESH MUD!", dogwalker: "TANGLED IN THE LEAD!", warden: "TICKET!", youtuber: "SUBSCRIBE!", pubmate: "SPILT ME PINT!",
  tracksuit: "OI MATE!", granny: "YOUNG MAN!", goth: "WHATEVER...", tinfoil: "WAKE UP!",
  antifaSign: "NO BIKES!", antifaMega: "FASCIST!", antifaWall: "BLOCKED!",
  wheelie: "BIN!", cone: "CONE!", works: "ROADWORKS!",
};
export const JET_X0 = 35;
export const JET_X1 = 72;
export const JET_PERIOD = 2.8;
export const JET_ON = 1.6;
export const GUARD_CHAIN = 44;
export function jetOn(h: Hz): boolean { return h.kind === "hydrant" && (h.t % JET_PERIOD) < JET_ON; }
export function updHazards(g: Game, dt: number, sfx: (n: SoundName) => void, crashed: boolean): void {
  for (const h of g.hz) {
    const ahead = h.y - g.py;
    if (ahead > 520 || ahead < -260) continue;
    h.t += dt;
    if (h.cd > 0) h.cd -= dt;
    if (PARIS && !crashed) frTalkCheck(g, h, ahead);
    if (PARIS && !crashed) trotterHazardCue(g, h, ahead);
    switch (h.kind) {
      case "guard": {
        const lunge = !h.hit && !crashed && ahead < 140 && ahead > -40;
        h.on = lunge;
        if (lunge) {
          moveToward(h, Math.min(g.px, h.x0 + GUARD_CHAIN), g.py + 6, 95 * dt);
          const dx = h.x - h.x0, dy = h.y - h.y0, d = Math.sqrt(dx * dx + dy * dy);
          if (d > GUARD_CHAIN) { h.x = h.x0 + (dx / d) * GUARD_CHAIN; h.y = h.y0 + (dy / d) * GUARD_CHAIN; }
          if (h.cd <= 0) { h.cd = 0.6; sfx("bark"); }
        } else moveToward(h, h.x0, h.y0, 40 * dt);
        h.dir = g.px >= h.x ? 1 : -1;
        break;
      }
      case "clown": h.x = h.x0 + Math.sin(h.t * 1.6) * 11; h.dir = Math.cos(h.t * 1.6) >= 0 ? 1 : -1; break;
      case "karen": {
        if (h.wobble > 0) h.wobble = Math.max(0, h.wobble - dt);
        const shimmy = h.wobble > 0 ? Math.sin(h.t * 28) * 3.2 : 0;
        h.x = h.x0 + Math.sin(h.t * 0.9) * 4 + shimmy;
        h.dir = g.px >= h.x ? 1 : -1;
        if (h.alt && !crashed) karenShoutCheck(g, h, ahead, KAREN_ROTATE);
        break;
      }
      case "antifaSign":
        if (ahead < 320) h.on = true;
        if (h.on) { h.x = h.x0 + Math.sin(h.t * 1.1) * 12; h.dir = Math.cos(h.t * 1.1) >= 0 ? 1 : -1; }
        break;
      case "antifaMega": h.x = h.x0 + Math.sin(h.t * 0.8) * 2; h.dir = 1; if (!crashed) karenShoutCheck(g, h, ahead, 1); break;
      case "antifaWall": if (h.hit) { if (h.x > h.x0 - 40) h.x -= 34 * dt; } else h.x = h.x0 + Math.sin(h.t * 0.6) * 1; break;
      case "scooter":
        if (ahead < 320) h.on = true;
        if (h.on) { h.y -= 16 * dt; h.x = h.x0 + Math.sin(h.t * 1.1) * 18; h.dir = Math.cos(h.t * 1.1) >= 0 ? 1 : -1; if (h.cd <= 0 && ahead < 160 && ahead > 0) { h.cd = 2.2; pop(g, h.x, h.y, "BEEP BEEP!", "#ff8ad8", 34); } }
        break;
      case "cop": { // Gendarme: on the LEFTIE/establishment side. Never chases Perp Boy or Le Biro; hassles Yellow Vests with the baton, chummy with leftie sprites. No whistle / tweeting.
        const vest = nearHz(g, h, VEST_HZ, 170);
        if (ahead < 260 && ahead > -60 && vest) {
          h.on = true;
          moveToward(h, vest.x - 14, vest.y + 2, 16 * dt);
          h.dir = vest.x >= h.x ? 1 : -1;
          if (h.cd <= 0 && Math.abs(vest.x - h.x) < 26 && Math.abs(vest.y - h.y) < 14) { h.cd = 1.5; sfx("thwack"); vest.wobble = 0.5; pop(g, vest.x, vest.y, "OW!", "#e8ff2a", 44); }
        } else {
          moveToward(h, h.x0, h.y0, 10 * dt);
          const mate = friendNear(g, h, 130);
          if (mate) h.dir = mate.x >= h.x ? 1 : -1;
        }
        break;
      }
      case "trolley":
        if (ahead < 230) h.on = true;
        if (h.on && h.x < 132) { h.x += 26 * dt; if (h.x >= 132) h.x = 132; }
        break;
      case "skater":
        if (ahead < 300) h.on = true;
        if (h.on) { h.y -= 14 * dt; h.x = h.x0 + Math.sin(h.t * 1.3) * 40; h.dir = Math.cos(h.t * 1.3) >= 0 ? 1 : -1; }
        break;
      case "dopeyPink": case "dopeyGreen":
        if (ahead < 340) h.on = true;
        if (h.on && h.x < h.x0 + 38) h.x += 7 * dt;
        break;
      case "plasterer": if (h.wobble > 0) h.wobble = Math.max(0, h.wobble - dt); h.x = h.x0 + Math.sin(h.t * 0.8) * 3 + (h.wobble > 0 ? Math.sin(h.t * 30) * 3 : 0); h.dir = g.px >= h.x ? 1 : -1; break;
      case "dogwalker":
        if (ahead < 360) h.on = true;
        if (h.on) { h.y -= 9 * dt; h.x = h.x0 + Math.sin(h.t * 0.7) * 5; h.dir = -1; }
        break;
      case "warden":
        if (ahead < 200 && ahead > -30) {
          h.on = true;
          const tx = clamp(g.px, 2, 28);
          if (Math.abs(tx - h.x) > 0.5) { h.dir = tx > h.x ? 1 : -1; h.x += h.dir * 8 * dt; }
          if (h.cd <= 0) { h.cd = 1.6; pop(g, h.x, h.y, "TICKET!", "#ffd23f", 40); }
        }
        break;
      case "youtuber":
        if (ahead < 320) h.on = true;
        if (h.on) { h.y -= 11 * dt; h.x = h.x0 + Math.sin(h.t * 0.9) * 6; h.dir = 1; }
        break;
      case "pubmate": h.x = h.x0 + Math.sin(h.t * 1.4) * 9 + Math.sin(h.t * 3.1) * 2; h.dir = Math.cos(h.t * 1.4) >= 0 ? 1 : -1; break;
      case "tracksuit":
        if (ahead < 320) h.on = true;
        if (h.on) { h.x = h.x0 + Math.sin(h.t * 1.7) * 34; h.dir = Math.cos(h.t * 1.7) >= 0 ? 1 : -1; }
        break;
      case "granny":
        if (ahead < 300) h.on = true;
        if (h.on) { h.y += 7 * dt; h.dir = 1; }
        break;
      case "goth": h.x = h.x0 + Math.sin(h.t * 0.5) * 2; h.dir = g.px >= h.x ? 1 : -1; break;
      case "tinfoil": {
        h.x = h.x0 + Math.sin(h.t * 1.2) * 4;
        h.dir = Math.cos(h.t * 1.2) >= 0 ? 1 : -1;
        if (!crashed && h.n === 0 && ahead < 100 && ahead > -36) {
          const cue = tinfoilCue(PARIS ? (g.stage.lvl || 1) : g.stage.id, h.y0);
          if (cue) { h.n = 1; h.cd = 2.4; if (PARIS) frVoice(g, cue === "told" ? PARIS_TF_TOLD : PARIS_TF_WAKE, true); else g.foilQ.push(cue); }
        }
        break;
      }
      case "drum":
        if (Math.random() < dt * 10) g.parts.push({ x: h.x + (Math.random() - 0.5) * 6, y: h.y, h: 22, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, vh: 40 + Math.random() * 30, life: 0.6, color: Math.random() < 0.5 ? "#ffb02a" : "#ff5a1a", size: 1 });
        break;
      case "wheelie": case "cone": case "works":
        if (h.wobble > 0) h.wobble = Math.max(0, h.wobble - dt);
        break;
      default: break;
    }
  }
}
export function hitHazards(g: Game, sfx: (n: SoundName) => void): void {
  for (const h of g.hz) {
    if (h.kind === "trolley" && h.x >= 128) continue;
    if (h.kind === "guard" && !h.on) continue;
    if (PARIS && (STUN.get(h) || 0) > g.time) continue;
    if (h.kind === "antifaWall" && h.hit) continue; // papered: the wall breaks up and steps onto the lawn
    if (Math.abs(g.px - h.x) < h.hx && Math.abs(g.py - h.y) < h.hy) {
      const l0 = g.lives;
      crash(g, sfx);
      if (g.lives < l0) {
        pop(g, h.x, h.y, h.kind === "karen" && h.alt ? "FASCIST!!" : ((PARIS && FR_LABEL[h.kind]) || HZ_LABEL[h.kind]), "#ffd23f", 58);
        burst(g, h.x, h.y, 10, 12, ["#ff5ad8", "#5ff0ff", "#ffd23f"], 50);
        if (h.kind === "guard") { h.hit = true; h.on = false; }
      }
      return;
    }
  }
}
export function jetCheck(g: Game, sfx: (n: SoundName) => void): void {
  // busted hydrant water jet: a SKID, never a lost life (soaked, slowed and shoved sideways)
  for (const h of g.hz) {
    if (h.kind !== "hydrant" || !jetOn(h) || h.cd > 0) continue;
    if (g.px > JET_X0 - 4 && g.px < JET_X1 + 2 && Math.abs(g.py - h.y) < 6) {
      h.cd = 1.2; g.speed = Math.min(g.speed, 22); g.shake = 0.25; g.px = clamp(g.px + 10, PX_MIN, PX_MAX);
      pop(g, g.px, g.py, "SPLASH!", "#5ff0ff", 44);
      burst(g, g.px, g.py, 12, 14, ["#bff4ff", "#ffffff", "#5ff0ff"], 55);
      sfx("splash");
    }
  }
}
export const HZ_PAL: Record<string, string> = {
  K: "#111118", W: "#ffffff", w: "#c8d0d8", S: "#ffcc99", e: "#111118", r: "#e8202a", R: "#d8202a", y: "#ffd23f", Y: "#ffe066",
  G: "#1f6a2a", g: "#2e9a3c", l: "#5ad06a", b: "#3a7aff", B: "#2a4ac8", s: "#8a5a2a", n: "#1a2550", N: "#22306a", V: "#d8ff3a",
  P: "#ff4fd0", p: "#8a3ad8", U: "#7a3ac8", O: "#ff8a1a", C: "#2a6aff", T: "#ff5aa8", J: "#3a4a8a", c: "#5ff0ff", o: "#5a2a1a",
  D: "#9a5a2a", d: "#c88a4a", m: "#6a7480", A: "#8c8c96", a: "#c0c0c8", H: "#3ee84a", h: "#e8e8e8", t: "#7a4a22", x: "#ff3a3a",
  q: "#c68642", Q: "#8d5524", z: "#5c3a21", E: "#e0ac69", i: "#18161c", I: "#7a2aa8", k: "#aeb4bc", L: "#eef0f4", M: "#b81a2a", j: "#1a5a2a",
};
export const HZ_ROWS: Record<string, string[]> = {
  bin: ["..lllllllllll....", ".lgggggggggggK...", "KggggggggggggK.h.", "KgGgGgGgGgGggKx.b", "KgGgGgGgGgGggK.y.", "KggggggggggggKs.h", ".GGGGGGGGGGGGK..x", "..KK......KK....."],
  karen: ["...YYYYYY....", "..YYYYYYYY...", "..YSSSSSSY...", "..YKKSSKKY...", "..YSSSSSSY...", "..Y.SrrS.Y...", "...TTTTTT....", "..TTTTTTTTSSS", "..TTTTTTTT...", "..S.TTTT.....", "...JJJJJJ....", "...JJ..JJ....", "...JJ..JJ....", "...KK..KK...."],
  cop: ["...NNNNNN...", "..NNNyNNNN..", ".KKKKKKKKKK.", "...QQQQQQ...", "...QeQQeQ...", "...QQQwwQ...", "...VVNNVV...", "..VVVNNVVV..", "..QVVVVVVQ..", "...VVVVVV...", "...NNNNNN...", "...NN..NN...", "...NN..NN...", "...KK..KK..."],
  clown: [".....pp.....", "....pppp....", "xx.pppppp.xx", "xxxWWWWWWxxx", "xx.WKWWKW.xx", "...WWrrWW...", "....WrrW....", "..YYYbYYYY..", ".WYYYYYYYYW.", "...YYbYYY...", "...BBBBBB...", "...BB..BB...", "..rrr..rrr.."],
  dopeyPink: [".P.P.PP.P...", "..PPPPPPP...", "..PPPPPPPP..", "...SSSSSS...", "...SKSSKS...", "...SSooSS...", "...UUUUUU...", "..UUUUUUUU..", "..UUSccSUU..", "...UUUUUU...", "...JJJJJJ...", "...JJ..JJ...", "...KK..KK..."],
  dopeyGreen: ["..H.HH.H.H..", "..HHHHHHH...", "..HHHHHHHH..", "...zzzzzz...", "...zKzzKz...", "...zzoozz...", "...OOOOOO...", "..OOOOOOOO..", "..OOzcczOO..", "...OOOOOO...", "...JJJJJJ...", "...JJ..JJ...", "...KK..KK..."],
  skater: ["...CCCCCCC..", "...CCCCC....", "...qqqqq....", "...qeqqe....", "...qqqqq....", "q.TTTTTTT..q", ".qTTTTTTTqq.", "...TTTTTT...", "...JJJJJJ...", "...JJ..JJ...", "..KK....KK..", "tttttttttttt", ".h........h."],
  guard: ["..........DD..", ".........DddD.", "t.......DDKDDD", ".t......DDDDWW", "..DDDDDDDDxxW.", "..DDDDDDDDD...", "..DDDDDDDD....", "..D.D...D.D...", "..K.K...K.K..."],
  drum: ["KKKKKKKKKK", "KaaaaaaaaK", "KAAAAAAAAK", "KaaaaaaaaK", "KaaayyaaaK", "KaaayKaaaK", "KAAAAAAAAK", "KaaaaaaaaK", "KaaaaaaaaK", "KAAAAAAAAK", ".KKKKKKKK."],
  hydrant: ["...yy...", "..RRRR..", ".RRRRRR.", "..RRRR..", "hRRRRRRh", "..RRRR..", "..RhRR..", "..RRRR..", "..RRRR..", ".RRRRRR.", "KKKKKKKK"],
  scooter: [".....bbb........", "....bSSSb.......", ".....SeS........", "....TTTT........", "...TTTTTS.......", "...BBBTT.SS.....", "...BBBB...K.....", "RRRRRRRRRRRK....", "RRRRRRRRRRRRRy..", ".RRRRRRRRRRRR...", "..KKK.....KKK...", "..KhK.....KhK..."],
  plasterer: ["...wwwwww...", "..wwwwwwww..", "...QQQQQQ...", "...QeQQeQ...", "...QQQQQQ...", "...VVVVVV...", "..VVOVVOVV..", "..QVVVVVVQ..", "...VVVVVV...", "...wwwwww...", "...ww..ww...", "...ww..ww...", "...KK..KK..."],
  dogwalker: ["...DDDDDD...", "..DDDDDDDD..", "...EEEEEE...", "...EeEEeE...", "...EEEEEE...", "...ddddDd...", "..ddddddDd..", "..EddddddE..", "...dddddd...", "...JJJJJJ...", "...JJ..JJ...", "...JJ..JJ...", "...KK..KK..."],
  warden: ["...NNNNNN...", "..NyyyyyyN..", ".KKKKKKKKKK.", "...qqqqqq...", "...qeqqeq...", "...qqqqqq...", "...NNNNNN...", "..NNyNNyNN..", "..qNNNNNNq..", "...NNNNNN...", "...NNNNNN...", "...NN..NN...", "...KK..KK..."],
  youtuber: ["...KKKKKK...", "..KKKKKKKKK.", "...zzzzzz...", "...zezzez...", "...zzzzzz...", "...TTTTTT...", "..TTTTTTTT..", "..zTTTTTTz..", "...TTTTTT...", "...JJJJJJ...", "...JJ..JJ...", "...JJ..JJ...", "...WW..WW..."],
  pubmate: ["....oooo....", "...oooooo...", "...SSSSSS...", "...SeSSeS...", "...SSrrSS...", "..rrrrrrrr..", ".rrrWrrWrrr.", ".SrrrrrrrrS.", "..rrrrrrrr..", "...JJJJJJ...", "...JJ..JJ...", "...JJ..JJ...", "...WW..WW..."],
  tracksuit: ["...KKKKKK...", "...QQQQQQ...", "...QeQQeQ...", "...QQQQQQ...", "...BBBBBB...", "..BWBBBBWB..", "..QWBBBBWQ..", "...BBBBBB...", "...BW..WB...", "...BW..WB...", "...BW..WB...", "...WW..WW..."],
  granny: ["...aaaaaa...", "..aaaaaaaa..", "...qqqqqq...", "...qeqqeq...", "...qqqqqq...", "...pppppp...", "..pppppppp..", "..qppppppq..", "...MjMjMj...", "...jMjMjM...", "...MjMjMj...", "....qq.qq...", "....KK.KK..."],
  goth: ["...IIIIII...", "..IIIIIIIII.", "..IwwwwwwI..", "..IwKwwKwI..", "..IwwIIwwI..", "...iiiiii...", "..iiiiiiii..", "..wiiiiiiw..", "..iiiiiiii..", "..iiiiiiii..", "...ii..ii...", "..KKK..KKK..", "..KKK..KKK.."],
  tinfoil: [".....L......", "....kLk.....", "...kkLkk....", "..kkkkkkk...", "...EEEEEE...", "...EeEEeE...", "...EEEEEE...", "...GGGGGG...", "..GGGGGGGG..", "..EGGGGGGE..", "...GGGGGG...", "...JJ..JJ...", "...KK..KK..."],
  trolley: ["....gGx.......", "mmmmmmmmmmmmm.", ".mamamamamam..", ".mmmmmmmmmmm..", "..mamamamam...", "..mmmmmmmmm...", "...m.....m....", "..mmmmmmmmmm..", "..K.......K..."],
};
export let HZ_SPR: Record<string, HTMLCanvasElement> | null = null;
export function hzSprites(): Record<string, HTMLCanvasElement> {
  if (HZ_SPR) return HZ_SPR;
  const o: Record<string, HTMLCanvasElement> = {};
  for (const k of Object.keys(HZ_ROWS)) o[k] = makeSprite(HZ_ROWS[k], HZ_PAL);
  HZ_SPR = o;
  return o;
}
/** Gavin rule: every in-game speech bubble is 1-3 short words max; this guard trims anything longer so a long line can never reach a bubble */
export function cap3(s: string): string { const w = s.trim().split(/\s+/); return w.length <= 3 ? s : w.slice(0, 3).join(" "); }
/* BUBBLE BUDGET (r3): hard cap per frame on speech-bubble VISUALS and name tags. Voice audio is never touched (frVoice/voice queue are separate).
   Max 2 speech bubbles (Perp's own bubble counts as one of them and is always drawn) and max 3 name tags visible at once; extras never get either. */
export const BUB_MAX_SPEECH = 2, BUB_MAX_TAGS = 3;
let bubSpeech = 0, bubTags = 0, bubPerpRes = 0;
export function bubbleBudgetReset(perpTalking: boolean): void { bubSpeech = 0; bubTags = 0; bubPerpRes = perpTalking ? 1 : 0; }
function bubbleSlot(isPerp: boolean, tag: boolean): boolean {
  if (!isPerp && bubSpeech >= BUB_MAX_SPEECH - bubPerpRes) return false;
  if (tag && bubTags >= BUB_MAX_TAGS) return false;
  bubSpeech += 1; if (tag) bubTags += 1;
  return true;
}
export function bubble(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, fg: string): void {
  s = cap3(s);
  ctx.font = "bold 8px monospace";
  const w = Math.ceil(ctx.measureText(s).width) + 8;
  const bx = Math.round(x - w / 2), by = Math.round(y - 12);
  if (x < 18 || x > W - 18 || y < 22 || y > H - 62 || bx < 2 || bx + w > W - 2) return;
  if (!bubbleSlot(false, false)) return; /* over the budget: skip the VISUAL only */
  ctx.fillStyle = "#111118"; ctx.fillRect(bx - 1, by - 1, w + 2, 13);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(bx, by, w, 11);
  ctx.fillRect(Math.round(x) - 1, by + 11, 3, 3);
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(s, Math.round(x), by + 6);
}
export function drawHazard(ctx: CanvasRenderingContext2D, cam: number, h: Hz, t: number, stageId: number = 0): void {
  const spr = hzSprites();
  const base = h.x > ROAD_X0 ? -3 : 0;
  const p = proj(h.x, h.y, base, cam);
  const bx = Math.round(p[0]), by = Math.round(p[1]);
  // twilight hazard glow so every obstacle reads clearly at dusk
  ellipse(ctx, bx, by, 15, 4.5, "rgba(255,220,140,0.16)");
  ellipse(ctx, bx + 2, by, 11, 3, "rgba(0,0,0,0.38)");
  switch (h.kind) {
    case "bin": {
      // spilled rubbish across the kerb
      const cols = ["#e8e8e8", "#ff3a3a", "#ffd23f", "#3a7aff", "#8a5a2a", "#5ad06a"];
      for (let i = 0; i < 9; i++) { const q = proj(h.x + 6 + (i % 3) * 4, h.y - 6 + Math.floor(i / 3) * 5, base, cam); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(Math.round(q[0]), Math.round(q[1]) - 1, 3, 2); }
      drawSpriteAt(ctx, spr.bin, bx, by, false);
      break;
    }
    case "cones": {
      const c = proj(h.x, h.y, -3, cam);
      ellipse(ctx, c[0], c[1], 14, 5.5, "#ffd23f");
      ellipse(ctx, c[0], c[1], 12.5, 4.6, "#3a3448");
      ellipse(ctx, c[0], c[1] + 0.5, 10, 3.6, "#08060c");
      ctx.fillStyle = "#6a6480"; ctx.fillRect(Math.round(c[0]) - 12, Math.round(c[1]) - 2, 3, 2); ctx.fillRect(Math.round(c[0]) + 9, Math.round(c[1]) + 1, 3, 2);
      for (const dx of [-14, 14]) {
        const q = proj(h.x + dx * 0.9, h.y + dx * 0.3, -3, cam);
        const qx = Math.round(q[0]), qy = Math.round(q[1]);
        ctx.fillStyle = "#111118"; ctx.fillRect(qx - 6, qy - 2, 12, 3);
        ctx.fillStyle = "#ff7a1a"; ctx.fillRect(qx - 5, qy - 3, 10, 2); ctx.fillRect(qx - 4, qy - 7, 8, 4); ctx.fillRect(qx - 3, qy - 13, 6, 6); ctx.fillRect(qx - 2, qy - 18, 4, 5);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(qx - 3, qy - 11, 6, 2); ctx.fillRect(qx - 2, qy - 16, 4, 1);
      }
      break;
    }
    case "guard": {
      // broken chain back to the post on the lawn
      const post = proj(h.x0, h.y0, 0, cam);
      ctx.fillStyle = "#5a5a66"; ctx.fillRect(Math.round(post[0]) - 1, Math.round(post[1]) - 10, 3, 10);
      ctx.fillStyle = "#c0c0c8";
      for (let i = 1; i < 7; i++) { const f = i / 7; ctx.fillRect(Math.round(post[0] + (bx - post[0]) * f), Math.round(post[1] - 3 + (by - 6 - post[1] + 3) * f + Math.sin(f * 3.14) * 3), 2, 1); }
      const jump = h.on ? Math.abs(Math.sin(h.t * 12)) * 3 : 0;
      drawSpriteAt(ctx, spr.guard, bx, by - jump, h.dir < 0);
      break;
    }
    case "wheelie": drawWheelie(ctx, bx, by, h.n, h.wobble); break;
    case "cone": drawCone(ctx, bx, by, h.wobble); break;
    case "works": drawWorks(ctx, bx, by, h.wobble); break;
    case "drum": {
      drawSpriteAt(ctx, spr.drum, bx, by, false);
      const top = by - 22;
      for (let i = 0; i < 6; i++) {
        const fh = 4 + Math.round(Math.abs(Math.sin(t * 9 + i * 1.7)) * 7);
        ctx.fillStyle = i % 3 === 0 ? "#ffd23f" : i % 3 === 1 ? "#ff8a1a" : "#ff3a1a";
        ctx.fillRect(bx - 8 + i * 3, top - fh, 3, fh);
      }
      ctx.fillStyle = "#fff4c0"; ctx.fillRect(bx - 2, top - 4, 4, 3);
      ellipse(ctx, bx, top - 4, 16, 10, "rgba(255,140,40,0.14)");
      break;
    }
    case "clown": {
      const hop = Math.round(Math.abs(Math.sin(h.t * 5)) * 4);
      drawSpriteAt(ctx, spr.clown, bx, by - hop, h.dir < 0);
      const hx = bx + 12, hy = by - 18 - hop;
      const bly = hy - 22 + Math.round(Math.sin(h.t * 2) * 2);
      line(ctx, [hx, hy], [hx + 3, bly + 6], "#ffffff", 1);
      ellipse(ctx, hx + 3, bly, 6, 7, "#e8202a");
      ctx.fillStyle = "#ff9a9a"; ctx.fillRect(hx + 1, bly - 4, 2, 2);
      break;
    }
    case "hydrant": {
      drawSpriteAt(ctx, spr.hydrant, bx, by, false);
      if (jetOn(h)) {
        // animated cyan/white jet arcing across the kerb lane
        for (let i = 0; i < 26; i++) {
          const f = i / 25;
          const jx = h.x + 3 + f * (JET_X1 - h.x - 3);
          const jh = 16 + Math.sin(f * 3.14) * 18 - f * 12;
          const q = proj(jx, h.y + Math.sin(t * 20 + i) * 1.2, jh, cam);
          ctx.fillStyle = "#1a6a8a"; ctx.fillRect(Math.round(q[0]) - 2, Math.round(q[1]) - 2, 5, 5);
          ctx.fillStyle = (i + Math.floor(t * 18)) % 3 === 0 ? "#ffffff" : "#5ff0ff";
          ctx.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 1, 4, 4);
        }
        for (let i = 0; i < 6; i++) { const q = proj(JET_X1 - 2 + Math.sin(t * 13 + i) * 5, h.y + Math.cos(t * 11 + i) * 6, 1, cam); ctx.fillStyle = "#bff4ff"; ctx.fillRect(Math.round(q[0]), Math.round(q[1]), 2, 2); }
        const pd = proj((h.x + JET_X1) / 2, h.y, -3, cam);
        ellipse(ctx, pd[0], pd[1], 22, 4, "rgba(95,240,255,0.22)");
      } else {
        ctx.fillStyle = "#bff4ff"; ctx.fillRect(bx + 6, by - 14 + (Math.floor(t * 8) % 3), 2, 2);
      }
      break;
    }
    case "scooter": drawSpriteAt(ctx, spr.scooter, bx, by, h.dir < 0); break;
    case "cop": {
      drawSpriteAt(ctx, spr.cop, bx, by, h.dir < 0);
      break;
    }
    case "karen": {
      const shim = h.wobble > 0 ? Math.round(Math.sin(t * 32) * 2) : 0;
      drawSpriteAt(ctx, spr.karen, bx + shim, by, h.dir < 0);
      if (h.pride) drawPrideFlag(ctx, bx + shim, by, h.dir < 0, t, h.alt || h.wobble > 0);
      bubble(ctx, (h.alt || h.wobble > 0) ? "FASCIST!" : "MANAGER!", bx + shim, by - 32, "#e8202a");
      break;
    }
    case "trolley": {
      const rot = h.on && h.x < 132 ? Math.round(Math.sin(h.t * 18)) : 0;
      drawSpriteAt(ctx, spr.trolley, bx, by + rot, false);
      break;
    }
    case "skater": drawSpriteAt(ctx, spr.skater, bx, by, h.dir < 0); break;
    case "plasterer": {
      drawSpriteAt(ctx, spr.plasterer, bx, by, h.dir < 0);
      // bucket of mud + trowel
      ctx.fillStyle = "#111118"; ctx.fillRect(bx + 8, by - 9, 8, 9); ctx.fillStyle = "#e8e8e8"; ctx.fillRect(bx + 9, by - 8, 6, 7); ctx.fillStyle = "#b8a890"; ctx.fillRect(bx + 9, by - 8, 6, 2);
      const tw = Math.round(Math.sin(h.t * 4) * 2);
      ctx.fillStyle = "#c0c0c8"; ctx.fillRect(bx - 14, by - 20 + tw, 6, 2); ctx.fillStyle = "#7a4a22"; ctx.fillRect(bx - 10, by - 18 + tw, 2, 3);
      break;
    }
    case "dogwalker": {
      const wx = bx - 8, dxp = bx + 9;
      drawSpriteAt(ctx, spr.dogwalker, wx, by, true);
      line(ctx, [wx + 4, by - 16], [dxp - 2, by - 5], "#e8202a", 1);
      const hop = Math.round(Math.abs(Math.sin(h.t * 8)) * 1.5);
      ctx.fillStyle = "#111118"; ctx.fillRect(dxp - 5, by - 7 - hop, 11, 6);
      ctx.fillStyle = "#f2f2f2"; ctx.fillRect(dxp - 4, by - 6 - hop, 9, 4); ctx.fillRect(dxp - 6, by - 9 - hop, 4, 4);
      ctx.fillStyle = "#111118"; ctx.fillRect(dxp - 6, by - 8 - hop, 1, 1); ctx.fillRect(dxp - 3, by - 2, 1, 2); ctx.fillRect(dxp + 3, by - 2, 1, 2);
      break;
    }
    case "warden": drawSpriteAt(ctx, spr.warden, bx, by, h.dir < 0); /* extras: no speech bubble (main cast only) */ break;
    case "youtuber": {
      drawSpriteAt(ctx, spr.youtuber, bx, by, false);
      line(ctx, [bx + 5, by - 14], [bx + 13, by - 30], "#3a3a44", 1);
      ctx.fillStyle = "#111118"; ctx.fillRect(bx + 11, by - 34, 6, 5); ctx.fillStyle = Math.floor(h.t * 3) % 2 === 0 ? "#ff3a3a" : "#5ff0ff"; ctx.fillRect(bx + 12, by - 33, 2, 2);
      /* extras: no speech bubble (main cast only) */
      break;
    }
    case "pubmate": {
      drawSpriteAt(ctx, spr.pubmate, bx, by, h.dir < 0);
      const px2 = bx + (h.dir < 0 ? -10 : 8);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(px2, by - 20, 5, 2); ctx.fillStyle = "#e0a020"; ctx.fillRect(px2, by - 18, 5, 6);
      /* extras: no speech bubble (main cast only) */
      break;
    }
    case "tracksuit": drawSpriteAt(ctx, spr.tracksuit, bx, by, h.dir < 0); break;
    case "granny": {
      drawSpriteAt(ctx, spr.granny, bx - 4, by, false);
      ctx.fillStyle = "#111118"; ctx.fillRect(bx + 4, by - 15, 10, 12); ctx.fillStyle = "#b81a2a"; ctx.fillRect(bx + 5, by - 14, 8, 10);
      ctx.fillStyle = "#1a5a2a"; ctx.fillRect(bx + 5, by - 11, 8, 2); ctx.fillRect(bx + 8, by - 14, 2, 10);
      ctx.fillStyle = "#111118"; ctx.fillRect(bx + 5, by - 3, 2, 2); ctx.fillRect(bx + 11, by - 3, 2, 2);
      break;
    }
    case "goth": drawSpriteAt(ctx, spr.goth, bx, by, h.dir < 0); /* extras: no speech bubble (main cast only) */ break;
    case "tinfoil": {
      drawSpriteAt(ctx, spr.tinfoil, bx, by, h.dir < 0);
      ctx.fillStyle = "#7a4a22"; ctx.fillRect(bx + 9, by - 40, 2, 26);
      ctx.fillStyle = "#111118"; ctx.fillRect(bx - 4, by - 50, 30, 13); ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 3, by - 49, 28, 11);
      ctx.fillStyle = "#c01818"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("WAKE UP!", bx + 11, by - 43);
      if (h.cd > 0) {
        const cue = tinfoilCue(stageId, h.y0);
        bubble(ctx, cue === "told" ? "TOLD YOU!" : "WAKE UP...", bx, by - 64, cue === "told" ? "#2a6ad8" : "#c01818");
      }
      break;
    }
    case "dopeyPink": case "dopeyGreen": {
      if (swapSprite(ctx, bx, by, h, t, cam)) break; // PREVIEW registry swap (gimps)
      const sway = Math.round(Math.sin(h.t * 2.2 + (h.kind === "dopeyPink" ? 0 : 1.4)) * 1.5);
      drawSpriteAt(ctx, h.kind === "dopeyPink" ? spr.dopeyPink : spr.dopeyGreen, bx + sway, by, false);
      ellipse(ctx, bx + sway, by - 9, 6, 3, "rgba(95,240,255,0.30)");
      const qb = Math.round(Math.sin(h.t * 4) * 2);
      txt(ctx, "?", bx + sway, by - 40 + qb, h.kind === "dopeyPink" ? "#ff4fd0" : "#3ee84a", 12, "center", "#111118");
      break;
    }
    case "antifaSign": case "antifaMega": case "antifaWall": drawAntifa(ctx, h, bx, by, t); break;
    default: break;
  }
}

/* ================= FINAL MINT (fren-test): Antifa street NPCs, Karen "FASCIST!" pack, street makeovers, White Rabbit gate ================= */

/* ================= STREET FLAGPOLES + KAREN PRIDE FLAGS (gradually increasing L1 -> L5 alongside the Karens) ================= */
// ~1/3 of all Karens carry a mini rainbow Pride flag, ramping up: 0 + 0 + 1 + 2 + 2 = 5 of 15 Karens
export const KAREN_PRIDE: Set<string> = new Set(["3:1050", "4:950", "4:1680", "5:1400", "5:2005"]);
export type FlagKind = "us" | "uk" | "ru" | "cn";
export interface FlagPole { x: number; y: number; kind: FlagKind; }
// Front-lawn poles (x -44, in front of the house face at x -80 and clear of mailboxes at x ≈ -11).
// Each y is the midpoint between two mailbox depths, including that level's mailShift, so a pole never sits on a box or a house.
// Counts ramp 1 → 2 → 3 → 5 → 7.
export const FLAG_SPOTS: Record<number, [number, number][]> = {
  1: [[-44, 1213]],
  2: [[-44, 453], [-44, 1204]],
  3: [[-44, 453], [-44, 1023], [-44, 1593]],
  4: [[-44, 263], [-44, 651], [-44, 1023], [-44, 1778], [-44, 2163]],
  5: [[-44, 263], [-44, 632], [-44, 833], [-44, 1023], [-44, 1413], [-44, 1783], [-44, 2166]],
};
export const FLAG_RUSSIAN_CHANCE = 0.12; // rare Russian Easter egg per flagpole
export const FLAGPOLES: Record<number, FlagPole[]> = {};
export function rollFlagpoles(): void {
  for (const id of [1, 2, 3, 4, 5]) {
    let k = 0;
    FLAGPOLES[id] = FLAG_SPOTS[id].map((sp: [number, number]): FlagPole => ({ x: sp[0], y: sp[1], kind: Math.random() < FLAG_RUSSIAN_CHANCE ? "ru" : ((k++) % 2 === 0 ? "us" : "uk") }));
  }
}
rollFlagpoles();
export function flagWave(t: number, f: number, ph: number, amp: number): number { return Math.sin(t * 4.2 + ph - f * 5.2) * amp * f; }
export const PRIDE_COLS: string[] = ["#e8202a", "#ff8a1a", "#ffd23f", "#2ea83c", "#2a6aff", "#8a3ad8"];
export interface ChinaEgg { side: "left" | "right"; u: number; }

/** One wall flag per Level 5 run, off the gate posts and the LEVEL 6 plaque. */
export function rollChinaEgg(): ChinaEgg {
  const side: "left" | "right" = Math.random() < 0.5 ? "left" : "right";
  const u = side === "left" ? 0.16 + Math.random() * 0.50 : 0.30 + Math.random() * 0.46;
  return { side, u };
}

const CN_W = 22;
const CN_H = 12;
// Crisp 5-star canton on a 22×12 cloth (about 68% of a 32×17 lawn flag).
const CN_STARS = new Set<string>([
  "4,0", "3,1", "4,1", "5,1", "2,2", "3,2", "4,2", "5,2", "6,2", "3,3", "5,3", "2,4", "6,4",
  "10,1", "9,2", "10,2", "11,2", "10,3",
  "13,3", "12,4", "13,4", "14,4", "13,5",
  "13,6", "12,7", "13,7", "14,7", "13,8",
  "10,8", "9,9", "10,9", "11,9", "10,10",
]);

export function flagPixel(kind: FlagKind, u: number, v: number): string {
  // u, v in 0..1 across the flag (u from pole to fly edge)
  if (kind === "cn") {
    const x = Math.max(0, Math.min(CN_W - 1, Math.floor(u * CN_W)));
    const y = Math.max(0, Math.min(CN_H - 1, Math.floor(v * CN_H)));
    return CN_STARS.has(x + "," + y) ? "#ffde00" : "#de2910";
  }
  if (kind === "us") {
    if (u < 0.4 && v < 0.54) return (Math.floor(u * 20) % 2 === 1 && Math.floor(v * 13) % 2 === 1) ? "#ffffff" : "#1c2f7a";
    return Math.floor(v * 13) % 2 === 0 ? "#d0202a" : "#ffffff";
  }
  if (kind === "ru") return v < 1 / 3 ? "#ffffff" : v < 2 / 3 ? "#1c4fd8" : "#d8202a";
  // Union Jack (2:1): blue field, white + red saltires, white + red cross
  const e = v - 0.5, d = u - 0.5;
  const diagW = Math.abs(e - d) < 0.13 || Math.abs(e + d) < 0.13;
  const crossW = Math.abs(e) < 0.17 || Math.abs(d) < 0.085;
  const crossR = Math.abs(e) < 0.085 || Math.abs(d) < 0.042;
  // red saltire is offset (counterchanged) like the real flag
  const redDiag = (d < 0 && e < 0) || (d > 0 && e > 0) ? Math.abs(e - d - 0.07) < 0.045 || Math.abs(e + d - 0.07) < 0.045 : Math.abs(e - d + 0.07) < 0.045 || Math.abs(e + d + 0.07) < 0.045;
  if (crossR) return "#cf142b";
  if (crossW) return "#ffffff";
  if (redDiag && diagW) return "#cf142b";
  if (diagW) return "#ffffff";
  return "#1c2f7a";
}
export function drawFlagCloth(ctx: CanvasRenderingContext2D, kind: FlagKind, px: number, top: number, fw: number, fh: number, t: number, ph: number): void {
  // pixel-sampled cloth: each screen pixel takes the flag texel at its wave-shifted position, so stripes stay clean while the cloth ripples
  const amp = 2.2;
  for (let i = 0; i < fw; i++) {
    const f = (i + 0.5) / fw;
    const off = flagWave(t, f, ph, amp);
    const slope = Math.cos(t * 4.2 + ph - f * 5.2);
    const dark = slope < -0.35 && f > 0.15;
    const oy = Math.round(off);
    for (let j = -1; j <= fh; j++) {
      if (j === -1 || j === fh) { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(px + 1 + i, top + oy + j, 1, 1); continue; }
      const c = flagPixel(kind, f, (j + 0.5) / fh);
      ctx.fillStyle = dark ? shade(c, 0.78) : c;
      ctx.fillRect(px + 1 + i, top + oy + j, 1, 1);
    }
    if (i === fw - 1) { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(px + 2 + i, top + oy - 1, 1, fh + 2); }
  }
}
export function drawFlagpole(ctx: CanvasRenderingContext2D, cam: number, fp: FlagPole, t: number): void {
  const b = proj(fp.x, fp.y, 0, cam);
  const bx = Math.round(b[0]), by = Math.round(b[1]);
  const PH = 70;
  ellipse(ctx, bx + 2, by, 6, 2, "rgba(0,0,0,0.32)");
  ctx.fillStyle = "#5a5a64"; ctx.fillRect(bx - 2, by - 2, 5, 3);
  ctx.fillStyle = "#3a3a44"; ctx.fillRect(bx + 1, by - PH, 1, PH);
  ctx.fillStyle = "#e4e6ec"; ctx.fillRect(bx - 1, by - PH, 2, PH);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 1, by - PH, 1, PH);
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(bx - 1, by - PH - 3, 3, 3);
  drawFlagCloth(ctx, fp.kind, bx + 1, by - PH + 2, 32, 17, t, fp.y * 0.01);
}
export function drawPrideFlag(ctx: CanvasRenderingContext2D, bx: number, by: number, flip: boolean, t: number, vocal: boolean): void {
  // mini rainbow flag on a hand stick; waves harder while she shouts "FASCIST!"
  const hx = flip ? bx - 7 : bx + 7;
  const hy = by - 9;
  const top = hy - 20;
  ctx.fillStyle = "#3a2a1a";
  for (let k = 0; k <= 20; k++) ctx.fillRect(hx + (flip ? -Math.round(k * 0.12) : Math.round(k * 0.12)), hy - k, 1, 1);
  const amp = vocal ? 1.5 : 0.8;
  const w = 15, hgt = 9;
  for (let i = 0; i < w; i++) {
    const dy = Math.round(flagWave(t, (i + 0.5) / w, 1.3, amp));
    const x = flip ? hx - 1 - i : hx + 1 + i;
    for (let j = 0; j < hgt; j++) {
      ctx.fillStyle = PRIDE_COLS[Math.min(5, Math.floor(j * 6 / hgt))];
      ctx.fillRect(x, top + dy + j, 1, 1);
    }
  }
}

/* ================= FINAL MINT (fren-test): Antifa street NPCs, Karen "FASCIST!" pack, street makeovers, White Rabbit gate ================= */
// KAREN SCATTER: 1/2/3/4/5 Angry Karens on Levels 1-5, getting gradually more vocal (chance of "FASCIST!" instead of "MANAGER!",
// max shouts per Karen, re-shout cooldown, loudness). The 3 saved FASCIST! voices rotate round-robin so none repeats back-to-back.
export interface KarenVocal { chance: number; maxShouts: number; cd: number; vol: number; }
export const KAREN_VOCAL: KarenVocal[] = [
  { chance: 0.20, maxShouts: 1, cd: 3.6, vol: 0.82 }, // Level 1
  { chance: 0.35, maxShouts: 1, cd: 3.4, vol: 0.87 }, // Level 2
  { chance: 0.50, maxShouts: 1, cd: 3.2, vol: 0.91 }, // Level 3
  { chance: 0.65, maxShouts: 2, cd: 2.9, vol: 0.96 }, // Level 4
  { chance: 0.90, maxShouts: 2, cd: 2.6, vol: 1.00 }, // Level 5
];
export function karenVocal(id: number): KarenVocal { return KAREN_VOCAL[clamp(id - 1, 0, KAREN_VOCAL.length - 1)]; }
export let karenVoiceRR = 0;               // persists across levels / restarts so the rotation keeps cycling
export let lastFascistClip = -1;           // last FASCIST! clip actually played (Karen or Antifa Megaphone) so a Karen never repeats it back-to-back
export const FASCIST_CLIP0 = 12;           // voice element index of the first "FASCIST!" clip (after the 12 old-guy clips)
export const FASCIST_TRIM: number[] = [1, 1, 1]; // shrill / megaphone / raspy, boosted to cut cleanly through L2/L4/L5 gameplay music
export const AF_PAL: Record<string, string> = { ...HZ_PAL, "1": "#2a2a38", "2": "#3e3e50", "3": "#4e4e64", "4": "#24242f", "5": "#5a5a72", "6": "#b3202c", "7": "#7a121c" };
export const AF_ROWS: Record<string, string[]> = {
  antifaSign: ["....33333....", "...3111113...", "...1111111...", "...1SSSSS1...", "...1SeSeS1...", "...1KKKKK1...", "...1KKKKK1...", "....12221....", "...1211121...", "..S1211121S..", "..S.11111.S..", "....11111....", "....44.44....", "....44.44....", "....KK.KK...."],
  antifaMega: ["...1111111...", "..111111111..", "..11SSSSS11..", "..11KKKKK11..", "..115KK5K11..", "..11SSSSS11..", "..11666661...", "...676767....", "..116666611..", ".S11111111S..", ".S.1111111...", "...1111111...", "...44...44...", "...44...44...", "...KK...KK..."],
  antifaWall: ["....33333....", "...3111113...", "...1111111...", "...1SSSSS1...", "...1SeSeS1...", "...1KKKKK1...", "...1KKKKK1...", "....12221....", "...1211121.S.", "..S1211121S..", "..S.11111....", "....11111....", "....44.44....", "....44.44....", "....KK.KK...."],
};
export let AF_SPR: Record<string, HTMLCanvasElement> | null = null;
export let AF_RIM: Record<string, HTMLCanvasElement> | null = null;
export function afSprites(): [Record<string, HTMLCanvasElement>, Record<string, HTMLCanvasElement>] {
  if (!AF_SPR || !AF_RIM) {
    const o: Record<string, HTMLCanvasElement> = {}; const r: Record<string, HTMLCanvasElement> = {};
    for (const k of Object.keys(AF_ROWS)) {
      o[k] = makeSprite(AF_ROWS[k], AF_PAL);
      r[k] = makeSprite(AF_ROWS[k].map((row: string): string => row.replace(/[^.]/g, "Z")), { Z: "#c8b8ff" });
    }
    AF_SPR = o; AF_RIM = r;
  }
  return [AF_SPR, AF_RIM];
}
// twilight edge light: a soft lilac rim so black-bloc clothing reads on dusk pavement / road
export function drawRimmed(ctx: CanvasRenderingContext2D, kind: string, bx: number, by: number, flip: boolean): void {
  if (PARIS && kind !== "antifaWall" && drawCast(ctx, kind, bx, by, flip)) return;
  const [s, rim] = afSprites();
  ctx.globalAlpha = 0.6;
  drawSpriteAt(ctx, rim[kind], bx - 1, by, flip); drawSpriteAt(ctx, rim[kind], bx + 1, by, flip); drawSpriteAt(ctx, rim[kind], bx, by - 1, flip);
  ctx.globalAlpha = 1;
  drawSpriteAt(ctx, s[kind], bx, by, flip);
}
export function drawUmbrella(ctx: CanvasRenderingContext2D, ux: number, hem: number, half: number, dh: number): void {
  const top = hem - dh;
  for (let dx = -half; dx <= half; dx++) {
    const f = dx / half; const yt = Math.round(top + (hem - top) * f * f);
    ctx.fillStyle = Math.floor((dx + half) / 6) % 2 === 0 ? "#2e2e3e" : "#3e3e52"; ctx.fillRect(ux + dx, yt, 1, hem - yt);
    ctx.fillStyle = "#b8a8e8"; ctx.fillRect(ux + dx, yt - 1, 1, 1);
  }
  for (const rib of [-12, -6, 0, 6, 12]) line(ctx, [ux, top + 1], [ux + rib * half / 18, hem], "#5a5a74", 1);
  ctx.fillStyle = "#111118"; for (let k = -half; k < half; k += 6) ctx.fillRect(ux + k + 2, hem, 3, 1);
  ctx.fillStyle = "#c0c0c8"; ctx.fillRect(ux, top - 3, 1, 3);
}
export function drawAntifa(ctx: CanvasRenderingContext2D, h: Hz, bx: number, by: number, t: number): void {
  if (h.kind === "antifaSign") {
    drawRimmed(ctx, "antifaSign", bx, by, h.dir < 0);
    const cz = PARIS && castImg("blocsign") ? 1 : 0; // caricature holds his own blank placard: the Mk 1-style board rides on top of it
    if (!cz) { ctx.fillStyle = "#7a4a22"; ctx.fillRect(bx - 1, by - 40, 2, 22); }
    const sw = 40, sh = 13, st = cz ? by - 72 : by - 52;
    ctx.fillStyle = "#5a3a1a"; ctx.fillRect(bx - sw / 2 - 1, st - 1, sw + 2, sh + 2);
    ctx.fillStyle = "#c88a4a"; ctx.fillRect(bx - sw / 2, st, sw, sh);
    ctx.fillStyle = "#d8b27a"; ctx.fillRect(bx - sw / 2, st, sw, 2);
    ctx.fillStyle = "#111118"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(Math.floor(h.t / 1.8) % 2 === 0 ? "NO BIKES!" : "PROTEST!", bx, st + 7);
    if (!cz) { ctx.fillStyle = "#ffcc99"; ctx.fillRect(bx - 9, by - 19, 3, 2); ctx.fillRect(bx + 6, by - 19, 3, 2); }
    return;
  }
  if (h.kind === "antifaMega") {
    drawRimmed(ctx, "antifaMega", bx, by, false);
    if (PARIS && castImg("blocmega")) { // caricature brings his own red megaphone (points left): sound rings + bubble only
      const ph2 = (t * 3) % 1, cols2 = ["#ffd23f", "#ff8a1a", "#ff5ad8"];
      for (let i = 0; i < 3; i++) { const r = 4 + i * 3 + ph2 * 2; ctx.strokeStyle = cols2[i]; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx - 20, by - 47, r, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); }
      const sh2 = Math.floor(h.t / 1.6) % 2 === 0;
      /* extras: no speech bubble (main cast only) */
      return;
    }
    const mx = bx + 12, my = by - 19;
    ctx.fillStyle = "#111118"; ctx.beginPath(); ctx.moveTo(mx, my - 2); ctx.lineTo(mx + 9, my - 6); ctx.lineTo(mx + 9, my + 5); ctx.lineTo(mx, my + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#eef0f4"; ctx.beginPath(); ctx.moveTo(mx + 1, my - 1); ctx.lineTo(mx + 8, my - 4); ctx.lineTo(mx + 8, my + 3); ctx.lineTo(mx + 1, my + 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8202a"; ctx.fillRect(mx + 8, my - 5, 2, 10);
    const ph = (t * 3) % 1;
    const cols = ["#ffd23f", "#ff8a1a", "#ff5ad8"];
    for (let i = 0; i < 3; i++) {
      const r = 4 + i * 3 + ph * 2;
      ctx.strokeStyle = cols[i]; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx + 11, my, r, -0.9, 0.9); ctx.stroke();
    }
    const shout = Math.floor(h.t / 1.6) % 2 === 0;
    /* extras: no speech bubble (main cast only) */
    return;
  }
  // antifaWall: 2-wide black-umbrella wall with a BLOCKED! banner (paper it for +150 and they scatter)
  const knocked = h.hit;
  drawRimmed(ctx, "antifaWall", bx - 8, by, false);
  drawRimmed(ctx, "antifaWall", bx + 8, by, true);
  if (!knocked) {
    drawUmbrella(ctx, bx, by - 32, 19, 10);
    ctx.fillStyle = "#7a4a22"; ctx.fillRect(bx, by - 32, 1, 14);
    const bw = 40, bt = by - 22;
    ctx.fillStyle = "#111118"; ctx.fillRect(bx - bw / 2 - 1, bt - 1, bw + 2, 11);
    ctx.fillStyle = "#e8202a"; ctx.fillRect(bx - bw / 2, bt, bw, 9);
    ctx.fillStyle = "#ff5a5a"; ctx.fillRect(bx - bw / 2, bt, bw, 1);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("BLOCKED!", bx, bt + 5);
  } else {
    const k = clamp(1.4 - h.cd, 0, 1.4);
    if (k < 1.4) drawUmbrella(ctx, Math.round(bx - 10 - k * 40), Math.round(by - 40 - k * 60 + k * k * 18), 12, 7);
    /* extras: no speech bubble (main cast only) */
  }
}
export function karenShoutCheck(g: Game, h: Hz, ahead: number, clip: number): void {
  // within earshot: one shout as Perp Boy approaches (+ one more if he dawdles), never stacked (the voice bus plays one line at a time)
  const kv = karenVocal(g.stage.id);
  const isK = h.kind === "karen";
  const maxN = isK ? kv.maxShouts : 2, cd = isK ? kv.cd : 3.4;
  if (ahead < 170 && ahead > -30 && h.cd <= 0 && h.n < maxN) { h.n += 1; h.cd = cd; g.shoutQ.push(clip); }
}

/* ---- Level 2 MARKET MORNING dressing: striped awnings, produce crates, market stalls, bunting ---- */
export const AWN: [string, string][] = [["#e8202a", "#ffffff"], ["#2a6aff", "#ffffff"], ["#ffd23f", "#2e9a3c"]];
export const FRUIT: string[] = ["#e8202a", "#ff8a1a", "#5ad06a", "#ffd23f", "#8a3ad8", "#ff5ad2"];
export let DRESS = 0; // 2 = market, 4 = pub / high street (set per frame in render)
export function drawAwning(ctx: CanvasRenderingContext2D, cam: number, y: number, x0: number, x1: number, hTop: number, hBot: number, depth: number, cols: [string, string]): void {
  const n = Math.max(2, Math.round((x1 - x0) / 8));
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    poly(ctx, [proj(a, y, hTop, cam), proj(b, y, hTop, cam), proj(b, y - depth, hBot, cam), proj(a, y - depth, hBot, cam)], i % 2 === 0 ? cols[0] : cols[1]);
    poly(ctx, fY(cam, y - depth, a, b, hBot - 4, hBot), i % 2 === 0 ? shade(cols[0], 0.78) : shade(cols[1], 0.82));
  }
  line(ctx, proj(x0, y - depth, hBot - 4, cam), proj(x1, y - depth, hBot - 4, cam), "#111118", 1);
}
export function drawCrate(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, k: number): void {
  box(ctx, cam, x, x + 11, y - 9, y, 0, 6, "#a86a32", "#6a3a1a", "#8a5a2a");
  for (let i = 0; i < 6; i++) {
    const q = proj(x + 2 + (i % 3) * 3.5, y - 7 + Math.floor(i / 3) * 4, 7, cam);
    ctx.fillStyle = FRUIT[(k + (i > 2 ? 1 : 0)) % FRUIT.length]; ctx.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 1, 3, 2);
  }
}
export function dressMarket(ctx: CanvasRenderingContext2D, cam: number, lot: Lot): void {
  if (lot.kind === "haunted") return; // haunted side windows stay 100% clear for SMASH points
  const y0 = lot.yL + HY0; const k = lot.num % 3;
  drawAwning(ctx, cam, y0, -210, -142, 37, 27, 12, AWN[k]);
  for (let i = 0; i < 4; i++) drawCrate(ctx, cam, -207 + i * 16, y0 - 2, k + i);
}
export function drawStall(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, cols: [string, string], k: number): void {
  const posts: [number, number][] = [[x - 16, y + 7], [x + 16, y + 7]];
  for (const pp of posts) line(ctx, proj(pp[0], pp[1], 0, cam), proj(pp[0], pp[1], 30, cam), "#4a2a12", 2);
  box(ctx, cam, x - 16, x + 16, y - 7, y + 7, 0, 10, "#c88a4a", "#8a5a2a", "#a86a32");
  poly(ctx, fY(cam, y - 7, x - 16, x + 16, 2, 9), cols[0] === "#ffd23f" ? "#2e9a3c" : "#f4f1e8");
  for (let i = 0; i < 8; i++) {
    const q = proj(x - 13 + (i % 4) * 8, y - 4 + Math.floor(i / 4) * 7, 11, cam);
    ctx.fillStyle = FRUIT[(i + k) % FRUIT.length]; ctx.fillRect(Math.round(q[0]) - 2, Math.round(q[1]) - 2, 4, 3);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 2, 1, 1);
  }
  const front: [number, number][] = [[x - 16, y - 7], [x + 16, y - 7]];
  for (const pp of front) line(ctx, proj(pp[0], pp[1], 0, cam), proj(pp[0], pp[1], 26, cam), "#4a2a12", 2);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = x - 19 + (38 * i) / n, b = x - 19 + (38 * (i + 1)) / n;
    poly(ctx, [proj(a, y + 9, 35, cam), proj(b, y + 9, 35, cam), proj(b, y - 10, 28, cam), proj(a, y - 10, 28, cam)], i % 2 === 0 ? cols[0] : cols[1]);
    poly(ctx, fY(cam, y - 10, a, b, 24, 28), i % 2 === 0 ? shade(cols[0], 0.78) : shade(cols[1], 0.82));
  }
}
export function drawBunting(ctx: CanvasRenderingContext2D, cam: number, g: Game, t: number): void {
  const poles: number[] = g.lots.map((l: Lot): number => l.yL - 92); // midway between mailboxes, well clear of every delivery target
  poles.push(g.lots[g.lots.length - 1].yL + 98);
  const cols = ["#e8202a", "#ffd23f", "#2a6aff", "#3ee84a", "#ff5ad2", "#ffffff"];
  const X = -3;
  for (let i = 0; i < poles.length; i++) {
    const py = poles[i];
    if (py - cam < -260 || py - cam > 760) continue;
    line(ctx, proj(X, py, 0, cam), proj(X, py, 56, cam), "#e8e8e8", 2);
    ctx.fillStyle = "#e8202a"; const tp = proj(X, py, 58, cam); ctx.fillRect(Math.round(tp[0]) - 1, Math.round(tp[1]) - 1, 3, 3);
    if (i === poles.length - 1) continue;
    const ny = poles[i + 1];
    const seg = 14;
    let prev = proj(X, py, 54, cam);
    for (let s = 1; s <= seg; s++) {
      const f = s / seg; const yy = py + (ny - py) * f; const hh = 54 - Math.sin(f * Math.PI) * 14;
      const cur = proj(X, yy, hh, cam);
      line(ctx, prev, cur, "#f4f1e8", 1);
      const sway = Math.sin(t * 3 + s) * 0.8;
      ctx.fillStyle = cols[(s + i) % cols.length];
      ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cur[0], cur[1]); ctx.lineTo((prev[0] + cur[0]) / 2 + sway, (prev[1] + cur[1]) / 2 + 7); ctx.closePath(); ctx.fill();
      prev = cur;
    }
  }
}

/* ---- Level 4 PUB RUN dressing: pub fronts, takeaway neon, warm amber streetlamps ---- */
export const PUBS: string[] = ["THE CROWN", "RED LION", "KINGS HEAD", "THE PLOUGH", "ROSE & CROWN"];
export const TAKE: [string, string][] = [["KEBAB", "#5ff0ff"], ["CHIPPY", "#ff4fd0"], ["PIZZA", "#5ff0ff"], ["CURRY", "#ff4fd0"]];
export function shopKind(lot: Lot): number { return lot.num % 3 === 1 ? 1 : 0; } // 1 = takeaway, 0 = pub
export function dressPub(ctx: CanvasRenderingContext2D, cam: number, lot: Lot): void {
  const y0 = lot.yL + HY0; const s = HOUSE_STYLES[lot.kind];
  const haunted = lot.kind === "haunted";
  const take = shopKind(lot) === 1;
  const fh0 = haunted ? 29 : 34;
  poly(ctx, fY(cam, y0, HX0 + 2, HX1 - 2, fh0, fh0 + 10), take ? "#140a24" : (haunted ? "#3a0a10" : "#123a24"));
  poly(ctx, fY(cam, y0, HX0 + 2, HX1 - 2, fh0, fh0 + 1), take ? TAKE[lot.num % TAKE.length][1] : "#ffd23f");
  poly(ctx, fY(cam, y0, HX0 + 2, HX1 - 2, fh0 + 9, fh0 + 10), take ? TAKE[lot.num % TAKE.length][1] : "#ffd23f");
  const c = proj((HX0 + HX1) / 2, y0, fh0 + 5, cam);
  ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (take) { const tk = TAKE[lot.num % TAKE.length]; ctx.fillStyle = "#ffffff"; ctx.fillText(tk[0], Math.round(c[0]) + 1, Math.round(c[1]) + 1); ctx.fillStyle = tk[1]; ctx.fillText(tk[0], Math.round(c[0]), Math.round(c[1])); }
  else { const nm = haunted ? "THE OLD BELL" : PUBS[lot.num % PUBS.length]; ctx.fillStyle = "#000000"; ctx.fillText(nm, Math.round(c[0]) + 1, Math.round(c[1]) + 1); ctx.fillStyle = "#ffd870"; ctx.fillText(nm, Math.round(c[0]), Math.round(c[1])); }
  if (!haunted) {
    // big lit ground-floor shop / pub window (left of the door; door + SUN placard untouched)
    const [wx, wy, ww, wh] = screenRectY(cam, y0, -208, -146, 7, 29);
    ctx.fillStyle = "#1a1008"; ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
    ctx.fillStyle = take ? "#fff0c8" : "#ffb84a"; ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = take ? "#ffd870" : "#ff9a2a"; ctx.fillRect(wx, wy + wh - 5, ww, 5);
    ctx.fillStyle = "#1a1008"; for (let k = 1; k < 4; k++) ctx.fillRect(wx + Math.round((ww * k) / 4), wy, 1, wh);
    ctx.fillRect(wx, wy + Math.round(wh / 2), ww, 1);
    if (take) { ctx.fillStyle = "#c01818"; ctx.fillRect(wx + 3, wy + 3, 10, 6); ctx.fillStyle = "#ffffff"; ctx.fillRect(wx + 4, wy + 4, 8, 1); ctx.fillRect(wx + 4, wy + 6, 6, 1); }
    else { ctx.fillStyle = "#6a3a10"; for (let k = 0; k < 3; k++) ctx.fillRect(wx + 6 + k * 15, wy + wh - 9, 3, 4); }
    if (!take) {
      // hanging pub sign on an iron bracket
      line(ctx, proj(HX1, y0 - 1, 52, cam), proj(-60, y0 - 1, 52, cam), "#111118", 2);
      line(ctx, proj(HX1, y0 - 1, 44, cam), proj(-70, y0 - 1, 52, cam), "#111118", 1);
      const [sx, sy, sw2, sh2] = screenRectY(cam, y0 - 1, -77, -61, 33, 48);
      ctx.fillStyle = "#111118"; ctx.fillRect(sx - 1, sy - 1, sw2 + 2, sh2 + 2);
      ctx.fillStyle = "#7a1a1a"; ctx.fillRect(sx, sy, sw2, sh2);
      ctx.fillStyle = "#ffd23f"; ctx.fillRect(sx + 1, sy + 1, sw2 - 2, 1); ctx.fillRect(sx + 1, sy + sh2 - 2, sw2 - 2, 1);
      ctx.fillRect(sx + 4, sy + 6, 8, 3); ctx.fillRect(sx + 4, sy + 4, 2, 2); ctx.fillRect(sx + 7, sy + 3, 2, 3); ctx.fillRect(sx + 10, sy + 4, 2, 2);
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 5px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("PUB", sx + sw2 / 2, sy + sh2 - 4);
    }
  }
  void s;
}
export function drawNearLamp(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number): void {
  const b = proj(x, y, 0, cam); const tp = proj(x, y, 58, cam);
  ctx.fillStyle = "#1a1822"; ctx.fillRect(Math.round(b[0]) - 1, Math.round(tp[1]), 3, Math.round(b[1] - tp[1]));
  ctx.fillStyle = "#2a2838"; ctx.fillRect(Math.round(tp[0]), Math.round(tp[1]) - 1, 11, 3);
  ctx.fillStyle = "#ffc060"; ctx.fillRect(Math.round(tp[0]) + 6, Math.round(tp[1]) + 2, 5, 2);
}
export function pubGlow(ctx: CanvasRenderingContext2D, cam: number, lots: Lot[]): void {
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const lot of lots) {
    const y0 = lot.yL + HY0; const take = shopKind(lot) === 1; const haunted = lot.kind === "haunted";
    const c = proj((HX0 + HX1) / 2, y0, (haunted ? 29 : 34) + 5, cam);
    const col = take ? (TAKE[lot.num % TAKE.length][1] === "#5ff0ff" ? "95,240,255" : "255,79,208") : "255,200,110";
    const g1 = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 48);
    g1.addColorStop(0, "rgba(" + col + "," + (take ? 0.34 : 0.18) + ")"); g1.addColorStop(1, "rgba(" + col + ",0)");
    ctx.fillStyle = g1; ctx.fillRect(c[0] - 48, c[1] - 48, 96, 96);
    if (!haunted) {
      const w = proj(-177, y0 - 6, 0, cam);
      ctx.save(); ctx.translate(w[0], w[1]); ctx.scale(1.8, 0.55);
      const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
      g2.addColorStop(0, "rgba(255,180,80,0.30)"); g2.addColorStop(1, "rgba(255,180,80,0)");
      ctx.fillStyle = g2; ctx.fillRect(-26, -26, 52, 52); ctx.restore();
    }
    const ly = lot.yL + 150; const tp = proj(-4, ly, 58, cam); const gp = proj(10, ly, 0, cam);
    const g3 = ctx.createRadialGradient(tp[0] + 8, tp[1] + 3, 0, tp[0] + 8, tp[1] + 3, 16);
    g3.addColorStop(0, "rgba(255,190,90,0.6)"); g3.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = g3; ctx.fillRect(tp[0] - 10, tp[1] - 14, 36, 36);
    ctx.save(); ctx.translate(gp[0], gp[1]); ctx.scale(1.7, 0.6);
    const g4 = ctx.createRadialGradient(0, 0, 0, 0, 0, 36);
    g4.addColorStop(0, "rgba(255,170,70,0.26)"); g4.addColorStop(1, "rgba(255,170,70,0)");
    ctx.fillStyle = g4; ctx.fillRect(-36, -36, 72, 72); ctx.restore();
  }
  ctx.restore();
}

/* ---- Level 5 finish: White Rabbit (Option A) waiting by the locked LEVEL 6 gate, purely scenic past the finish line ---- */
export const RB_PAL: Record<string, string> = { K: "#0c0c12", w: "#f6f6fa", l: "#c8ced8", L: "#a8aebc", p: "#ff8ad8", r: "#e02828", v: "#c8303a", V: "#8e1c26", y: "#ffd23f", Y: "#fff0a0", o: "#c8901a", O: "#8a6008" };
export const RB_ROWS: string[] = [
  ".....KK.....KK....", "....KppK...KppK...", "....KppK...KppK...", "....KppK...KppK...", "....KpwpK..KpwpK..", "....KpwwK..KwwpK..",
  ".....KwwKKKKwwK...", "....KwwwwwwwwwwK..", "...KwwwwwwwwwwwwK.", "..KKrwwwwwwwwwwwK.", ".KwwwwwwwwwwwwwwK.", ".KpwwwwwwwwwwwwwK.",
  "..KKwwwwwwwwwwwK..", "...KwwwwwwwwwwK...", "....KwwwwwwwwK....", "....KwwwwwwwwK....", "...KwwvvvvvvwwK...", "..KwwwvyvvvyvwwK..",
  ".KwwwwvyyvyyvwwK..", ".KwwwKvyvvvvvwwK..", ".KlwwKvyyvyyvKyoyK", "..KK.KvyyyyyvKoyoK", ".....KvyyyyyvKKyKK", ".....KVyyyyyVK.K..",
  ".....KVvvvvvVK....", ".....KVVVVVVVK....", "....KwwwwKwwwwK...", "...KwwwwwKwwwwwK..", "...KlllllKlllllK..", "....KKKKK.KKKKK...",
];
export let RB_SPR: HTMLCanvasElement | null = null;
export function drawRabbitGate(ctx: CanvasRenderingContext2D, cam: number, len: number, t: number, egg?: ChinaEgg | null, signText: string = "LEVEL 6", rabbitX: number = -24): void {
  // Option A (t289u layout): the gate sits well back from the finish banner, a brick wall + dark hedge seals the street on both sides,
  // and the White Rabbit stands on the FAR side, peering back through the bars (rabbit drawn first, then the gate in front of him)
  const GY = len + 130;
  const a = proj(-60, GY, 0, cam); const b = proj(134, GY, 0, cam);
  const x0 = Math.round(a[0]), x1 = Math.round(b[0]), base = Math.round(a[1]), gh = 46;
  // the sealed-off street beyond the gate fades into a dark void (no road carries on past the wall)
  gq(ctx, cam, -1200, 1200, GY, GY + 900, "#141026");
  gq(ctx, cam, -1200, 1200, GY, GY + 14, "#1e1836");
  // 1) the White Rabbit, behind the gate
  if (!RB_SPR) RB_SPR = makeSprite(RB_ROWS, RB_PAL);
  const r = proj(rabbitX, GY + 22, 0, cam); const cx = Math.round(r[0]), rb = Math.round(r[1]);
  const hop = Math.round(Math.abs(Math.sin(t * 2.2)) * 1.5);
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const gl = ctx.createRadialGradient(cx, rb - 15, 0, cx, rb - 15, 28);
  gl.addColorStop(0, "rgba(255,255,255,0.38)"); gl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gl; ctx.fillRect(cx - 28, rb - 43, 56, 56);
  ctx.restore();
  ellipse(ctx, cx, rb, 10, 2.5, "rgba(0,0,0,0.4)");
  const RW = Math.round(RB_SPR.width * 1.5), RH = Math.round(RB_SPR.height * 1.5);
  ctx.drawImage(RB_SPR, cx - Math.round(RW / 2), rb - RH - hop, RW, RH);
  // glowing pocket watch
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const wg = ctx.createRadialGradient(cx + 11, rb - 14 - hop, 0, cx + 11, rb - 14 - hop, 8);
  wg.addColorStop(0, "rgba(255,220,90,0.7)"); wg.addColorStop(1, "rgba(255,220,90,0)");
  ctx.fillStyle = wg; ctx.fillRect(cx + 3, rb - 22 - hop, 16, 16); ctx.restore();
  if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = "#ffffff"; ctx.fillRect(cx + 11, rb - 15 - hop, 1, 1); }
  // 2) brick wall + dark hedge sealing off BOTH sides of the gate (left across the lawns, right across the whole road)
  const wallH = 34;
  const walls: [number, number][] = [[-330, -60], [134, 400]];
  for (const w of walls) {
    const L0 = proj(w[0], GY, 0, cam), R0 = proj(w[1], GY, 0, cam);
    const wx0 = Math.round(L0[0]), wx1 = Math.round(R0[0]);
    ctx.fillStyle = "#4a1e1a"; ctx.fillRect(wx0, base - wallH, wx1 - wx0, wallH);
    for (let row = 0; row < wallH / 5; row++) {
      const yy = base - wallH + row * 5;
      ctx.fillStyle = "#2a100e"; ctx.fillRect(wx0, yy, wx1 - wx0, 1);
      for (let bx = wx0 + (row % 2 === 0 ? 0 : 5); bx < wx1; bx += 10) { ctx.fillRect(bx, yy, 1, 5); ctx.fillStyle = "#6a2a22"; ctx.fillRect(bx + 1, yy + 1, 8, 1); ctx.fillStyle = "#2a100e"; }
    }
    ctx.fillStyle = "#8a8094"; ctx.fillRect(wx0, base - wallH - 3, wx1 - wx0, 3);
    // dark hedge spilling over the top
    for (let hx = wx0; hx < wx1; hx += 5) {
      const hh = 6 + ((hx * 7) % 5);
      ctx.fillStyle = "#0e2a1e"; ctx.fillRect(hx, base - wallH - 3 - hh, 6, hh);
      ctx.fillStyle = "#1e4a34"; ctx.fillRect(hx + 1, base - wallH - 3 - hh, 3, 2);
    }
  }
  // 3) the wrought-iron gate IN FRONT of the rabbit
  for (const px of [x0, x1 - 6]) {
    ctx.fillStyle = "#0a0a10"; ctx.fillRect(px - 1, base - gh - 12, 9, gh + 13);
    ctx.fillStyle = "#3a3452"; ctx.fillRect(px, base - gh - 11, 7, gh + 11);
    ctx.fillStyle = "#6a6490"; ctx.fillRect(px, base - gh - 11, 2, gh + 11);
    ctx.fillStyle = "#0a0a10"; ctx.fillRect(px - 2, base - gh - 15, 11, 4);
    ctx.fillStyle = "#7a74a0"; ctx.fillRect(px - 1, base - gh - 14, 9, 2);
  }
  ctx.fillStyle = "#15151f";
  for (const yy of [base - gh + 5, base - 7]) ctx.fillRect(x0 + 6, yy, x1 - x0 - 12, 3);
  ctx.fillRect(x0 + 6, base - gh + 1, x1 - x0 - 12, 2);
  ctx.fillStyle = "#6a6a90"; for (const yy of [base - gh + 5, base - 7]) ctx.fillRect(x0 + 6, yy, x1 - x0 - 12, 1);
  for (let x = x0 + 9; x < x1 - 8; x += 6) {
    ctx.fillStyle = "#15151f"; ctx.fillRect(x, base - gh + 1, 2, gh - 1);
    ctx.fillStyle = "#4a4a6a"; ctx.fillRect(x, base - gh + 1, 1, gh - 1);
    ctx.fillStyle = "#15151f"; ctx.beginPath(); ctx.moveTo(x - 2, base - gh + 1); ctx.lineTo(x + 3, base - gh + 1); ctx.lineTo(x + 1, base - gh - 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#aaaad0"; ctx.fillRect(x + 1, base - gh - 4, 1, 1);
  }
  const lx = Math.round((x0 + x1) / 2), ly = base - Math.round(gh / 2);
  for (let dx = -18; dx <= 18; dx++) { ctx.fillStyle = dx % 2 === 0 ? "#d0d0e0" : "#707088"; ctx.fillRect(lx + dx, ly - 4 + Math.floor(Math.abs(dx) / 5), 1, 1); }
  ctx.strokeStyle = "#e0e0ea"; ctx.lineWidth = 1; ctx.strokeRect(lx - 3.5, ly - 8.5, 7, 6);
  ctx.fillStyle = "#0c0c12"; ctx.fillRect(lx - 6, ly - 3, 13, 11);
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(lx - 5, ly - 2, 11, 9);
  ctx.fillStyle = "#fff0a0"; ctx.fillRect(lx - 5, ly - 2, 11, 1);
  ctx.fillStyle = "#3a1a00"; ctx.fillRect(lx, ly + 1, 1, 3);
  // LEVEL 6 sign on the left gate post
  const sx = x0 - 26, stp = base - 27; // hung on the brick wall beside the gate
  ctx.font = "bold 7px monospace"; const sw = Math.ceil(ctx.measureText(signText).width) + 8;
  ctx.fillStyle = "#5a2a1a"; ctx.fillRect(sx - sw / 2 - 1, stp - 1, sw + 2, 12);
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(sx - sw / 2, stp, sw, 10);
  ctx.fillStyle = "#3a1a00"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(signText, sx, stp + 5);
  // sneaky smaller PRC flag on one brick wall, rolled once per Level 5 run
  if (egg) {
    const span: [number, number] = egg.side === "left" ? [-330, -60] : [134, 400];
    const Lw = proj(span[0], GY, 0, cam);
    const Rw = proj(span[1], GY, 0, cam);
    const mountX = Math.round(Lw[0] + (Rw[0] - Lw[0]) * egg.u);
    const mountY = base - 16;
    const tipX = mountX + 12;
    const tipY = mountY - 7;
    ctx.fillStyle = "#1a1a22";
    ctx.fillRect(mountX - 3, mountY - 3, 6, 7);
    ctx.fillStyle = "#9a9aa8";
    ctx.fillRect(mountX - 2, mountY - 2, 4, 5);
    ctx.strokeStyle = "#ececf4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mountX, mountY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = "#ffde00";
    ctx.fillRect(tipX - 1, tipY - 2, 3, 3);
    drawFlagCloth(ctx, "cn", tipX, tipY - 1, CN_W, CN_H, t, 1.7);
  }
  // 4) FOLLOW ME... bubble clear above the gate spikes
  bubble(ctx, "FOLLOW ME...", cx + 4, Math.min(rb - RH - 8, base - gh - 10), "#6a1a8a");
}

export function drawStreetLamp(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number): void {
  const b = proj(x, y, 0, cam); const tp = proj(x, y, 58, cam);
  ctx.fillStyle = "#2a2838"; ctx.fillRect(Math.round(b[0]) - 1, Math.round(tp[1]), 3, Math.round(b[1] - tp[1]));
  ctx.fillStyle = "#3a3850"; ctx.fillRect(Math.round(tp[0]) - 9, Math.round(tp[1]) - 1, 10, 3);
  ctx.fillStyle = "#fff0b0"; ctx.fillRect(Math.round(tp[0]) - 10, Math.round(tp[1]) + 2, 5, 2);
}
export function lampGlow(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number): void {
  const tp = proj(x, y, 58, cam); const gp = proj(x - 16, y, 0, cam);
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const g1 = ctx.createRadialGradient(tp[0] - 8, tp[1] + 3, 0, tp[0] - 8, tp[1] + 3, 16);
  g1.addColorStop(0, "rgba(255,230,150,0.55)"); g1.addColorStop(1, "rgba(255,230,150,0)");
  ctx.fillStyle = g1; ctx.fillRect(tp[0] - 26, tp[1] - 14, 36, 36);
  ctx.save(); ctx.translate(gp[0], gp[1]); ctx.scale(1.6, 0.6);
  const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
  g2.addColorStop(0, "rgba(255,200,110,0.20)"); g2.addColorStop(1, "rgba(255,200,110,0)");
  ctx.fillStyle = g2; ctx.fillRect(-40, -40, 80, 80);
  ctx.restore(); ctx.restore();
}

export function attract(g: Game, dt: number): void {
  g.time += dt; g.py += 28 * dt; g.pedal += 28 * dt; g.px = 14 + Math.sin(g.time * 0.7) * 10;
  if (g.py > 1000) g.py = 0;
  updateFx(g, dt);
}

/* ================= Audio (Web Audio synth, no files) ================= */
// Arcade SFX go through a dip gain (-3 dB while an old man talks) into the shared master limiter; falls back to the raw output before unlock.
export const sfxOutMap = new WeakMap<AudioContext, AudioNode>();
export function outFor(ac: AudioContext): AudioNode { return sfxOutMap.get(ac) || ac.destination; }
export function tone(ac: AudioContext, f: number, dur: number, type: OscillatorType, vol: number, at: number, f2?: number): void {
  const o = ac.createOscillator();
  const gn = ac.createGain();
  const t0 = ac.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2 !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  gn.gain.setValueAtTime(0.0001, t0);
  gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn); gn.connect(outFor(ac));
  o.start(t0); o.stop(t0 + dur + 0.03);
}
export function noise(ac: AudioContext, dur: number, vol: number, ftype: BiquadFilterType, freq: number, at: number, freq2?: number): void {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const fl = ac.createBiquadFilter();
  const t0 = ac.currentTime + at;
  fl.type = ftype;
  fl.frequency.setValueAtTime(freq, t0);
  if (freq2 !== undefined) fl.frequency.exponentialRampToValueAtTime(freq2, t0 + dur);
  const gn = ac.createGain();
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl); fl.connect(gn); gn.connect(outFor(ac));
  src.start(t0); src.stop(t0 + dur + 0.03);
}
export function playSound(ac: AudioContext, n: SoundName): void {
  switch (n) {
    case "whistle": tone(ac, 2700, 0.09, "square", 0.06, 0, 3000); tone(ac, 2800, 0.2, "square", 0.06, 0.12, 2500); break;
    case "splash": noise(ac, 0.35, 0.3, "highpass", 1800, 0, 600); break;
    case "throw": noise(ac, 0.18, 0.22, "bandpass", 600, 0, 2600); tone(ac, 880, 0.08, "square", 0.03, 0, 1400); break;
    case "thwack": noise(ac, 0.1, 0.45, "lowpass", 900, 0); tone(ac, 150, 0.12, "square", 0.1, 0, 60); break;
    case "thud": noise(ac, 0.08, 0.28, "lowpass", 500, 0); break;
    case "plop": noise(ac, 0.06, 0.14, "lowpass", 400, 0); break;
    case "fart": tone(ac, 92, 0.42, "sawtooth", 0.11, 0, 58); tone(ac, 120, 0.2, "square", 0.05, 0.05, 70); noise(ac, 0.4, 0.12, "lowpass", 320, 0, 160); break;
    case "bonk": tone(ac, 520, 0.09, "square", 0.16, 0, 140); noise(ac, 0.07, 0.35, "lowpass", 1100, 0); tone(ac, 1568, 0.28, "triangle", 0.16, 0.06); tone(ac, 2093, 0.34, "sine", 0.09, 0.1); break;
    case "ding": tone(ac, 1318, 0.5, "triangle", 0.22, 0); tone(ac, 1975, 0.6, "sine", 0.14, 0.07); break;
    case "smash":
      noise(ac, 0.4, 0.4, "highpass", 2500, 0);
      for (let i = 0; i < 5; i++) tone(ac, 2000 + Math.random() * 3000, 0.08, "square", 0.04, i * 0.045);
      break;
    case "pickup": [660, 880, 1320].forEach((f: number, i: number) => tone(ac, f, 0.09, "square", 0.08, i * 0.07)); break;
    case "crash": noise(ac, 0.55, 0.55, "lowpass", 1400, 0, 120); tone(ac, 220, 0.5, "sawtooth", 0.12, 0, 40); break;
    case "bark": tone(ac, 420, 0.09, "square", 0.09, 0, 220); tone(ac, 380, 0.1, "square", 0.09, 0.13, 200); break;
    case "honk": tone(ac, 392, 0.24, "square", 0.06, 0); tone(ac, 330, 0.24, "square", 0.06, 0); break;
    case "empty": tone(ac, 200, 0.12, "square", 0.08, 0, 120); break;
    case "start": [523, 659, 784, 1046].forEach((f: number, i: number) => tone(ac, f, 0.1, "square", 0.08, i * 0.09)); break;
    case "fanfare": {
      const notes: number[] = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((f: number, i: number) => tone(ac, f, i === notes.length - 1 ? 0.6 : 0.12, "square", 0.08, i * 0.12));
      tone(ac, 659, 0.6, "triangle", 0.1, 0.72); tone(ac, 784, 0.6, "triangle", 0.1, 0.72);
      break;
    }
    case "gameover": [392, 330, 262, 196].forEach((f: number, i: number) => tone(ac, f, 0.28, "triangle", 0.16, i * 0.26)); break;
  }
}

/* ================= Sprites ================= */
/* Frog head redraw (17 Dec 2026, TM cleanup): 100% original Option A "flat-cap gaffer" replaces the old pixel frog head.
   head = rider view (3/4, looking forward-right along the ride; flips with the rider when he turns),
   headFront = front view for the title screen, lives icons and leaderboard. Visual only: no audio touched.
   Until the PNGs load, the old pixel head is drawn as the fallback. */
type HeadArt = HTMLCanvasElement & { __frogArt?: boolean };
function loadFrogArt(c: HTMLCanvasElement, src: string): void {
  if (typeof Image === "undefined") return;
  const img = new Image();
  img.onload = (): void => {
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext("2d"); if (!x) return;
    x.clearRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    (c as HeadArt).__frogArt = true;
  };
  img.src = src;
}
function isFrogArt(c: HTMLCanvasElement): boolean { return !!(c as HeadArt).__frogArt; }
/** draw the new head art fitted to height h, centred on cx, bottom edge at "bottom"; smoothing on only for this draw */
function drawFrogArt(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, cx: number, bottom: number, h: number): void {
  const w = h * img.width / img.height;
  const sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, cx - w / 2, bottom - h, w, h);
  ctx.imageSmoothingEnabled = sm;
}
const FROG_RIDER_H = 23;   // rider head height in game px (old pixel head box was 19 tall; mock-up was ~31, Gavin: "slightly big")
const FROG_TITLE_H = 66;   // title head height (old box 61 tall, but the new portrait head is narrower)

export const HEAD_PAL: Record<string, string> = {
  a: "#0e2812", b: "#58a038", c: "#8cc854", d: "#ffffff", e: "#000000", f: "#3a762c", g: "#d04c54", h: "#962c3c",
};
export const HEAD_ROWS: string[] = [
  "........aaaa....aaaaa....",
  "......aabbbbbbaabbbbbbaa.",
  ".....abbccbbbbbabbbbbbba.",
  "....aaaaaaaabbaaaaaaaaba.",
  "...aaddddddabbaddddddaba.",
  "..abaddddeeabbaddddeeaba.",
  "..abaddddeeabbaddddeeaba.",
  "..abaaaaaaaabbaaaaaaaaba.",
  "..abbfffbbbbbbbbbbbbbba..",
  ".abbbbbbbbbbbbbbbbbbba...",
  ".abbbgggggggggggggggggga.",
  ".abbgggaaaaaaaaaaaaaaggga",
  ".abggggggggggggggggggggga",
  ".abgggggggggggggggggggga.",
  "..abghhggggggggggggghha..",
  "..abbahhhhhhhhhhhhhha....",
  "...affbbbbbbbbbbbbffa....",
  "....aafffffffffffaaa.....",
  "......aaaaaaaaaaa........",
];
export const DOG_PAL: Record<string, string> = { B: "#f6f0f6", b: "#e0a8d0", K: "#111111", R: "#ff4d6d", W: "#ffffff" };
export const DOG_TOP: string[] = [
  "........bb..",
  ".......bBBb.",
  ".......BKBBK",
  "..b....BBBBB",
  ".bB....BBRR.",
  ".BBBBBBBB...",
  "..BBBBBBB...",
];
export function makeSprite(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const w = rows.reduce((m: number, r: string) => Math.max(m, r.length), 0);
  c.width = w; c.height = rows.length;
  const x = c.getContext("2d");
  if (!x) return c;
  rows.forEach((r: string, j: number) => {
    for (let i = 0; i < r.length; i++) {
      const ch = r.charAt(i);
      const col = pal[ch];
      if (ch === "." || !col) continue;
      x.fillStyle = col; x.fillRect(i, j, 1, 1);
    }
  });
  return c;
}
/* ================= Old men (1985 pixel art: Flat-Cap, Zimmer, Slippers & Robe, Bowler) ================= */
export const MAN_SPEED: number[] = [16, 9, 14, 12];
// shuffle-chase speed (lateral px/s): Flat-Cap, Zimmer (slowest), Slippers & Robe (feistiest), Bowler
export const MAN_CHASE: number[] = [24, 17, 31, 21];
export const MAN_STUN = 2.4;
// the Crazy Old Fella (Stage 2): 1.35x every old-man speed (pacing, up-street burst chase, lateral swerve), wider aggro, holds a slightly tighter gap
export const CRAZY_MUL = 1.35;
export const CRAZY_CHARGE = 14;    // px/s he rushes back down the street toward an approaching rider (closing speed ~76 px/s at cruise)
export const CRAZY_AGGRO = 265;    // starts the chase this many px before Pepiboy (a normal old man wakes at ~230, when fully on screen)
export const BRICK_HX = 8;         // brick pile collision half-width (x) / half-depth (y)
export const BRICK_HY = 9;
export const GRUMP_STAND = 6;      // the grumpy old guy barely shuffles forward while Pepiboy rides up to him (he holds his ground on the pavement)
export const TURD_HX = 6;          // small dog turds on the curb: tiny hit box
export const TURD_HY = 6;
export const BAR_HX = 12;          // roadworks barrier: x 2..26 blocked, so the lawn side (x <= 1) and the curb/road side (x >= 27) are clear lanes
export const BAR_HY = 7;
// halfway chasers: up-street speeds (px/s). Pepiboy cruises at 62, brakes to 30, sprints to 110.
export const CHASE_UP = 57;        // following speed just under Pepiboy's cruise, once he is nicely behind
export const CHASE_CATCH = 70;     // when he has dropped well behind, to get back near (on screen)
export const CHASE_AHEAD = 40;     // strolling speed when level / ahead of Pepiboy
export const CHASE_DROP = 44;      // when he is closer behind than the holding gap
export const CHASE_HOLD_GAP = 62;  // fair following distance behind Pepiboy
// Locked final-mint audio mix (Sound Mixing Desk screenshots)
export const MIX_MASTER = 1.0;
export const MIX_MUSIC = 1.0;
export const BGM_GAIN = 5.0;   // SOUND-MATCH: bed = source x0.8 like the trailer (music files are ~-15 LUFS)
export const BGM_PLAY_LEVEL = 1.0;   // gameplay: instrumental at 55% of full (down 45%) so SFX, barks, old-guy lines and the stinger stay clear
export const BGM_FULL_LEVEL = 0.386; // title/menu bed deliberately kept at the perfected Mk 1 level (0.386 x BGM_GAIN 5.0 = old 0.309)    // scoreboard / results / title screen: full instrumental volume
export const BGM_SWITCH_S = 0.35;    // dual-track music: Dark Noir (menus / results / Top 5) <-> 12/21 CB instrumental (gameplay) crossfade time
// Level 5 (Chaos Street) ONLY: the 12/21 instrumental starts as a moody whisper and swells up to the agreed gameplay volume (factor 1.0 = the normal BGM_GAIN fader x BGM_PLAY_LEVEL bus)
export const L5_BGM_START = 0.6;    // fader factor at the very start of Level 5 (14% of the agreed volume: audible whisper, not silence)
export const L5_BGM_FULL_AT = 0.75;  // reaches 100% of the agreed volume at 75% of the street length (~1875 of 2500 units, roughly 30 s at base speed)
export function l5BgmFactor(py: number, length: number): number {
  const t = clamp(py / Math.max(1, length * L5_BGM_FULL_AT), 0, 1);
  return L5_BGM_START + (1 - L5_BGM_START) * t * t * (3 - 2 * t); // smoothstep ease: gentle start, gentle landing
}
export const BGM_LEVEL_RAMP_S = 0.38; // smooth swell / dip between the two levels       // Stage 2 BGM MP3 trim into the music bus (matched by ear/LUFS to the old synth level)
export const STINGER_GAIN = 0.345; // 12/21 stinger keeps its CURRENT level (old file, old gain) until Gavin approves the louder one
export const SYNTH_FADER = 0.53;   // built-in L1 synth stays exactly as loud as now (bus is now 0.16 vs old 0.085)
export const MIX_OUT_TRIM = 0.7;  // final output trim after the limiter (-3 dB): measured whole-mix -11.8 LUFS / peak -0.7 dBFS without it, trailer target -14 LUFS / peak <= -3 dBFS
export const MIX_VOICE = 1.0;     // Star Wars droid clips are baked ~10 dB hotter than the old Toon Gremlin clips: 0.74 x 0.376 (-8.5 dB trim) keeps them just below the arcade SFX
export const MIX_DUCK = 0.355;      // music dips cleanly to 0.32 (~-10 dB) while any NPC voice plays so L1-L4 voices pop like L5
export const DUCK_IN_S = 0.08;     // ...over 60 ms
export const DUCK_OUT_S = 0.30;    // ...and recovers to 1.0 over 350 ms when the line ends
export const MIX_SFX_DIP = 0.50;   // arcade SFX dip ~-3 dB while a voice line is playing
export const VOICE_HP_HZ = 90;    // high-pass on the voice bus so his words cut through without muddying the bass
export const VOICE_STALE_MS = 1200; // a pending line older than this is dropped (only the newest pending line is kept)
export const VOICE_GAP_MS = 600;   // breather after a line before the next one fires
// per-clip loudness trim (ebur128 integrated LUFS, normalised to -16.3 LUFS) so all 12 clips sit evenly in the mix
export const VOICE_TRIM: number[] = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
export const VOICE_RATE = 1.0;     // droid clips have the locked 0.79x tape speed baked in, so play them at 1.0x
/* 12-clip unified rotation (100% original audio): clips 0-5 = deep Star Wars droid (baked 0.79x D0 G26, droid_01-06),
   clips 6-11 = halfway match (+7 semitones, same EQ match, half_01-06). Clip n and n+6 say the same line.
   Clips 0 and 6 are both "hairy legs". HAIRY LEGS PACING: once per ad-break / run cycle (hairyFullVolUsedSinceAd) the signature
   "hairy legs" line opens a run at FULL voice volume (1.0x MIX_VOICE). Extra hairy-legs mutters scatter mid-street at HALF volume
   (0.5x MIX_VOICE): ~32% eligibility per non-first old man, never back-to-back, max one per run, and when a full-volume one is also
   in the run the half-volume one uses the other voice variant (no exact clip repeats). Other old men draw distinct lines from a
   rotating shuffled bag of the 10 non-hairy clips, and a run never opens with the line that was just heard. */
export const HAIRY_CLIPS: number[] = [0, 6];
export const VOICE_POOL: number[] = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11];
export const HAIRY_FULL_VOL = 1.0;        // signature between-ads hairy legs: 1.0x of MIX_VOICE
export const HAIRY_HALF_VOL = 0.5;        // scattered extra hairy legs: 0.5x of MIX_VOICE
export const HAIRY_SCATTER_CHANCE = 0.32; // per eligible (non-first, not next to another hairy) old man
export const AD_BREAK_FALLBACK_RUNS = 3;  // standalone build has no ad network: a "break" is simulated every 3 runs (X-playable calls resetAdBreakHairyFlag() directly instead)
export let hairyFullVolUsedSinceAd = false; // true once the full-volume signature line has actually played in this ad-break cycle
export let runsSinceAdBreak = 0;
export function resetAdBreakHairyFlag(): void { hairyFullVolUsedSinceAd = false; runsSinceAdBreak = 0; }
export const HAIRY_KEY = "pepiboy.hairylegs.heard.v1";
export let hairyHeardMem = false; // module-state fallback when storage is unavailable
export function hairyHeard(): boolean {
  if (hairyHeardMem) return true;
  try { return window.localStorage.getItem(HAIRY_KEY) === "1"; } catch { return false; }
}
export function markHairyHeard(): void {
  hairyHeardMem = true;
  try { window.localStorage.setItem(HAIRY_KEY, "1"); } catch { /* storage unavailable */ }
}
/* Stage 2 voice rotation: a persistent 6-statement shuffle bag. Every old-guy trigger takes the NEXT statement; all 6 statements are used before any repeats,
   and the same statement never comes up back-to-back across a refill. Clip n and n+6 are the same statement in two takes, which alternate per statement. */
export const LINE_BAG_KEY = "perpboy_v5_linebag";
export let lineBagMem: { bag: number[]; last: number } = { bag: [], last: -1 };
export const lineTakeFlip: boolean[] = [false, false, false, false, false, false];
export function loadLineBag(): { bag: number[]; last: number } {
  try {
    const raw = window.localStorage.getItem(LINE_BAG_KEY);
    if (raw) {
      const o = JSON.parse(raw) as { bag?: number[]; last?: number };
      const bag = Array.isArray(o.bag) ? o.bag.filter((x: number): boolean => Number.isInteger(x) && x >= 0 && x < 6) : [];
      return { bag, last: typeof o.last === "number" ? o.last : -1 };
    }
  } catch { /* storage unavailable: module state below */ }
  return { bag: lineBagMem.bag.slice(), last: lineBagMem.last };
}
export function saveLineBag(st: { bag: number[]; last: number }): void {
  lineBagMem = { bag: st.bag.slice(), last: st.last };
  try { window.localStorage.setItem(LINE_BAG_KEY, JSON.stringify(st)); } catch { /* storage unavailable */ }
}
/* returns the next statement (0 = Hairy Legs ... 5); frontHairy pulls Hairy Legs to the front of the CURRENT bag (never breaks the bag) */
export function drawLine(frontHairy: boolean): number {
  const st = loadLineBag();
  if (st.bag.length === 0) {
    st.bag = shuffledClips([0, 1, 2, 3, 4, 5]);
    if (st.bag[0] === st.last) { const t = st.bag[0]; st.bag[0] = st.bag[1]; st.bag[1] = t; }
  }
  if (frontHairy && st.last !== 0) {
    const hi = st.bag.indexOf(0);
    if (hi > 0) { st.bag.splice(hi, 1); st.bag.unshift(0); }
  }
  const line = st.bag.shift() as number;
  st.last = line;
  saveLineBag(st);
  return line;
}
export function takeFor(line: number): number {
  lineTakeFlip[line] = !lineTakeFlip[line];
  return line + (lineTakeFlip[line] ? 6 : 0);
}
export function shuffledClips(a: number[]): number[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = r[i]; r[i] = r[j]; r[j] = t; }
  return r;
}
/* True only when the old man's whole sprite is drawn inside the 384x480 play canvas, below the score HUD.
   Mirrors render(): cam = py - AHEAD, proj(), sprite drawn 2x from (bx - w, by - 2h) to (bx + w, by). */
export function manOnScreen(x: number, y: number, py: number): boolean {
  const cam = py - AHEAD;
  const sx = AX + x + (y - cam) * DX;
  const sy = AY + (y - cam) * DY;
  const by = sy + 2;
  const halfW = 15;   // sprite is 14 px wide, drawn at 2x -> 14 px each side, plus outline margin
  const sprH = 34;    // 17 px tall, drawn at 2x
  return sx - halfW >= 0 && sx + halfW <= W && by - sprH >= 40 && by <= H - 2;
}
// voice playback rate per kind (preservesPitch off): Flat-Cap 0.89, Zimmer 0.84, Slippers & Robe 1.03, Bowler 0.93
export const MAN_VOICE_RATE: number[] = [1, 1, 1, 1]; // unused; droid clips are pre-baked
export interface ManArt { pal: Record<string, string>; top: string[]; a: string[]; b: string[]; }
export const MAN_ART: ManArt[] = [
  {
    pal: {"s": "#f4c8a0", "k": "#101018", "w": "#f2f2f6", "g": "#6a6e78", "b": "#8a5a2e", "y": "#ffd23f", "t": "#6c7078", "o": "#5a3418", "c": "#b9753a"},
    top: ["....gggggg....", "..gggggggggg..", "..wssssssssw..", "..wskssssksw..", "..wswwwwwwsw..", "...ssssssss...", ".bbbbbbbbbbbb.", ".bbbbbbybbbbb.", ".bbbbbbbbbbbbc", ".bbbbbbbbbbbbc", ".bbbbbbbbbbbbc", ".sbbbbbbbbbbsc", "..bbbbbbbbbb.c", "..tttttttttt.c"],
    a: ["..tttt..tttt.c", "..ttt....ttt.c", ".oooo....ooooc"],
    b: ["...tttttttt..c", "....tt..tt...c", "....oo..oo...c"],
  },
  {
    pal: {"s": "#8d5524", "k": "#101018", "w": "#f2f2f6", "b": "#b38356", "r": "#d83a2a", "z": "#c8ced8", "t": "#6c7078", "o": "#5a3418"},
    top: ["....ssssss....", "..wssssssssw..", "..wskssssksw..", "..wswwwwwwsw..", "...ssssssss...", ".bbbbbbbbbbbb.", ".bbbbbrrbbbbb.", "zbbbbbbbbbbbbz", "zbbbbbbbbbbbbz", "zzsbbbbbbbbszz", "z.bbbbbbbbbb.z", "z.tttttttttt.z"],
    a: ["z.tttt..tttt.z", "z.ttt....ttt.z", "zoooo....ooooz"],
    b: ["z..tttttttt..z", "z...tt..tt...z", "z...oo..oo...z"],
  },
  {
    pal: {"s": "#f4c8a0", "k": "#101018", "w": "#f2f2f6", "u": "#3d78d8", "p": "#f4f1e8", "R": "#ff6a1a", "r": "#e02828"},
    top: ["....wwwwww..RR", "..wwwwwwwww.pp", "..wssssssssw.p", "..wskssssksw.s", "..wswwwwwwsw.u", "...ssssssss..u", ".uuuuuuuuuuuuu", ".uuuuuuuuuuuu.", ".uuuuuuuuuuuu.", ".suuuuuuuuuuu.", ".wwwwwwwwwwww.", ".uuuuuuuuuuuu.", "..uuuuuuuuuu..", "..uuuuuuuuuu.."],
    a: ["...ss....ss...", ".rrrr....rrrr."],
    b: ["....ss..ss....", "...rrr..rrr..."],
  },
  {
    pal: {"s": "#c68642", "k": "#101018", "w": "#f2f2f6", "h": "#2a3040", "b": "#b38356", "r": "#d83a2a", "n": "#3a3a44", "T": "#3a3a44", "o": "#2a2018"},
    top: ["....hhhhhh....", "...hhhhhhhh...", "..hhhhhhhhhh..", "..wssssssssw..", "..wskssssksw..", "..wwwwwwwwww..", "...wwwwwwww...", ".bbbbrrrrbbbbn", ".bbbbbbbbbbbbn", ".bbbbbbbbbbbbn", ".bbbbbbbbbbbbn", ".sbbbbbbbbbbsn", "..bbbbbbbbbb.n", "..bbbbbbbbbb.n"],
    a: ["..TTT....TTT.n", ".oooo....oooon"],
    b: ["...TTTTTTTT..n", "...oooooooo..n"],
  },
]
export function makeManSprite(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const c = document.createElement("canvas");
  c.width = 16; c.height = h + 2;
  const x = c.getContext("2d");
  if (!x) return c;
  const filled = (i: number, j: number): boolean => {
    if (i < 0 || j < 0 || j >= h || i >= 14) return false;
    const ch = rows[j].charAt(i);
    return ch !== "." && !!pal[ch];
  };
  for (let j = 0; j < h + 2; j++) {
    for (let i = 0; i < 16; i++) {
      if (filled(i - 1, j - 1)) { x.fillStyle = pal[rows[j - 1].charAt(i - 1)]; x.fillRect(i, j, 1, 1); }
      else if (filled(i - 2, j - 1) || filled(i, j - 1) || filled(i - 1, j - 2) || filled(i - 1, j)) { x.fillStyle = "#0c0c10"; x.fillRect(i, j, 1, 1); }
    }
  }
  return c;
}
export function buildMen(): HTMLCanvasElement[][] {
  return MAN_ART.map((a: ManArt): HTMLCanvasElement[] => [
    makeManSprite(a.top.concat(a.a), a.pal),
    makeManSprite(a.top.concat(a.b), a.pal),
  ]);
}
export function buildSprites(): Sprites {
  return {
    head: (() => { const c = makeSprite(HEAD_ROWS, HEAD_PAL); loadFrogArt(c, "/assets/img/frog_a_rider.png"); return c; })(),
    headFront: (() => { const c = makeSprite(HEAD_ROWS, HEAD_PAL); loadFrogArt(c, "/assets/img/frog_a_front.png"); return c; })(),
    dogSit: makeSprite(DOG_TOP.concat(["..B.B..B.B.."]), DOG_PAL),
    dogA: makeSprite(DOG_TOP.concat([".B...B..B..B"]), DOG_PAL),
    dogB: makeSprite(DOG_TOP.concat(["..B.B...B.B."]), DOG_PAL),
    men: buildMen(),
  };
}

/* ================= Drawing helpers ================= */
export function proj(x: number, y: number, h: number, cam: number): Pt {
  return [AX + x + (y - cam) * DX, AY + (y - cam) * DY - h];
}
export function poly(ctx: CanvasRenderingContext2D, pts: Pt[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(Math.round(pts[i][0]), Math.round(pts[i][1]));
  ctx.closePath();
  ctx.fill();
}
export function gq(ctx: CanvasRenderingContext2D, cam: number, x0: number, x1: number, y0: number, y1: number, color: string, h: number = 0): void {
  poly(ctx, [proj(x0, y0, h, cam), proj(x1, y0, h, cam), proj(x1, y1, h, cam), proj(x0, y1, h, cam)], color);
}
export function fY(cam: number, y: number, x0: number, x1: number, h0: number, h1: number): Pt[] {
  return [proj(x0, y, h0, cam), proj(x1, y, h0, cam), proj(x1, y, h1, cam), proj(x0, y, h1, cam)];
}
export function fX(cam: number, x: number, y0: number, y1: number, h0: number, h1: number): Pt[] {
  return [proj(x, y0, h0, cam), proj(x, y1, h0, cam), proj(x, y1, h1, cam), proj(x, y0, h1, cam)];
}
export function box(ctx: CanvasRenderingContext2D, cam: number, x0: number, x1: number, y0: number, y1: number, h0: number, h1: number, top: string, xFace: string, yFace: string): void {
  poly(ctx, fY(cam, y0, x0, x1, h0, h1), yFace);
  poly(ctx, fX(cam, x1, y0, y1, h0, h1), xFace);
  poly(ctx, [proj(x0, y0, h1, cam), proj(x1, y0, h1, cam), proj(x1, y1, h1, cam), proj(x0, y1, h1, cam)], top);
}
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}
export function txt(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, size: number, align: CanvasTextAlign = "left", sh: string = "#000000"): void {
  ctx.font = "bold " + size + "px monospace";
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.fillStyle = sh;
  ctx.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
  ctx.fillStyle = col;
  ctx.fillText(s, Math.round(x), Math.round(y));
}
export function line(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, color: string, w: number): void {
  ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
}
export function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2); ctx.fill();
}
export function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
export function screenRectY(cam: number, y: number, x0: number, x1: number, h0: number, h1: number): [number, number, number, number] {
  const a = proj(x0, y, h1, cam);
  const b = proj(x1, y, h0, cam);
  return [Math.round(a[0]), Math.round(a[1]), Math.round(b[0] - a[0]), Math.round(b[1] - a[1])];
}

export function shingles(ctx: CanvasRenderingContext2D, cam: number, xa: number, xb: number, ya: number, yb: number, ha: number, hb: number, color: string): void {
  const rows = 8;
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 1; r < rows; r++) {
    const f = r / rows;
    const y = ya + (yb - ya) * f;
    const h = ha + (hb - ha) * f;
    const a = proj(xa, y, h, cam);
    const b = proj(xb, y, h, cam);
    ctx.moveTo(Math.round(a[0]), Math.round(a[1]) + 0.5); ctx.lineTo(Math.round(b[0]), Math.round(b[1]) + 0.5);
  }
  for (let r = 0; r < rows; r++) {
    const f0 = r / rows;
    const f1 = (r + 1) / rows;
    const yA = ya + (yb - ya) * f0; const hA = ha + (hb - ha) * f0;
    const yB = ya + (yb - ya) * f1; const hB = ha + (hb - ha) * f1;
    for (let x = xa + (r % 2 === 0 ? 3 : 8); x < xb; x += 10) {
      const a = proj(x, yA, hA, cam);
      const b = proj(x, yB, hB, cam);
      ctx.moveTo(Math.round(a[0]) + 0.5, Math.round(a[1])); ctx.lineTo(Math.round(b[0]) + 0.5, Math.round(b[1]));
    }
  }
  ctx.stroke();
}

export function frontWindow(ctx: CanvasRenderingContext2D, cam: number, y: number, x0: number, x1: number, h0: number, h1: number, s: HouseStyle, arched: boolean): void {
  const [rx, ry, rw, rh] = screenRectY(cam, y, x0, x1, h0, h1);
  ctx.fillStyle = s.frame;
  ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
  if (arched) { ctx.beginPath(); ctx.arc(rx + rw / 2, ry, rw / 2 + 2, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = s.pane;
  ctx.fillRect(rx, ry, rw, rh);
  if (arched) { ctx.beginPath(); ctx.arc(rx + rw / 2, ry, rw / 2, Math.PI, 0); ctx.fill(); }
  ctx.strokeStyle = s.glint; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 3; k < rw + rh; k += 5) {
    const ax = rx + Math.min(k, rw); const ay = ry + Math.max(0, k - rw);
    const bx = rx + Math.max(0, k - rh); const by = ry + Math.min(k, rh);
    if (k % 10 < 5) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
  }
  ctx.stroke();
  ctx.fillStyle = s.frame;
  ctx.fillRect(rx + Math.floor(rw / 2) - 1, ry, 2, rh);
  ctx.fillRect(rx, ry + Math.floor(rh / 2) - 1, rw, 2);
}
export function sideWindow(ctx: CanvasRenderingContext2D, cam: number, wy: number, h0: number, h1: number, s: HouseStyle, broken: boolean): void {
  poly(ctx, fX(cam, HX1, wy - 10, wy + 10, h0 - 2, h1 + 2), s.frame);
  if (broken) {
    poly(ctx, fX(cam, HX1, wy - 8, wy + 8, h0, h1), "#0c0a10");
    const c = proj(HX1, wy, (h0 + h1) / 2, cam);
    ctx.strokeStyle = "#d8f6ff"; ctx.lineWidth = 1; ctx.beginPath();
    const corners: Pt[] = [proj(HX1, wy - 8, h1, cam), proj(HX1, wy + 8, h1 - 3, cam), proj(HX1, wy - 6, h0, cam), proj(HX1, wy + 7, h0 + 2, cam), proj(HX1, wy + 8, (h0 + h1) / 2, cam)];
    for (const p of corners) { ctx.moveTo(c[0], c[1]); ctx.lineTo(p[0], p[1]); }
    ctx.stroke();
    return;
  }
  poly(ctx, fX(cam, HX1, wy - 8, wy + 8, h0, h1), s.pane);
  poly(ctx, fX(cam, HX1, wy - 6, wy - 3, h1 - 7, h1 - 2), s.glint);
  poly(ctx, fX(cam, HX1, wy - 1, wy + 1, h0, h1), s.frame);
  poly(ctx, fX(cam, HX1, wy - 8, wy + 8, (h0 + h1) / 2 - 1, (h0 + h1) / 2 + 1), s.frame);
}

export function drawHouse(ctx: CanvasRenderingContext2D, cam: number, lot: Lot): void {
  const s = HOUSE_STYLES[lot.kind];
  const y0 = lot.yL + HY0;
  const y1 = lot.yL + HY1;
  const ym = (y0 + y1) / 2;
  const WH = s.wallH;
  const RH = WH + 30;
  poly(ctx, [proj(HX0 - 6, ym, RH, cam), proj(HX1 + 6, ym, RH, cam), proj(HX1 + 6, y1 + 6, WH - 3, cam), proj(HX0 - 6, y1 + 6, WH - 3, cam)], s.roofBack);
  if (lot.kind !== "haunted") {
    box(ctx, cam, -196, -182, ym + 4, ym + 16, WH, RH + 18, "#5a1c12", "#b03222", "#8c2418");
    ctx.strokeStyle = "#e8d0c0"; ctx.lineWidth = 1; ctx.beginPath();
    for (let h = WH + 4; h < RH + 18; h += 4) { const a = proj(-182, ym + 4, h, cam); const b = proj(-182, ym + 16, h, cam); ctx.moveTo(a[0], Math.round(a[1]) + 0.5); ctx.lineTo(b[0], Math.round(b[1]) + 0.5); }
    ctx.stroke();
  }
  poly(ctx, [proj(HX1, y0, 0, cam), proj(HX1, y1, 0, cam), proj(HX1, y1, WH, cam), proj(HX1, ym, RH, cam), proj(HX1, y0, WH, cam)], s.side);
  if (lot.kind === "haunted") {
    HAUNT_WIN_Y.forEach((wy: number, col: number) => {
      sideWindow(ctx, cam, lot.yL + wy, 10, 26, s, lot.broken[col * 2]);
      sideWindow(ctx, cam, lot.yL + wy, 38, 54, s, lot.broken[col * 2 + 1]);
    });
    const g = proj(HX1, ym, RH - 14, cam);
    blob(ctx, g[0], g[1], 6, s.frame); blob(ctx, g[0], g[1], 4, s.pane);
  } else {
    const rows: [number, number][] = s.twoStory ? [[12, 30], [44, 62]] : [[14, 32]];
    for (const wy of [y0 + 20, y1 - 20]) for (const r of rows) sideWindow(ctx, cam, wy, r[0], r[1], s, false);
  }
  poly(ctx, fY(cam, y0, HX0, HX1, 0, WH), s.wall);
  poly(ctx, fY(cam, y0, HX0, HX1, 0, 2), shade(s.wall, 0.7));
  const haunted = lot.kind === "haunted";
  const xs: [number, number][] = haunted ? [[-172, -154]] : [[-204, -182], [-170, -148]];
  const rowsF: [number, number][] = s.twoStory ? (haunted ? [[12, 28], [38, 52]] : [[12, 30], [44, 62]]) : [[14, 32]];
  for (const x of xs) for (const r of rowsF) frontWindow(ctx, cam, y0, x[0], x[1], r[0], r[1], s, haunted);
  if (s.twoStory) frontWindow(ctx, cam, y0, -128, -108, rowsF[1][0], rowsF[1][1], s, haunted);
  const [dx, dy, dw, dh] = screenRectY(cam, y0, -127, -109, 5, 34);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
  ctx.fillStyle = s.door; ctx.fillRect(dx, dy, dw, dh);
  ctx.fillStyle = shade(s.door, 0.7); ctx.fillRect(dx + 2, dy + 3, dw - 4, 6); ctx.fillRect(dx + 2, dy + 12, dw - 4, 6);
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(dx + dw - 4, dy + Math.floor(dh / 2), 2, 2);
  if (lot.sub) {
    const [tx, ty, tw, th] = screenRectY(cam, y0, -103, -88, 22, 29);
    ctx.fillStyle = "#d82020"; ctx.fillRect(tx, ty, tw, th);
    ctx.fillStyle = "#ffd23f"; ctx.font = "bold 6px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.fillText("NEWS", tx + tw / 2, ty);
  }
  poly(ctx, [proj(HX0 - 6, y0 - 8, WH - 3, cam), proj(HX1 + 6, y0 - 8, WH - 3, cam), proj(HX1 + 6, ym, RH, cam), proj(HX0 - 6, ym, RH, cam)], s.roof);
  shingles(ctx, cam, HX0 - 6, HX1 + 6, y0 - 8, ym, WH - 3, RH, s.shingle);
  line(ctx, proj(HX0 - 6, y0 - 8, WH - 3, cam), proj(HX1 + 6, y0 - 8, WH - 3, cam), shade(s.roof, 0.55), 2);
  line(ctx, proj(HX0 - 6, ym, RH, cam), proj(HX1 + 6, ym, RH, cam), shade(s.roof, 1.3), 1);
  line(ctx, proj(HX1 + 6, y0 - 8, WH - 3, cam), proj(HX1 + 6, ym, RH, cam), shade(s.roof, 0.6), 1);
  // porch + steps
  const porchTop = haunted ? "#e4e4e4" : "#cfcfcf";
  box(ctx, cam, -142, -94, lot.yL + 36, y0, 0, 5, porchTop, "#a8a8a8", "#bcbcbc");
  box(ctx, cam, -132, -104, lot.yL + 30, lot.yL + 36, 0, 2.5, "#e8e8e8", "#b0b0b0", "#c4c4c4");
  if (s.garage) {
    box(ctx, cam, HX1, -50, lot.yL + 80, lot.yL + 128, 0, 30, shade(s.roof, 0.9), s.side, s.wall);
    poly(ctx, fX(cam, -50, lot.yL + 86, lot.yL + 122, 0, 24), "#f2f2f2");
    ctx.strokeStyle = "#a8a8a8"; ctx.lineWidth = 1; ctx.beginPath();
    for (let h = 4; h < 24; h += 5) { const a = proj(-50, lot.yL + 86, h, cam); const b = proj(-50, lot.yL + 122, h, cam); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
    line(ctx, proj(HX1, lot.yL + 80, 30, cam), proj(-50, lot.yL + 80, 30, cam), shade(s.roof, 0.6), 2);
  }
  if (haunted) {
    const tx0 = HX0; const tx1 = HX0 + 33; const ty0 = lot.yL + 42; const ty1 = lot.yL + 76;
    box(ctx, cam, tx0, tx1, ty0, ty1, 0, 84, s.roof, s.side, s.wall);
    frontWindow(ctx, cam, ty0, tx0 + 9, tx1 - 9, 18, 34, s, true);
    frontWindow(ctx, cam, ty0, tx0 + 9, tx1 - 9, 52, 68, s, true);
    const apex = proj((tx0 + tx1) / 2, (ty0 + ty1) / 2, 124, cam);
    const A = proj(tx0 - 4, ty0 - 4, 82, cam); const B = proj(tx1 + 4, ty0 - 4, 82, cam); const C = proj(tx1 + 4, ty1 + 4, 82, cam);
    poly(ctx, [B, C, apex], s.roofBack);
    poly(ctx, [A, B, apex], s.roof);
    ctx.strokeStyle = s.shingle; ctx.lineWidth = 1; ctx.beginPath();
    for (let f = 0.2; f < 1; f += 0.2) {
      ctx.moveTo(A[0] + (apex[0] - A[0]) * f, A[1] + (apex[1] - A[1]) * f);
      ctx.lineTo(B[0] + (apex[0] - B[0]) * f, B[1] + (apex[1] - B[1]) * f);
    }
    ctx.stroke();
    line(ctx, apex, [apex[0], apex[1] - 7], "#111111", 1);
  }
  if (DRESS === 2) dressMarket(ctx, cam, lot);
  else if (DRESS === 4) dressPub(ctx, cam, lot);
}

export function drawMailbox(ctx: CanvasRenderingContext2D, cam: number, lot: Lot): void {
  const MX = lot.mx;
  const my = lot.yL + lot.my;
  box(ctx, cam, MX - 1, MX + 1, my - 1, my + 1, 0, 15, "#444444", "#333333", "#2a2a2a");
  if (lot.sub) {
    const body = lot.mailHit ? "#2ec84a" : "#1c1c1c";
    box(ctx, cam, MX - 10, MX + 8, my - 4, my + 4, 15, 25, shade(body, 1.4), shade(body, 0.8), body);
    const c = proj(MX - 1, my - 4, 20, cam);
    txt(ctx, String(lot.num), c[0], c[1] - 4, "#ffffff", 7, "center", "#000000");
    if (lot.mailHit) {
      line(ctx, proj(MX + 8, my + 2, 20, cam), proj(MX + 8, my + 2, 34, cam), "#222222", 1);
      poly(ctx, fX(cam, MX + 8, my - 4, my + 2, 28, 34), "#ff2a2a");
    } else {
      poly(ctx, fX(cam, MX + 8, my - 2, my + 6, 19, 21), "#ff2a2a");
    }
  } else {
    line(ctx, proj(MX, my, 15, cam), proj(MX + 10, my, 15, cam), "#333333", 2);
    const [rx, ry, rw, rh] = screenRectY(cam, my, MX - 8, MX + 10, 3, 13);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
    ctx.fillStyle = "#111111"; ctx.fillRect(rx, ry, rw, rh);
    txt(ctx, String(lot.num), rx + rw / 2, ry + 1, "#ffffff", 7, "center", "#000000");
  }
}
export function drawPicket(ctx: CanvasRenderingContext2D, cam: number, y: number): void {
  poly(ctx, fY(cam, y, -112, -48, 3, 5), "#e8e8e8");
  poly(ctx, fY(cam, y, -112, -48, 8, 10), "#e8e8e8");
  for (let x = -112; x <= -50; x += 7) {
    poly(ctx, fY(cam, y, x, x + 3, 0, 12), "#ffffff");
    const t = proj(x + 1.5, y, 14, cam);
    const a = proj(x, y, 12, cam); const b = proj(x + 3, y, 12, cam);
    poly(ctx, [a, b, t], "#ffffff");
    poly(ctx, fY(cam, y, x + 2, x + 3, 0, 12), "#b8b8b8");
  }
}
export function drawIron(ctx: CanvasRenderingContext2D, cam: number, y: number): void {
  ctx.strokeStyle = "#d8d8d8"; ctx.lineWidth = 1; ctx.beginPath();
  const a1 = proj(-120, y, 4, cam); const b1 = proj(-46, y, 4, cam); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]);
  const a2 = proj(-120, y, 13, cam); const b2 = proj(-46, y, 13, cam); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]);
  for (let x = -120; x <= -46; x += 5) { const p = proj(x, y, 0, cam); const q = proj(x, y, 17, cam); ctx.moveTo(p[0] + 0.5, p[1]); ctx.lineTo(q[0] + 0.5, q[1]); }
  ctx.stroke();
  for (let x = -120; x <= -46; x += 5) { const q = proj(x, y, 17, cam); poly(ctx, [[q[0] - 1.5, q[1]], [q[0] + 2.5, q[1]], [q[0] + 0.5, q[1] - 4]], "#d8d8d8"); }
}
export function drawCan(ctx: CanvasRenderingContext2D, cam: number, c: Spot): void {
  if (c.taken) {
    box(ctx, cam, c.x - 8, c.x + 8, c.y - 4, c.y + 4, 0, 8, "#d8d8d8", "#a0a0a0", "#b8b8b8");
    const e = proj(c.x + 8, c.y, 4, cam); ellipse(ctx, e[0], e[1], 2, 4, "#333333");
    return;
  }
  const b = proj(c.x, c.y, 0, cam);
  ellipse(ctx, b[0] + 3, b[1], 7, 3, "rgba(0,0,0,0.25)");
  const t = proj(c.x, c.y, 15, cam);
  ctx.fillStyle = "#c8c8c8"; ctx.fillRect(Math.round(b[0]) - 5, Math.round(t[1]), 11, Math.round(b[1] - t[1]));
  ctx.fillStyle = "#a0a0a0"; ctx.fillRect(Math.round(b[0]) + 3, Math.round(t[1]), 3, Math.round(b[1] - t[1]));
  ctx.fillStyle = "#e8e8e8"; ctx.fillRect(Math.round(b[0]) - 4, Math.round(t[1]), 2, Math.round(b[1] - t[1]));
  ellipse(ctx, t[0], t[1], 6.5, 2.5, "#f4f4f4");
  ellipse(ctx, t[0], t[1] - 2, 2, 1.2, "#909090");
}
/* Stage 2 red brick pile: 3 + 2 + 1 stacked terracotta bricks, white mortar lines, hard dark shadow, yellow chalk hazard outline. Hit box = BRICK_HX / BRICK_HY. */
export function drawBrick(ctx: CanvasRenderingContext2D, cam: number, b: Spot): void {
  const x0 = b.x - BRICK_HX;
  const x1 = b.x + BRICK_HX;
  const y0 = b.y - 7;
  const y1 = b.y + 7;
  gq(ctx, cam, x0 - 2, x1 + 2, y0 - 3, y1 + 3, "rgba(255,208,40,0.5)", 0);
  gq(ctx, cam, x0 - 1, x1 + 3, y0 - 1, y1 + 3, "rgba(0,0,0,0.5)", 0);
  const course = (h0: number, h1: number, xa: number, xb: number, n: number, off: number): void => {
    const w = (xb - xa) / n;
    box(ctx, cam, xa, xb, y0, y1, h0, h1, "#f3efe4", "#cfc8b6", "#e6e1d2"); // mortar block
    for (let i = 0; i < n; i++) {
      const bx0 = xa + i * w + 0.9;
      const bx1 = xa + (i + 1) * w - 0.9;
      const tone = (i + off) % 2 === 0;
      box(ctx, cam, bx0, bx1, y0 + 0.9, y1 - 0.9, h0 + 0.8, h1, tone ? "#e07a58" : "#d4684a", tone ? "#9c3a26" : "#8c3220", tone ? "#bf4e30" : "#b04428");
    }
  };
  course(0, 5, x0, x1, 3, 0);
  course(5, 10, x0 + 3, x1 - 3, 2, 1);
  course(10, 15, x0 + 6, x1 - 6, 1, 0);
  // hazard glint on the top brick
  const t = proj(b.x, b.y, 16, cam);
  ctx.fillStyle = "#ffe9c0"; ctx.fillRect(Math.round(t[0]) - 1, Math.round(t[1]) - 1, 3, 1);
}
/* Stage 2 small dog turd on the curb edge: compact coiled brown swirl with a couple of flies and a whiff of stink; flattened once splatted */
export function drawTurd(ctx: CanvasRenderingContext2D, cam: number, td: Spot): void {
  const b = proj(td.x, td.y, 0, cam);
  if (td.taken) {
    ellipse(ctx, b[0], b[1], 7, 2.6, "#4a2a12");
    ellipse(ctx, b[0] - 1, b[1] - 0.5, 5, 1.8, "#6b3a1a");
    ctx.fillStyle = "#8a5428"; ctx.fillRect(Math.round(b[0]) - 4, Math.round(b[1]) - 1, 2, 1); ctx.fillRect(Math.round(b[0]) + 3, Math.round(b[1]), 2, 1);
    return;
  }
  ellipse(ctx, b[0] + 1, b[1] + 0.5, 6, 2, "rgba(0,0,0,0.35)");
  const tm = Date.now() / 1000;
  const lv: [number, number, number, string][] = [[0.8, 5, 2.2, "#5e3216"], [3.2, 3.8, 1.8, "#74441f"], [5.2, 2.5, 1.4, "#8a5428"]];
  for (const l of lv) { const p = proj(td.x, td.y, l[0], cam); ellipse(ctx, p[0], p[1], l[1], l[2], l[3]); }
  const tip = proj(td.x, td.y, 7.2, cam);
  ctx.fillStyle = "#8a5428"; ctx.fillRect(Math.round(tip[0]), Math.round(tip[1]) - 1, 1, 2);
  ctx.fillStyle = "#c08a58"; ctx.fillRect(Math.round(b[0]) - 3, Math.round(proj(td.x, td.y, 4.2, cam)[1]), 2, 1);
  // stink lines + two flies
  ctx.fillStyle = "rgba(160,200,60,0.7)";
  for (let i = 0; i < 2; i++) { const w = Math.sin(tm * 3 + i * 2); ctx.fillRect(Math.round(b[0]) - 2 + i * 4 + Math.round(w), Math.round(b[1]) - 12 - (Math.floor(tm * 4 + i) % 2), 1, 3); }
  ctx.fillStyle = "#111111";
  for (let i = 0; i < 2; i++) { const a = tm * 5 + i * 3; ctx.fillRect(Math.round(b[0] + Math.cos(a) * 6), Math.round(b[1] - 9 + Math.sin(a * 1.3) * 3), 1, 1); }
}
/* Stage 2 roadworks barrier: orange-and-white striped planks on two A-frame legs with a flashing amber lamp */
export function drawBarrier(ctx: CanvasRenderingContext2D, cam: number, bar: Spot): void {
  const x0 = bar.x - 11;
  const x1 = bar.x + 11;
  const y0 = bar.y - 2;
  const y1 = bar.y + 2;
  gq(ctx, cam, x0 - 1, x1 + 3, y0 - 2, y1 + 4, "rgba(0,0,0,0.38)", 0);
  for (const lx of [x0 + 1, x1 - 3]) box(ctx, cam, lx, lx + 2.5, y0, y1, 0, 18, "#4a4a52", "#2c2c32", "#3a3a42");
  for (const [h0, h1] of [[8, 12.5], [13.5, 18]] as [number, number][]) {
    const n = 6;
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const on = (i + (h0 > 10 ? 1 : 0)) % 2 === 0;
      box(ctx, cam, x0 + i * w, x0 + (i + 1) * w, y0 - 1, y1 + 1, h0, h1, on ? "#ffa23a" : "#ffffff", on ? "#c8701a" : "#c8c8c8", on ? "#ff8a1c" : "#f4f4f4");
    }
  }
  const lamp = proj(x0 + 2.5, bar.y, 21, cam);
  const lit = Math.floor(Date.now() / 350) % 2 === 0;
  ctx.fillStyle = lit ? "#ffd23f" : "#8a6a10"; ctx.fillRect(Math.round(lamp[0]) - 2, Math.round(lamp[1]) - 2, 4, 4);
  if (lit) { ctx.fillStyle = "rgba(255,210,63,0.28)"; ctx.fillRect(Math.round(lamp[0]) - 5, Math.round(lamp[1]) - 5, 10, 10); }
}
export function drawBirdbath(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number): void {
  const b = proj(x, y, 0, cam); const t = proj(x, y, 10, cam);
  ctx.fillStyle = "#c8c8c8"; ctx.fillRect(Math.round(b[0]) - 2, Math.round(t[1]), 4, Math.round(b[1] - t[1]));
  ellipse(ctx, b[0], b[1], 4, 1.5, "#bdbdbd");
  ellipse(ctx, t[0], t[1], 9, 3, "#f0f0f0");
  ellipse(ctx, t[0], t[1] - 0.5, 6, 1.6, "#7ec8f0");
}
export function drawBush(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, pal: StagePalette): void {
  const p = proj(x, y, 0, cam);
  blob(ctx, p[0] - 5, p[1] - 5, 6, pal.bush); blob(ctx, p[0] + 5, p[1] - 6, 6, pal.bush); blob(ctx, p[0], p[1] - 11, 6, pal.bush);
  blob(ctx, p[0] - 3, p[1] - 12, 2, pal.bushLight); blob(ctx, p[0] + 4, p[1] - 8, 2, pal.bushLight); blob(ctx, p[0] - 6, p[1] - 6, 1.5, pal.bushLight);
}
export function drawTree(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, pal: StagePalette): void {
  const p = proj(x, y, 0, cam);
  ellipse(ctx, p[0] + 4, p[1], 12, 4, "rgba(0,0,0,0.25)");
  ctx.fillStyle = pal.trunk; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]) - 22, 4, 22);
  blob(ctx, p[0] - 8, p[1] - 26, 9, pal.tree); blob(ctx, p[0] + 8, p[1] - 27, 9, pal.tree); blob(ctx, p[0], p[1] - 36, 10, pal.tree);
  blob(ctx, p[0] - 4, p[1] - 38, 3, pal.treeLight); blob(ctx, p[0] + 6, p[1] - 30, 3, pal.treeLight); blob(ctx, p[0] - 9, p[1] - 27, 2, pal.treeLight);
}
export function drawMower(ctx: CanvasRenderingContext2D, cam: number, m: Mower, t: number): void {
  const p = proj(m.x, m.y, 0, cam);
  ellipse(ctx, p[0] + 2, p[1], 10, 3, "rgba(0,0,0,0.25)");
  for (const dx of [-5, 5]) for (const dy of [-4, 4]) { const w = proj(m.x + dx, m.y + dy, 2, cam); blob(ctx, w[0], w[1], 2.2, "#111111"); }
  box(ctx, cam, m.x - 6, m.x + 6, m.y - 5, m.y + 5, 2, 6, "#3a5ae0", "#2440b0", "#2a48c8");
  box(ctx, cam, m.x - 3, m.x + 3, m.y - 3, m.y + 3, 6, 10 + (Math.floor(t * 18) % 2), "#ffd23f", "#d8a818", "#e8bc20");
  line(ctx, proj(m.x - m.dir * 5, m.y, 7, cam), proj(m.x - m.dir * 17, m.y, 22, cam), "#e02020", 2);
  line(ctx, proj(m.x - m.dir * 17, m.y - 5, 22, cam), proj(m.x - m.dir * 17, m.y + 5, 22, cam), "#e02020", 2);
}
export function drawOldMan(ctx: CanvasRenderingContext2D, cam: number, m: OldMan, spr: Sprites): void {
  const p = proj(m.x, m.y, 0, cam);
  const fr = Math.floor(m.anim * 4) % 2;
  const stunned = m.stun > 0;
  const fallen = stunned && m.stun > MAN_STUN - 0.5;
  ellipse(ctx, p[0], p[1] - 1, fallen ? 16 : 12, 3.5, "rgba(0,0,0,0.3)");
  const s = spr.men[m.kind][fr];
  const bx = Math.round(p[0]);
  const by = Math.round(p[1] + 2 - (fr === 1 && !stunned ? 2 : 0));
  if (stunned) {
    const ang = fallen ? -Math.PI / 2 * (m.dir < 0 ? -1 : 1) : Math.sin(m.stun * 16) * 0.22;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.translate(-bx, -by);
    drawSpriteAt(ctx, s, bx, by, m.dir < 0);
    ctx.restore();
    // dizzy stars circling his head
    const hx = fallen ? bx + (m.dir < 0 ? -s.height * 2 : s.height * 2) : bx;
    const hy = fallen ? by - s.width : by - s.height * 2 - 3;
    for (let i = 0; i < 3; i++) {
      const a = m.stun * 9 + (i * Math.PI * 2) / 3;
      const sx = Math.round(hx + Math.cos(a) * 8);
      const sy = Math.round(hy + Math.sin(a) * 3);
      ctx.fillStyle = i === 1 ? "#ffd23f" : "#ffffff";
      ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
    }
  } else if (m.crazy) {
    drawCrazyFella(ctx, m, s, bx, by);
  } else {
    drawSpriteAt(ctx, s, bx, by, m.dir < 0);
    if (m.chaseT > 0 && Math.floor(m.chaseT * 5) % 2 === 0) {
      txt(ctx, "!", bx + 10, by - s.height * 2 - 6, "#ff4d4d", 11, "center");
    }
  }
}
/* The Crazy Old Fella: jittering Slippers & Robe sprite, wildly waving arms + cane, white hair tufts, spinning chaos stars and flying sweat drops */
export function drawCrazyFella(ctx: CanvasRenderingContext2D, m: OldMan, s: HTMLCanvasElement, bx: number, by: number): void {
  const ph = m.anim * 7;
  const jx = Math.round(Math.sin(ph * 3.1) * 1.5);
  const hop = Math.abs(Math.sin(ph * 1.3)) * 3;
  const cx = bx + jx;
  const cy = Math.round(by - hop);
  drawSpriteAt(ctx, s, cx, cy, m.dir < 0);
  const topY = cy - s.height * 2;
  const sd = m.dir < 0 ? -1 : 1;
  // wild white hair tufts
  ctx.fillStyle = "#ffffff";
  for (let i = -2; i <= 2; i++) {
    const hh = 3 + Math.round(Math.abs(Math.sin(ph * 2 + i)) * 3);
    ctx.fillRect(cx + i * 3 - 1, topY - hh + 2, 2, hh);
  }
  // both arms flailing (shoulders about 40% down the sprite)
  const shY = cy - s.height * 2 * 0.55;
  const a1 = Math.sin(ph * 2.2) * 1.2 - 1.2;
  const a2 = Math.sin(ph * 2.2 + 2.4) * 1.2 - 1.2;
  ctx.lineCap = "round";
  line(ctx, [cx - 8, shY], [cx - 8 - Math.cos(a1) * 11, shY + Math.sin(a1) * 11], "#ffd8b0", 3);
  line(ctx, [cx + 8, shY], [cx + 8 + Math.cos(a2) * 11, shY + Math.sin(a2) * 11], "#ffd8b0", 3);
  // cane: held in the front hand, brandished up and down
  const ca = Math.sin(ph * 1.8) * 0.9 - 1.0;
  const hx = cx + sd * 8 + sd * Math.cos(a2) * 11 * 0;
  const hy = shY + 2;
  const tipX = hx + sd * Math.cos(ca) * 20;
  const tipY = hy + Math.sin(ca) * 20;
  line(ctx, [hx, hy], [tipX, tipY], "#6a3c1a", 3);
  line(ctx, [tipX, tipY], [tipX + sd * 4, tipY + 3], "#6a3c1a", 3);
  // chaos stars spinning over his head
  for (let i = 0; i < 4; i++) {
    const a = ph * 1.7 + (i * Math.PI) / 2;
    const sx = Math.round(cx + Math.cos(a) * 12);
    const sy = Math.round(topY - 10 + Math.sin(a) * 4);
    ctx.fillStyle = i % 2 === 0 ? "#ffd23f" : "#ff6ad8";
    ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
  }
  // sweat drops flying off
  for (let i = 0; i < 3; i++) {
    const f = (ph * 0.45 + i / 3) % 1;
    const dx = (i - 1) * 16 * f + (i === 1 ? 0 : (i - 1) * 6);
    const dy = -f * 10 + f * f * 22;
    ctx.fillStyle = "rgba(150,225,255," + (1 - f).toFixed(2) + ")";
    ctx.fillRect(Math.round(cx + dx), Math.round(topY + 6 + dy), 2, 3);
  }
  if (m.chaseT > 0 && Math.floor(m.chaseT * 7) % 2 === 0) txt(ctx, "!!", cx + 12, topY - 20, "#ff4d4d", 11, "center");
  txt(ctx, "CRAZY OLD FELLA", cx, topY - 32, "#ffd23f", 8, "center", "#5a1000");
}
export function drawSpriteAt(ctx: CanvasRenderingContext2D, s: HTMLCanvasElement, bx: number, by: number, flip: boolean): void {
  ctx.save();
  ctx.translate(Math.round(bx), Math.round(by));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(s, -s.width, -s.height * 2, s.width * 2, s.height * 2);
  ctx.restore();
}

export function wheelAt(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, b: number, white: boolean): void {
  box(ctx, cam, x - 2, x + 2, y - 5, y + 5, b, b + 8, "#111111", "#161616", "#0c0c0c");
  if (white) poly(ctx, fX(cam, x + 2, y - 3, y + 3, b + 2, b + 6), "#f0f0f0");
  poly(ctx, fX(cam, x + 2, y - 1.5, y + 1.5, b + 3, b + 5), "#a0a0a0");
}
export function drawCar(ctx: CanvasRenderingContext2D, cam: number, c: Car): void {
  const b = -3;
  const p = proj(c.x, c.y, b, cam);
  ellipse(ctx, p[0] + 6, p[1] - 4, 18, 12, "rgba(0,0,0,0.28)");
  const front = c.vy < 0 ? -1 : 1;
  const white = c.kind === "roadster";
  for (const ay of [-14, 14]) { wheelAt(ctx, cam, c.x - 12, c.y + ay, b, white); }
  if (c.kind === "sedan") {
    const col = "#b8d040";
    box(ctx, cam, c.x - 12, c.x + 12, c.y - 23, c.y + 23, b + 3, b + 12, col, shade(col, 0.78), shade(col, 0.65));
    box(ctx, cam, c.x - 10, c.x + 10, c.y - 10 + front * 2, c.y + 10 + front * 2, b + 12, b + 21, shade(col, 1.1), "#1c2a3c", "#24364c");
    poly(ctx, fX(cam, c.x + 10, c.y - 1 + front * 2, c.y + 1 + front * 2, b + 12, b + 21), shade(col, 0.78));
    poly(ctx, fX(cam, c.x + 12, c.y - 23, c.y + 23, b + 6, b + 7), "#e8e8e8");
  } else if (c.kind === "beetle") {
    const red = "#e02420"; const yel = "#ffd23f";
    box(ctx, cam, c.x - 12, c.x + 12, c.y - 20, c.y + 20, b + 3, b + 11, red, shade(red, 0.78), shade(red, 0.62));
    box(ctx, cam, c.x - 13, c.x + 13, c.y - 20, c.y - 9, b + 2, b + 10, yel, shade(yel, 0.82), shade(yel, 0.7));
    box(ctx, cam, c.x - 13, c.x + 13, c.y + 9, c.y + 20, b + 2, b + 10, yel, shade(yel, 0.82), shade(yel, 0.7));
    box(ctx, cam, c.x - 10, c.x + 10, c.y - 12, c.y + 12, b + 11, b + 18, red, "#1c2a3c", "#24364c");
    box(ctx, cam, c.x - 8, c.x + 8, c.y - 8, c.y + 8, b + 18, b + 22, shade(red, 1.15), shade(red, 0.8), shade(red, 0.7));
    const l1 = proj(c.x - 6, c.y - 20, b + 8, cam); const l2 = proj(c.x + 6, c.y - 20, b + 8, cam);
    blob(ctx, l1[0], l1[1], 2.5, c.vy < 0 ? "#fff6b0" : "#ff3030"); blob(ctx, l2[0], l2[1], 2.5, c.vy < 0 ? "#fff6b0" : "#ff3030");
  } else {
    const red = "#e01c1c";
    box(ctx, cam, c.x - 11, c.x + 11, c.y - 25, c.y + 25, b + 3, b + 11, red, shade(red, 0.78), shade(red, 0.62));
    poly(ctx, fX(cam, c.x + 11, c.y - 25, c.y + 25, b + 6, b + 7.5), "#ffffff");
    poly(ctx, fY(cam, c.y - 25, c.x - 11, c.x + 11, b + 3, b + 6), "#d0d0d0");
    const wy = c.y + front * -6;
    box(ctx, cam, c.x - 10, c.x + 10, wy - 1, wy + 1, b + 11, b + 19, "#e8f8ff", "#a8dcff", "#bfe8ff");
    box(ctx, cam, c.x - 9, c.x + 9, c.y - 2 + front * 2, c.y + 12 + front * 2, b + 11, b + 13, "#3a1010", "#2a0a0a", "#300c0c");
    const hd = proj(c.x - 2, c.y + front * 3, b + 20, cam);
    ctx.fillStyle = "#2a6ad0"; ctx.fillRect(Math.round(hd[0]) - 4, Math.round(hd[1]) + 3, 8, 6);
    blob(ctx, hd[0], hd[1], 4, "#f0c090");
    ctx.fillStyle = "#5a3010"; ctx.fillRect(Math.round(hd[0]) - 4, Math.round(hd[1]) - 4, 8, 3);
  }
  const l1 = proj(c.x - 7, c.y + (c.kind === "roadster" ? -25 : -23), b + 7, cam);
  const l2 = proj(c.x + 7, c.y + (c.kind === "roadster" ? -25 : -23), b + 7, cam);
  if (c.kind !== "beetle") {
    ctx.fillStyle = c.vy < 0 ? "#fff6b0" : "#ff3030";
    ctx.fillRect(Math.round(l1[0]) - 2, Math.round(l1[1]) - 1, 4, 3); ctx.fillRect(Math.round(l2[0]) - 2, Math.round(l2[1]) - 1, 4, 3);
  }
  for (const ay of [-14, 14]) { wheelAt(ctx, cam, c.x + 12, c.y + ay, b, white); }
}

export function drawRider(ctx: CanvasRenderingContext2D, sx: number, sy: number, g: Game, head: HTMLCanvasElement): void {
  if (PARIS && MK1_RIDER_ON) { drawRiderMk1(ctx, sx, sy, g, head); return; }
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  if (g.crashT > 0) ctx.rotate(-1.3 * Math.min(1, (0.9 - g.crashT) * 4));
  else if (!(PARIS && bikeRigReady())) ctx.rotate(g.lean * 0.12); // the rig does its own eased lean
  if (PARIS && drawCastRider(ctx, g)) {
    ctx.restore();
    if (g.crashT > 0) {
      for (let i = 0; i < 5; i++) {
        const an = g.time * 8 + i * 1.25;
        ctx.fillStyle = i % 2 === 0 ? "#ffd23f" : "#ffffff";
        ctx.fillRect(Math.round(sx + Math.cos(an) * 14) - 1, Math.round(sy - 44 + Math.sin(an) * 5) - 1, 3, 3);
      }
    }
    return;
  }
  const a = g.pedal * 0.32;
  const wheel = (cx: number, cy: number): void => {
    blob(ctx, cx, cy, 7, "#101010");
    blob(ctx, cx, cy, 5, "#a8d860");
    ctx.strokeStyle = "#6a7a50"; ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k < 3; k++) { const ang = a + (k * Math.PI) / 3; ctx.moveTo(cx - Math.cos(ang) * 5, cy - Math.sin(ang) * 5); ctx.lineTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5); }
    ctx.stroke();
    blob(ctx, cx, cy, 1.5, "#606060");
  };
  const bb: Pt = [-1, -10];
  const p1: Pt = [bb[0] + Math.cos(a) * 4, bb[1] + Math.sin(a) * 4];
  const p2: Pt = [bb[0] - Math.cos(a) * 4, bb[1] - Math.sin(a) * 4];
  const hip: Pt = [-4, -22];
  line(ctx, hip, p2, "#2a6a22", 3);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(p2[0]) - 2, Math.round(p2[1]) - 1, 4, 2);
  wheel(-10, -7);
  wheel(10, -15);
  ctx.lineCap = "round";
  line(ctx, [-10, -7], bb, "#e02818", 2);
  line(ctx, bb, [-5, -20], "#e02818", 2);
  line(ctx, [-5, -20], [6, -21], "#e02818", 2);
  line(ctx, bb, [6, -21], "#e02818", 2);
  line(ctx, [6, -21], [10, -15], "#b01810", 2);
  line(ctx, [-10, -7], [-5, -20], "#b01810", 1);
  line(ctx, [4, -24], [9, -25], "#111111", 2);
  ctx.fillStyle = "#111111"; ctx.fillRect(-8, -23, 6, 2);
  ctx.lineCap = "butt";
  poly(ctx, [[-9, -21], [2, -21], [5, -34], [-6, -36]], "#2a3ec8");
  poly(ctx, [[0, -21], [2, -21], [5, -34], [3, -35]], "#1a2690");
  ctx.fillStyle = "#f08820"; ctx.fillRect(2, -34, 9, 11);
  ctx.fillStyle = "#c86010"; ctx.fillRect(2, -34, 9, 3);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(4, -37, 5, 3);
  line(ctx, hip, p1, "#3a8a2c", 3);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(p1[0]) - 2, Math.round(p1[1]) - 1, 4, 2);
  if (g.throwAnim > 0) {
    line(ctx, [-5, -32], [-15, -40], "#58a038", 3);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-20, -45, 8, 5);
    ctx.fillStyle = "#909090"; ctx.fillRect(-20, -43, 8, 1);
  } else {
    line(ctx, [3, -32], [7, -25], "#58a038", 3);
  }
  if (isFrogArt(head)) drawFrogArt(ctx, head, 0.5, -33, FROG_RIDER_H); else ctx.drawImage(head, -12, -53, 25, 19);
  ctx.restore();
  if (g.crashT > 0) {
    for (let i = 0; i < 5; i++) {
      const an = g.time * 8 + i * 1.25;
      ctx.fillStyle = i % 2 === 0 ? "#ffd23f" : "#ffffff";
      ctx.fillRect(Math.round(sx + Math.cos(an) * 14) - 1, Math.round(sy - 40 + Math.sin(an) * 5) - 1, 3, 3);
    }
  }
}

export function drawPaperAt(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rot);
  ctx.fillStyle = "#202020"; ctx.fillRect(-6, -3.5, 12, 7);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(-5, -2.5, 10, 5);
  ctx.fillStyle = "#9a9a9a"; ctx.fillRect(-5, -0.5, 10, 1);
  ctx.fillStyle = "#d82020"; ctx.fillRect(-1, -2.5, 2, 5);
  ctx.restore();
}

export function drawGround(ctx: CanvasRenderingContext2D, g: Game, cam: number): void {
  const pal = g.stage.palette;
  const y0 = cam - 120;
  const y1 = cam + 680;
  gq(ctx, cam, -420, 0, y0, y1, pal.lawn);
  const gy0 = Math.floor(y0 / 12) * 12;
  for (let gy = gy0; gy < y1; gy += 12) {
    for (let gx = -240; gx < 0; gx += 12) {
      const hv = hash(gx, gy);
      const p = proj(gx + (hv % 12), gy + ((hv >>> 5) % 12), 0, cam);
      if (p[0] < -2 || p[0] > W || p[1] < -2 || p[1] > H) continue;
      ctx.fillStyle = (hv >>> 9) % 3 === 0 ? pal.lawnLight : pal.lawnDark;
      ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 2, 1);
    }
  }
  for (const lot of g.lots) {
    const d = lot.yL - cam;
    if (d < -220 || d > 700) continue;
    const yL = lot.yL;
    gq(ctx, cam, -96, -30, yL + 33, yL + 43, pal.dirt);
    gq(ctx, cam, -214, -146, yL + 36, yL + 48, pal.dirt);
    for (let k = 0; k < 9; k++) {
      const f1 = proj(-92 + k * 7, yL + 38, 1, cam);
      ctx.fillStyle = k % 2 === 0 ? pal.flowerA : pal.flowerB; ctx.fillRect(Math.round(f1[0]), Math.round(f1[1]) - 1, 2, 2);
      if (k < 9) {
        const f2 = proj(-210 + k * 7, yL + 42, 1, cam);
        ctx.fillStyle = lot.kind === "haunted" ? "#ffd23f" : (k % 2 === 0 ? pal.flowerB : pal.flowerA);
        ctx.fillRect(Math.round(f2[0]), Math.round(f2[1]) - 1, 2, 2);
      }
    }
    gq(ctx, cam, -140, 0, yL + 14, yL + 30, pal.walk);
    for (let x = -120; x < 0; x += 24) gq(ctx, cam, x, x + 1, yL + 14, yL + 30, pal.seam);
    if (HOUSE_STYLES[lot.kind].garage) {
      gq(ctx, cam, -50, 0, yL + 84, yL + 124, pal.driveway);
      gq(ctx, cam, -26, -25, yL + 84, yL + 124, pal.seam);
    }
    if (lot.sub) {
      const col = lot.matHit ? "#2ee04a" : "#f8d820";
      gq(ctx, cam, MAT_X0, MAT_X1, yL + MAT_Y0, yL + MAT_Y1, shade(col, 0.7));
      gq(ctx, cam, MAT_X0 + 1, MAT_X1 - 1, yL + MAT_Y0 + 1, yL + MAT_Y1 - 1, col);
      const c = proj((MAT_X0 + MAT_X1) / 2, yL + (MAT_Y0 + MAT_Y1) / 2, 0, cam);
      ctx.fillStyle = lot.matHit ? "#0a5a14" : "#c01818"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(lot.matHit ? "100" : (PARIS ? "MERCI" : "NEWS"), Math.round(c[0]), Math.round(c[1]));
    } else {
      gq(ctx, cam, MAT_X0, MAT_X1, yL + MAT_Y0, yL + MAT_Y1, "#3a3a40");
    }
  }
  gq(ctx, cam, 0, 30, y0, y1, pal.sidewalk);
  const s0 = Math.floor(y0 / 24) * 24;
  for (let y = s0; y < y1; y += 24) gq(ctx, cam, 0, 30, y, y + 1, pal.seam);
  gq(ctx, cam, 0, 1, y0, y1, pal.seam);
  gq(ctx, cam, 30, 34, y0, y1, pal.curb);
  poly(ctx, fX(cam, 34, y0, y1, -3, 0), pal.curbFace);
  gq(ctx, cam, 34, 132, y0, y1, pal.road, -3);
  const r0 = Math.floor(y0 / 16) * 16;
  const cob = PARIS ? 8 : 16;
  for (let gy = r0; gy < y1; gy += cob) {
    for (let gx = 36; gx < 130; gx += cob) {
      const hv = hash(gx + 999, gy);
      const p = proj(gx + (hv % 16), gy + ((hv >>> 5) % 16), -3, cam);
      if (p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      ctx.fillStyle = pal.roadSpeck; ctx.fillRect(Math.round(p[0]), Math.round(p[1]), 2, 1);
    }
  }
  const d0 = Math.floor(y0 / 44) * 44;
  for (let y = d0; y < y1; y += 44) gq(ctx, cam, 82, 84, y, y + 22, pal.laneLine, -3);
  for (const gr of g.grates) {
    // Final Mint polish: brighter metallic frame + bars so grates stand out on the dark road
    gq(ctx, cam, gr.x - 6, gr.x + 6, gr.y - 11, gr.y + 11, "#3a414d", -3);
    gq(ctx, cam, gr.x - 6, gr.x - 5, gr.y - 11, gr.y + 11, "#6d7788", -3);
    gq(ctx, cam, gr.x + 5, gr.x + 6, gr.y - 11, gr.y + 11, "#6d7788", -3);
    gq(ctx, cam, gr.x - 6, gr.x + 6, gr.y - 11, gr.y - 10, "#6d7788", -3);
    gq(ctx, cam, gr.x - 6, gr.x + 6, gr.y + 10, gr.y + 11, "#6d7788", -3);
    for (let k = -8; k <= 8; k += 4) gq(ctx, cam, gr.x - 5, gr.x + 5, gr.y + k, gr.y + k + 1.5, "#9aa5b6", -3);
  }
  gq(ctx, cam, 132, 136, y0, y1, pal.curb);
  gq(ctx, cam, 136, 166, y0, y1, pal.sidewalk);
  for (let y = s0; y < y1; y += 24) gq(ctx, cam, 136, 166, y, y + 1, pal.seam);
  gq(ctx, cam, 166, 420, y0, y1, pal.lawn);
  for (let x = -2; x < 136; x += 8) {
    for (let r = 0; r < 2; r++) {
      const on = ((Math.floor((x + 2) / 8) + r) % 2) === 0;
      gq(ctx, cam, x, Math.min(136, x + 8), g.length + r * 8, g.length + r * 8 + 8, on ? "#ffffff" : "#111111", x >= 34 ? -3 : 0);
    }
  }
}

export function render(ctx: CanvasRenderingContext2D, g: Game, ph: Phase, spr: Sprites, high: number, t: number, bv?: BoardView, ui?: TitleUi): void {
  ctx.imageSmoothingEnabled = false;
  setParis(g);
  bubbleBudgetReset(!!(PARIS && PERP_SAY && PERP_SAY.until > g.time));
  if (PARIS) preloadParis();
  STONE = g.stage.stone || ["#efe2c0", "#d6c59c"];
  // day levels get daylight window panes; twilight / dusk levels get warm lit windows
  HOUSE_STYLES.orange.pane = g.stage.lamps ? "#ffd870" : "#c8d8ff"; HOUSE_STYLES.orange.glint = g.stage.lamps ? "#fff4c0" : "#ffffff";
  HOUSE_STYLES.yellow.pane = g.stage.lamps ? "#ffe9a0" : "#c8e4ff";
  const pal = g.stage.palette;
  const cam = g.py - AHEAD;
  DRESS = g.stage.id === 2 || g.stage.id === 4 ? g.stage.id : 0;
  ctx.save();
  if (g.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 6));
  ctx.fillStyle = pal.lawn;
  ctx.fillRect(-10, -10, W + 20, H + 20);
  drawGround(ctx, g, cam);

  const visL = (lot: Lot): boolean => lot.yL - cam > -240 && lot.yL - cam < 700;
  const housesVis = g.lots.filter(visL).sort((a: Lot, b: Lot) => b.yL - a.yL);
  if (PARIS) for (const ey of (g.stage.eiffelY || [760, 1560])) { const d = ey - cam; if (d > 150 && d < 640) drawEiffel(ctx, cam, -300, ey, t); }
  for (const lot of housesVis) { if (PARIS) drawHaussmann(ctx, cam, lot); else drawHouse(ctx, cam, lot); }
  if (g.stage.id === 2) drawBunting(ctx, cam, g, t);

  const front: Drawable[] = [];
  const add = (x: number, y: number, f: () => void): void => { front.push({ k: -y + x * 0.001, f }); };
  const vis = (y: number): boolean => y - cam > -100 && y - cam < 700;
  for (const lot of housesVis) {
    const yL = lot.yL;
    add(lot.mx, yL + lot.my, () => { if (PARIS) drawLaPoste(ctx, cam, lot); else drawMailbox(ctx, cam, lot); });
    if (lot.kind === "haunted") {
      add(-80, yL - 30, () => drawIron(ctx, cam, yL - 30));
      add(-60, yL + 64, () => drawTree(ctx, cam, -62, yL + 64, pal));
    } else {
      add(-80, yL - 30, () => { if (PARIS) drawIron(ctx, cam, yL - 30); else drawPicket(ctx, cam, yL - 30); });
      if (g.stage.id === 2) { const k = lot.num % 3; add(-56, yL + 50, () => drawStall(ctx, cam, -56, yL + 50, AWN[(k + 1) % 3], lot.num)); }
      else if (PARIS) add(-62, yL + 40, () => drawTree(ctx, cam, -62, yL + 40, pal));
      else add(-62, yL + 40, () => drawBirdbath(ctx, cam, -62, yL + 40));
    }
    add(-206, yL + 46, () => drawBush(ctx, cam, -206, yL + 46, pal));
    add(-90, yL + 47, () => drawBush(ctx, cam, -90, yL + 47, pal));
    if (g.stage.id === 4) { const ly = yL + 150; add(-4, ly, () => drawNearLamp(ctx, cam, -4, ly)); }
  }
  if (g.stage.id === 5 && vis(g.length + 130)) add(0, g.length + 130, () => drawRabbitGate(ctx, cam, g.length, t, g.chinaEgg));
  // PARIS L5 finish = Mk 1 Option A layout: finish checkers + banner at the line, the Arc de Triomphe just past it, then the iron gate + brick wall + dark hedge sealing the street with the White Rabbit peering back ("FOLLOW ME..." into the Chase-Cam Bonus Round)
  if (PARIS && g.stage.arc && vis(g.length + 130)) add(0, g.length + 130, () => drawRabbitGate(ctx, cam, g.length, t, null, "BONUS", 62));
  for (const fp of FLAGPOLES[g.stage.id] || []) if (vis(fp.y)) add(fp.x, fp.y, () => drawFlagpole(ctx, cam, fp, t));
  for (let y = Math.floor((cam - 100) / 160) * 160 + 40; y < cam + 700; y += 160) {
    const yy = y;
    add(196, yy, () => drawTree(ctx, cam, 196, yy, pal));
    add(180, yy + 80, () => drawBush(ctx, cam, 180, yy + 80, pal));
  }
  for (const c of g.cans) if (vis(c.y)) add(c.x, c.y, () => drawCan(ctx, cam, c));
  for (const h of g.hz) if (vis(h.y)) add(h.x, h.y, () => { if (!(PARIS && drawParisHazard(ctx, cam, h, t, g.time))) drawHazard(ctx, cam, h, t, PARIS && h.kind === "tinfoil" ? (g.stage.lvl || 0) : g.stage.id); });
  if (PARIS) {
    for (const fd of g.stage.fireDeco || []) if (vis(fd.y)) add(fd.x, fd.y, () => { const q = proj(fd.x, fd.y, 0, cam); drawFireBin(ctx, Math.round(q[0]), Math.round(q[1]), t + fd.y * 0.37, fd.heat, 0); });
    for (const d of duoList(g)) if (vis(d.y)) add(d.x, d.y, () => drawDuo(ctx, cam, d, g.time));
    drawRampageScenery(ctx, g, cam, vis, add, t);
  }
  if (PARIS && vis(g.length + 40)) { if (g.stage.arc) add(140, g.length + 40, () => drawArc(ctx, cam, g.length + 40)); else add(140, g.length + 40, () => drawFinishGate(ctx, cam, g.length + 40, g.stage.finish || "ARRIVEE")); }
  const lamps: number[] = [];
  for (let y = Math.floor((cam - 100) / 200) * 200 + 90; y < cam + 700; y += 200) { const ly = y; lamps.push(ly); add(150, ly, () => { if (PARIS) drawParisLamp(ctx, cam, 150, ly); else drawStreetLamp(ctx, cam, 150, ly); }); }
  for (const br of g.bricks) if (vis(br.y)) add(br.x, br.y, () => drawBrick(ctx, cam, br));
  for (const td of g.turds) if (vis(td.y)) add(td.x, td.y, () => drawTurd(ctx, cam, td));
  for (const bar of g.barriers) if (vis(bar.y)) add(bar.x, bar.y, () => drawBarrier(ctx, cam, bar));
  for (const c of g.cars) if (vis(c.y)) add(c.x, c.y - 24, () => drawCar(ctx, cam, c));
  for (const m of g.mowers) if (vis(m.y)) add(m.x, m.y, () => drawMower(ctx, cam, m, t));
  if (PARIS) { for (const o of g.oldMen) if (vis(o.y)) add(o.x, o.y, () => drawParisMan(ctx, cam, o, g.time)); }
    else { /* HARD CAP: never more than ONE Old Bo on screen at a time - draw only the one nearest Perp */
      const visMen = g.oldMen.filter((o) => vis(o.y));
      let pick: typeof visMen[number] | null = null;
      for (const o of visMen) if (!pick || Math.abs(o.y - g.py) < Math.abs(pick.y - g.py)) pick = o;
      if (pick) { const o = pick; add(o.x, o.y, () => drawOldMan(ctx, cam, o, spr)); }
    }
  for (const d of g.dogs) {
    if (!vis(d.y)) continue;
    add(d.x, d.y, () => {
      const p = proj(d.x, d.y, d.h, cam);
      ellipse(ctx, p[0], p[1], 9, 2.5, "rgba(0,0,0,0.25)");
      const s = d.state === "chase" || d.state === "back" ? (Math.floor(d.anim * 10) % 2 === 0 ? spr.dogA : spr.dogB) : spr.dogSit;
      const dk = PARIS ? castCanvas("dog") : null;
      if (dk) { // caricature street dog (art faces LEFT): mirrored so he always faces the way he is running
        const run = d.state === "chase" || d.state === "back", hop = run ? Math.abs(Math.sin(d.anim * 10)) * 2 : 0;
        ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(Math.round(p[0]), Math.round(p[1] - hop)); if (DOG_FACE_RIGHT(d)) ctx.scale(-1, 1);
        ctx.drawImage(dk.cv, -dk.w / 2, -dk.h, dk.w, dk.h); ctx.restore(); ctx.imageSmoothingEnabled = false;
      } else drawSpriteAt(ctx, s, p[0], p[1], d.state === "back");
    });
  }
  for (const pup of g.pups) if (vis(pup.y)) add(pup.x, pup.y, () => drawPup(ctx, cam, pup, t));
  for (const b of g.bundles) {
    if (b.taken || !vis(b.y)) continue;
    if (PARIS && PARIS_ONION_Y.has(b.y)) { add(b.x, b.y, () => drawOnionStall(ctx, cam, b, t)); continue; }
    add(b.x, b.y, () => {
      box(ctx, cam, b.x - 6, b.x + 6, b.y - 5, b.y + 5, 0, 9, "#f4f1e8", "#d8d2c0", "#e4dfd0");
      poly(ctx, fX(cam, b.x + 6, b.y - 0.8, b.y + 0.8, 0, 9), "#c0301a");
      poly(ctx, fY(cam, b.y - 5, b.x - 6, b.x + 6, 4, 5.5), "#c0301a");
      const p = proj(b.x, b.y, 20 + Math.sin(t * 6) * 2, cam);
      txt(ctx, "+5", p[0], p[1] - 8, "#ffd23f", 9, "center");
    });
  }
  if (vis(g.length)) {
    add(140, g.length, () => {
      line(ctx, proj(-4, g.length, 0, cam), proj(-4, g.length, 52, cam), "#dddddd", 2);
      line(ctx, proj(140, g.length, -3, cam), proj(140, g.length, 52, cam), "#dddddd", 2);
      for (let x = -4; x < 140; x += 9) {
        for (let r = 0; r < 2; r++) {
          const on = (Math.floor((x + 4) / 9) + r) % 2 === 0;
          poly(ctx, fY(cam, g.length, x, Math.min(140, x + 9), 40 + r * 6, 46 + r * 6), on ? "#ffffff" : "#e8202a");
        }
      }
    });
  }
  const pb = g.px > ROAD_X0 ? -3 : 0;
  add(g.px, g.py, () => {
    const p = proj(g.px, g.py, pb, cam);
    ellipse(ctx, p[0] + 2, p[1] - 8, 13, 4, "rgba(0,0,0,0.3)");
    if (!(g.invuln > 0 && g.crashT <= 0 && Math.floor(g.time * 12) % 2 === 0)) drawRider(ctx, p[0], p[1], g, spr.head);
  });
  for (const p of g.flying) {
    add(p.x, p.y, () => {
      const s = proj(p.x, p.y, 0, cam);
      ellipse(ctx, s[0], s[1], 5, 2, "rgba(0,0,0,0.35)");
      const q = proj(p.x, p.y, p.h, cam);
      if (p.onion) drawOnionAt(ctx, q[0], q[1], p.ground ? 0.3 : p.rot, 1.9); else drawPaperAt(ctx, q[0], q[1], p.ground ? 0.3 : p.rot);
    });
  }
  front.sort((a: Drawable, b: Drawable) => a.k - b.k);
  front.forEach((d: Drawable) => d.f());
  if (PARIS && PERP_SAY && PERP_SAY.until > g.time) { const pp = proj(g.px, g.py, pb, cam); frBubble(ctx, PERP_SAY.text, pp[0], pp[1] - (MK1_RIDER_ON ? 58 : PARIS && castImg("perp") ? CAST_H.perp + 6 : 36), PERP_SAY.col, "perp", "#46d36a"); }
  // per-level sky tint: morning blue (L1), crisp late morning (L2), golden sunset (L3), orange-to-violet twilight (L4), purple/indigo dusk (L5)
  const sky = g.stage.sky;
  const dusk = ctx.createLinearGradient(0, 0, 0, H);
  dusk.addColorStop(0, sky[0]);
  dusk.addColorStop(0.35, sky[1]);
  dusk.addColorStop(1, sky[2]);
  ctx.fillStyle = dusk;
  ctx.fillRect(-10, -10, W + 20, H + 20);
  if (PARIS && (g.stage.night || 0) > 0) { ctx.fillStyle = "rgba(6,8,48," + (g.stage.night || 0) + ")"; ctx.fillRect(-10, -10, W + 20, H + 20); }
  if (g.stage.lamps) for (const ly of lamps) lampGlow(ctx, cam, 150, ly);
  if (PARIS && g.stage.neon) parisNeon(ctx, cam, housesVis, lamps, t);
  if (g.stage.id === 4) pubGlow(ctx, cam, housesVis);

  for (const q of g.parts) {
    const p = proj(q.x, q.y, q.h, cam);
    ctx.fillStyle = q.color;
    ctx.fillRect(Math.round(p[0]), Math.round(p[1]), q.size, q.size);
  }
  for (const pp of g.pops) {
    const p = proj(pp.x, pp.y, pp.h, cam);
    if (p[0] < 0 || p[0] > W) continue; /* source off-screen: no orphaned floating word at the edge */
    ctx.globalAlpha = clamp(pp.life * 1.6, 0, 1);
    txt(ctx, pp.text, p[0], p[1], pp.color, pp.size || 11, "center");
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (ph === "start") { drawStart(ctx, g, spr, high, t, ui, bv); return; }
  drawHud(ctx, g, spr);
  if (ph === "playing" && g.time < 2.2) {
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 186, W, 64);
    { const nm = (PARIS ? "LEVEL " + ((g.stage.lvl ?? 0) + 5) + ": " : "LEVEL " + g.stage.id + ": ") + g.stage.name; txt(ctx, nm, W / 2, 194, "#ffd23f", Math.min(18, Math.floor(364 / (nm.length * 0.62))), "center", "#8a1a10"); }
    txt(ctx, g.time < 1.4 ? g.stage.era + "  •  GET READY..." : "GO, PERP BOY, GO!", W / 2, 222, "#5ff0ff", 13, "center");
  }
  if (ph === "paused") {
    ctx.fillStyle = "rgba(8,4,30,0.72)";
    ctx.fillRect(0, 0, W, H);
    txt(ctx, "PAUSED", W / 2, 170, "#ffd23f", 32, "center", "#e8202a");
    txt(ctx, (typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window)) ? "TAP TO RESUME" : "PRESS P OR TAP RESUME", W / 2, 220, "#ffffff", 12, "center");
  }
  if (ph === "clear" || ph === "over") drawEnd(ctx, g, ph, high, t, spr, bv);
}

export function drawHud(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites): void {
  txt(ctx, "SCORE  1", 8, 4, "#ffd23f", 10, "left", "#3a2a00");
  txt(ctx, fmt(g.score), 8, 16, "#ffd23f", 20, "left", "#3a2a00");
  txt(ctx, "BREAKAGE BONUS", W / 2 + 20, 4, "#ffd23f", 10, "center", "#3a2a00");
  txt(ctx, fmt(g.breakage), W / 2 + 20, 16, "#ffd23f", 20, "center", "#3a2a00");
  for (let i = 0; i < g.lives; i++) { if (isFrogArt(spr.headFront)) drawFrogArt(ctx, spr.headFront, 8 + i * 17 + 7.5, 52, 13); else ctx.drawImage(spr.headFront, 8 + i * 17, 40, 15, 11); }
  const n = g.papers;
  for (let i = 0; i < n; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const x = 9 + col * 11;
    const y = 62 + row * 9;
    ctx.strokeStyle = "#202020"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 8, y); ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 8, y); ctx.stroke();
  }
  if (PARIS) for (let i = 0; i < g.onions; i++) { const ox = 12 + (i % 10) * 11, oy = 66 + Math.ceil(n / 10) * 9 + Math.floor(i / 10) * 9; drawOnionAt(ctx, ox, oy, 0); }
  if (n === 0 && PARIS && g.onions > 0 && Math.floor(g.time * 4) % 2 === 0) txt(ctx, "ONION AMMO!", 8, 58, "#d8ff6a", 10); // Gavin (13 Dec): removed the blinking red "NO PAPERS!" HUD text
  const bx = W - 80; const f = clamp(g.py / g.length, 0, 1);
  const lvlLbl = PARIS ? "L" + ((g.stage.lvl ?? 0) + 5) + "/10 " + (g.stage.short || "PARIS") : "LEVEL " + g.stage.id + "/5";
  // dark backing plate keeps the level label + DEL counter legible on bright Paris skies and clear of the rounded frame corner
  ctx.font = "bold 9px monospace";
  const lw = Math.max(ctx.measureText(lvlLbl).width, 72);
  ctx.fillStyle = "rgba(8,6,20,0.55)"; ctx.fillRect(W - 15 - lw, 2, lw + 8, 37);
  txt(ctx, lvlLbl, W - 11, 4, "#ffffff", 9, "right");
  ctx.fillStyle = "#000000"; ctx.fillRect(bx - 1, 17, 70, 6);
  ctx.fillStyle = "#5a5a5a"; ctx.fillRect(bx, 18, 68, 4);
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(bx, 18, Math.round(68 * f), 4);
  ctx.fillStyle = "#58a038"; ctx.fillRect(bx + Math.round(68 * f) - 3, 16, 6, 8);
  txt(ctx, "DEL " + g.deliveries + "/" + g.subs, W - 11, 27, "#7dff6a", 9, "right");
}

export interface TitleUi { sel: number; board: boolean; }
export function drawStart(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, high: number, t: number, ui?: TitleUi, bv?: BoardView): void {
  ctx.fillStyle = "rgba(8,4,30,0.74)";
  ctx.fillRect(0, 0, W, H);
  // clean PERP BOY title (no badges under the logo)
  txt(ctx, "PERP BOY", W / 2 + 3, 20, "#e8202a", 50, "center", "#e8202a");
  txt(ctx, "PERP BOY", W / 2, 17, "#ffd23f", 50, "center", "#7a1a10");
  txt(ctx, "GO, PERP BOY, GO!", W / 2, 74, "#5ff0ff", 13, "center", "#0a2a3a");
  if (ui && ui.board) {
    drawBoardCard(ctx, bv || { initials: "PRB", entries: [], savedRun: 0 }, 0, 0, 96, 172, spr);
    return;
  }
  const bob = Math.round(Math.sin(t * 5) * 3);
  if (isFrogArt(spr.headFront)) drawFrogArt(ctx, spr.headFront, W / 2, 160 + bob, FROG_TITLE_H); else ctx.drawImage(spr.headFront, W / 2 - 40, 98 + bob, 80, 61);
  const st = g.stage;
  { const nm = PARIS ? "LEVEL " + ((st.lvl ?? 0) + 5) + ": " + st.name : "LEVEL " + st.id + ": " + st.name; txt(ctx, nm, W / 2, 174, "#ffd23f", Math.min(14, Math.floor(364 / (nm.length * 0.62))), "center", "#3a2a00"); if (PARIS) txt(ctx, st.era + "  ·  ♪ " + (MUSIC_NAME[st.bgm] || ""), W / 2, 190, "#5ff0ff", 9, "center"); }
  txt(ctx, st.intro[0], W / 2, 204, "#ffb0b0", 10, "center");
  txt(ctx, st.intro[1], W / 2, 217, "#ff9a4a", 10, "center");
  txt(ctx, PARIS ? "DOORMATS +100  POSTE BOXES +250 (DON'T HIT THEM!)" : "DOORMATS +100  MAILBOXES +250 (DON'T HIT THEM!)", W / 2, 232, "#ffffff", 9, "center");
  txt(ctx, PARIS ? "LEFTIES +250  •  KIOSQUES +150  •  GILETS/LE BIRO 0" : "STARTS AT LEVEL 1  •  ARROWS/WASD RIDE  •  SPACE THROWS", W / 2, 248, "#b0b0b0", 9, "center");
  txt(ctx, "HI " + fmt(high), W / 2, 262, "#ffd23f", 11, "center");
}

/* ================= 80s BMX Synth-Funk (Tune A) — 118 BPM Web Audio groove ================= */
export const MUSIC_BPM = 118;
export const MUSIC_STEP = 60 / MUSIC_BPM / 4;
export const BASS_RIFF: number[] = [82.4, 0, 82.4, 98.0, 0, 110.0, 123.5, 0, 82.4, 0, 146.8, 123.5, 110.0, 0, 98.0, 110.0];
export const EM7: number[] = [329.6, 392.0, 493.9, 587.3];
export const A9: number[] = [277.2, 329.6, 392.0, 493.9];
export const LEAD_A: number[] = [659.3, 0, 784.0, 0, 880.0, 784.0, 0, 659.3, 587.3, 0, 659.3, 0, 493.9, 0, 587.3, 0];
export const LEAD_B: number[] = [987.8, 0, 880.0, 784.0, 0, 659.3, 0, 784.0, 880.0, 0, 784.0, 659.3, 0, 587.3, 659.3, 0];
export function mNote(ac: AudioContext, out: AudioNode, f: number, t0: number, dur: number, type: OscillatorType, vol: number, cutoff: number, f2?: number): void {
  const o = ac.createOscillator();
  const gn = ac.createGain();
  const lp = ac.createBiquadFilter();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2 !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(cutoff, t0);
  gn.gain.setValueAtTime(0.0001, t0);
  gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(lp); lp.connect(gn); gn.connect(out);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
export function mNoise(ac: AudioContext, out: AudioNode, t0: number, dur: number, vol: number, ftype: BiquadFilterType, freq: number): void {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = ftype; f.frequency.setValueAtTime(freq, t0);
  const gn = ac.createGain();
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(gn); gn.connect(out);
  src.start(t0); src.stop(t0 + dur + 0.02);
}
export function musicStep(ac: AudioContext, out: AudioNode, step: number, t0: number): void {
  const s = step % 16;
  const bar = Math.floor(step / 16);
  // kick / snare / hats
  if (s === 0 || s === 8 || s === 10) mNote(ac, out, 150, t0, 0.22, "sine", 0.55, 2000, 42);
  if (s === 4 || s === 12) { mNoise(ac, out, t0, 0.16, 0.32, "bandpass", 1900); mNote(ac, out, 190, t0, 0.08, "triangle", 0.18, 3000, 120); }
  if (s % 2 === 0) mNoise(ac, out, t0, 0.035, 0.1, "highpass", 8000);
  else if (s === 7 || s === 15) mNoise(ac, out, t0, 0.12, 0.08, "highpass", 7000);
  // E-minor syncopated slap bass
  const bf = BASS_RIFF[s];
  if (bf > 0) {
    mNote(ac, out, bf, t0, MUSIC_STEP * 1.6, "sawtooth", 0.26, 900);
    mNote(ac, out, bf * 2, t0, 0.05, "square", 0.08, 2400);
  }
  // funky Em7 / A9 brass stabs
  const chord = bar % 2 === 0 ? EM7 : A9;
  if (s === 3 || s === 6 || s === 14) {
    for (const cf of chord) mNote(ac, out, cf, t0, 0.14, "sawtooth", 0.045, 2600);
  }
  // upbeat arcade lead on alternating bars
  if (bar % 2 === 1) {
    const lead = Math.floor(bar / 2) % 2 === 0 ? LEAD_A : LEAD_B;
    const lf = lead[s];
    if (lf > 0) mNote(ac, out, lf, t0, MUSIC_STEP * 1.7, "square", 0.05, 3600);
  }
}

/* ================= Top 5 leaderboard: name entry (Option B) + Top 3 Auto-Shield ================= */
export interface ScoreEntry { name: string; score: number; t: number; }
export interface BoardView { initials: string; entries: ScoreEntry[]; savedRun: number; }
export interface BoardRow { name: string; score: number; you: boolean; me: boolean; }
export const TOP_SCOTTY = 17432;
export const TOP_HOLLY = 1778;
export const TOP_DAN = 1589;
export const PEP_LIVES = 909;
// OLLY: seeded from Olly's real automated headless-browser playtest (best single-level run across Levels 1-5); beatable, and counts toward the shield
export const OLLY_SCORE = 3810;
export const SHIELD_GAP = 350;
export const ROTH_GAP = 350;
export const RANK_LABELS: string[] = ["1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH", "9TH", "10TH"];
export const RANK_COLORS: string[] = ["#ffd23f", "#ffffff", "#ff9a3c", "#ff6a6a", "#5fe08a", "#5fa8ff", "#c78cff", "#5ff0ff", "#ffb0d0", "#d0d0d0"];
export const INIT_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
export const SCORES_KEY = "perpboy_v5_scores";
export const LEGACY_SCORE_KEYS: string[] = ["pepiboy.scores.v1", "pepiboy.s2.scores.v1", "pepiboy.s3.scores.v1"];
export const SCORES_CAP = 50;
export const INITIALS_KEY = "perpboy_v5_initials";
export const ROTH_KEY = "perpboy_v5_rotherham_base";
export const DEFAULT_INITIALS = "PRB";
export function cleanInitials(v: unknown): string {
  const raw = typeof v === "string" ? v.toUpperCase() : "";
  let out = "";
  for (const ch of raw) if (INIT_CHARS.indexOf(ch) >= 0) out += ch;
  return out.length === 3 ? out : DEFAULT_INITIALS;
}
export function cycleChar(ch: string, dir: number): string {
  const i = Math.max(0, INIT_CHARS.indexOf(ch));
  return INIT_CHARS[(i + dir + INIT_CHARS.length) % INIT_CHARS.length];
}
export function loadInitials(): string {
  try { return cleanInitials(window.localStorage.getItem(INITIALS_KEY)); } catch { return DEFAULT_INITIALS; }
}
export function saveInitials(v: string): void { try { window.localStorage.setItem(INITIALS_KEY, cleanInitials(v)); } catch { /* storage unavailable */ } }
export function parseScores(raw: string | null): ScoreEntry[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    const out: ScoreEntry[] = [];
    for (const e of arr as { name?: unknown; score?: unknown; t?: unknown }[]) {
      if (!e || typeof e.name !== "string") continue;
      const sc = Number(e.score);
      if (!isFinite(sc) || sc < 0) continue;
      out.push({ name: cleanInitials(e.name), score: Math.floor(sc), t: Number(e.t) || 0 });
    }
    return out;
  } catch { return []; }
}
export function capScores(list: ScoreEntry[]): ScoreEntry[] {
  return list.slice().sort((a: ScoreEntry, b: ScoreEntry) => b.score - a.score).slice(0, SCORES_CAP);
}
// unified board: perpboy_v5_scores; first load migrates the old Pepiboy S1/S2/S3 boards (best score per initials), capped at 50 entries
export function loadScores(): ScoreEntry[] {
  try {
    const ls = window.localStorage;
    const cur = ls.getItem(SCORES_KEY);
    if (cur !== null) return capScores(parseScores(cur));
    let merged: ScoreEntry[] = [];
    for (const k of LEGACY_SCORE_KEYS) for (const e of parseScores(ls.getItem(k))) merged = upsertScore(merged, e.name, e.score);
    merged = capScores(merged);
    ls.setItem(SCORES_KEY, JSON.stringify(merged));
    return merged;
  } catch { return []; }
}
export function saveScores(list: ScoreEntry[]): void { try { window.localStorage.setItem(SCORES_KEY, JSON.stringify(capScores(list))); } catch { /* storage unavailable */ } }
// Same initials -> keep that name's best score; new initials -> add a new entry.
export function upsertScore(list: ScoreEntry[], name: string, score: number): ScoreEntry[] {
  const nm = cleanInitials(name);
  const sc = Math.max(0, Math.floor(score));
  const i = list.findIndex((e: ScoreEntry) => e.name === nm);
  if (i < 0) return list.concat([{ name: nm, score: sc, t: Date.now() }]);
  const next = list.slice();
  next[i] = { name: nm, score: Math.max(list[i].score, sc), t: Date.now() };
  return next;
}
// ROTHERHAM: un-removable, random unbeatable base 1,347-1,497 (fixed per device once rolled)
export let rothMem = 0;
export function rothBase(): number {
  if (rothMem > 0) return rothMem;
  let v = 0;
  try { v = Math.floor(Number(window.localStorage.getItem(ROTH_KEY))); } catch { v = 0; }
  if (!(v >= 1347 && v <= 1497)) {
    v = 1347 + Math.floor(Math.random() * 151);
    try { window.localStorage.setItem(ROTH_KEY, String(v)); } catch { /* storage unavailable */ }
  }
  rothMem = v;
  return v;
}
export function roundClean(n: number): number { return Math.round(n); }
// Smallest integer >= n whose decimal digits contain "17".
export function ensureContains17(n: number): number {
  let v = Math.max(0, Math.ceil(n));
  for (let k = 0; k < 1000; k++) { if (String(v).includes("17")) return v; v++; }
  return v;
}
// Top 4 Auto-Shield: nobody ever catches @ScottyMar10 / Holly / Dan Archer / ROTHERHAM; each climbs when a player gets within 350.
export function shieldedTop4(highestPlayer: number): { scotty: number; holly: number; dan: number; roth: number } {
  const hp = Math.max(0, Math.floor(highestPlayer));
  const rb = rothBase();
  const roth = hp >= rb - ROTH_GAP ? roundClean(Math.max(rb, hp + 225)) : rb;
  const dan = hp >= TOP_DAN - SHIELD_GAP ? roundClean(Math.max(TOP_DAN, hp + 450, roth + 150)) : TOP_DAN;
  const holly = roundClean(Math.max(TOP_HOLLY, dan + 289));
  const scotty = ensureContains17(Math.max(TOP_SCOTTY, holly + 3000));
  return { scotty, holly, dan, roth };
}
export function buildBoard(entries: ScoreEntry[], curName: string, runScore: number, savedRun: number): BoardRow[] {
  const players: ScoreEntry[] = entries.map((e: ScoreEntry) => ({ ...e }));
  const showPending = savedRun < 0 && runScore >= 0;
  if (showPending) {
    const i = players.findIndex((e: ScoreEntry) => e.name === curName);
    if (i < 0) players.push({ name: curName, score: runScore, t: Number.MAX_SAFE_INTEGER });
    else if (runScore > players[i].score) players[i] = { name: curName, score: runScore, t: Number.MAX_SAFE_INTEGER };
  }
  let highest = Math.max(0, runScore, OLLY_SCORE);
  for (const e of players) highest = Math.max(highest, e.score);
  const top = shieldedTop4(highest);
  const rows: BoardRow[] = [
    { name: "@ScottyMar10", score: top.scotty, you: false, me: false },
    { name: "Holly", score: top.holly, you: false, me: false },
    { name: "Dan Archer", score: top.dan, you: false, me: false },
    { name: "ROTHERHAM", score: top.roth, you: false, me: false },
    { name: "Pep lives", score: PEP_LIVES, you: false, me: false },
  ];
  if (OLLY_SCORE > 0) rows.push({ name: "OLLY", score: OLLY_SCORE, you: false, me: false });
  for (const e of players) rows.push({ name: e.name, score: e.score, you: true, me: false });
  rows.sort((a: BoardRow, b: BoardRow) => b.score - a.score || (a.you ? 1 : 0) - (b.you ? 1 : 0));
  const ten = rows.slice(0, 10);
  let mi = -1;
  for (let i = 4; i < ten.length; i++) if (ten[i].you && ten[i].name === curName) { mi = i; break; }
  if (mi >= 0) ten[mi].me = true;
  return ten;
}
export function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
export function drawBoardCard(ctx: CanvasRenderingContext2D, view: BoardView, runScore: number, savedRun: number, by: number, bh: number, spr?: Sprites): void {
  const board = buildBoard(view.entries, view.initials, runScore, savedRun);
  const bx = 22; const bw = W - 44;
  rrect(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = "rgba(10,16,32,0.92)"; ctx.fill();
  ctx.strokeStyle = "#7a8aa8"; ctx.lineWidth = 1.5; ctx.stroke();
  txt(ctx, "PERP BOY — TOP 10 RUNNERS", W / 2, by + 5, "#ffd23f", 11, "center");
  ctx.fillStyle = "#3a4660"; ctx.fillRect(bx + 10, by + 19, bw - 20, 1);
  const step = (bh - 26) / 10;
  board.forEach((e: BoardRow, i: number) => {
    const ry = by + 23 + i * step;
    const col = e.you ? (e.me ? "#7dffb0" : "#9fe8bd") : RANK_COLORS[i];
    if (e.me) {
      rrect(ctx, bx + 6, ry - 2, bw - 12, step, 4);
      ctx.fillStyle = "rgba(40,180,90,0.20)"; ctx.fill();
      ctx.strokeStyle = "#3ee07a"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    txt(ctx, RANK_LABELS[i], bx + 12, ry, col, 11);
    if (e.you) {
      if (spr) { if (isFrogArt(spr.headFront)) drawFrogArt(ctx, spr.headFront, bx + 54 + 7.5, ry + 12, 13); else ctx.drawImage(spr.headFront, bx + 54, ry, 15, 11); }
      txt(ctx, e.name, bx + 74, ry, col, 11);
    } else {
      txt(ctx, e.name, bx + 54, ry, col, 11);
    }
    txt(ctx, fmt(e.score), bx + bw - 12, ry, col, 11, "right");
  });
}
// Compact end-screen layout (canvas 384x480): stats, TOP 10 card, initials dials (HTML), NEXT / PLAY AGAIN.
/** Victory flag: set after L1-L5 + the Chase-Cam Bonus are beaten, so the end screen becomes the VICTOIRE! screen */
export let PB_VICTORY = false;
export function setPbVictory(v: boolean): void { PB_VICTORY = v; }
export const END_BOARD_Y = 98;
export const END_BOARD_H = 164;
export function drawEnd(ctx: CanvasRenderingContext2D, g: Game, ph: Phase, high: number, t: number, spr?: Sprites, bv?: BoardView): void {
  ctx.fillStyle = "rgba(8,4,30,0.66)";
  ctx.fillRect(0, 0, W, H);
  const clear = ph === "clear";
  txt(ctx, clear && PB_VICTORY ? "VICTOIRE!" : clear ? (PARIS ? "LEVEL " + ((g.stage.lvl ?? 0) + 5) + " CLEAR!" : "LEVEL " + g.stage.id + " CLEAR!") : "GAME OVER", W / 2, 4, clear ? "#ffd23f" : "#ff4d4d", 24, "center", clear ? "#e8202a" : "#400000");
  const rows: [string, string, string][] = [
    ["SCORE", fmt(g.score), "#ffd23f"],
    ["DELIVERIES", g.deliveries + " / " + g.subs, "#7dff6a"],
    ["BREAKAGE BONUS", fmt(g.breakage), "#ff8080"],
    ["PAPERS LEFT", String(g.papers), "#ffffff"],
    ["LEVEL BONUS", clear ? "+" + fmt(g.bonus) : "-", "#5ff0ff"],
  ];
  rows.forEach((r: [string, string, string], i: number) => {
    txt(ctx, r[0], 40, 32 + i * 11, "#ff9a9a", 10);
    txt(ctx, r[1], W - 40, 32 + i * 11, r[2], 10, "right");
  });
  if (g.newHigh && Math.floor(t * 4) % 2 === 0) txt(ctx, "NEW PERSONAL BEST!", W / 2, 86, "#ff5fa2", 9, "center");
  else if (clear && PB_VICTORY) txt(ctx, "PARIS CONQUERED! L1-L10 + BONUS · SAVE YOUR INITIALS", W / 2, 86, "#ffd23f", 9, "center");
  else if (clear && PARIS && (g.stage.lvl || 5) >= 5) txt(ctx, "FINALE DONE! TAP BONUS ROUND FOR THE CHASE CAM!", W / 2, 86, "#c78cff", 9, "center");
  else if (clear && PARIS) txt(ctx, g.stage.teaser + "  ▶", W / 2, 86, "#5ff0ff", 10, "center");
  else if (clear && g.stage.id >= 5) txt(ctx, "ALL 5 LEVELS DONE!  LEVEL 6+ COMING SOON", W / 2, 86, "#c78cff", 9, "center");
  else if (clear && g.deliveries === g.subs) txt(ctx, "PERFECT ROUTE! +1000", W / 2, 86, "#7dff6a", 9, "center");
  else if (clear) txt(ctx, g.stage.teaser, W / 2, 86, "#5ff0ff", 9, "center");
  const view: BoardView = bv || { initials: DEFAULT_INITIALS, entries: [], savedRun: -1 };
  drawBoardCard(ctx, view, Math.floor(g.score), view.savedRun, END_BOARD_Y, END_BOARD_H, spr);
  void high;
}

/* ================= Controls: prefs, BMX bars, 1+4 pad, Icon 3 throw ================= */
export type SteerMode = "bars" | "pad";
export interface Prefs { mode: SteerMode; lh: boolean; }
export const DEFAULT_PREFS: Prefs = { mode: "bars", lh: false };
export const PREFS_KEY = "pepiboy.prefs.v2";
export const BEST_KEY = "perpboy_v5_best";
// Winning Control Lab settings, baked in permanently (both controllers): Speed 1.3x, Input Ratio 0.50x, Size M, Axes L/R, BMX Bars = Direct.
export const CTRL_SPEED = 1.3;
export const CTRL_RATIO = 0.5;
export const DOCK_M = 124;
export function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw) as Partial<Prefs>;
    return { mode: p.mode === "pad" ? "pad" : "bars", lh: p.lh === true };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}
export function savePrefs(p: Prefs): void { try { window.localStorage.setItem(PREFS_KEY, JSON.stringify({ mode: p.mode, lh: p.lh })); } catch { /* storage unavailable */ } }
export function loadBest(): number {
  try { const v = Number(window.localStorage.getItem(BEST_KEY) || "0"); return isFinite(v) && v > 0 ? Math.floor(v) : 0; } catch { return 0; }
}
export function saveBest(v: number): void { try { window.localStorage.setItem(BEST_KEY, String(Math.floor(v))); } catch { /* storage unavailable */ } }
export function axisFrom(offset: number, half: number, ratio: number): number {
  const reach = Math.max(6, half * ratio);
  const v = offset / reach;
  if (Math.abs(v) < 0.06) return 0;
  return clamp(v, -1, 1);
}


export function noteVoicePlayed(idx: number, vol: number): void {
  if (HAIRY_CLIPS.indexOf(idx) >= 0) { markHairyHeard(); if (vol >= HAIRY_FULL_VOL) hairyFullVolUsedSinceAd = true; }
}
export function beginVoiceRun(): void {
  if (!hairyHeard() || (hairyFullVolUsedSinceAd && runsSinceAdBreak >= AD_BREAK_FALLBACK_RUNS)) resetAdBreakHairyFlag();
  runsSinceAdBreak += 1;
}
export function takeShout(g: { shoutQ: number[]; stage: { id: number } }, voiceBusy: boolean, canPlay: boolean, play: (clip: number, vol: number) => boolean): void {
  if (g.shoutQ.length === 0) return;
  if (voiceBusy && canPlay) { g.shoutQ = [g.shoutQ[g.shoutQ.length - 1]]; return; }
  const c0 = g.shoutQ[g.shoutQ.length - 1];
  g.shoutQ = [];
  if (!canPlay) return;
  let c = c0;
  const rot = c >= KAREN_ROTATE;
  if (rot) {
    c = karenVoiceRR % 3;
    if (c === lastFascistClip) { karenVoiceRR += 1; c = karenVoiceRR % 3; }
  }
  const kvv = rot ? karenVocal(g.stage.id).vol : 1;
  if (play((PARIS ? PARIS_FASCIST0 : FASCIST_CLIP0) + c, (FASCIST_TRIM[c] || 1) * kvv)) {
    lastFascistClip = c;
    if (rot) karenVoiceRR += 1;
  }
}


/* =====================================================================
   PARIS PANIC v2 (World Tour) — French skin on the REAL Levels 1-5 engine (this sandbox copy only).
   ===================================================================== */
export let PARIS = false;
export let ASSIST = 1;
export let HASSLE = 0;
export function setParis(g: Game): void {
  PARIS = !!g.stage.paris;
  ASSIST = g.stage.assist || 1;
  HASSLE = g.stage.hassle || 0;
  if (PARIS) { const oy = g.stage.onionY || []; if (PARIS_ONION_Y.size !== oy.length || oy.some((y: number) => !PARIS_ONION_Y.has(y))) { PARIS_ONION_Y.clear(); for (const y of oy) PARIS_ONION_Y.add(y); } }
}
export const BO_VOICE_INDEX = 22; // = BO_VOICE_BASE in audio/catalog.ts (Bo lines 0-5)
/* Gavin 13 Dec (t690u): FEATURED Bo punchlines at normal volume, synced with Bo on screen: L1 x2, L2 x1, L3 x1, L4 x1, L5 x4. [fraction of level, clip 0-5] (clips 0-5 = bo-fr-01..06) */
export const BO_SCHEDULE: Record<number, Array<[number, number]>> = { 1: [[0.25, 0], [0.62, 5]], 2: [[0.45, 1]], 3: [[0.38, 2]], 4: [[0.5, 3]], 5: [[0.06, 4], [0.2, 0], [0.62, 2], [0.72, 5]] };
/* plus RANDOM AMBIENT Bo mutters scattered through all 5 levels at HALF volume (gain x0.5 = -6 dB). They go through the same Mk 1 voice queue (one line at a time, >= 3 s start-to-start, 600 ms breather). */
export const BO_AMBIENT_GAIN = 0.95; // approach lines now clearly audible over music + street SFX (was 0.5 = half volume)
const BO_HALF: Set<number> = new Set<number>();
export function boVolFor(idx: number): number { return idx >= BO_VOICE_INDEX && idx < BO_VOICE_INDEX + 6 ? (BO_HALF.has(idx) ? BO_AMBIENT_GAIN : 1) : 1; }
let BO_AMB: { lvl: number; pts: number[]; next: number; last: number } | null = null;
function boAmbient(g: Game): void {
  const L = g.stage.lvl || 0;
  if (!BO_AMB || BO_AMB.lvl !== L) {
    const feat = (BO_SCHEDULE[L] || []).map((f: [number, number]) => f[0]);
    const pts: number[] = [];
    for (let k = 0; k < 3; k++) for (let tries = 0; tries < 8; tries++) { // 3 random ambient points per level, kept clear of the featured cues
      const f = 0.08 + (k + Math.random() * 0.8) * 0.28;
      if (f < 0.9 && !feat.some((x: number) => Math.abs(x - f) < 0.07) && !pts.some((x: number) => Math.abs(x - f) < 0.1)) { pts.push(f); break; }
    }
    BO_AMB = { lvl: L, pts: pts.sort((a: number, b: number) => a - b), next: 0, last: BO_AMB ? BO_AMB.last : -1 };
  }
  const a = BO_AMB;
  if (a.next < a.pts.length && g.py >= g.length * a.pts[a.next]) {
    a.next += 1;
    let line = Math.floor(Math.random() * 6); if (line === a.last) line = (line + 1 + Math.floor(Math.random() * 5)) % 6;
    const idx = BO_VOICE_INDEX + line;
    if (!g.fellaQ.includes(idx)) { // never doubles a pending line
      frVoice(g, idx, true);
      if (g.fellaQ.includes(idx)) { BO_HALF.add(idx); a.last = line; }
    }
  }
}
export const PARIS_ONION_Y: Set<number> = new Set<number>();
const PIMG: Record<string, HTMLImageElement> = {};
export function pimg(k: string): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  let im = PIMG[k];
  if (!im) { im = new Image(); im.src = "/assets/img/" + k + ".jpg"; PIMG[k] = im; }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
let parisPreloaded = false;
let parisWarmedP: Promise<void> | null = null;
export function preloadParis(): void {
  if (parisPreloaded) return;
  parisPreloaded = true;
  for (const k of ["gendarme", "waiter", "peddler", "mime", "rainbow1", "rainbow2", "rainbow3", "blader1", "blader3", "rabble", "gilets", "lebiro", "mackerel", "bo_bythen", "perp"]) pimg(k);
  for (const b of BO_SPRITES) boImg(b);
  preloadCast();
  preloadRound2();
}
/** Decode all Paris sprites and pre-build the 2x supersampled CAST_CV offscreen canvases BEFORE Level 6 starts, preventing opening-frame decode/downscale stutters on mobile Safari. */
export function warmParisSprites(): Promise<void> {
  if (parisWarmedP) return parisWarmedP;
  preloadParis();
  if (typeof Image === "undefined") { parisWarmedP = Promise.resolve(); return parisWarmedP; }
  const imgs: HTMLImageElement[] = [
    ...Object.values(PIMG),
    ...Array.from(BOIMGS.values()),
    ...Array.from(CAST_IMG.values()),
    ...Array.from(R2IMG.values()),
  ];
  const waitImg = (im: HTMLImageElement): Promise<void> => {
    if (im.complete && im.naturalWidth > 0) {
      return typeof im.decode === "function" ? im.decode().catch(() => {}) : Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const done = (): void => {
        if (typeof im.decode === "function" && im.naturalWidth > 0) im.decode().catch(() => {}).finally(resolve);
        else resolve();
      };
      im.addEventListener("load", done, { once: true });
      im.addEventListener("error", () => resolve(), { once: true });
    });
  };
  const all = Promise.all(imgs.map(waitImg)).then(() => {
    for (const c of Object.keys(CAST_H)) castCanvas(c);
  });
  const cap = new Promise<void>((resolve) => setTimeout(resolve, 2500));
  parisWarmedP = Promise.race([all, cap]);
  return parisWarmedP;
}
const BADGE_CAST: Record<string, string> = { mackerel: "mackerel", lebiro: "lebiro", waiter: "waiter", gilets: "protestor", peddler: "baker", karen: "karen", gendarme: "gendarme", perp: "perp" };
export function badge(ctx: CanvasRenderingContext2D, k: string, x: number, y: number, r: number, ring: string): void {
  const im = k === "karen" ? null : pimg(k); // karen has a caricature portrait only (no legacy jpg)
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.fillStyle = "#111118"; ctx.fill();
  if (ring === "rainbow") {
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x, y, r + 1.5, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2); ctx.strokeStyle = PRIDE_COLS[i]; ctx.lineWidth = 2.5; ctx.stroke(); }
  } else { ctx.beginPath(); ctx.arc(x, y, r + 1.2, 0, Math.PI * 2); ctx.strokeStyle = ring; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const cim = BADGE_CAST[k] ? castImg(BADGE_CAST[k]) : null;
  if (cim) { // caricature head-and-shoulders portrait (same cast as the street sprites)
    const s = Math.min(cim.naturalWidth, cim.naturalHeight * 0.5);
    ctx.fillStyle = "#e6e0d0"; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cim, (cim.naturalWidth - s) / 2, 2, s, s, x - r, y - r, r * 2, r * 2);
    ctx.imageSmoothingEnabled = false;
  } else if (im) {
    const s = Math.min(im.naturalWidth, im.naturalHeight) * 0.62;
    const sx = (im.naturalWidth - s) / 2, sy = Math.max(0, im.naturalHeight * 0.06);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, sx, sy, s, s, x - r, y - r, r * 2, r * 2);
    ctx.imageSmoothingEnabled = false;
  } else { ctx.fillStyle = "#3a3a50"; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  ctx.restore();
}
const BUB_ST: Map<string, { start: number; last: number; block: number }> = new Map();
/** a bubble may only show while its speaker AND the whole box are on screen (no clamping to the edge, no orphan after the speaker leaves); each speaker gets one short bubble, then a rest. */
function bubbleOk(key: string, x: number, y: number, w: number, hasBadge: boolean): boolean {
  if (x < 18 || x > W - 18 || y < 22 || y > H - 62) return false;
  const bx = x - w / 2;
  if (bx - (hasBadge ? 14 : 2) < 2 || bx + w > W - 2) return false;
  const nowMs = performance.now();
  let st = BUB_ST.get(key);
  if (st && nowMs < st.block) return false;
  if (!st || nowMs - st.last > 400) { st = { start: nowMs, last: nowMs, block: 0 }; BUB_ST.set(key, st); }
  else { st.last = nowMs; if (nowMs - st.start > 2600) { st.block = nowMs + 7000; return false; } }
  return true;
}
export function frBubble(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, fg: string, k?: string, ring?: string): void {
  s = cap3(s);
  ctx.font = "bold 8px monospace";
  const w = Math.ceil(ctx.measureText(s).width) + 10;
  const bx = Math.round(x - w / 2); const by = Math.round(y - 14);
  if (!bubbleOk(k || "perp", x, y, w, !!k)) return;
  if (!bubbleSlot(k === "perp", !!k)) return; /* over the budget: skip the VISUAL only, the voice line still plays in full */
  ctx.fillStyle = "#111118"; ctx.fillRect(bx - 1, by - 1, w + 2, 14);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(bx, by, w, 12);
  ctx.fillStyle = "#111118"; ctx.fillRect(Math.round(x) - 2, by + 12, 5, 3);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x) - 1, by + 12, 3, 2);
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(s, bx + w / 2, by + 6.5);
  if (k) badge(ctx, k, bx - 12, by + 5, 10, ring || "#ffffff");
}
/* Faction map (Gavin t806u): LEFTIE / establishment = gendarme, rainbow crew, antifa rabble/sign/megaphone, Mackerel, Karen (+250 like a La Poste box).
   Yellow Vests (plasterer) + Madame Le Biro = friendly/opposition side: 0 points. Gendarmes are chummy with the lefties and hassle the Yellow Vests. */
const LEFTIE_HZ: ReadonlySet<string> = new Set<string>(["cop", "tracksuit", "antifaSign", "antifaMega", "antifaWall"]);
const VEST_HZ: ReadonlySet<string> = new Set<string>(["plasterer"]);
const FRIEND_HZ: ReadonlySet<string> = new Set<string>(["tracksuit", "antifaSign", "antifaMega", "antifaWall", "karen"]);
const COP_MODE: WeakMap<object, string> = new WeakMap<object, string>();
function nearHz(g: Game, h: Hz, kinds: ReadonlySet<string>, r: number): Hz | null {
  let best: Hz | null = null, bd = r * r;
  for (const z of g.hz) { if (z === h || !kinds.has(z.kind)) continue; const d = (z.x - h.x) * (z.x - h.x) + (z.y - h.y) * (z.y - h.y); if (d < bd) { bd = d; best = z; } }
  return best;
}
function friendNear(g: Game, h: Hz, r: number): { x: number; y: number } | null {
  const z = nearHz(g, h, FRIEND_HZ, r);
  let best: { x: number; y: number } | null = z, bd = z ? (z.x - h.x) * (z.x - h.x) + (z.y - h.y) * (z.y - h.y) : r * r;
  for (const o of g.oldMen) { if (o.kind % 4 !== 0 && o.kind % 4 !== 3) continue; const d = (o.x - h.x) * (o.x - h.x) + (o.y - h.y) * (o.y - h.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
function copMode(g: Game, h: Hz): "hassle" | "friend" | "idle" {
  const m = nearHz(g, h, VEST_HZ, 170) ? "hassle" : friendNear(g, h, 130) ? "friend" : "idle";
  COP_MODE.set(h, m); return m;
}
const COP_LINES: Record<string, string[]> = { hassle: ["MOVE ALONG!", "OI! GILETS!"], friend: ["ALL GOOD!", "BONJOUR, COMRADE!"], idle: ["ALL GOOD!", "BONJOUR!"] };
interface FrTalk { lines: string[]; vo: number[]; badges: string[]; ring: string; perp?: [string, number]; col: string; }
export const FR_TALK: Partial<Record<HzKind, FrTalk>> = {
  cop: { lines: ["ALL GOOD!", "MOVE ALONG!"], vo: [], badges: ["gendarme"], ring: "#3a6cff", col: "#1a3aa8" },
  skater: { lines: ["HONK HONK! EXCUSEZ-MOI!", "CRAZY LEGS!"], vo: [7], badges: ["blader1", "blader3"], ring: "#ff9a1f", col: "#c85a00" },
  tracksuit: { lines: ["MIND ZE CONES!", "WOOF! WOOF!", "ZE COBBLES!"], vo: [], badges: ["rainbow1", "rainbow2", "rainbow3"], ring: "rainbow", perp: ["WHAT THE FLUFF?!", 17], col: "#b0108a" },
  goth: { lines: ["( . . . )", "( ! ! ! )"], vo: [], badges: ["mime"], ring: "#ffffff", col: "#333333" },
  trolley: { lines: ["MY ONIONS!"], vo: [6], badges: ["peddler"], ring: "#ffd040", col: "#7a3a9a" },
  plasterer: { lines: ["EN GREVE!", "BLOCK ZE BOULEVARD!"], vo: [0, 1], badges: ["gilets"], ring: "#e8ff2a", perp: ["MIND THE GLUE!", 19], col: "#6a6a00" },
  pubmate: { lines: ["MES CROISSANTS!", "MES TABLES!"], vo: [2, 3], badges: ["waiter"], ring: "#ffffff", col: "#111118" },
  antifaWall: { lines: ["ANY WOMEN HERE?", "NO! ...ER, NO!"], vo: [12, 13, 14, 15, 16], badges: ["rabble"], ring: "#8a5a2a", perp: ["WHAT THE FLUFF?!", 17], col: "#5a2a1a" },
};
export const FR_LABEL: Partial<Record<HzKind, string>> = {
  cop: "OOF! COP!", skater: "MES JAMBES!", tracksuit: "RAINBOW WIPEOUT!", goth: "INVISIBLE BOX!", trolley: "ONION BIKE!", plasterer: "GLUED!",
  pubmate: "MES CROISSANTS!", bin: "CAFE TABLE!", drum: "KIOSQUE!", antifaWall: "STONED!", cone: "CONE!",
  wheelie: "TOO HOT!", antifaMega: "FASCISTE!", antifaSign: "MANIF!", tinfoil: "WAKE UP, MAN!",
};
interface ManTalk { lines: string[]; vo: number[]; badge: string; ring: string; }
export const FR_MEN: ManTalk[] = [
  { lines: ["PARIS PANIQUE!", "MY MACKEREL!"], vo: [21, 10, 11], badge: "mackerel", ring: "#4fc3ff" },
  { lines: ["ARRETEZ CE VELO!", "MON PARIS!"], vo: [8, 9], badge: "lebiro", ring: "#ff3b5c" },
  { lines: ["NON, NON, NON!", "SACRE BLEU!"], vo: [2, 3], badge: "waiter", ring: "#ffffff" },
  { lines: ["MON BOULEVARD!", "NON, NON, NON!"], vo: [20, 9], badge: "karen", ring: "#ff3b5c" },
];
export interface Say { text: string; until: number; k?: string; ring?: string; col: string; }
export const SAY: WeakMap<object, Say> = new WeakMap();
export const STUN: WeakMap<object, number> = new WeakMap();
export let PERP_SAY: Say | null = null;
let voRR = 0;
/* Mk 1 voice pacing in Paris: priority lines (Bo, Le Biro / Mackerel hassle, Tin Foil Boy) queue up to 2 and wait up to 4.5 s;
   ambient street chatter keeps only the NEWEST pending line and drops it after 1.2 s (exactly Mk 1's VOICE_STALE_MS). */
const QAT: Map<number, number> = new Map<number, number>();
const PRIO_VO: Set<number> = new Set<number>([22, 23, 24, 25, 26, 27, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 47, 48, 49, 50, 54, 55, 56, 57, 58]);
/** street-argument comebacks (FASCIST! / He's NOT! / Naughty boy!) jump to the front of the Mk 1 queue and wait up to 9 s, so a joke is never cut in half */
const CHAIN_VO: Set<number> = new Set<number>([22, 23, 24, 25, 26, 27, 36, 37, 38, 56, 57, 58]); // Bo featured punchlines wait up to 9 s too, so a busy bus never swallows one
export function chainVoice(g: Game, idx: number): void { g.fellaQ = [idx, ...g.fellaQ.filter((v: number) => v !== idx)]; QAT.set(idx, g.time); }
export function frVoice(g: Game, idx: number, prio: boolean = false): void {
  const isP = prio || PRIO_VO.has(idx);
  const pq = g.fellaQ.filter((v: number) => PRIO_VO.has(v));
  const aq = g.fellaQ.filter((v: number) => !PRIO_VO.has(v));
  if (isP) { if (pq.length >= 2 || pq.includes(idx)) return; pq.push(idx); g.fellaQ = [...pq, ...aq]; }
  else g.fellaQ = [...pq, idx];
  QAT.set(idx, g.time);
}
export function pruneFella(g: Game): void {
  if (g.fellaQ.length === 0) return;
  g.fellaQ = g.fellaQ.filter((v: number) => g.time - (QAT.get(v) ?? g.time) <= (v >= BO_VOICE_INDEX && v < BO_VOICE_INDEX + 6 ? (BO_HALF.has(v) && !BO_APPROACH_IDX.has(v) ? 4.5 : 16) : CHAIN_VO.has(v) ? 9 : PRIO_VO.has(v) ? 4.5 : VOICE_STALE_MS / 1000));
}
const PERP_BUB_T: Map<string, number> = new Map();
export function perpSay(g: Game, text: string, vo: number): void {
  if (PERP_SAY && PERP_SAY.until > g.time && PERP_SAY.text === text) return;
  /* the voice always plays; the BOX is rationed (round 2): at most one Perp bubble per 9 s and never the same text twice within 40 s */
  const lastT = PERP_BUB_T.get(text) ?? -99, anyT = PERP_BUB_T.get("*") ?? -99;
  if (g.time - lastT > 40 && g.time - anyT > 9) { PERP_SAY = { text, until: g.time + 2.0, col: "#c01818" }; PERP_BUB_T.set(text, g.time); PERP_BUB_T.set("*", g.time); }
  frVoice(g, vo);
}
/* Gavin-approved comedy clips (13 Dec): 41 "Mange tout, mange tout!", 42 "Bonnet de douche, Mackerel!" (Perp Boy, Del-style cheeky banter),
   43 "During the war..." (street old-timer ambient), 44 "During the war, we didn't have flaming wheelie bins!" (L3-L5 flaming bins).
   Every line goes through frVoice -> g.fellaQ, so it obeys the same Mk 1 pacing gate (>= 3 s start-to-start, 600 ms breather, one line at a time,
   Master Sound / SFX & Voices mute). Each new line is capped per level run so the overall voice frequency stays at Mk 1 level. */
const TROTTER = { mange: 41, bonnet: 42, warShort: 43, warBins: 44 };
const PASSED: WeakSet<object> = new WeakSet();
let lbSeen = 0, mkSeen = 0;
let trotterRR = 0, trotterSaid = 0, warSaid = 0, binsSaid = 0;
function trotterSay(g: Game, text: string, force?: number): void {
  if (trotterSaid >= 2) return; // max 2 cheeky Del-style lines per level
  trotterSaid += 1;
  perpSay(g, text, force ?? (trotterRR++ % 2 === 0 ? TROTTER.mange : TROTTER.bonnet));
}
export function resetParis(): void { PERP_SAY = null; voRR = 0; QAT.clear(); trotterRR = 0; trotterSaid = 0; warSaid = 0; binsSaid = 0; lbSeen = 0; mkSeen = 0; BO_SAY = null; BO_AMB = null; BO_HALF.clear(); BO_PLACE.clear(); BO_DONE.clear(); BO_CUED.clear(); BO_APPROACH_IDX.clear(); BO_OWNER.clear(); BO_WANDER_RR = 0; BO_VIS_LOG = []; resetRampage(); resetBikeRig(); }
export function trotterHazardCue(g: Game, h: Hz, ahead: number): void {
  if (PASSED.has(h)) return;
  const lvl = g.stage.lvl || 1;
  // L3-L5 flaming wheelie bins: old-timer "During the war, we didn't have flaming wheelie bins!" as Perp Boy rides up to one (max 2 per level)
  if (h.kind === "wheelie" && lvl >= 3 && ahead < 170 && ahead > 20) {
    PASSED.add(h);
    if (binsSaid < 2) { binsSaid += 1; frVoice(g, TROTTER.warBins); }
    return;
  }
  // just passed a hazard: clean dodge if Perp Boy stayed clear of it
  if (ahead < -24 && ahead > -120) {
    PASSED.add(h);
    const clear = Math.abs(g.px - h.x) >= h.hx;
    if (clear && Math.abs(g.px - h.x) < h.hx + 8 && pardonNearMiss(g, h)) return;
    if (clear && h.kind !== "wheelie" && trotterSaid < 2 && (h.kind === "cone" || h.kind === "cop" || h.kind === "skater" || h.kind === "tracksuit" || h.kind === "trolley" || h.kind === "pubmate")) trotterSay(g, "MANGE TOUT!", TROTTER.mange);
    // street old-timer ambient "During the war..." once per level, mid-street (L1-L5)
    if (warSaid === 0 && g.py > g.length * 0.5) { warSaid = 1; frVoice(g, TROTTER.warShort); }
  }
}
export function frTalkCheck(g: Game, h: Hz, ahead: number): void {
  const tk = FR_TALK[h.kind];
  if (!tk || SAY.has(h) || ahead > 250 || ahead < 30) return;
  const lines = h.kind === "cop" ? COP_LINES[copMode(g, h)] : tk.lines;
  const i = Math.floor(h.y0 / 7) % lines.length;
  const bi = Math.floor(h.y0 / 11) % tk.badges.length;
  SAY.set(h, { text: lines[i], until: g.time + 2.8, k: tk.badges[bi], ring: tk.ring, col: tk.col });
  if (tk.vo.length > 0 && h.kind !== "cop") { let v = h.kind === "antifaWall" ? tk.vo[(voRR++) % tk.vo.length] : tk.vo[i % tk.vo.length];
  if (h.kind === "antifaWall" && voRR % 3 === 0) v = 46; // rabble heckle: "You silly pig-dog!" every 3rd rabble shout
  if (!(h.kind === "antifaWall" && messiahCue(g, h))) frVoice(g, v); }
  if (tk.perp) { const pp = tk.perp; window.setTimeout(() => perpSay(g, pp[0], pp[1]), 900); }
}
export function frManSeen(g: Game, m: OldMan): void {
  const t = FR_MEN[m.kind % FR_MEN.length];
  const n = (g.manSeen - 1) % t.lines.length;
  SAY.set(m, { text: t.lines[n], until: g.time + 3, k: t.badge, ring: t.ring, col: "#1a1a6a" });
  const mk = m.kind % FR_MEN.length;
  // Le Biro street heckle (kinds 1 & 3): every other Le Biro encounter she shouts "Vive la France !"; Mackerel heckle: every other Mackerel gets "You silly pig-dog!"
  if ((mk === 1 || mk === 3) && (lbSeen++ % 2 === 1)) frVoice(g, 45);
  else if (mk === 0 && (mkSeen++ % 2 === 1)) frVoice(g, 46);
  else if (mk === 2 && monAmiFr(g, m)) { /* Parisian "Mon ami!" */ }
  else frVoice(g, t.vo[(g.manSeen - 1) % t.vo.length]);
  if (m.kind % FR_MEN.length === 0) trotterSay(g, "BONNET DE DOUCHE!", TROTTER.bonnet); // cheeky British lad heckles Mackerel as he passes
}
/** main cast = headline old men (Mackerel 0, Le Biro 1, Karen 3) + Tinfoil Guy. man2 (waiter) and every street hazard are extras. */
export function isMainCast(o: object): boolean {
  const k = (o as { kind?: number | string }).kind;
  return typeof k === "number" ? k % 4 !== 2 : k === "tinfoil";
}
export function drawSay(ctx: CanvasRenderingContext2D, o: object, x: number, y: number, now: number): void {
  const s = SAY.get(o);
  if (!s || s.until < now) return;
  /* speech bubbles + name tags are for the MAIN CAST only (Mackerel, Le Biro, Karen, Tinfoil). Extras still speak, but with no box. */
  if (!isMainCast(o)) return;
  frBubble(ctx, s.text, x, y, s.col, s.k, s.ring);
}

/* --- Paris pixel sprites (same 1985 pixel style as the Levels 1-5 cast) --- */
export const FR_PAL: Record<string, string> = { ...HZ_PAL, f: "#c8d4dc", F: "#8aa0b0", u: "#f4f4f8", Z: "#3a2a20", X: "#24202a", v: "#e8ff2a", "1": "#e8202a", "2": "#ff8a1a", "3": "#ffd23f", "4": "#2ea83c", "5": "#2a6aff", "6": "#8a3ad8", "7": "#b07a3a", "8": "#9a6a9a" };
export const FR_ROWS: Record<string, string[]> = {
  cop: ["...rrrrrr...", "...NNNNNN...", "..KKKKKKKK..", "...SSSSSS...", "...SeSSeS...", "...SKKKKS...", "...NNNNNN...", "..NNyNNyNN..", "..SNNNNNNS..", "...NNNNNN...", "...NrNNrN...", "...NN..NN...", "...KK..KK..."],
  skater: ["....KKKKK...", "...KKKKKKK..", "....SSSSS...", "....SeSSe...", "....SSSSS...", ".S.WnWnWnW.S", "..SnWnWnWnS.", "....rrrrrr..", "....JJJJJJ..", "...JJ....JJ.", "..KK......KK", "..aa......aa"],
  tracksuit: ["...PPPPPP...", "..PPPPPPPP..", "...SSSSSS...", "...SeSSeS...", "...SSrrSS...", "..11111111..", "..22222222..", ".S33333333S.", "..44444444..", "...555555...", "..66....66..", ".KK......KK.", ".aa......aa."],
  goth: ["....KKKK....", "...KKKKKK...", "...WWWWWW...", "...WKWWKW...", "...WWrrWW...", "...KWKWKW...", "W.WKWKWKW..W", ".WKWKWKWKWW.", "...WKWKWK...", "...KKKKKK...", "...KK..KK...", "...KK..KK...", "...KK..KK..."],
  trolley: [".....KKK.........", "....KKKKK........", ".....SSS.........", ".....SeS..8s8s8..", "....WnWnS.s8s8s..", "....nWnWn..888...", "....JJJJ...K.....", "...KKKKKKKKKK....", "..K..K...K..K....", ".KaK.K..KaK.K....", "..K.......K......"],
  plasterer: ["...ZZZZZZ...", "..ZZZZZZZZ..", "...SSSSSS...", "...SeSSeS...", "...SSSSSS...", "...vvvvvv...", "..vvwvvwvv..", "..SvvvvvvS..", "...vvvvvv...", "...JJJJJJ...", "...JJ..JJ...", "...JJ..JJ...", "...KK..KK..."],
  pubmate: ["............", "...KKKKKK...", "...SSSSSS...", "...SeSSeS...", "...SKKKKS...", "..aWKWWKWa..", ".aaWKWWKWaa.", "...WKKKKW...", "...uuuuuu...", "...uuuuuu...", "...uuuuuu...", "...KK..KK...", "...KK..KK..."],
  bin: ["..aaaaaaaa..", ".aWWWWWWWWa.", "..aaaaaaaa..", ".....KK.....", ".7...KK...7.", ".77..KK..77.", ".7.7.KK.7.7.", ".7...KK...7.", "....KKKK...."],
  rabbler: [".ZZZZZ.", "ZZZZZZZ", ".SeSeS.", ".hhhhh.", "hhhhhhh", ".hhhhh.", "ZXXXXXZ", "SXXXXXS", ".XXXXX.", ".XXXXX.", ".XX.XX.", ".s...s."],
  man0: ["...uuuuu....", "..uuuuuuu...", "...SSSSS....", "...SeSSe....", "...SSSSS....", "..5u5u5u5...", ".S5u5u5u5ffF", "..5u5u5u5...", "...uuuuu....", "...nnnnn....", "...nn.nn....", "...KK.KK...."],
  man1: ["...YYYYYY...", "..YYYYYYYY..", "..YSSSSSSY..", "..YSeSSeSY..", "...SSrrSS...", "...nnnnnn..b", "..nnnWnnnnbb", "..SnnnnnnSb.", "...nnnnnn...", "...nnnnnn...", "...SS..SS...", "...KK..KK..."],
  man2: ["............", "...KKKKKK...", "...SSSSSS...", "...SeSSeS...", "...SKKKKS...", "..aWKWWKWa..", ".aaWKWWKWaa.", "...WKKKKW...", "...uuuuuu...", "...uuuuuu...", "...KK..KK...", "...KK..KK..."],
  man3: ["...YYYYYY...", "..YYYYYYYY..", "..YSSSSSSY..", "..YSeSSeSY..", "...SSrrSS...", "...rrrrrr..b", "..rrrWrrrrbb", "..SrrrrrrSb.", "...rrrrrr...", "...nnnnnn...", "...SS..SS...", "...KK..KK..."],
};
let FR_SPR: Record<string, HTMLCanvasElement> | null = null;
export function frSprites(): Record<string, HTMLCanvasElement> {
  if (FR_SPR) return FR_SPR;
  const o: Record<string, HTMLCanvasElement> = {};
  for (const k of Object.keys(FR_ROWS)) o[k] = makeSprite(FR_ROWS[k], FR_PAL);
  FR_SPR = o; return o;
}
export function drawKiosk(ctx: CanvasRenderingContext2D, cam: number, h: Hz): void {
  const x = h.x, y = h.y;
  box(ctx, cam, x - 7, x + 7, y - 7, y + 7, 0, 26, "#1f4a32", "#163a26", "#2a5e40");
  box(ctx, cam, x - 9, x + 9, y - 9, y + 9, 26, 29, "#2f6a48", "#1f4a32", "#24563a");
  const a = proj(x, y, 29, cam);
  ctx.fillStyle = "#2f6a48"; ctx.beginPath(); ctx.ellipse(a[0], a[1] - 3, 9, 6, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#e8c860"; ctx.fillRect(Math.round(a[0]) - 1, Math.round(a[1]) - 12, 2, 4);
  const [rx, ry, rw] = screenRectY(cam, y - 7, x - 7, x + 7, 16, 22);
  ctx.fillStyle = h.scored ? "#7dff6a" : "#ffd23f"; ctx.font = "bold 5px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "top";
  ctx.fillText("JOURNAUX", rx + rw / 2, ry);
  for (let i = 0; i < 3; i++) { const p = proj(x - 7, y - 4 + i * 4, 8, cam); ctx.fillStyle = ["#ffffff", "#ff8a8a", "#8ad0ff"][i]; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]) - 4, 2, 5); }
}
function copMode_(h: Hz): string { return COP_MODE.get(h) || "idle"; }
export function drawParisHazard(ctx: CanvasRenderingContext2D, cam: number, h: Hz, t: number, now: number): boolean {
  const fr = frSprites();
  const base = h.x > ROAD_X0 ? -3 : 0;
  const p = proj(h.x, h.y, base, cam);
  const bx = Math.round(p[0]), by = Math.round(p[1]);
  const hfl = travelFlip(h, h.x, h.y, cam, h.dir < 0);
  const stunned = (STUN.get(h) || 0) > now;
  if (h.kind === "drum") { drawKiosk(ctx, cam, h); return true; }
  if (h.kind === "wheelie") { drawFireBin(ctx, bx, by, t + h.y0 * 0.37, 2, h.wobble); return true; }
  if (h.kind === "antifaWall") {
    ellipse(ctx, bx, by - 1, 26, 4, "rgba(0,0,0,0.3)");
    drawPythonRabble(ctx, fr.rabbler, bx, by, t + h.y0 * 0.13, h.hit);
    if (!h.hit) { crowdReact(ctx, bx, by - 30, 6, now, h.y0); if (!SAY.has(h) || (SAY.get(h) as Say).until < now) argBubble(ctx, bx, by - 58, now); }
    if (h.hit) { ctx.fillStyle = "#e8e8e8"; for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(bx - 20 + i * 13 + Math.sin(t * 3 + i) * 4), Math.round(by - 30 - ((t * 20 + i * 7) % 18)), 4, 3); }
    else txt(ctx, "YER PEBBLES!", bx, by - 40, "#ffd23f", 6, "center");
    drawSay(ctx, h, bx, by - 44, now);
    return true;
  }
  if (h.kind === "tinfoil" && castImg("tinfoil")) { drawParisTinfoil(ctx, h, bx, by, now); return true; }
  const s = fr[h.kind];
  if (!s) return false;
  const top = castTop(h.kind, 30), dz = top - 30;
  ellipse(ctx, bx, by - 1, dz > 0 ? 13 : 9, 2.5, "rgba(0,0,0,0.3)");
  if (h.kind === "goth") { // the mime's invisible box
    ctx.strokeStyle = "rgba(200,240,255,0.55)"; ctx.lineWidth = 1; ctx.strokeRect(bx - 12, by - 30, 24, 28);
    ctx.fillStyle = "rgba(200,240,255,0.10)"; ctx.fillRect(bx - 12, by - 30, 24, 28);
  }
  ctx.save();
  if (stunned) { ctx.translate(bx, by); ctx.rotate(Math.sin(now * 18) * 0.35); ctx.translate(-bx, -by); }
  const rx = reactOf(h, now);
  if (!(rx && drawReactCast(ctx, CAST_OF[h.kind], rx, bx, by, hfl)) && !drawCastWalk(ctx, h.kind, bx, by, hfl, h, h.x, h.y)) drawSpriteAt(ctx, s, bx, by, hfl);
  ctx.restore();
  if (rx) drawReactIcon(ctx, rx, CAST_OF[h.kind], bx, by - top, now);
  if (h.kind === "cop") { // truncheon: swings hard at Yellow Vests, friendly wave around lefties
    const mode = copMode_(h), d = h.dir < 0 ? -1 : 1;
    const a = mode === "hassle" ? 0.6 + Math.sin(now * 11) * 0.9 : -0.2 + Math.sin(now * 5) * 0.3;
    ctx.save(); ctx.translate(bx + d * 13, by - 30); ctx.scale(d, 1); ctx.rotate(a);
    ctx.fillStyle = "#111118"; ctx.fillRect(-2, -17, 4, 18); ctx.fillStyle = "#2a2a3a"; ctx.fillRect(-1, -16, 2, 16); ctx.fillStyle = "#ffffff"; ctx.fillRect(-1, -17, 2, 3);
    ctx.restore();
  }
  if (stunned) { for (let i = 0; i < 3; i++) { const a = now * 6 + i * 2.1; ctx.fillStyle = "#7dff6a"; ctx.fillRect(Math.round(bx + Math.cos(a) * 7), Math.round(by - 28 - dz + Math.sin(a) * 2), 2, 2); } }
  if (h.kind === "plasterer") {
    ctx.save(); ctx.translate(0, -dz); // GLUED! sign rides above the taller caricature's head
    if (dz <= 0) { ctx.fillStyle = "#111118"; ctx.fillRect(bx + 6, by - 34, 1, 20); }
    ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 4, by - 42, 22, 10); ctx.strokeStyle = "#111118"; ctx.strokeRect(bx - 4.5, by - 42.5, 23, 11);
    ctx.fillStyle = "#e8202a"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("GLUED!", bx + 7, by - 37);
    ctx.restore();
    ctx.fillStyle = "#f0f0f0"; ctx.fillRect(bx - 9, by - 4, 6, 2); ctx.fillStyle = "#2a6aff"; ctx.fillRect(bx - 4, by - 4, 2, 2);
  }
  if (h.kind === "skater" || h.kind === "tracksuit") { // crazy legs scissor animation
    const k = Math.sin(t * 14) * 3; ctx.fillStyle = "#c0c0c8"; ctx.fillRect(Math.round(bx - 5 + k), by - 1, 4, 1); ctx.fillRect(Math.round(bx + 2 - k), by - 1, 4, 1);
  }
  drawSay(ctx, h, bx, by - top - (h.kind === "plasterer" && dz > 0 ? 14 : 0), now);
  return true;
}
export function drawParisMan(ctx: CanvasRenderingContext2D, cam: number, m: OldMan, now: number): void {
  const fr = frSprites();
  const p = proj(m.x, m.y, 0, cam);
  const f = Math.floor(m.anim * 4) % 2;
  const stunned = m.stun > 0;
  ellipse(ctx, p[0], p[1] - 1, 12, 3.5, "rgba(0,0,0,0.3)");
  const mkey = "man" + (m.kind % 4), s = fr[mkey], top = castTop(mkey, 30);
  const mfl = travelFlip(m, m.x, m.y, cam, m.dir < 0);
  const bx = Math.round(p[0]), by = Math.round(p[1] + 2 - (f === 1 && !stunned ? 2 : 0));
  ctx.save();
  if (stunned) { ctx.translate(bx, by); ctx.rotate(m.stun > MAN_STUN - 0.5 ? -Math.PI / 2 * (m.dir < 0 ? -1 : 1) : Math.sin(m.stun * 16) * 0.22); ctx.translate(-bx, -by); }
  const rxm = reactOf(m, now);
  if (!(rxm && drawReactCast(ctx, CAST_OF[mkey], rxm, bx, by, mfl)) && !drawCastWalk(ctx, mkey, bx, by, mfl, m, m.x, m.y)) drawSpriteAt(ctx, s, bx, by, mfl);
  ctx.restore();
  if (rxm) drawReactIcon(ctx, rxm, CAST_OF[mkey], bx, by - top, now);
  if (stunned) for (let i = 0; i < 3; i++) { const a = now * 6 + i * 2.1; ctx.fillStyle = "#7dff6a"; ctx.fillRect(Math.round(bx + Math.cos(a) * 7), Math.round(by - 26 - (top - 30) + Math.sin(a) * 2) + 4, 2, 3); }
  if (m.kind % 4 === 0 && HASSLE >= 3) { drawChaseDuo(ctx, cam, m, bx, by, now); return; }
  drawSay(ctx, m, bx, by - top, now);
}
export function drawHaussmann(ctx: CanvasRenderingContext2D, cam: number, lot: Lot): void {
  const s = HOUSE_STYLES[lot.kind];
  const closed = lot.kind === "haunted";
  const y0 = lot.yL + HY0, y1 = lot.yL + HY1;
  const WH = 82, RH = 100;
  const stone = closed ? "#a8a092" : STONE[0], stoneSide = closed ? "#8c8578" : STONE[1];
  poly(ctx, [proj(HX1, y0, 0, cam), proj(HX1, y1, 0, cam), proj(HX1, y1, WH, cam), proj(HX1, y0, WH, cam)], stoneSide);
  // stone courses
  ctx.strokeStyle = closed ? "#7a7468" : "#c4b288"; ctx.lineWidth = 1; ctx.beginPath();
  for (let hh = 8; hh < WH; hh += 8) { const a = proj(HX1, y0, hh, cam), b = proj(HX1, y1, hh, cam); ctx.moveTo(a[0], Math.round(a[1]) + 0.5); ctx.lineTo(b[0], Math.round(b[1]) + 0.5); }
  ctx.stroke();
  const pane: HouseStyle = { ...s, pane: closed ? "#3a3a48" : "#ffd880", glint: closed ? "#6a6a80" : "#fff4c0", frame: closed ? "#5a5a60" : "#f8f4ea" };
  if (closed) {
    HAUNT_WIN_Y.forEach((wy: number, col: number) => {
      sideWindow(ctx, cam, lot.yL + wy, 10, 26, s, lot.broken[col * 2]);
      sideWindow(ctx, cam, lot.yL + wy, 38, 54, s, lot.broken[col * 2 + 1]);
      sideWindow(ctx, cam, lot.yL + wy, 62, 74, pane, false);
    });
    const c = proj(HX1, (y0 + y1) / 2, 30, cam);
    txt(ctx, "FERME", c[0], c[1] - 4, "#ff6060", 7, "center");
  } else {
    for (const wy of [y0 + 14, y0 + 34, y0 + 54, y0 + 72]) for (const r of [[34, 48], [56, 70]] as [number, number][]) sideWindow(ctx, cam, wy, r[0], r[1], pane, false);
    // ground-floor cafe: glowing shopfront + striped awning
    poly(ctx, fX(cam, HX1, y0 + 6, y1 - 6, 3, 22), "#ffcf7a");
    for (let yy = y0 + 6; yy < y1 - 6; yy += 10) poly(ctx, fX(cam, HX1, yy, yy + 1, 3, 22), "#5a3a1a");
    for (let yy = y0 + 4; yy < y1 - 4; yy += 6) {
      const on = Math.floor((yy - y0) / 6) % 2 === 0;
      poly(ctx, [proj(HX1, yy, 28, cam), proj(HX1, Math.min(y1 - 4, yy + 6), 28, cam), proj(HX1 + 9, Math.min(y1 - 4, yy + 6), 21, cam), proj(HX1 + 9, yy, 21, cam)], on ? (lot.num % 2 ? "#c0202a" : "#1f6a3a") : "#f4f0e0");
    }
    const sg = proj(HX1, (y0 + y1) / 2, 30, cam);
    txt(ctx, lot.num % 3 === 0 ? "CAFE" : lot.num % 3 === 1 ? "BISTRO" : "BRASSERIE", sg[0], sg[1] - 6, "#ffd23f", 6, "center");
  }
  // wrought-iron balconies
  for (const bh of [32, 54]) {
    line(ctx, proj(HX1 + 3, y0 + 2, bh + 4, cam), proj(HX1 + 3, y1 - 2, bh + 4, cam), "#111118", 1);
    for (let yy = y0 + 2; yy <= y1 - 2; yy += 4) line(ctx, proj(HX1 + 3, yy, bh, cam), proj(HX1 + 3, yy, bh + 4, cam), "#26222a", 1);
    poly(ctx, fX(cam, HX1 + 3, y0 + 2, y1 - 2, bh - 1, bh), "#3a3640");
  }
  poly(ctx, fY(cam, y0, HX0, HX1, 0, WH), stone);
  for (const x of [[-204, -184], [-170, -150], [-128, -110]] as [number, number][]) for (const r of [[40, 54], [60, 74]] as [number, number][]) frontWindow(ctx, cam, y0, x[0], x[1], r[0], r[1], pane, true);
  const [dx, dy, dw, dh] = screenRectY(cam, y0, -127, -109, 5, 34);
  ctx.fillStyle = "#e8dcc0"; ctx.fillRect(dx - 2, dy - 3, dw + 4, dh + 3);
  ctx.fillStyle = closed ? "#4a4a50" : "#1f5a3a"; ctx.fillRect(dx, dy, dw, dh);
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(dx + dw - 4, dy + Math.floor(dh / 2), 2, 2);
  // zinc mansard roof
  poly(ctx, [proj(HX0 - 3, y0 - 3, WH, cam), proj(HX1 + 3, y0 - 3, WH, cam), proj(HX1 - 6, y0 + 8, RH, cam), proj(HX0 + 6, y0 + 8, RH, cam)], "#6a7a90");
  poly(ctx, [proj(HX1 + 3, y0 - 3, WH, cam), proj(HX1 + 3, y1 + 3, WH, cam), proj(HX1 - 6, y1 - 8, RH, cam), proj(HX1 - 6, y0 + 8, RH, cam)], "#7d8ea6");
  poly(ctx, [proj(HX0 + 6, y0 + 8, RH, cam), proj(HX1 - 6, y0 + 8, RH, cam), proj(HX1 - 6, y1 - 8, RH, cam), proj(HX0 + 6, y1 - 8, RH, cam)], "#55647a");
  for (const wy of [y0 + 18, y0 + 41, y0 + 64]) {
    const a = proj(HX1 - 1, wy, WH + 6, cam);
    ctx.fillStyle = "#e8e4dc"; ctx.fillRect(Math.round(a[0]) - 3, Math.round(a[1]) - 8, 7, 9);
    ctx.fillStyle = closed ? "#2a2a34" : "#ffe08a"; ctx.fillRect(Math.round(a[0]) - 2, Math.round(a[1]) - 6, 5, 6);
  }
  for (const cx of [-200, -150]) box(ctx, cam, cx, cx + 8, y0 + 30, y0 + 38, RH - 2, RH + 8, "#c0503a", "#8a3424", "#a4402e");
  line(ctx, proj(HX0 - 3, y0 - 3, WH, cam), proj(HX1 + 3, y0 - 3, WH, cam), "#d8ccb0", 2);
  box(ctx, cam, -142, -94, lot.yL + 36, y0, 0, 4, "#d8d0c0", "#a8a090", "#bcb4a4");
}
export function drawLaPoste(ctx: CanvasRenderingContext2D, cam: number, lot: Lot): void {
  const MX = lot.mx, my = lot.yL + lot.my;
  box(ctx, cam, MX - 1, MX + 1, my - 1, my + 1, 0, 12, "#2a2a30", "#1a1a20", "#222228");
  const body = lot.sub ? (lot.mailHit ? "#ffe866" : "#ffcc00") : "#8a8a90";
  box(ctx, cam, MX - 8, MX + 6, my - 5, my + 5, 12, 28, shade(body, 1.15), shade(body, 0.78), body);
  box(ctx, cam, MX - 8, MX + 6, my - 5, my + 5, 28, 30, "#1a3a8a", "#12286a", "#16307a");
  poly(ctx, fX(cam, MX + 6, my - 3, my + 3, 22, 24), "#1a1a20");
  const c = proj(MX - 1, my - 5, 18, cam);
  if (lot.sub) {
    ctx.fillStyle = "#1a3a8a"; ctx.fillRect(Math.round(c[0]) - 4, Math.round(c[1]) - 9, 8, 4);
    txt(ctx, String(lot.num), c[0], c[1] - 4, lot.mailHit ? "#0a6a14" : "#1a3a8a", 6, "center", "#ffffff");
    if (lot.mailHit) { const q = proj(MX - 1, my, 38, cam); txt(ctx, "OK!", q[0], q[1], "#7dff6a", 7, "center"); }
  } else txt(ctx, String(lot.num), c[0], c[1] - 4, "#ffffff", 6, "center", "#000000");
}
export function drawOnionStall(ctx: CanvasRenderingContext2D, cam: number, b: Spot, t: number): void {
  box(ctx, cam, b.x - 7, b.x + 7, b.y - 6, b.y + 6, 0, 7, "#a87a3a", "#7a5420", "#8e6428");
  for (let i = 0; i < 7; i++) {
    const p = proj(b.x - 5 + (i % 4) * 3.5, b.y - 3 + Math.floor(i / 4) * 5, 9, cam);
    ctx.fillStyle = i % 2 ? "#a04a8a" : "#c8905a"; ctx.beginPath(); ctx.arc(Math.round(p[0]), Math.round(p[1]), 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5ab04a"; ctx.fillRect(Math.round(p[0]), Math.round(p[1]) - 4, 1, 2);
  }
  const q = proj(b.x, b.y, 22 + Math.sin(t * 6) * 2, cam);
  txt(ctx, "ONIONS", q[0], q[1] - 8, "#d8ff6a", 8, "center");
}
export function drawOnionAt(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, sc: number = 1): void {
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(rot); ctx.scale(sc, sc);
  // golden-brown French onion bulb with a green shoot + braided string tail
  ctx.fillStyle = "#5a3210"; ctx.beginPath(); ctx.ellipse(0, 0.5, 5, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c8862a"; ctx.beginPath(); ctx.ellipse(0, 0.5, 4, 3.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8b050"; ctx.beginPath(); ctx.ellipse(-1.2, -0.3, 1.6, 2.4, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5418"; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.quadraticCurveTo(2.2, 0.5, 0, 4.2); ctx.stroke();
  ctx.fillStyle = "#5a3210"; ctx.beginPath(); ctx.moveTo(-1.6, -3.6); ctx.lineTo(1.6, -3.6); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5ab04a"; ctx.fillRect(-0.6, -9, 1.4, 4); ctx.fillRect(0.6, -8.5, 1.2, 2.5);
  ctx.strokeStyle = "#d8c08a"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(-2.5, -10.5, -1.5, -12); ctx.stroke();
  ctx.restore();
}
export function drawArc(ctx: CanvasRenderingContext2D, cam: number, y: number): void {
  const c0 = "#e6d6b0", c1 = "#c8b48a", c2 = "#d8c69e";
  box(ctx, cam, -24, 6, y - 10, y + 10, 0, 120, c0, c1, c2);
  box(ctx, cam, 128, 158, y - 10, y + 10, 0, 120, c0, c1, c2);
  box(ctx, cam, -24, 158, y - 10, y + 10, 92, 140, c0, c1, c2);
  box(ctx, cam, -28, 162, y - 12, y + 12, 140, 146, "#f0e2c0", c1, c2);
  const a = proj(67, y - 10, 116, cam);
  txt(ctx, "ARC DE TRIOMPHE", a[0], a[1] - 4, "#7a5a2a", 8, "center", "#f0e2c0");
  for (let i = 0; i < 3; i++) { const p = proj(-9 + i * 0, y - 10, 30 + i * 22, cam); ctx.fillStyle = "#b8a47a"; ctx.fillRect(Math.round(p[0]) - 6, Math.round(p[1]), 12, 2); }
}
export function drawEiffel(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, t: number): void {
  const H0 = 230;
  const col = "#5a3a2a", lit = "#c8803a";
  const wAt = (h: number): number => 26 * Math.pow(1 - h / H0, 1.8) + 1.5;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
    for (let h = 0; h <= H0; h += 6) { const p = proj(x + side * wAt(h), y, h, cam); if (h === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); }
    ctx.stroke();
  }
  ctx.strokeStyle = lit; ctx.lineWidth = 1; ctx.beginPath();
  for (let h = 6; h < H0 - 20; h += 10) { const a = proj(x - wAt(h), y, h, cam), b = proj(x + wAt(h + 10), y, h + 10, cam), c = proj(x + wAt(h), y, h, cam), d = proj(x - wAt(h + 10), y, h + 10, cam); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); }
  ctx.stroke();
  for (const hh of [40, 110]) { const a = proj(x - wAt(hh) - 3, y, hh, cam), b = proj(x + wAt(hh) + 3, y, hh, cam); ctx.fillStyle = col; ctx.fillRect(Math.round(a[0]), Math.round(a[1]) - 2, Math.round(b[0] - a[0]), 4); }
  const ap = proj(x, y, 0, cam), al = proj(x - 16, y, 0, cam);
  ctx.fillStyle = "#1a1a24"; ctx.beginPath(); ctx.ellipse(ap[0], ap[1] - 18, ap[0] - al[0], 16, 0, Math.PI, 0); ctx.fill();
  const top = proj(x, y, H0 + 6, cam);
  if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = "#fff4c0"; ctx.fillRect(Math.round(top[0]) - 1, Math.round(top[1]) - 1, 3, 3); }
}
export function drawParisLamp(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number): void {
  line(ctx, proj(x, y, 0, cam), proj(x, y, 44, cam), "#1a1a22", 2);
  line(ctx, proj(x - 6, y, 40, cam), proj(x + 6, y, 40, cam), "#1a1a22", 1);
  for (const dx of [-6, 0, 6]) { const p = proj(x + dx, y, dx === 0 ? 48 : 42, cam); ctx.fillStyle = "#1a1a22"; ctx.fillRect(Math.round(p[0]) - 2, Math.round(p[1]) - 5, 5, 6); ctx.fillStyle = "#ffe8a0"; ctx.fillRect(Math.round(p[0]) - 1, Math.round(p[1]) - 4, 3, 4); }
}


/* ===== PARIS PANIC v2: per-level look (stone tint, finish gate, wet-neon night) ===== */
export let STONE: [string, string] = ["#efe2c0", "#d6c59c"];
export const MUSIC_NAME: Record<string, string> = {
  paris_accordion: "ACCORDION BOUNCE", paris_house_funk: "FRENCH HOUSE FUNK", paris_anthem_rock: "PARIS ANTHEM ROCK",
  paris_garage_punk: "PARIS GARAGE-PUNK", paris_twilight_synth: "TWILIGHT SYNTHWAVE",
};
/* L1-L4 finish: a tricolore ARRIVEE gate (L5 keeps the real Arc de Triomphe) */
export function drawFinishGate(ctx: CanvasRenderingContext2D, cam: number, y: number, label: string): void {
  const post = "#d8d0c0", postS = "#a8a090", postT = "#bcb4a4";
  box(ctx, cam, -24, -12, y - 6, y + 6, 0, 78, post, postS, postT);
  box(ctx, cam, 146, 158, y - 6, y + 6, 0, 78, post, postS, postT);
  const cols = ["#1f4fd8", "#f4f4f4", "#e8202a"];
  for (let i = 0; i < 3; i++) { const x0 = -26 + i * 61.3; box(ctx, cam, x0, x0 + 61.3, y - 6, y + 6, 64, 80, cols[i], shade(cols[i], 0.8), shade(cols[i], 0.9)); }
  const a = proj(67, y - 6, 74, cam);
  txt(ctx, label, a[0], a[1] - 4, "#111118", 8, "center", "#ffffff");
}
/* L4 wet-neon night: glowing cafe windows + coloured road reflections under every streetlamp */
export function parisNeon(ctx: CanvasRenderingContext2D, cam: number, lots: Lot[], lamps: number[], t: number): void {
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const lot of lots) {
    if (lot.kind === "haunted") continue;
    const y0 = lot.yL + HY0;
    const c = proj((HX0 + HX1) / 2, y0, 36, cam);
    const neon = lot.num % 2 === 0 ? "255,79,208" : "95,240,255";
    const g1 = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], 52);
    g1.addColorStop(0, "rgba(" + neon + ",0.30)"); g1.addColorStop(0.5, "rgba(255,190,100,0.12)"); g1.addColorStop(1, "rgba(" + neon + ",0)");
    ctx.fillStyle = g1; ctx.fillRect(c[0] - 52, c[1] - 52, 104, 104);
    const w = proj(-150, y0 - 4, 0, cam);
    ctx.save(); ctx.translate(w[0], w[1]); ctx.scale(1.9, 0.55);
    const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
    g2.addColorStop(0, "rgba(255,190,90,0.34)"); g2.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = g2; ctx.fillRect(-26, -26, 52, 52); ctx.restore();
  }
  lamps.forEach((ly: number, i: number) => {
    const col = i % 2 === 0 ? "255,70,200" : "70,230,255";
    for (const [rx, a] of [[96, 0.34], [60, 0.22], [128, 0.2]] as [number, number][]) {
      const p = proj(rx, ly + 8, 0, cam);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(0.55, 1.7 + Math.sin(t * 2 + i) * 0.12);
      const g3 = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
      g3.addColorStop(0, "rgba(" + col + "," + a + ")"); g3.addColorStop(1, "rgba(" + col + ",0)");
      ctx.fillStyle = g3; ctx.fillRect(-22, -22, 44, 44); ctx.restore();
    }
  });
  ctx.restore();
}


/* ===================== CHAOS RAMP (Gavin 13 Dec 2026): burning bins + Madame Le Biro on Monsieur Mackerel's back ===================== */
function circ(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
/** heat 0 = smoking bin, 1 = sparking bin, 2 = full flaming wheelie bin (flicker + smoke plume + embers) */
export function drawFireBin(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, heat: number, wob: number): void {
  const sx = Math.round(x + (wob > 0 ? Math.sin(t * 40) * 1.5 : 0));
  ellipse(ctx, sx, y - 1, 10, 3, "rgba(0,0,0,0.35)");
  if (heat >= 2) { ctx.fillStyle = "rgba(255,130,30," + (0.16 + 0.07 * Math.sin(t * 9)).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(sx, y - 6, 22, 9, 0, 0, Math.PI * 2); ctx.fill(); }
  // smoke plume (always), thicker + darker the hotter it is
  const n = heat >= 2 ? 7 : heat === 1 ? 5 : 4;
  for (let i = 0; i < n; i++) {
    const ph = (t * (heat >= 2 ? 0.7 : 0.45) + i / n) % 1;
    const r = 2 + ph * (heat >= 2 ? 8 : 6);
    const px = sx + Math.sin(t * 1.3 + i * 2.1) * 3 + ph * 6;
    const py = y - 20 - ph * (heat >= 2 ? 50 : 34);
    const c = heat >= 2 ? 52 : heat === 1 ? 90 : 140;
    circ(ctx, px, py, r, "rgba(" + c + "," + c + "," + (c + 6) + "," + ((1 - ph) * (heat === 0 ? 0.42 : 0.6)).toFixed(3) + ")");
  }
  // the wheelie bin
  ctx.fillStyle = "#111118"; ctx.fillRect(sx - 7, y - 19, 14, 17);
  ctx.fillStyle = heat >= 2 ? "#2c3a2a" : "#2e6a3a"; ctx.fillRect(sx - 6, y - 18, 12, 15);
  ctx.fillStyle = heat >= 2 ? "#3a4a36" : "#3e8a4c"; ctx.fillRect(sx - 6, y - 18, 3, 15);
  if (heat >= 1) { ctx.fillStyle = "#16161c"; ctx.fillRect(sx - 6, y - 18, 12, 4); ctx.fillRect(sx - 2, y - 14, 3, 3); }
  ctx.fillStyle = "#111118"; ctx.fillRect(sx - 6, y - 3, 3, 3); ctx.fillRect(sx + 3, y - 3, 3, 3);
  if (heat === 0) { ctx.fillStyle = "#1f4a2a"; ctx.fillRect(sx - 8, y - 21, 16, 3); }
  else { ctx.fillStyle = "#1f4a2a"; ctx.fillRect(sx + 5, y - 27, 3, 9); } // lid flipped open
  if (heat === 1) { // sparking: little flicker + orange sparks
    const fh = 3 + Math.abs(Math.sin(t * 13)) * 3;
    ctx.fillStyle = "#ff7a1a"; ctx.fillRect(sx - 3, Math.round(y - 19 - fh), 6, Math.round(fh));
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(sx - 1, Math.round(y - 19 - fh * 0.6), 2, Math.round(fh * 0.6));
    for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i / 4) % 1; ctx.fillStyle = i % 2 ? "#ffd23f" : "#ff5a1a"; ctx.fillRect(Math.round(sx + Math.sin(i * 2.7 + t * 3) * 7 * ph), Math.round(y - 20 - ph * 20), 1, 1); }
  }
  if (heat >= 2) { // full flames
    for (let k = 0; k < 5; k++) {
      const fx = sx - 6 + k * 3;
      const hgt = 9 + 8 * Math.abs(Math.sin(t * 11 + k * 1.7)) + (k === 2 ? 5 : 0);
      ctx.fillStyle = "#ff4a12"; ctx.beginPath(); ctx.moveTo(fx - 2.5, y - 18); ctx.lineTo(fx + 0.5 + Math.sin(t * 7 + k) * 2, y - 18 - hgt); ctx.lineTo(fx + 3.5, y - 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffb52a"; ctx.beginPath(); ctx.moveTo(fx - 1, y - 18); ctx.lineTo(fx + 0.5 + Math.sin(t * 7 + k) * 1.5, y - 18 - hgt * 0.62); ctx.lineTo(fx + 2, y - 18); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#fff2a0"; ctx.fillRect(sx - 2, y - 21, 4, 3);
    for (let i = 0; i < 6; i++) { const ph = (t * 1.1 + i / 6) % 1; ctx.fillStyle = ph < 0.5 ? "#ffd23f" : "#ff6a1a"; ctx.fillRect(Math.round(sx + Math.sin(i * 2.3 + t * 2) * 9 * ph), Math.round(y - 28 - ph * 36), 2, 2); }
  }
}
const LB_LINES = ["BINS ON FIRE!", "SIGN ZE PAPER!", "STOP POSING!", "MON STYLO!"];
const MK_LINES = ["LIVELY DEBATE!", "OFF MY BACK!", "NOT NOW!", "NO COMMENT!"];
// 45 = Madame Le Biro fiery "Vive la France !" slotted into her existing hassle rotation (same cadence, no extra lines)
// L1 now lets Mackerel answer back once (34) so the patriots can react; 55 = Le Biro angry "MANGE TOUT!" (= "move out of my way!"): once on L1 + L3, more often L4-L5
const HASSLE_VO: Record<number, number[]> = { 1: [30, 34, 55], 2: [33, 45], 3: [31, 55, 45], 4: [32, 35, 55, 45], 5: [31, 35, 55, 45, 34, 55] };
const HASSLE_EVERY: Record<number, number> = { 1: 9, 2: 9, 3: 9, 4: 7.5, 5: 6 };
interface Duo { x: number; y: number; y0: number; seen: number; next: number; n: number; }
const DUOS: WeakMap<object, Duo[]> = new WeakMap();
const CHASE: WeakMap<object, { next: number; n: number }> = new WeakMap();
export function duoList(g: Game): Duo[] {
  let d = DUOS.get(g);
  if (!d) { d = (g.stage.duoY || []).map((y: number): Duo => ({ x: HASSLE >= 2 ? -14 : -12, y, y0: y, seen: -1, next: 0, n: 0 })); DUOS.set(g, d); }
  return d;
}
function hassleVo(g: Game, n: number, cutIn: boolean = false): void { if (cutIn && n === 0 && spitInterrupt(g)) return; const vo = HASSLE_VO[HASSLE] || []; if (vo.length > 0) frVoice(g, vo[n % vo.length], true); }
export function updHassle(g: Game, dt: number): void {
  if (HASSLE <= 0) return;
  for (const d of duoList(g)) {
    const ahead = d.y - g.py;
    if (d.seen < 0 && ahead < 300 && ahead > -40) { d.seen = g.time; d.next = g.time + 0.8; }
    if (d.seen >= 0 && ahead > -120) d.y += 15 * dt; // Mackerel struts up the pavement, Le Biro in tow
    if (d.seen >= 0 && d.n < (HASSLE === 1 ? 3 : 2) && g.time >= d.next && ahead < 320 && ahead > -60) { hassleVo(g, d.n, HASSLE >= 2); d.n += 1; d.next = g.time + HASSLE_EVERY[HASSLE]; }
  }
  if (HASSLE < 3) return;
  for (const m of g.oldMen) {
    if (m.kind % 4 !== 0 || !m.seen) continue;
    let c = CHASE.get(m);
    if (!c) { c = { next: g.time + 2.4, n: 0 }; CHASE.set(m, c); } // after Mackerel's own shout (+ the smell-fish gag) has landed
    const ahead = m.y - g.py;
    if (g.time >= c.next && ahead > -170 && ahead < 300 && c.n < (HASSLE >= 5 ? 5 : 3)) { hassleVo(g, c.n, true); c.n += 1; c.next = g.time + HASSLE_EVERY[HASSLE]; }
  }
}
function drawBiro(ctx: CanvasRenderingContext2D, hx: number, hy: number, now: number, big: number): void {
  const a = -0.9 + Math.sin(now * 9) * 0.55, L = 14 * big;
  const ex = hx + Math.cos(a) * L, ey = hy + Math.sin(a) * L;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#111118"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = "#f4f4f8"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = "#2a5aff"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(hx + (ex - hx) * 0.72, hy + (ey - hy) * 0.72); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.lineCap = "butt";
  ctx.fillStyle = "#ffd23f"; ctx.font = "bold 5px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("BIRO", (hx + ex) / 2, (hy + ey) / 2 - 4);
}
/** Mk 1-style placard board (same look as the live Mk 1 antifa / tinfoil sign guys): upright, never rotated or scaled, black 1px outline, flat high-contrast fill,
    bold 7px monospace text, board auto-widened so the slogan always fits (never clips) - centred on whole pixels so the text stays crisp on phones. */
function drawBoard(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string, fill: string, ink: string): void {
  ctx.font = "bold 7px monospace";
  const w = Math.max(30, Math.ceil(ctx.measureText(text).width) + 8), h = 13;
  const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
  ctx.fillStyle = "#111118"; ctx.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
  ctx.fillStyle = fill; ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x0 + Math.round(w / 2), y0 + 7);
}
function drawPlacard(ctx: CanvasRenderingContext2D, x: number, y: number, now: number): void {
  const sw = Math.round(Math.sin(now * 5) * 2);
  ctx.fillStyle = "#7a4a22"; ctx.fillRect(x + sw, y - 40, 2, 22);
  drawBoard(ctx, x + 1 + sw, y - 45, Math.floor(now / 1.4) % 2 ? "NON!" : "DEGAGE!", "#ffffff", "#c01818");
}
/** absolute (un-tilted) position of a point given in a tilted sprite's local frame */
type Board = { x: number; y: number; text: string; fill: string; ink: string };
/** crowd boards are drawn last, on top of every cutout, staggered up/down so neighbouring slogans never sit on top of each other */
function flushBoards(ctx: CanvasRenderingContext2D, boards: Board[]): void {
  boards.forEach((b, k) => drawBoard(ctx, b.x, b.y - (k % 2) * 14, b.text, b.fill, b.ink));
}
function tiltPt(fx: number, fy: number, tilt: number, lx: number, ly: number): [number, number] {
  return [fx + lx * Math.cos(tilt) - ly * Math.sin(tilt), fy + lx * Math.sin(tilt) + ly * Math.cos(tilt)];
}
function sweat(ctx: CanvasRenderingContext2D, bx: number, by: number, now: number): void {
  for (let i = 0; i < 3; i++) { const ph = (now * 2.2 + i / 3) % 1; ctx.fillStyle = "#7ad8ff"; ctx.fillRect(Math.round(bx + (i - 1) * 6 + (i - 1) * ph * 3), Math.round(by - 28 + ph * 8), 2, 3); }
}
function duoBubbles(ctx: CanvasRenderingContext2D, lx: number, ly: number, mx: number, my: number, now: number, fast: boolean): void {
  const per = fast ? 2.2 : 2.8;
  const k = Math.floor(now / per), turn = k % 2;
  const line = Math.floor(k / 2);
  if (lbShout()) { frBubble(ctx, lbShout() as string, lx, ly, "#c0102a", "lebiro", "#ff3b5c"); return; }
  if (turn === 0) frBubble(ctx, LB_LINES[line % LB_LINES.length], lx, ly, "#c0102a", "lebiro", "#ff3b5c");
  else frBubble(ctx, MK_LINES[line % MK_LINES.length], mx, my, "#1a3aa8", "mackerel", "#4fc3ff");
}
/** L1/L2 scenery pair: L1 Le Biro heckles from the back of the pavement with a placard; L2 she's stepped up to the kerb waving her giant biro */
export function drawDuo(ctx: CanvasRenderingContext2D, cam: number, d: Duo, now: number): void {
  if (HASSLE >= 5) { drawFight(ctx, cam, d, now); return; }
  const fr = frSprites();
  const MKT = castTop("man0", 30), LBT = castTop("man1", 30);
  const mxw = d.x + Math.sin(now * 1.4) * 4;
  const pm = proj(mxw, d.y, 0, cam);
  const lx = HASSLE >= 2 ? mxw + 9 : -32, ly = HASSLE >= 2 ? d.y - 10 : d.y0 + 30;
  const pl = proj(lx, ly, 0, cam);
  const f = Math.floor(now * 4) % 2;
  ellipse(ctx, pm[0], pm[1] - 1, 11, 3, "rgba(0,0,0,0.3)"); ellipse(ctx, pl[0], pl[1] - 1, 11, 3, "rgba(0,0,0,0.3)");
  if (!drawCast(ctx, "man0", Math.round(pm[0]), Math.round(pm[1] + 2 - f * 2), Math.cos(now * 1.4) < 0)) drawSpriteAt(ctx, fr.man0, Math.round(pm[0]), Math.round(pm[1] + 2 - f * 2), Math.cos(now * 1.4) < 0);
  if (HASSLE >= 2) sweat(ctx, Math.round(pm[0]), Math.round(pm[1]) - (MKT - 30), now);
  const lbx = Math.round(pl[0]), lby = Math.round(pl[1] + 2 - (HASSLE >= 2 ? (1 - f) * 2 : 0));
  if (!drawCast(ctx, "man1", lbx, lby, pm[0] < pl[0])) drawSpriteAt(ctx, fr.man1, lbx, lby, pm[0] < pl[0]);
  if (LBT > 30) { if (HASSLE < 2) drawPlacard(ctx, lbx + 26, lby, now); } // caricature Le Biro already holds her giant biro; the Mk 1 placard stands beside her
  else if (HASSLE >= 2) drawBiro(ctx, lbx + 4, lby - 16, now, 1.1);
  else { drawPlacard(ctx, lbx + 8, lby, now); ctx.fillStyle = "#f2c8a0"; ctx.fillRect(lbx - 7, Math.round(lby - 20 - Math.abs(Math.sin(now * 10)) * 3), 2, 4); } // finger wag
  lbSpitFx(ctx, lbx, lby - (LBT > 30 ? Math.round(LBT * 0.8) : 20), Math.round(pm[0]), Math.round(pm[1]) - (MKT > 30 ? Math.round(MKT * 0.8) : 20), now);
  if (d.seen >= 0) duoBubbles(ctx, lbx, lby - (LBT > 30 ? LBT + 4 : HASSLE >= 2 ? 34 : 56), Math.round(pm[0]), Math.round(pm[1]) - (MKT > 30 ? MKT + 4 : 30), now, false);
}
/** L3-L5: Madame Le Biro jogs right on Monsieur Mackerel's back, giant biro jabbing, Mackerel sweating buckets */
function drawChaseDuo(ctx: CanvasRenderingContext2D, cam: number, m: OldMan, bx: number, by: number, now: number): void {
  const fr = frSprites();
  const gap = HASSLE >= 5 ? 9 : 15;
  const pl = proj(m.x - 3 + Math.sin(now * 3) * 2, m.y - gap, 0, cam);
  const f = Math.floor(now * 7) % 2;
  const lbx = Math.round(pl[0]), lby = Math.round(pl[1] + 2 - f * 3);
  const MKT = castTop("man0", 30), LBT = castTop("man1", 30);
  sweat(ctx, bx, by - (MKT - 30), now);
  ellipse(ctx, pl[0], pl[1] - 1, 11, 3, "rgba(0,0,0,0.3)");
  if (!drawCast(ctx, "man1", lbx, lby, m.dir < 0)) drawSpriteAt(ctx, fr.man1, lbx, lby, m.dir < 0);
  if (LBT <= 30) drawBiro(ctx, lbx + 4, lby - 16, now * (HASSLE >= 5 ? 1.5 : 1.15), HASSLE >= 5 ? 1.35 : 1.15); // caricature Le Biro carries her own giant biro
  lbSpitFx(ctx, lbx, lby - (LBT > 30 ? Math.round(LBT * 0.8) : 20), bx, by - (MKT > 30 ? Math.round(MKT * 0.8) : 20), now);
  if (HASSLE >= 4) for (let i = 0; i < 3; i++) { ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(lbx - 10 - i * 4), Math.round(lby - 6 + i * 2 + f), 3, 1); } // speed lines
  const s = SAY.get(m);
  if (s && s.until >= now) { drawSay(ctx, m, bx, by - MKT, now); return; }
  duoBubbles(ctx, lbx, lby - (LBT > 30 ? LBT + 4 : 32), bx, by - MKT, now, HASSLE >= 5);
}

/* Terry Gilliam / Monty Python opening-titles cutout crowd: snappy 8 fps stop-motion steps (no smooth sine), whole cardboard bodies hopping
   and tilting sharply about the ankles, the cluster surging + jostling sideways together, hinged flapping jaws, placards + baguettes pumping out of phase. */
const PY_SURGE = [0, 3, 6, 4, 0, -3, -6, -4];
const PY_HOP = [0, 5, 8, 3, 0, 0, 6, 2];
const PY_SIGNS = ["FASCISTE!", "GREVE!", "NON!", "FASCIST!"];
export function drawPythonRabble(ctx: CanvasRenderingContext2D, s: HTMLCanvasElement, bx: number, by: number, t: number, hit: boolean): void {
  const step = Math.floor(t * 8);              // 8 fps cutout animation
  const surge = PY_SURGE[Math.floor(t * 4) % 8]; // the whole crowd lurches sideways together, in steps
  const N = 6;
  const boards: Board[] = [];
  for (let i = 0; i < N; i++) {
    const ph = (step + i * 3) % 8;
    const hop = PY_HOP[ph] * (hit ? 1.3 : 1);
    const tilt = (((step + i) % 3) - 1) * 0.26;  // sharp left / upright / right snaps about the ankles
    const off = (i - (N - 1) / 2) * (hit ? 15 : 7) + surge + ((step + i) % 2 ? 1 : -1);
    const row = i % 2 ? 3 : 0;                   // two overlapping ranks
    const fx = Math.round(bx + off), fy = Math.round(by - hop + row);
    let boardAt: Board | null = null;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(tilt);
    const rk = PARIS ? castCanvas("rabbler") : null;
    let hh = s.height;
    if (rk) { ctx.save(); ctx.imageSmoothingEnabled = true; if ((step + i) % 4 < 2) ctx.scale(-1, 1); ctx.drawImage(rk.cv, -rk.w / 2, -rk.h, rk.w, rk.h); ctx.restore(); ctx.imageSmoothingEnabled = false; hh = Math.round(rk.h * 0.62); }
    else {
    drawSpriteAt(ctx, s, 0, 0, (step + i) % 4 < 2);
    const open = (step + i * 2) % 2 === 0;       // hinged jaw flapping open / shut
    ctx.fillStyle = "#2a0a06"; ctx.fillRect(-2, Math.round(-hh * 0.70), 4, open ? 3 : 1);
    if (open) { ctx.fillStyle = "#f2c8a0"; ctx.fillRect(-3, Math.round(-hh * 0.70) + 3, 6, 1); }
    }
    if (!hit) {
      const pump = ((step + i * 2) % 3) * 3;      // arms pumping out of phase
      if (i % 3 !== 1) {
        ctx.fillStyle = "#7a4a22"; ctx.fillRect(4, -hh - 6 - pump, 1, 16);
        const bp = tiltPt(fx, fy, tilt, 4, -hh - 11 - pump); // board drawn upright + un-scaled after the tilt is undone, like Mk 1
        boardAt = { x: bp[0], y: bp[1], text: PY_SIGNS[i % PY_SIGNS.length], fill: i % 2 ? "#ffd23f" : "#ffffff", ink: i % 2 ? "#111118" : "#c01818" };
      } else { // baguette brandished like a sword
        ctx.save(); ctx.translate(-4, -hh * 0.55); ctx.rotate(-1.2 + (pump / 3) * 0.6);
        ctx.fillStyle = "#5a3210"; ctx.fillRect(0, -1, 15, 4); ctx.fillStyle = "#d89a48"; ctx.fillRect(1, 0, 13, 2); ctx.restore();
      }
    }
    ctx.restore();
    if (boardAt) boards.push(boardAt);
  }
  flushBoards(ctx, boards);
}
/** French Riot Season: Mackerel + Le Biro squaring up nose-to-nose, lunging in and pulling back, steam, anger veins, sparks */
const FIGHT_LUNGE = [0, 2, 5, 8, 8, 4, 1, 0, 0, 3, 7, 9, 6, 2, 0, 0];
function anger(ctx: CanvasRenderingContext2D, x: number, y: number): void { ctx.fillStyle = "#ff2a2a"; ctx.fillRect(x - 3, y, 2, 1); ctx.fillRect(x + 1, y, 2, 1); ctx.fillRect(x - 1, y - 2, 1, 2); ctx.fillRect(x - 1, y + 1, 1, 2); }
export function drawFight(ctx: CanvasRenderingContext2D, cam: number, d: Duo, now: number): void {
  const fr = frSprites();
  const step = Math.floor(now * 8);
  const lunge = FIGHT_LUNGE[step % 16];
  const c = proj(d.x, d.y, 0, cam);
  const cx = Math.round(c[0]), cy = Math.round(c[1]);
  const shake = step % 2 ? 1 : -1;
  const MKT = castTop("man0", 30), LBT = castTop("man1", 30), dz = MKT - 30; // taller caricatures stand a little wider apart
  const gapX = dz > 0 ? 26 : 14;
  const mx = cx - gapX + lunge, lx = cx + gapX - lunge;
  const mBob = step % 2 ? 2 : 0, lBob = step % 2 ? 0 : 2;
  ellipse(ctx, cx, cy - 1, 26, 4, "rgba(0,0,0,0.32)");
  if (!drawCast(ctx, "man0", mx + shake, cy + 2 - mBob, false)) drawSpriteAt(ctx, fr.man0, mx + shake, cy + 2 - mBob, false);
  if (!drawCast(ctx, "man1", lx - shake, cy + 2 - lBob, true)) drawSpriteAt(ctx, fr.man1, lx - shake, cy + 2 - lBob, true);
  // Mackerel's flustered flapping arms (pixel fallback only - the caricature already waves his own)
  ctx.fillStyle = "#f2c8a0"; const up = step % 2 === 0;
  if (dz <= 0) { ctx.fillRect(mx - 8, cy - (up ? 22 : 14), 2, 6); ctx.fillRect(mx + 6, cy - (up ? 14 : 22), 2, 6); }
  // Le Biro jabbing her giant biro at his nose
  const jab = (step % 4) * 2;
  if (LBT <= 30) {
  ctx.lineCap = "round";
  ctx.strokeStyle = "#111118"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(lx - 4, cy - 16); ctx.lineTo(lx - 18 - jab, cy - 20); ctx.stroke();
  ctx.strokeStyle = "#f4f4f8"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(lx - 4, cy - 16); ctx.lineTo(lx - 18 - jab, cy - 20); ctx.stroke();
  ctx.strokeStyle = "#2a5aff"; ctx.beginPath(); ctx.moveTo(lx - 14 - jab, cy - 19); ctx.lineTo(lx - 18 - jab, cy - 20); ctx.stroke(); ctx.lineCap = "butt";
  }
  anger(ctx, mx + 4, cy - 30 - dz - mBob); anger(ctx, lx - 3, cy - 30 - dz - lBob);
  lbSpitFx(ctx, lx - 4, cy - (LBT > 30 ? Math.round(LBT * 0.8) : 20), mx, cy - (dz > 0 ? Math.round(MKT * 0.8) : 20), now);
  sweat(ctx, mx, cy - dz, now);
  for (let i = 0; i < 4; i++) { const ph = (now * 1.8 + i / 4) % 1; const hx = i % 2 ? lx : mx; circ(ctx, hx + (i % 2 ? 3 : -3) + ph * (i % 2 ? 5 : -5), cy - 30 - dz - ph * 16, 1.5 + ph * 3, "rgba(255,255,255," + (0.8 * (1 - ph)).toFixed(2) + ")"); }
  if (lunge >= 7) for (let i = 0; i < 6; i++) { const a = i * 1.05 + step; ctx.fillStyle = i % 2 ? "#ffd23f" : "#ffffff"; ctx.fillRect(Math.round(cx + Math.cos(a) * (4 + (step % 3) * 2)), Math.round(cy - 22 - Math.round(dz * 0.6) + Math.sin(a) * 4), 2, 2); }
  ctx.fillStyle = step % 4 < 2 ? "#ffd23f" : "#ff5a1a"; ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.strokeStyle = "#111118"; ctx.lineWidth = 3; ctx.strokeText("BAGARRE!", cx, cy - 58 - dz - (dz > 0 ? 12 : 0)); ctx.fillText("BAGARRE!", cx, cy - 58 - dz - (dz > 0 ? 12 : 0));
  if (d.seen >= 0) duoBubbles(ctx, lx, cy - 36 - dz, mx, cy - 36 - dz, now, true);
}


/* ===================== BBQ RAMPAGE (Gavin 13 Dec 2026, 12:0x-12:16 GMT) =====================
   - Madame Le Biro cuts across Monsieur Mackerel mid-sentence with a disgusted "Pah! HOCK-PTFF!" (47, max 2 per level, L2+)
   - Whenever Mackerel speaks, the patriots / Yellow Vests / street crowd respond pissed off, ramping L1 -> L5:
       L1-L2 lone "Ptff!" (48) + tiny bubble  |  L3-L4 "Hock-ptff!" (49) + fists + NON!/BAH!  |  L5 full crowd chorus (50) + PFFFT!/VIVE LA FRANCE! + forks/placards
   - Overlay words: "Mon ami!" (51 Perp Boy / 52 Parisian), "Pardon !" (53 near miss), "Oh, merde !" (54 Mackerel bonked), Le Biro "Mange tout, Mackerel !" (55, L4-L5)
   - Everything rides frVoice -> fellaQ, i.e. the Mk 1 pacing gate (3 s start-to-start, 600 ms breather, one line at a time, mute toggles).
   - Scenery (no collision, road lane untouched): cutout patriot crowds on the front-garden strip growing L1 -> L5, L4/L5 lobbed petrol bottle, L5 burning-car BBQ. */
const MK_VO: Set<number> = new Set<number>([10, 11, 21, 34, 35, 47]);
const SPIT_INT = 47, SPIT_SHORT = 48, SPIT_HOCK = 49, SPIT_CROWD = 50, MON_AMI_DEL = 51, MON_AMI_FR = 52, PARDON = 53, MK_MERDE = 54, LB_MANGE = 55;
let spitIntSaid = 0, respSaid = 0, respLast = -99, cheekySaid = 0, merdeSaid = 0, k2Seen = 0;
let CROWD_FX: { at: number; until: number; lvl: number } | null = null;
let LB_SPIT: { at: number; until: number } | null = null;
let LB_SHOUT: { text: string; until: number } | null = null;
let RAMPAGE_NOW = 0;
const PETROL: Map<number, number> = new Map<number, number>();
const MESSIAH = 56, HES_NOT = 57, NAUGHTY = 58;
let argRR = 0, fascistNext = false, fascistRR = 0;
let ARG: { text: string; k: string; ring: string; col: string; until: number } | null = null;
let messiahSaid = 0, messiahLast = -99, MESSIAH_H: Hz | null = null;
/** Life of Brian: the leftie cutout rabble worship Mackerel ("He IS the Messiah!"), Le Biro fires back ("very naughty boy!"). L3-L4 once, L5 twice. */
function messiahCue(g: Game, h: Hz): boolean {
  const L = lvlOf(g);
  if (L < 3 || messiahSaid >= (L >= 5 ? 2 : 1) || g.time - messiahLast < 15) return false;
  if (g.fellaQ.filter((v: number) => PRIO_VO.has(v)).length >= 1) return false; // only when the voice bus is clear, so the gag never gets dropped mid-joke
  messiahSaid += 1; messiahLast = g.time; MESSIAH_H = h;
  SAY.set(h, { text: "HE'S THE MESSIAH!", until: g.time + 2.8, k: "rabble", ring: "#8a5a2a", col: "#5a2a1a" });
  frVoice(g, MESSIAH, true); return true;
}
/* GUARANTEED L5 Life of Brian chain (Gavin t691u): "He IS the Messiah!" (rabble) -> "He's NOT!" -> "Naughty boy!" (Le Biro) fires once at 34% of Level 5 (a second natural one may follow) no matter what Mackerel does,
   tied to the nearest leftie rabble wall ahead (bubble) and pushed to the FRONT of the Mk 1 voice queue (chainVoice, never dropped for 9 s); beats 2 and 3 chain from voiceEnded, each after the 3 s gap. */
let messiahForcedN = 0;
function messiahForced(g: Game): void {
  if (lvlOf(g) !== 5 || messiahForcedN >= 1 || g.py < g.length * 0.34 || g.time - messiahLast < 14) return;
  const h = g.hz.find((z: Hz) => z.kind === "antifaWall" && z.y > g.py + 20 && z.y < g.py + 330) || null;
  messiahForcedN += 1; messiahSaid += 1; messiahLast = g.time; MESSIAH_H = h;
  if (h) SAY.set(h, { text: "HE'S THE MESSIAH!", until: g.time + 2.8, k: "rabble", ring: "#8a5a2a", col: "#5a2a1a" });
  chainVoice(g, MESSIAH);
}
function resetRampage(): void { messiahForcedN = 0; argRR = 0; fascistNext = false; ARG = null; messiahSaid = 0; messiahLast = -99; MESSIAH_H = null; spitIntSaid = 0; respSaid = 0; respLast = -99; cheekySaid = 0; merdeSaid = 0; k2Seen = 0; CROWD_FX = null; LB_SPIT = null; LB_SHOUT = null; PETROL.clear(); }
function lvlOf(g: Game): number { return g.stage.lvl || 1; }
function spitInterrupt(g: Game): boolean {
  if (spitIntSaid >= 2 || HASSLE < 2) return false;
  spitIntSaid += 1; frVoice(g, SPIT_INT, true); return true;
}
function cheekyOk(): boolean { if (cheekySaid >= 3) return false; cheekySaid += 1; return true; }
function monAmiDel(g: Game): void { if (cheekyOk()) perpSay(g, "MON AMI!", MON_AMI_DEL); }
function monAmiFr(g: Game, m: OldMan): boolean {
  if (k2Seen++ % 2 !== 1 || !cheekyOk()) return false;
  SAY.set(m, { text: "MON AMI!", until: g.time + 2.6, k: "waiter", ring: "#ffffff", col: "#1a1a6a" });
  frVoice(g, MON_AMI_FR); return true;
}
function pardonNearMiss(g: Game, h: Hz): boolean {
  if (!(h.kind === "cop" || h.kind === "pubmate" || h.kind === "goth" || h.kind === "tracksuit" || h.kind === "skater" || h.kind === "trolley")) return false;
  if (!cheekyOk()) return false;
  SAY.set(h, { text: "PARDON ?!", until: g.time + 2.2, col: "#1a3aa8" });
  frVoice(g, PARDON); return true;
}
function mackerelMerde(g: Game, o: OldMan): boolean {
  if (merdeSaid >= 2) return false;
  merdeSaid += 1;
  SAY.set(o, { text: "OH, MERDE !", until: g.time + 2.4, k: "mackerel", ring: "#4fc3ff", col: "#1a3aa8" });
  frVoice(g, MK_MERDE, true); return true;
}
function lbShout(): string | null { return LB_SHOUT && LB_SHOUT.until > RAMPAGE_NOW ? LB_SHOUT.text : null; }
/** called by the UI when a voice-bus line starts (or is skipped while muted) */
export function voiceStarted(g: Game, idx: number): void {
  RAMPAGE_NOW = g.time;
if (idx >= BO_VOICE_INDEX && idx < BO_VOICE_INDEX + BO_CAPTIONS.length) {
    BO_HALF.delete(idx);
    const bl = idx - BO_VOICE_INDEX;
    const own = BO_OWNER.get(idx);
    const bsp = own ? boSpots(g).find((o: BoSpot) => o.key === own) : boSpots(g).find((o: BoSpot) => o.line === bl);
    if (bsp) {
      BO_DONE.add(bsp.key);
      // delayed clip: step Bo out in front of Perp - but never within BO_MIN_SEP of another Bo (only 1 Bo on screen at a time)
      if (bsp.y < g.py + 10 || bsp.y > g.py + 300) {
        const ny = g.py + 130, others = boSpots(g).filter((o: BoSpot) => o.key !== bsp.key);
        if (others.every((o: BoSpot) => Math.abs(o.y - ny) >= BO_MIN_SEP)) BO_PLACE.set(bsp.key, ny);
      }
    }
    BO_SAY = { text: BO_CAPTIONS[bl], line: bl, until: g.time + 3.0, key: bsp ? bsp.key : undefined };
  } // Bo's bubble appears exactly when his clip actually starts (after the Mk 1 voice-queue gate)
  if (idx === SPIT_INT) { LB_SPIT = { at: g.time + 2.78, until: g.time + 4.4 }; LB_SHOUT = { text: "VIVE LA FRANCE!", until: g.time + 5.0 }; }
  if (idx === MESSIAH && MESSIAH_H) SAY.set(MESSIAH_H, { text: "HE'S THE MESSIAH!", until: g.time + 2.6, k: "rabble", ring: "#8a5a2a", col: "#5a2a1a" });
  if (idx === HES_NOT) { if (MESSIAH_H) SAY.set(MESSIAH_H, { text: "HE'S NOT!!", until: g.time + 2.4, k: "lebiro", ring: "#ff3b5c", col: "#c0102a" }); LB_SHOUT = { text: "HE'S NOT!!", until: g.time + 2.4 }; }
  if (idx === NAUGHTY) { if (MESSIAH_H) SAY.set(MESSIAH_H, { text: "NAUGHTY BOY!!", until: g.time + 2.6, k: "lebiro", ring: "#ff3b5c", col: "#c0102a" }); LB_SHOUT = { text: "NAUGHTY BOY!!", until: g.time + 2.6 }; }
  if (idx === MESSIAH) ARG = { text: "HE'S THE MESSIAH!", k: "rabble", ring: "#8a5a2a", col: "#5a2a1a", until: g.time + 2.6 };
  if (idx === HES_NOT) ARG = { text: "HE'S NOT!!", k: "lebiro", ring: "#ff3b5c", col: "#c0102a", until: g.time + 2.4 };
  if (idx === NAUGHTY) ARG = { text: "NAUGHTY BOY!!", k: "lebiro", ring: "#ff3b5c", col: "#c0102a", until: g.time + 2.6 };
  if (idx >= PARIS_FASCIST0 && idx <= PARIS_FASCIST0 + 2) ARG = { text: "FASCISTES!!", k: "rabble", ring: "#8a5a2a", col: "#c01818", until: g.time + 2.2 };
  if (idx === LB_MANGE) LB_SHOUT = { text: "\u{1F621} MANGE TOUT!!", until: g.time + 2.4 };
  if (idx === SPIT_SHORT || idx === SPIT_HOCK || idx === SPIT_CROWD) CROWD_FX = { at: g.time, until: g.time + (idx === SPIT_CROWD ? 3.6 : idx === SPIT_HOCK ? 2.2 : 1.6), lvl: lvlOf(g) };
}
/** called by the UI when a voice-bus line ends: Mackerel speaks -> the patriots answer, pissed off, ramping up L1 -> L5 */
export function voiceEnded(g: Game, idx: number): void {
  if (idx === MESSIAH) { chainVoice(g, HES_NOT); return; } // punchy split comeback, each line after the Mk 1 3 s gap
  if (idx === HES_NOT) { chainVoice(g, NAUGHTY); return; }
  if ((idx === SPIT_HOCK || idx === SPIT_CROWD) && fascistNext) { fascistNext = false; chainVoice(g, PARIS_FASCIST0 + (fascistRR++ % 3)); return; } // the Lefties snap back at the spitting patriots
  if (!PARIS || !MK_VO.has(idx)) return;
  const L = lvlOf(g);
  if (idx === SPIT_INT && L < 5) return; // she already spat at him
  const cap = L <= 2 ? 2 : L <= 4 ? 3 : 4;
  if (respSaid >= cap || g.time - respLast < 7) return;
  respSaid += 1; respLast = g.time;
  /* LEFT vs RIGHT street argument (Gavin 12:25): every time Mackerel pontificates, one side answers and the other snaps back.
     L1-L2: a lone patriot "Ptff!"  |  L3-L4: alternates [patriots "Hock-ptff!" -> Lefties "FASCIST!"] / [rabble "He IS the Messiah!" -> Le Biro "He's NOT!" -> "Naughty boy!"]
     L5: alternates [full patriot spit chorus -> Lefties "FASCIST!"] / [Messiah -> He's NOT! -> Naughty boy!]. One line at a time on the Mk 1 bus. */
  if (L <= 2) { frVoice(g, SPIT_SHORT, true); return; }
  if (argRR++ % 2 === 1) { MESSIAH_H = null; frVoice(g, MESSIAH, true); return; }
  fascistNext = L >= 3; frVoice(g, L <= 4 ? SPIT_HOCK : SPIT_CROWD, true);
}
function popWord(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, size: number = 7): void {
  ctx.font = "bold " + size + "px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineJoin = "round"; ctx.strokeStyle = "#111118"; ctx.lineWidth = 3; ctx.strokeText(s, Math.round(x), Math.round(y));
  ctx.fillStyle = col; ctx.fillText(s, Math.round(x), Math.round(y));
}
function miniBubble(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, fg: string): void {
  if (s !== "ITCH!") return; /* crowd / BBQ / reaction extras get no rectangular bubble; main cast (Itch) keeps hers */
  s = cap3(s);
  ctx.font = "bold 7px monospace";
  const w = Math.ceil(ctx.measureText(s).width) + 8;
  if (x < -4 || x > W + 4) return;
  if (!bubbleSlot(false, false)) return;
  const bx = Math.round(x - w / 2), by = Math.round(y - 11);
  ctx.fillStyle = "#111118"; ctx.fillRect(bx - 1, by - 1, w + 2, 12);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(bx, by, w, 10);
  ctx.fillStyle = "#111118"; ctx.fillRect(Math.round(x) - 2, by + 10, 4, 3);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x) - 1, by + 10, 2, 2);
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(s, bx + w / 2, by + 5.5);
}
function spitDrops(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, ph: number): void {
  for (let i = 0; i < 5; i++) {
    const u = Math.min(1, ph * 1.6 - i * 0.08); if (u <= 0) continue;
    const x = x0 + (x1 - x0) * u + (i - 2) * 1.5, y = y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 6 + i;
    ctx.fillStyle = i % 2 ? "#bff4ff" : "#e8fbff"; ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
}
/** Le Biro's spit at the exact moment she cuts across Mackerel */
function lbSpitFx(ctx: CanvasRenderingContext2D, lx: number, ly: number, mx: number, my: number, now: number): void {
  RAMPAGE_NOW = now;
  if (!LB_SPIT || now < LB_SPIT.at - 0.5 || now > LB_SPIT.until) return;
  if (now < LB_SPIT.at) { popWord(ctx, "PAH!", lx, ly - 22, "#ff3b5c", 8); return; }
  const ph = (now - LB_SPIT.at) / 0.9;
  popWord(ctx, "HOCK-PTFF!", (lx + mx) / 2, Math.min(ly, my) - 26 - Math.min(1, ph) * 4, Math.floor(now * 8) % 2 ? "#7ad8ff" : "#ffffff", 8);
  spitDrops(ctx, lx, ly, mx, my, ph);
  if (ph > 0.6) popWord(ctx, "SPLAT!", mx, my - 6, "#bff4ff", 6);
}
const REACT_WORDS: Record<number, string[]> = { 1: ["PTFF!", "TSK!"], 2: ["PTFF!", "TSK!"], 3: ["NON!", "BAH!", "HOCK-PTFF!"], 4: ["NON!", "BAH!", "HOCK-PTFF!", "DEGAGE!"], 5: ["PFFFT!", "VIVE LA FRANCE!", "NON!", "DEGAGE!", "PFFFT!"] };
/** the crowd's pissed-off answer whenever Mackerel speaks (cx, cy = top of the crowd, n members, seed = per-crowd offset) */
function crowdReact(ctx: CanvasRenderingContext2D, cx: number, cy: number, n: number, now: number, seed: number): void {
  if (!CROWD_FX || now > CROWD_FX.until || now < CROWD_FX.at) return;
  const L = CROWD_FX.lvl, words = REACT_WORDS[L] || REACT_WORDS[1];
  const ph = now - CROWD_FX.at, step = Math.floor(now * 8);
  const k = L <= 2 ? 1 : L <= 4 ? Math.min(3, n) : Math.min(5, n);
  for (let i = 0; i < k; i++) {
    const delay = i * 0.28; if (ph < delay) continue;
    const off = (i - (k - 1) / 2) * (L >= 5 ? 16 : 13);
    const x = cx + off, y = cy - (i % 2) * 7;
    if (L >= 3) { // angry waving fists
      const up = (step + i) % 2 ? 0 : 4;
      ctx.fillStyle = "#111118"; ctx.fillRect(Math.round(x - 6), Math.round(y + 2 - up), 4, 4); ctx.fillRect(Math.round(x + 4), Math.round(y + 6 - (4 - up)), 4, 4);
      ctx.fillStyle = "#f2c8a0"; ctx.fillRect(Math.round(x - 5), Math.round(y + 3 - up), 2, 2); ctx.fillRect(Math.round(x + 5), Math.round(y + 7 - (4 - up)), 2, 2);
    }
    const w = words[(i + Math.floor(seed)) % words.length];
    if (L <= 2) miniBubble(ctx, w, x, y - 4, "#5a2a8a");
    else miniBubble(ctx, w, x, y - 6 - (i % 2) * 4, w.startsWith("VIVE") ? "#1a3aa8" : "#c01818");
    if (w.indexOf("PT") >= 0 || w.indexOf("PFF") >= 0) spitDrops(ctx, x, y + 8, x + (i % 2 ? -14 : 14), y + 14, Math.min(1, (ph - delay) / 0.6));
  }
}
/* -------- scenery: cutout patriot crowd (Monty Python rabble style) on the front-garden strip, growing L1 -> L5 -------- */
const CROWD_N = [0, 2, 2, 3, 3, 4]; // flow retune 14 Dec: was [0, 2, 3, 5, 7, 9] (63 identical rabble figures on L10)
export const VAN_CLEAR = 150; /* r3: rabble spots within this many world-y of the van are dropped; other spots keep the full crowd */
const RAMP_WORDS = ["NON!", "GREVE!", "ZUT!", "BAH!", "ALLEZ!", "OI!", "PFFT!", "SACRE BLEU!", "AUX BARRICADES!"];
const WORD_EVERY = [0, 4.6, 3.6, 2.6, 2.0, 1.4];
/* chant words are clamped fully inside the screen so "SACRE BLEU!" can never be clipped mid-word at the edge */
function chantWord(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, size: number): void {
  ctx.font = "bold " + size + "px monospace";
  const hw = Math.ceil(ctx.measureText(s).width / 2) + 3;
  popWord(ctx, s, Math.max(hw, Math.min(W - hw, x)), y, col, size);
}
function crowdSpots(g: Game): number[] { const out: number[] = []; for (let y = 250; y < g.length - 80; y += 330) out.push(y); return out; }
function drawPatriotCrowd(ctx: CanvasRenderingContext2D, cam: number, x: number, y: number, t: number, now: number, L: number): void {
  const fr = frSprites();
  const surge = L >= 3 ? [0, 3, 6, 9, 6, 3, 0, -2][Math.floor(t * 4 + y) % 8] * (L >= 4 ? 1.4 : 1) : 0; // L3+: the rabble surges toward the kerb
  const p = proj(x + surge, y, 0, cam);
  const bx = Math.round(p[0]), by = Math.round(p[1]);
  const n = CROWD_N[L] || 2;
  ellipse(ctx, bx, by - 1, 6 + n * 4, 4, "rgba(0,0,0,0.28)");
  drawPythonRabbleN(ctx, fr.rabbler, bx, by, t + y * 0.13, n, L);
  // overlay rowdy words, ramping up in frequency L1 -> L5
  const per = WORD_EVERY[L] || 4, k = Math.floor((t + y * 0.01) / per), ph = ((t + y * 0.01) / per) % 1;
  if (ph < (L >= 4 ? 0.7 : 0.45)) chantWord(ctx, RAMP_WORDS[(k + Math.floor(y)) % (L >= 3 ? RAMP_WORDS.length : 5)], bx + ((k % 3) - 1) * 10, by - 50 - ph * 6, L >= 4 ? "#ffd23f" : "#ffffff", L >= 4 ? 8 : 7);
  if (L >= 4 && ((ph + 0.5) % 1) < 0.5) chantWord(ctx, RAMP_WORDS[(k + 3) % RAMP_WORDS.length], bx - ((k % 3) - 1) * 12, by - 62, "#ff8a3a", 7);
  crowdReact(ctx, bx, by - 34, n, now, y);
  argBubble(ctx, bx, by - 70, now);
}
function argBubble(ctx: CanvasRenderingContext2D, x: number, y: number, now: number): void {
  /* rabble extras get no rectangular bubble any more (main cast only) */
  void ctx; void x; void y; void now;
}
function drawPythonRabbleN(ctx: CanvasRenderingContext2D, s: HTMLCanvasElement, bx: number, by: number, t: number, N: number, L: number): void {
  const step = Math.floor(t * 8);
  const boards: Board[] = [];
  for (let i = 0; i < N; i++) {
    const ph = (step + i * 3) % 8;
    const hop = PY_HOP[ph] * (L >= 4 ? 1.3 : L >= 3 ? 1.1 : 0.8);
    const tilt = (((step + i) % 3) - 1) * 0.26;
    const off = (i - (N - 1) / 2) * 8 + ((step + i) % 2 ? 1 : -1);
    const fx = Math.round(bx + off), fy = Math.round(by - hop + (i % 2 ? 3 : 0));
    let boardAt: Board | null = null;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(tilt);
    drawSpriteAt(ctx, s, 0, 0, (step + i) % 4 < 2);
    const hh = s.height, open = (step + i * 2) % 2 === 0;
    ctx.fillStyle = "#2a0a06"; ctx.fillRect(-2, Math.round(-hh * 0.70), 4, open ? 3 : 1);
    const pump = ((step + i * 2) % 3) * 3;
    if (i % 3 === 0) {
      ctx.fillStyle = "#7a4a22"; ctx.fillRect(4, -hh - 6 - pump, 1, 16);
      const bp = tiltPt(fx, fy, tilt, 4, -hh - 11 - pump); // board drawn upright + un-scaled after the tilt is undone, like Mk 1
      boardAt = { x: bp[0], y: bp[1], text: ["NON!", "GREVE!", "DEGAGE!", "MACRO-NON!"][(i / 3) % 4 | 0], fill: i % 2 ? "#ffd23f" : "#ffffff", ink: i % 2 ? "#111118" : "#c01818" };
    } else if (i % 3 === 1 && L >= 2) { // tricolore flag
      ctx.fillStyle = "#7a4a22"; ctx.fillRect(-5, -hh - 8 - pump, 1, 18);
      const wv = step % 2;
      ctx.fillStyle = "#1a3aa8"; ctx.fillRect(-4, -hh - 8 - pump + wv, 4, 7); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, -hh - 8 - pump, 4, 7); ctx.fillStyle = "#e8202a"; ctx.fillRect(4, -hh - 8 - pump + wv, 4, 7);
    } else { // baguette brandished
      ctx.save(); ctx.translate(-4, -hh * 0.55); ctx.rotate(-1.2 + (pump / 3) * 0.6);
      ctx.fillStyle = "#5a3210"; ctx.fillRect(0, -1, 15, 4); ctx.fillStyle = "#d89a48"; ctx.fillRect(1, 0, 13, 2); ctx.restore();
    }
    ctx.restore();
    if (boardAt) boards.push(boardAt);
  }
  flushBoards(ctx, boards);
}
/* -------- L4/L5: cartoon lobbed petrol bottle (WHOOSH!) sparking a kerbside bin fire -------- */
function drawPetrol(ctx: CanvasRenderingContext2D, g: Game, cam: number, y: number, t: number): void {
  const trig = PETROL.get(y);
  const tt = trig === undefined ? -1 : g.time - trig;
  const binX = -10, fromX = -50;
  const q = proj(binX, y, 0, cam);
  drawFireBin(ctx, Math.round(q[0]), Math.round(q[1]), t + y * 0.37, tt >= 0.9 ? 2 : 0, 0);
  if (tt < 0) return;
  if (tt < 0.9) {
    const u = tt / 0.9;
    const p = proj(fromX + (binX - fromX) * u, y + 10 - 10 * u, 6 + 52 * 4 * u * (1 - u), cam);
    const x = Math.round(p[0]), yy = Math.round(p[1]);
    for (let i = 1; i < 6; i++) { const uu = Math.max(0, u - i * 0.05); const pp = proj(fromX + (binX - fromX) * uu, y + 10 - 10 * uu, 6 + 52 * 4 * uu * (1 - uu), cam); ctx.fillStyle = i % 2 ? "#ffd23f" : "#ff6a1a"; ctx.fillRect(Math.round(pp[0]), Math.round(pp[1]), 2, 2); }
    ctx.save(); ctx.translate(x, yy); ctx.rotate(tt * 14);
    ctx.fillStyle = "#111118"; ctx.fillRect(-3, -6, 6, 11); ctx.fillStyle = "#3aa84a"; ctx.fillRect(-2, -4, 4, 8); ctx.fillStyle = "#8ae08a"; ctx.fillRect(-2, -4, 1, 6);
    ctx.fillStyle = "#e8e0c8"; ctx.fillRect(-1, -8, 2, 3);
    ctx.fillStyle = Math.floor(tt * 20) % 2 ? "#ffd23f" : "#ff4a12"; ctx.fillRect(-2, -12, 4, 4);
    ctx.restore();
    popWord(ctx, "WHOOSH!", x, yy - 16, "#ffffff", 9);
  } else if (tt < 1.8) {
    const k = (tt - 0.9) / 0.9;
    for (let i = 0; i < 8; i++) { const a = i * 0.785; circ(ctx, q[0] + Math.cos(a) * (6 + k * 18), q[1] - 14 + Math.sin(a) * (4 + k * 10), 4 * (1 - k) + 1, i % 2 ? "rgba(255,210,63," + (1 - k).toFixed(2) + ")" : "rgba(255,90,26," + (1 - k).toFixed(2) + ")"); }
    popWord(ctx, "FOOMPF!", q[0], q[1] - 44 - k * 8, "#ffd23f", 10);
  }
}
/* -------- L5 signature gag: burning French hatchback, Yellow Vests roasting sausages on the bonnet like a Sunday BBQ -------- */
function yellowVest(ctx: CanvasRenderingContext2D, x: number, y: number, now: number, i: number, face: number): void {
  const bob = Math.floor(now * 4 + i) % 2;
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(x, y, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#24305a"; ctx.fillRect(x - 4, y - 9, 3, 9); ctx.fillRect(x + 1, y - 9, 3, 9); // jeans
  ctx.fillStyle = "#111118"; ctx.fillRect(x - 5, y - 1, 4, 2); ctx.fillRect(x + 1, y - 1, 4, 2);
  ctx.fillStyle = "#111118"; ctx.fillRect(x - 6, y - 21 - bob, 12, 13);
  ctx.fillStyle = "#e8ff2a"; ctx.fillRect(x - 5, y - 20 - bob, 10, 11); // hi-vis gilet jaune
  ctx.fillStyle = "#d0d8e0"; ctx.fillRect(x - 5, y - 16 - bob, 10, 1); ctx.fillRect(x - 5, y - 12 - bob, 10, 1); // reflective stripes
  ctx.fillStyle = "#f2c8a0"; ctx.fillRect(x - 4, y - 28 - bob, 8, 7); // head
  ctx.fillStyle = "#111118"; ctx.fillRect(x - 2 + face, y - 26 - bob, 1, 1); ctx.fillRect(x + 1 + face, y - 26 - bob, 1, 1);
  ctx.fillStyle = "#6a3a1a"; ctx.fillRect(x - 2 + face, y - 23 - bob, 4, 1); // moustache
  ctx.fillStyle = "#1a1a2a"; ctx.fillRect(x - 5, y - 30 - bob, 10, 3); ctx.fillRect(x - 3, y - 31 - bob, 6, 1); ctx.fillRect(x, y - 33 - bob, 1, 2); // beret + stalk
}
function fork(ctx: CanvasRenderingContext2D, hx: number, hy: number, tx: number, ty: number, now: number, i: number): void {
  ctx.lineCap = "round"; ctx.strokeStyle = "#111118"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = "#c8ccd4"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.lineCap = "butt";
  const sz = Math.floor(now * 6 + i) % 2;
  ctx.fillStyle = "#111118"; ctx.fillRect(Math.round(tx) - 4, Math.round(ty) - 2, 9, 5);
  ctx.fillStyle = sz ? "#c0502a" : "#a8452a"; ctx.fillRect(Math.round(tx) - 3, Math.round(ty) - 1, 7, 3); // saucisse
  ctx.fillStyle = "#e88a5a"; ctx.fillRect(Math.round(tx) - 2, Math.round(ty) - 1, 4, 1);
  if (sz) { ctx.fillStyle = "#ffd23f"; ctx.fillRect(Math.round(tx) + 1, Math.round(ty) + 3, 1, 2); } // sizzle drip
}
function drawBbqCar(ctx: CanvasRenderingContext2D, cam: number, y: number, now: number, t: number): void {
  const p = proj(-58, y, 0, cam);
  const cx = Math.round(p[0]), cy = Math.round(p[1]);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1.3, 1.3); ctx.translate(-cx, -cy); // signature gag: drawn 30% bigger so it reads on a phone
  drawBbqCarBody(ctx, cx, cy, now, t);
  ctx.restore();
}
function drawBbqCarBody(ctx: CanvasRenderingContext2D, cx: number, cy: number, now: number, t: number): void {
  const angry = !!CROWD_FX && now >= CROWD_FX.at && now <= CROWD_FX.until;
  // warm glow
  ctx.fillStyle = "rgba(255,130,30," + (0.18 + 0.08 * Math.sin(t * 9)).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(cx + 10, cy - 10, 44, 18, 0, 0, Math.PI * 2); ctx.fill();
  // Yellow Vest behind the bonnet (drawn before the car)
  yellowVest(ctx, cx + 14, cy - 9, now, 1, 0);
  const fA = angry ? -0.8 + Math.sin(now * 14) * 0.6 : 0;
  fork(ctx, cx + 18, cy - 24, cx + 14 + Math.sin(fA) * 10, cy - 38 + (angry ? -6 : Math.sin(now * 3) * 1.5), now, 1);
  // car body: scorched French hatchback, bonnet to the right
  ellipse(ctx, cx, cy - 1, 30, 5, "rgba(0,0,0,0.4)");
  ctx.fillStyle = "#111118"; ctx.fillRect(cx - 27, cy - 17, 54, 13);
  ctx.fillStyle = "#4a6aa8"; ctx.fillRect(cx - 26, cy - 16, 52, 11);
  ctx.fillStyle = "#2a3a5a"; ctx.fillRect(cx - 26, cy - 8, 52, 3);
  ctx.fillStyle = "#111118"; ctx.beginPath(); ctx.moveTo(cx - 25, cy - 16); ctx.lineTo(cx - 21, cy - 31); ctx.lineTo(cx + 3, cy - 31); ctx.lineTo(cx + 10, cy - 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#4a6aa8"; ctx.beginPath(); ctx.moveTo(cx - 23, cy - 16); ctx.lineTo(cx - 20, cy - 29); ctx.lineTo(cx + 2, cy - 29); ctx.lineTo(cx + 8, cy - 16); ctx.closePath(); ctx.fill();
  const gl = Math.floor(t * 10) % 2;
  ctx.fillStyle = gl ? "#ff8a2a" : "#ff6a1a"; ctx.fillRect(cx - 18, cy - 27, 8, 9); ctx.fillRect(cx - 8, cy - 27, 9, 9); // blown-out glowing windows
  ctx.fillStyle = "#2a1a14"; ctx.fillRect(cx - 18, cy - 21, 8, 3); ctx.fillRect(cx - 8, cy - 21, 9, 3);
  ctx.fillStyle = "#1a1a20"; ctx.fillRect(cx - 14, cy - 14, 6, 4); ctx.fillRect(cx + 4, cy - 12, 9, 5); ctx.fillRect(cx - 24, cy - 10, 5, 3); // scorch marks
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(cx + 23, cy - 14, 3, 3); // headlight
  ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 5, cy - 9, 10, 4); ctx.fillStyle = "#111118"; ctx.font = "bold 4px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("F-75", cx, cy - 7);
  for (const wx of [cx - 16, cx + 15]) { circ(ctx, wx, cy - 4, 5, "#111118"); circ(ctx, wx, cy - 4, 2, "#8a8a92"); }
  // flames roaring off the bonnet
  for (let k = 0; k < 7; k++) {
    const fx = cx + 4 + k * 3.2;
    const hgt = 12 + 10 * Math.abs(Math.sin(t * 11 + k * 1.7)) + (k === 3 ? 6 : 0);
    ctx.fillStyle = "#ff4a12"; ctx.beginPath(); ctx.moveTo(fx - 3, cy - 16); ctx.lineTo(fx + Math.sin(t * 7 + k) * 2.5, cy - 16 - hgt); ctx.lineTo(fx + 3.5, cy - 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffb52a"; ctx.beginPath(); ctx.moveTo(fx - 1.5, cy - 16); ctx.lineTo(fx + Math.sin(t * 7 + k) * 1.5, cy - 16 - hgt * 0.6); ctx.lineTo(fx + 2, cy - 16); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#fff2a0"; ctx.fillRect(cx + 10, cy - 19, 8, 3);
  for (let i = 0; i < 8; i++) { const ph = (t * 0.6 + i / 8) % 1; circ(ctx, cx + 12 + Math.sin(t * 1.3 + i * 2.1) * 4 + ph * 12, cy - 40 - ph * 60, 3 + ph * 9, "rgba(48,46,52," + ((1 - ph) * 0.6).toFixed(3) + ")"); }
  for (let i = 0; i < 6; i++) { const ph = (t * 1.1 + i / 6) % 1; ctx.fillStyle = ph < 0.5 ? "#ffd23f" : "#ff6a1a"; ctx.fillRect(Math.round(cx + 14 + Math.sin(i * 2.3 + t * 2) * 12 * ph), Math.round(cy - 30 - ph * 34), 2, 2); }
  // Yellow Vest on the right, fork over the bonnet
  yellowVest(ctx, cx + 38, cy + 3, now, 2, -1);
  fork(ctx, cx + 33, cy - 12, cx + 20 + (angry ? Math.sin(now * 14) * 8 : 0), cy - 30 + (angry ? -8 : Math.sin(now * 3 + 1) * 1.5), now, 2);
  // Yellow Vest on the left: baguette + tricolore
  yellowVest(ctx, cx - 36, cy + 3, now, 3, 1);
  ctx.fillStyle = "#5a3210"; ctx.fillRect(cx - 32, cy - 16, 13, 4); ctx.fillStyle = "#d89a48"; ctx.fillRect(cx - 31, cy - 15, 11, 2);
  const wv = Math.floor(now * 6) % 2, fy = angry ? Math.floor(now * 10) % 2 * 3 : 0;
  ctx.fillStyle = "#7a4a22"; ctx.fillRect(cx - 42, cy - 42 - fy, 1, 24);
  ctx.fillStyle = "#1a3aa8"; ctx.fillRect(cx - 41, cy - 42 - fy + wv, 5, 8); ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 36, cy - 42 - fy, 5, 8); ctx.fillStyle = "#e8202a"; ctx.fillRect(cx - 31, cy - 42 - fy + wv, 5, 8);
  // comic speech bubbles (or the pissed-off answer when Mackerel speaks)
  if (angry) { crowdReact(ctx, cx, cy - 40, 3, now, 1); return; }
  const k = Math.floor(now / 2.2) % 3;
  if (k === 0) miniBubble(ctx, "SAUCISSE?!", cx + 40, cy - 34, "#c01818");
  else if (k === 1) miniBubble(ctx, "BBQ!", cx - 36, cy - 46, "#1a3aa8");
  else miniBubble(ctx, "MIAM! BIEN CUIT!", cx + 14, cy - 50, "#c01818");
}
export function drawRampageScenery(ctx: CanvasRenderingContext2D, g: Game, cam: number, vis: (y: number) => boolean, add: (x: number, y: number, f: () => void) => void, t: number): void {
  const L = lvlOf(g);
  RAMPAGE_NOW = g.time;
  const bbq = g.stage.bbqY || [], petrol = g.stage.petrolY || [];
  for (const y of crowdSpots(g)) {
    if (!vis(y)) continue;
    if (Math.abs(y - (VAN_Y[L] || -9999)) < VAN_CLEAR) continue; /* r3: no rabble copy parked on the green van forecourt */
    if (bbq.some((b: number) => Math.abs(b - y) < 120) || petrol.some((b: number) => Math.abs(b - y) < 80)) continue;
    const x = (Math.floor(y / 330) % 2 ? -30 : -36);
    add(x, y, () => drawPatriotCrowd(ctx, cam, x, y, t, g.time, L));
  }
  for (const y of petrol) {
    if (!PETROL.has(y) && y - g.py < 300 && y - g.py > -40) PETROL.set(y, g.time);
    if (vis(y)) { add(-10, y, () => drawPetrol(ctx, g, cam, y, t)); add(-52, y + 10, () => drawPatriotCrowd(ctx, cam, -52, y + 10, t, g.time, L)); }
  }
  for (const y of bbq) if (vis(y)) add(-58, y, () => drawBbqCar(ctx, cam, y, g.time, t));
  drawRound2Scenery(ctx, g, cam, vis, add, t);
  drawBoCameo(ctx, g, cam, vis, add, t);
}

/* BO BY-THEN GUEST STAR (Gavin 13 Dec): a bold caricature (aviators, bewildered grin, melting ice-cream cone, baguette) shuffling along the left pavement on L1-L5.
   Pure scenery: never on the road lane, no hit-box, so he can never be unfair. His 6 voice lines (frVoice 22-27, Mk 1 ~3 s queue untouched) fire from BO_SCHEDULE as Perp
   draws level with him; the bubble caption is the line he actually says, shown the moment the clip starts. Between cues he mutters silent gags (text only, no extra audio). */
export const BO_CAPTIONS: string[] = ["HAIRY LEGS!", "KIDS IN POOL!", "RUB MY LEG!", "HAIR COMES BACK!", "KIDS ON LAP!", "ROACHES!"];
export const BO_GAGS: string[] = ["WHERE'S DELAWARE?!", "ICE CREAM?!", "BONJOUR, JACK!", "COME ON, MAN!", "NICE BAGUETTE!"];
/** extra silent kerb-side appearances (fraction of level length), so Bo is visible on L2-L5 (L5 riot twice) even between voiced cues */
export const BO_EXTRA: Record<number, number[]> = { 1: [], 2: [0.15, 0.85], 3: [0.12, 0.8], 4: [0.15, 0.85], 5: [] };
export let BO_SAY: { text: string; line: number; until: number; key?: string } | null = null;
/** if the Mk 1 voice queue delays his clip so Perp has already passed (or is far from) his planned kerb spot, Bo steps out right in front of Perp when the clip actually starts */
const BO_PLACE: Map<string, number> = new Map<string, number>();
/** Gavin-approved Bo By-then progression (13 Dec): L1 suit + baguette, L2 jacket-off + baguette, L3-L5 dressing-gown frames a/b/c. Transparent PNGs, feet at the bottom edge. */
export const BO_SPRITES: string[] = ["bo2_l1", "bo2_p1", "bo2_p2", "bo2_p3"]; // Round 2 (Gavin 13 Dec 21:11): full-hair Bo, L1 suit, L2-L5 gown + 3 falling-pants frames, all facing RIGHT (= travel direction)
/** world units per sprite pixel (old Bo was 110x200 px drawn 34x62); new frames are ~257 px tall -> ~65 units tall */
export const BO_UNIT = 0.253;
const BOIMGS: Map<string, HTMLImageElement> = new Map<string, HTMLImageElement>();
export function boFrame(L: number, i: number, t: number = 0): string {
  if (L <= 1) return BO_SPRITES[0];
  const seq = [1, 2, 3, 3, 3]; // pants: at the ankles -> stepping out -> left trailing behind (held), then the gag resets
  return BO_SPRITES[seq[Math.floor(t * 0.62 + i * 1.3) % seq.length]];
}
/** where Bo's own feet sit inside each frame (fraction of image width); frame 3 trails the pants out behind him */
const BO_ANCHOR: Record<string, number> = { bo2_p3: 0.79 };
export function boImg(name?: string): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  const key = name || BO_SPRITES[0];
  let im = BOIMGS.get(key);
  if (!im) { im = new Image(); im.src = "/assets/img/" + key + ".png"; BOIMGS.set(key, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/* ===== OLD BO BY-THEN CARICATURE CAST (Gavin-approved 13 Dec 2026): 8 transparent PNGs drive the Paris street cast, bosses and Perp Boy's BMX.
   Same loading style as Bo's frames (/assets/img/*.png, smoothed, feet on the bottom edge). Heights are world px, matched to Bo (~65 px). Pixel sprites remain only as a pre-load fallback. ===== */
/* FLOW RETUNE 14 Dec: ordinary street cast ~0.78x (was 62-64, as tall as Perp, so the street read as a wall of giants); bosses a little bigger than the street, Perp (Mk 1 rider, ~53 px with head) stays the biggest thing on the road. Hitboxes unchanged. */
export const CAST_H: Record<string, number> = { gendarme: 50, protestor: 50, baker: 48, waiter: 50, karen: 46, mackerel: 56, lebiro: 56, perp: 62, mime: 48, blader: 48, jogger: 48, tinfoil: 50, blocsign: 50, blocmega: 50, rabbler: 34, dog: 22 };
const CAST_OF: Record<string, string> = { cop: "gendarme", plasterer: "protestor", pubmate: "waiter", trolley: "baker", man0: "mackerel", man1: "lebiro", man2: "waiter", man3: "karen", goth: "mime", skater: "blader", tracksuit: "jogger", tinfoil: "tinfoil", antifaSign: "blocsign", antifaMega: "blocmega" };
const CAST_IMG: Map<string, HTMLImageElement> = new Map<string, HTMLImageElement>();
const CAST_CV: Map<string, HTMLCanvasElement> = new Map<string, HTMLCanvasElement>();
export function castImg(c: string): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  let im = CAST_IMG.get(c);
  if (!im) { im = new Image(); im.src = "/assets/img/cast_" + c + ".png"; CAST_IMG.set(c, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
export function preloadCast(): void { for (const c of Object.keys(CAST_H)) castImg(c); castImg("perp_bike"); castImg("perp_upper"); castImg("perp_upper_noarm"); }
/** pre-scaled (2x supersampled) canvas so the downscale to ~65 px stays crisp with zero halo */
function castCanvas(c: string): { cv: HTMLCanvasElement; w: number; h: number } | null {
  const im = castImg(c);
  if (!im) return null;
  const h = CAST_H[c], w = Math.round(im.naturalWidth * h / im.naturalHeight);
  let cv = CAST_CV.get(c);
  if (!cv) {
    cv = document.createElement("canvas"); cv.width = w * 2; cv.height = h * 2;
    const x = cv.getContext("2d");
    if (x) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w * 2, h * 2); }
    CAST_CV.set(c, cv);
  }
  return { cv, w, h };
}
/** sprite key (hazard kind / man0-3) -> loaded caricature height in world px, or fb when it is not (yet) a caricature */
export function castTop(kind: string, fb: number): number {
  const c = CAST_OF[kind];
  return c && castImg(c) ? CAST_H[c] : fb;
}
/** draws the caricature for a street kind (feet at by, flipped like the pixel sprite); false = no caricature, caller draws the pixel fallback */
const CAST_LEFT: ReadonlySet<string> = new Set<string>(["gendarme", "protestor", "baker", "waiter", "mime", "blader", "jogger", "blocsign", "blocmega", "rabbler", "dog"]);
export function drawCast(ctx: CanvasRenderingContext2D, kind: string, bx: number, by: number, flip: boolean): boolean {
  const c = CAST_OF[kind];
  const k = c ? castCanvas(c) : null;
  if (!k) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(Math.round(bx), Math.round(by));
  if (CAST_LEFT.has(c) ? !flip : flip) ctx.scale(-1, 1);
  ctx.drawImage(k.cv, -k.w / 2, -k.h, k.w, k.h);
  ctx.restore();
  return true;
}
/** Perp Boy on his BMX: caricature PNG (faces right, wheels on the ground line) in the same lean / crash-spin frame as the pixel rider */
const PERP_PITCH = -0.62;
/* BIKE MOTION RIG (Gavin t996u "the bike is sat at a constant angle"): layered puppet, see bike_rig.ts. Falls back to the old single-PNG draw until the layers load. */
let BIKE_RIG_ON = true;
let LAST_POSE: RigPose | null = null;
let LAST_TS = 0;
if (typeof window !== "undefined") {
  const w = window as unknown as Record<string, unknown>;
  w.__pbBike = (on: boolean): void => { BIKE_RIG_ON = on; resetBikeRig(); };
  w.__bikeRig = rigFromGame; w.__bikeNew = newRigState; w.__rigPose = (): (RigPose & { ts: number }) | null => (LAST_POSE ? { ...LAST_POSE, ts: LAST_TS } : null);
  w.__bikeLab = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number, pose: RigPose, shear?: { a: number; b: number }): boolean => {
    const b = castImg("perp_bike"), u = castImg("perp_upper"); if (!b || !u) return false;
    ctx.save(); ctx.translate(x, y); drawBikeRig(ctx, b, u, h, pose, shear, castImg("perp_upper_noarm")); ctx.restore(); return true;
  };
  w.__bikeOld = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number): boolean => {
    const im = castImg("perp"); if (!im) return false; const wd = im.naturalWidth * h / im.naturalHeight;
    ctx.save(); ctx.translate(x, y); ctx.translate(0, -h * 0.28); ctx.rotate(PERP_PITCH); ctx.drawImage(im, -wd / 2, -h * 0.72, wd, h); ctx.restore(); return true;
  };
}
/* FLOW RETUNE 14 Dec 2026 (Gavin: "Mk 2 Perp looks flat like a sheet of paper ... prefer the other Perp"): L6-L10 ride the SAME Perp as Mk 1 Levels 1-5.
   Straight port of the Mk 1 drawRider (frog head sprite, layered denim legs with outline, orange bag, red frame, shaded wheels, throw arm), driven by the same
   bike rig, so he has the same depth, lean, bob, stand / tuck, turn-around and throw frames. Drawing only: hitboxes and physics are untouched. The old
   caricature-PNG rider stays in the file behind MK1_RIDER_ON for a quick switch (window.__pbMk1Rider(false)). */
let MK1_RIDER_ON = true;
function knee2(h: Pt, f: Pt, l1: number, l2: number): Pt {
  const dx = f[0] - h[0], dy = f[1] - h[1]; const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.2); const an = Math.atan2(dy, dx);
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))); const k = an - Math.acos(c);
  return [h[0] + Math.cos(k) * l1, h[1] + Math.sin(k) * l1];
}
function drawRiderMk1(ctx: CanvasRenderingContext2D, sx: number, sy: number, g: Game, head: HTMLCanvasElement): void {
  const R: RigPose | null = rigFromGame(g);
  if (R) { LAST_POSE = R; LAST_TS = performance.now(); }
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  if (g.crashT > 0) ctx.rotate(-1.3 * Math.min(1, (0.9 - g.crashT) * 4));
  else ctx.rotate(R ? R.roll * 1.2 : g.lean * 0.12);
  if (R && Math.abs(R.flipS - 1) > 1e-3) ctx.scale(Math.abs(R.flipS) < 0.05 ? (R.flipS < 0 ? -0.05 : 0.05) : R.flipS, 1); // turn-around when the travel direction crosses vertical
  if (R) { ctx.translate(-10, -3); ctx.rotate(-R.pitch * 1.6); ctx.translate(10, 3); } // nose lifts / dips on speed changes: the old bike sat at one fixed angle
  const a = R ? R.theta : g.pedal * 0.32;
  const fc = R && R.facing < 0 ? -1 : 1;
  const tw = R && R.throwP > 0 ? throwTwist(R.throwP) : 0;
  const ux = R ? 2 * R.standT + 1.5 * R.tuckT - 2.5 * tw * fc : 0;
  const uy = R ? -4 * R.standT + 1.2 * R.tuckT + (1 - Math.cos(2 * a)) * 0.8 * (1 - R.standT) : 0;
  // bike frame lies along the on-screen travel heading: shear about the wheel-centre midpoint C (wheelbase vector (20,-8) -> 21.5 long at the heading)
  const CX = 0, CY = -11, WB = 21.5;
  const sa = R ? Math.max(0.15, WB * Math.cos(R.headMk) / 20) : 1, sd = R ? (8 - WB * Math.sin(R.headMk)) / 20 : 0;
  const inBike = (fn: () => void): void => { ctx.save(); ctx.translate(CX, CY); ctx.transform(sa, sd, 0, 1, 0, 0); ctx.translate(-CX, -CY); fn(); ctx.restore(); };
  const hip0: Pt = [-4, -22];
  const hipX = CX + sa * (hip0[0] - CX), hipY = hip0[1] + sd * (hip0[0] - CX);  // where the sheared hip lands
  const inBody = (fn: () => void): void => { ctx.save(); ctx.translate(hipX - hip0[0], hipY - hip0[1]); fn(); ctx.restore(); };
  const wheel = (cx: number, cy: number): void => {
    blob(ctx, cx, cy, 7, "#101010");
    blob(ctx, cx, cy, 5, "#a8d860");
    ctx.strokeStyle = "#6a7a50"; ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k < 3; k++) { const ang = g.pedal * 0.32 + (k * Math.PI) / 3; /* v4: wheels roll with distance, cranks+legs use crank phase a */ ctx.moveTo(cx - Math.cos(ang) * 5, cy - Math.sin(ang) * 5); ctx.lineTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5); }
    ctx.stroke();
    blob(ctx, cx, cy, 1.5, "#606060");
  };
  const bb: Pt = [-1, -10];
  const p1: Pt = [bb[0] + Math.cos(a) * 4, bb[1] + Math.sin(a) * 4];
  const p2: Pt = [bb[0] - Math.cos(a) * 4, bb[1] - Math.sin(a) * 4];
  const hip: Pt = [-4 + ux, -22 + uy];
  inBike(() => {
    if (R) { const k2 = knee2(hip, p2, 8.5, 8.5); line(ctx, hip, k2, "#060b18", 5); line(ctx, k2, p2, "#060b18", 5); line(ctx, hip, k2, "#1b2c58", 3); line(ctx, k2, p2, "#1b2c58", 3); } /* v6: denim legs with a dark outline so they read against the bike */ else line(ctx, hip, p2, "#2a6a22", 3);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(p2[0]) - 2, Math.round(p2[1]) - 1, 4, 2);
    wheel(-10, -7);
    wheel(10, -15);
    if (R) { const M = ctx.getTransform(); noteWheels(M.transformPoint(new DOMPoint(-10, -7)), M.transformPoint(new DOMPoint(10, -15))); }
    ctx.lineCap = "round";
    line(ctx, [-10, -7], bb, "#e02818", 2);
    line(ctx, bb, [-5, -20], "#e02818", 2);
    line(ctx, [-5, -20], [6, -21], "#e02818", 2);
    line(ctx, bb, [6, -21], "#e02818", 2);
    line(ctx, [6, -21], [10, -15], "#b01810", 2);
    line(ctx, [-10, -7], [-5, -20], "#b01810", 1);
    line(ctx, [4, -24], [9, -25], "#111111", 2);
    ctx.fillStyle = "#111111"; ctx.fillRect(-8, -23, 6, 2);
    ctx.lineCap = "butt";
  });
  const twist = (): void => { ctx.translate(ux, uy); if (R) { ctx.translate(-3, -21); ctx.rotate(0.12 * R.tuckT - 0.3 * tw * fc); ctx.translate(3, 21); } };
  inBody(() => {
    ctx.save(); twist();
    // v3: the bag rides on his BACK (behind the torso, away from the bars) so the rider reads as facing the way the bike travels; rig off keeps the old front-side bag
    if (R) { ctx.fillStyle = "#f08820"; ctx.fillRect(-15, -34, 9, 11); ctx.fillStyle = "#c86010"; ctx.fillRect(-15, -34, 9, 3); ctx.fillStyle = "#ffffff"; ctx.fillRect(-13, -37, 5, 3); }
    poly(ctx, [[-9, -21], [2, -21], [5, -34], [-6, -36]], "#2a3ec8");
    poly(ctx, [[0, -21], [2, -21], [5, -34], [3, -35]], "#1a2690");
    if (!R) { ctx.fillStyle = "#f08820"; ctx.fillRect(2, -34, 9, 11); ctx.fillStyle = "#c86010"; ctx.fillRect(2, -34, 9, 3); ctx.fillStyle = "#ffffff"; ctx.fillRect(4, -37, 5, 3); }
    ctx.restore();
  });
  inBike(() => {
    if (R) { const k1 = knee2(hip, p1, 8.5, 8.5); line(ctx, hip, k1, "#060b18", 5); line(ctx, k1, p1, "#060b18", 5); line(ctx, hip, k1, "#2c4a8c", 3); line(ctx, k1, p1, "#2c4a8c", 3); } else line(ctx, hip, p1, "#3a8a2c", 3);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(p1[0]) - 2, Math.round(p1[1]) - 1, 4, 2);
  });
  inBody(() => {
    ctx.save(); twist();
    if (R && R.throwP > 0) { // v4 anatomical throw from the shoulder: wind back ~50 deg, whip forward ~110 deg, return; drawn under the head
      const sh: Pt = [3, -32], rest: Pt = [4, 7], d0 = Math.hypot(rest[0], rest[1]);
      let an = Math.atan2(rest[1], rest[0]) + throwAngle(R.throwP); an = Math.max(-0.1, Math.min(2.2, an));
      const dd = Math.min(12.5, d0 * (1 + 0.75 * (throwReach(R.throwP) - 1) / 0.3));
      const hd: Pt = [sh[0] + Math.cos(an) * dd, sh[1] + Math.sin(an) * dd], el = elbow2(sh, hd, 8, 8);
      // v6: one continuous OUTLINED sleeve from a shoulder cap to the wrist, then a round hand, so the arm can never read as detached
      line(ctx, sh, el, "#0a1038", 8); line(ctx, el, hd, "#0a1038", 7); blob(ctx, sh[0], sh[1], 5, "#0a1038"); blob(ctx, hd[0], hd[1], 4.4, "#0a1038");
      line(ctx, sh, el, "#3a56e8", 5.5); line(ctx, el, hd, "#3a56e8", 4.5); blob(ctx, sh[0], sh[1], 4, "#3a56e8"); blob(ctx, hd[0], hd[1], 3.2, "#58a038");
      if (R.throwP < 0.25) { ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(hd[0]) - 4, Math.round(hd[1]) - 3, 8, 5); ctx.fillStyle = "#909090"; ctx.fillRect(Math.round(hd[0]) - 4, Math.round(hd[1]) - 1, 8, 1); }
    } else if (!R && g.throwAnim > 0) {
      line(ctx, [-5, -32], [-15, -40], "#58a038", 3);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(-20, -45, 8, 5);
      ctx.fillStyle = "#909090"; ctx.fillRect(-20, -43, 8, 1);
    } else {
      line(ctx, [3, -32], [7, -25], "#58a038", 3);
    }
    ctx.restore();
  });
  // v5: the head is NOT rotated by the throw twist (a tilted pixel sprite read as a squashed head); it follows the neck position, keeps its tuck lean and always draws at the full 25x19
  inBody(() => {
    ctx.save(); ctx.translate(ux, uy);
    if (R) {
      const pv: Pt = [-3, -21], hc: Pt = [0.5, -43.5], c = Math.cos(-0.3 * tw * fc), n = Math.sin(-0.3 * tw * fc), rx = hc[0] - pv[0], ry = hc[1] - pv[1];
      ctx.translate(Math.round(pv[0] + rx * c - ry * n - hc[0]), Math.round(pv[1] + rx * n + ry * c - hc[1]));
      ctx.translate(-3, -21); ctx.rotate(0.12 * R.tuckT); ctx.translate(3, 21);
      const M = ctx.getTransform(); const sx = Math.hypot(M.a, M.b), sy = Math.hypot(M.c, M.d); (window as unknown as Record<string, unknown>).__headDbg = { sx, sy, sk: (M.a * M.c + M.b * M.d) / (sx * sy || 1), rot: Math.atan2(M.b * Math.sign(M.a || 1), Math.abs(M.a)), w: 25 * sx, h: 19 * sy, thr: R.throwP, flip: R.flipS, ts: performance.now() }; // test hook: drawn head box
    }
    if (isFrogArt(head)) drawFrogArt(ctx, head, 0.5, -33, FROG_RIDER_H); else ctx.drawImage(head, -12, -53, 25, 19);
    ctx.restore();
  });
  ctx.restore();
  if (g.crashT > 0) {
    for (let i = 0; i < 5; i++) {
      const an = g.time * 8 + i * 1.25;
      ctx.fillStyle = i % 2 === 0 ? "#ffd23f" : "#ffffff";
      ctx.fillRect(Math.round(sx + Math.cos(an) * 14) - 1, Math.round(sy - 40 + Math.sin(an) * 5) - 1, 3, 3);
    }
  }
}

if (typeof window !== "undefined") { (window as unknown as Record<string, unknown>).__pbMk1Rider = (on: boolean): void => { MK1_RIDER_ON = on; resetBikeRig(); }; }
export function bikeRigReady(): boolean { return BIKE_RIG_ON && !!castImg("perp_bike") && !!castImg("perp_upper"); }
function drawCastRider(ctx: CanvasRenderingContext2D, g: Game): boolean {
  if (bikeRigReady()) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    drawBikeRig(ctx, castImg("perp_bike") as HTMLImageElement, castImg("perp_upper") as HTMLImageElement, CAST_H.perp, (LAST_POSE = rigFromGame(g), LAST_TS = performance.now(), LAST_POSE), undefined, castImg("perp_upper_noarm"));
    ctx.imageSmoothingEnabled = false;
    return true;
  }
  const k = castCanvas("perp");
  if (!k) return false;
  ctx.imageSmoothingEnabled = true;
  const bob = Math.abs(Math.sin(g.pedal * 0.64)) * 0.9;
  ctx.save(); ctx.translate(0, -k.h * 0.28); ctx.rotate(PERP_PITCH);
  ctx.drawImage(k.cv, -k.w / 2, -k.h * 0.72 - bob, k.w, k.h);
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  if (g.throwAnim > 0) {
    ctx.fillStyle = "#111118"; ctx.fillRect(-k.w / 2 - 12, -k.h * 0.62 - 1, 11, 7);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-k.w / 2 - 11, -k.h * 0.62, 9, 5);
    ctx.fillStyle = "#d82020"; ctx.fillRect(-k.w / 2 - 8, -k.h * 0.62, 2, 5);
  }
  return true;
}
interface BoSpot { y: number; line: number; key: string; featured: boolean; }
/** Fixed street positions (world y) for every Bo encounter, L1-L5. Featured punchlines keep Gavin's counts and clip order
    (L1 x2, L2 x1, L3 x1, L4 x1, L5 x4); the L2-L4 extra kerb appearances now speak a wandering bo_fr line on approach.
    Every pair is >= BO_MIN_SEP apart (L5 respaced: was 300/650/1700/1950, pairs only 350 and 250 apart = two Bos on screen). */
export const BO_MIN_SEP = 560;
const BO_SPOTS: Record<number, Array<[number, number]>> = {
  1: [[775, 0], [1700, 5]],
  2: [[375, -1], [1275, 1], [2125, -1]],
  3: [[300, -1], [1100, 2], [2000, -1]],
  4: [[375, -1], [1400, 3], [2125, -1]],
  5: [[340, 4], [900, 0], [1460, 2], [2020, 5]],
};
/* Owner dial: Bo appearances kept per Paris level (1-5 = game L6-L10). null = keep all (L1-L3 hook, L5 final = full like L1).
   Middle level L4 (game L9) thinned to 2 cameos. Never 0. */
export const BO_PRESENCE_PARIS: Record<number, number | null> = { 1: null, 2: null, 3: null, 4: 2, 5: null };
function boKeep<T>(list: T[], keep: number | null | undefined): T[] {
  if (keep === null || keep === undefined || list.length <= keep) return list;
  const n = Math.max(1, keep), out: T[] = [];
  for (let k = 0; k < n; k++) out.push(list[Math.round(k * (list.length - 1) / Math.max(1, n - 1))]);
  return out.filter((x, i) => out.indexOf(x) === i);
}
function boSpots(g: Game): BoSpot[] {
  const L = lvlOf(g);
  return boKeep((BO_SPOTS[L] || []), BO_PRESENCE_PARIS[L]).map(([y, line]: [number, number], i: number) => { const key = L + ":" + i; return { y: BO_PLACE.get(key) ?? y, line, key, featured: line >= 0 }; });
}
/* APPROACH TRIGGER (Gavin t708u "Really need Bo's voice playing as Perp approaches him"):
   when Bo is clearly ahead of Perp on screen and Perp is closing in (BO_NEAR < ahead <= BO_FAR), that Bo says his line once. */
export const BO_FAR = 240;
export const BO_NEAR = 15;
const BO_DONE: Set<string> = new Set<string>();   // encounters whose line has actually started
const BO_CUED: Set<string> = new Set<string>();   // encounters that have queued their line
const BO_APPROACH_IDX: Set<number> = new Set<number>();
const BO_OWNER: Map<number, string> = new Map<number, string>(); // clip idx -> encounter key
const BO_CUED_AT: Map<string, number> = new Map<string, number>();
let BO_WANDER_RR = 0;
let BO_VIS_LOG: Array<{ key: string; y: number }> = [];
function boWanderLine(g: Game): number {
  // wandering bo_fr_01..06 for the extra appearances: rotate, avoiding lines already owned by a pending/featured Bo clip
  const feat = new Set<number>((BO_SCHEDULE[lvlOf(g)] || []).map((f: [number, number]) => BO_VOICE_INDEX + f[1]));
  for (let k = 0; k < 6; k++) {
    const line = BO_WANDER_RR++ % 6, idx = BO_VOICE_INDEX + line;
    if (!feat.has(idx) && !g.fellaQ.includes(idx)) return line;
  }
  return BO_WANDER_RR++ % 6;
}
/** queue Bo's approach line with priority: jump ahead of pending minor street chatter, never cut into the Messiah chain */
function boQueueApproach(g: Game, idx: number): boolean {
  if (g.fellaQ.includes(idx)) return true;
  const chain = new Set<number>([56, 57, 58]);
  const head = g.fellaQ.filter((v: number) => chain.has(v));
  const rest = g.fellaQ.filter((v: number) => !chain.has(v) && PRIO_VO.has(v) && v !== idx);
  // pending minor (non-priority) ambient chatter is dropped so it can't bury Bo's approach cue; pending priority lines keep their order after Bo
  g.fellaQ = [...head, idx, ...rest.filter((v: number) => v !== idx)];
  QAT.set(idx, g.time);
  BO_APPROACH_IDX.add(idx);
  BO_HALF.add(idx); // uses BO_AMBIENT_GAIN (0.95) - clearly audible, no clipping
  return true;
}
function boApproach(g: Game): void {
  for (const sp of boSpots(g)) {
    if (BO_DONE.has(sp.key)) continue;
    const ahead = sp.y - g.py;
    const owned = [...BO_OWNER.entries()].find(([, k]) => k === sp.key);
    if (BO_CUED.has(sp.key) && owned && g.fellaQ.includes(owned[0])) continue; // already waiting in the queue
    // the UI empties fellaQ into the voice director every frame, so the check above never holds: re-cue a waiting encounter at most every 0.5 s
    // (before, it re-requested ~60x a second until the clip started). A dropped request is still retried, so the line is not lost.
    if (BO_CUED.has(sp.key) && g.time - (BO_CUED_AT.get(sp.key) ?? -99) < 0.5) continue;
    if (ahead > BO_FAR || ahead < BO_NEAR) continue;
    const line = sp.featured ? sp.line : boWanderLine(g);
    const idx = BO_VOICE_INDEX + line;
    if (g.fellaQ.includes(idx)) continue; // that clip is already pending elsewhere: retry next frame
    boQueueApproach(g, idx);
    BO_CUED.add(sp.key); BO_OWNER.set(idx, sp.key);
    BO_CUED_AT.set(sp.key, g.time);
    if (sp.featured && g.boFired.indexOf(sp.line) < 0) { g.boFired.push(sp.line); pop(g, g.px, g.py, "BO BY-THEN!", "#ffd63c", 44); }
  }
}
/** UI: true when the next queued line is a Bo approach cue (gets the shorter breather instead of the 3 s spacing) */
export function boApproachNext(g: Game): boolean { const v = g.fellaQ[0]; return v !== undefined && BO_APPROACH_IDX.has(v); }
/** UI: may the currently playing clip be cut short for a waiting Bo approach cue? Only minor ambient chatter, never Bo / chain / priority lines */
export function boMayInterrupt(cur: number): boolean { return cur >= 0 && !PRIO_VO.has(cur) && !CHAIN_VO.has(cur); }
/** verification hook: Bo encounters drawn on the last frame */
export function boVisibleNow(): Array<{ key: string; y: number }> { return BO_VIS_LOG; }
function boOnScreen(wx: number, cam: number): boolean {
  if (!(wx + 40 - cam > -100 && wx + 40 - cam < 700)) return false; // same cull as the renderer
  const p = proj(8, wx, 0, cam);
  const sx = p[0], sy = p[1];
  return sx > -20 && sx < W + 20 && sy > -10 && sy - 62 < H + 10 && sy > -40;
}
function drawBoCameo(ctx: CanvasRenderingContext2D, g: Game, cam: number, vis: (y: number) => boolean, add: (x: number, y: number, f: () => void) => void, t: number): void {
  const spots = boSpots(g);
  // HARD GUARD (Gavin t709u "Only 1 Bo on screen at any one time"): if more than one Bo would be on screen, draw only the one nearest Perp
  const wyOf = (sp: BoSpot, i: number): number => sp.y + Math.sin(t * 0.55 + i * 2.3) * 28;
  // candidates = every Bo the renderer would draw (passes the vis cull); the strict on-screen test only feeds the verification log
  const onScreen = spots.map((sp, i) => ({ sp, i })).filter(({ sp }) => vis(sp.y + 40));
  let allowed: string | null = null;
  if (onScreen.length > 0) {
    onScreen.sort((a, b) => Math.abs(wyOf(a.sp, a.i) - g.py) - Math.abs(wyOf(b.sp, b.i) - g.py));
    allowed = onScreen[0].sp.key; // HARD GUARD: at most ONE Bo is ever drawn per frame
  }
  BO_VIS_LOG = [];
  spots.forEach((sp, i) => {
    if (!vis(sp.y + 40)) return;
    if (sp.key !== allowed) return;
    if (boOnScreen(wyOf(sp, i), cam)) BO_VIS_LOG.push({ key: sp.key, y: Math.round(wyOf(sp, i)) });
    // gentle bewildered wander: slow drift along the kerb + sideways shuffle, never leaving the left pavement strip (x 3..13, road starts at x 34)
    const ph = t * 0.55 + i * 2.3, wy = sp.y + Math.sin(ph) * 28, wx = 8 + Math.sin(t * 0.9 + i) * 5, dir = Math.cos(ph) >= 0 ? 1 : -1;
    add(wx, wy, () => {
      const p = proj(wx, wy, 0, cam);
      const bx = Math.round(p[0]), step = Math.floor(t * 5 + i) % 2, by = Math.round(p[1]) - (step ? 2 : 0);
      ellipse(ctx, bx, Math.round(p[1]) - 1, 13, 3.5, "rgba(0,0,0,0.30)");
      const fkey = boFrame(lvlOf(g), i, t), im = boImg(fkey), anc = BO_ANCHOR[fkey] ?? 0.5;
      const hh = im ? Math.round(im.naturalHeight * BO_UNIT) : 62, ww = im ? Math.round(im.naturalWidth * BO_UNIT) : 34;
      BO_LAST = { x: wx, y: wy, key: sp.key, at: g.time, dir };
      if (FART && FART.key === sp.key && FART.until > g.time) drawFartPuff(ctx, bx - dir * 12, by - 22, FART, g.time);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(t * 5 + i) * 0.045); // waddle
      if (dir < 0) ctx.scale(-1, 1);
      if (im) ctx.drawImage(im, -ww * anc, -hh, ww, hh); else { ctx.fillStyle = "#1a2a6a"; ctx.fillRect(-ww / 2 + 3, -hh + 10, ww - 6, hh - 10); }
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
      // bubble: his spoken caption (when his clip is playing), else an occasional silent gag while he is on screen ahead of Perp
      const sayNow = BO_SAY && BO_SAY.until > g.time && (BO_SAY.key ? BO_SAY.key === sp.key : sp.line === BO_SAY.line);
      if (sayNow && BO_SAY) frBubble(ctx, BO_SAY.text, bx, by - hh - 4, "#1a1a6a", "bo_bythen", "#ffd63c");
      else if (!(BO_SAY && BO_SAY.until > g.time) && wy - g.py > 30 && wy - g.py < 330) {
        const per = 6.5, k = Math.floor((t + i * 1.7) / per), phs = ((t + i * 1.7) / per) % 1;
        if (phs < 0.42) frBubble(ctx, BO_GAGS[(k + i) % BO_GAGS.length], bx, by - hh - 4, "#1a1a6a", "bo_bythen", "#ffd63c");
      }
    });
    // MINDER A (Gavin pick, 13 Dec): always at Bo's elbow, a step behind him along his travel direction; poses rotate at random (3-7 s each)
    const mxw = wx + 4, myw = wy - dir * 15;
    add(mxw, myw, () => drawMinder(ctx, g, cam, sp.key, mxw, myw, dir, lvlOf(g), t));
  });
}



/* ===================== PARIS ROUND 2 (Gavin approved 13 Dec 21:11) =====================
   Minder A pose rotation, Bo's fart gag + street reactions, lime BW van + Itch on a forecourt, Gav's voice lines + Roverum chant (swappable placeholders). */
export let BO_LAST: { x: number; y: number; key: string; at: number; dir: number } | null = null;
interface Fart { key: string; x: number; y: number; at: number; until: number; dir: number; }
export let FART: Fart | null = null;
let FART_NEXT = -1;
export let FART_COUNT = 0;
type ReactKind = "sick" | "breath" | "cover";
const REACT: WeakMap<object, { k: ReactKind; until: number }> = new WeakMap();
export function reactOf(o: object, now: number): ReactKind | null { const r = REACT.get(o); return r && r.until > now ? r.k : null; }
const R2IMG: Map<string, HTMLImageElement> = new Map<string, HTMLImageElement>();
function r2img(name: string): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  let im = R2IMG.get(name);
  if (!im) { im = new Image(); im.src = "/assets/img/" + name + ".png"; R2IMG.set(name, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
export const R2_IMAGES: string[] = ["rabbit_peek", "rabbit_stand", "rabbit_dart", "minder_idle", "minder_guide", "minder_shock", "minder_pants", "van_lime", "itch_sit",
  ...["gendarme", "waiter", "karen"].flatMap((w: string): string[] => ["sick", "breath", "cover"].map((k: string): string => "react_" + w + "_" + k))];
export function preloadRound2(): void { for (const n of R2_IMAGES) r2img(n); for (const b of BO_SPRITES) boImg(b); }
const REACT_CAST: ReadonlySet<string> = new Set<string>(["gendarme", "waiter", "karen"]);
/** gendarme / waiter / Karen have hand-drawn reaction poses; returns false when the caller should draw the normal caricature */
export function drawReactCast(ctx: CanvasRenderingContext2D, cast: string | undefined, k: ReactKind, bx: number, by: number, flip: boolean): boolean {
  if (!cast || !REACT_CAST.has(cast)) return false;
  const im = r2img("react_" + cast + "_" + k);
  if (!im) return false;
  const h = CAST_H[cast] || 64, w = Math.round(im.naturalWidth * h / im.naturalHeight);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(Math.round(bx), Math.round(by)); if (cast && CAST_LEFT.has(cast) ? !flip : flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore(); ctx.imageSmoothingEnabled = false;
  return true;
}
const REACT_TXT: Record<ReactKind, [string, string]> = { sick: ["BLEURGH!", "#2a8a2a"], breath: ["MMPH!", "#8a2a9a"], cover: ["PHWOAR!", "#a86a10"] };
/** code-drawn reaction cue over any street sprite (and the only cue for sprites without reaction art) */
export function drawReactIcon(ctx: CanvasRenderingContext2D, k: ReactKind, cast: string | undefined, bx: number, topY: number, now: number): void {
  const [t, c] = REACT_TXT[k];
  if (!(cast && REACT_CAST.has(cast))) {
    ctx.fillStyle = "rgba(150,200,60,0.35)";
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(bx - 6 + i * 6, topY + 8 + Math.sin(now * 4 + i) * 1.5, 5, 0, Math.PI * 2); ctx.fill(); }
  }
  miniBubble(ctx, t, bx, topY - 4, c);
}
function drawFartPuff(ctx: CanvasRenderingContext2D, x: number, y: number, f: Fart, now: number): void {
  const a = clamp((now - f.at) / 2.4, 0, 1), grow = 0.5 + a * 0.9, fade = 1 - a * 0.8;
  ctx.save();
  const blobs: Array<[number, number, number]> = [[0, 0, 7], [-7, -4, 6], [-12, 3, 5], [-4, 6, 5], [-16, -6, 4]];
  for (const [dx, dy, r] of blobs) {
    ctx.fillStyle = "rgba(170,210,70," + (0.75 * fade).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(x + dx * grow * f.dir, y + dy * grow - a * 6, r * grow, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(220,240,140," + (0.5 * fade).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(x + dx * grow * f.dir - 1, y + dy * grow - a * 6 - 1, r * grow * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(110,150,30," + fade.toFixed(2) + ")"; ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) { const sx = x - f.dir * (4 + i * 6); ctx.beginPath(); for (let k = 0; k < 6; k++) { const yy = y - 12 - k * 2 - a * 8; const xx = sx + Math.sin(k * 1.4 + now * 6 + i) * 1.5; if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); } ctx.stroke(); }
  if (a < 0.55) txt(ctx, "PFFT!", x - f.dir * 10, y - 24 - a * 6, "#7aa82a", 7, "center", "#111118");
  ctx.restore();
}
const MINDER_POSE: Map<string, { pose: string; until: number }> = new Map();
let MINDER_RR = 7;
const mrnd = (): number => { MINDER_RR = (MINDER_RR * 1103515245 + 12345) % 2147483648; return MINDER_RR / 2147483648; };
function drawMinder(ctx: CanvasRenderingContext2D, g: Game, cam: number, key: string, wx: number, wy: number, dir: number, L: number, t: number): void {
  let st = MINDER_POSE.get(key);
  if (!st || st.until <= g.time) {
    const pool = L <= 1 ? ["minder_idle", "minder_guide", "minder_shock", "minder_guide"] : ["minder_idle", "minder_guide", "minder_shock", "minder_pants", "minder_pants"];
    let pose = pool[Math.floor(mrnd() * pool.length)];
    if (st && pose === st.pose) pose = pool[(pool.indexOf(pose) + 1) % pool.length];
    st = { pose, until: g.time + 3 + mrnd() * 4 }; MINDER_POSE.set(key, st);
  }
  const pose = FART && FART.key === key && FART.until > g.time ? "minder_shock" : st.pose;
  const im = r2img(pose);
  const p = proj(wx, wy, 0, cam), bx = Math.round(p[0]), by = Math.round(p[1]) - (Math.floor(t * 4) % 2 ? 1 : 0);
  ellipse(ctx, bx, Math.round(p[1]) - 1, 11, 3, "rgba(0,0,0,0.28)");
  if (!im) return;
  const hh = 60, ww = Math.round(im.naturalWidth * hh / im.naturalHeight);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(bx, by); if (dir < 0) ctx.scale(-1, 1);
  ctx.drawImage(im, -ww / 2, -hh, ww, hh); ctx.restore(); ctx.imageSmoothingEnabled = false;
}
let R2_LVL = 1;
function drawParisTinfoil(ctx: CanvasRenderingContext2D, h: Hz, bx: number, by: number, now: number): void {
  const stunned = (STUN.get(h) || 0) > now;
  ellipse(ctx, bx, by - 1, 12, 2.5, "rgba(0,0,0,0.3)");
  ctx.save(); if (stunned) { ctx.translate(bx, by); ctx.rotate(Math.sin(now * 18) * 0.35); ctx.translate(-bx, -by); }
  const rx = reactOf(h, now);
  drawCast(ctx, "tinfoil", bx, by, h.dir < 0);
  ctx.restore();
  if (bx < 8 || bx > W - 40 || by < 90 || by > H - 8) { if (rx) drawReactIcon(ctx, rx, "tinfoil", bx, by - 62, now); return; }
  ctx.fillStyle = "#111118"; ctx.fillRect(bx - 4, by - 80, 30, 13); ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 3, by - 79, 28, 11);
  ctx.fillStyle = "#c01818"; ctx.font = "bold 7px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("WAKE UP!", bx + 11, by - 73);
  if (h.cd > 0) { const cue = tinfoilCue(R2_LVL, h.y0); bubble(ctx, cue === "told" ? "TOLD YOU!" : "WAKE UP...", bx, by - 92, cue === "told" ? "#2a6ad8" : "#c01818"); }
  if (rx) drawReactIcon(ctx, rx, "tinfoil", bx, by - 62, now);
  drawSay(ctx, h, bx, by - 66, now);
}
function DOG_FACE_RIGHT(d: { state: string }): boolean { return d.state !== "back"; }
export const VAN_Y: Record<number, number> = { 1: 1180, 2: 1560, 3: 860, 4: 1240, 5: 1180 };
const VAN_DONE: Set<number> = new Set<number>();
let ITCH_SAY = -1;
function drawVanItch(ctx: CanvasRenderingContext2D, g: Game, cam: number, y: number, t: number): void {
  gq(ctx, cam, -62, -2, y - 34, y + 30, "#9c9282");
  for (let x = -50; x < -2; x += 8) gq(ctx, cam, x, x + 1, y - 26, y + 26, "#857b6c");
  for (let yy = y - 20; yy < y + 26; yy += 10) gq(ctx, cam, -56, -2, yy, yy + 1, "#857b6c");
  gq(ctx, cam, -2, 0, y - 26, y + 26, "#d8d0c0");
  const van = r2img("van_lime"), dog = r2img("itch_sit");
  const p = proj(-30, y, 0, cam), bx = Math.round(p[0]), by = Math.round(p[1]);
  ellipse(ctx, bx, by - 2, 48, 11, "rgba(0,0,0,0.30)");
  if (van) { const hh = 108, ww = Math.round(van.naturalWidth * hh / van.naturalHeight); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(van, bx - ww / 2, by - hh + 8, ww, hh); ctx.restore(); }
  const d = proj(-6, y - 40, 0, cam), dx = Math.round(d[0]), dy = Math.round(d[1]);
  if (dog) { const hh = 27, ww = Math.round(dog.naturalWidth * hh / dog.naturalHeight); ellipse(ctx, dx, dy - 1, 8, 2, "rgba(0,0,0,0.28)"); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(dog, dx - ww / 2, dy - hh, ww, hh); ctx.restore(); }
  ctx.imageSmoothingEnabled = false;
  if (ITCH_SAY > g.time) miniBubble(ctx, "ITCH!", dx, dy - 34, "#1a6a1a");
}

/* ================= ROUND 3: THE WHITE RABBIT (odd glimpses, scenery only - never a collision) =================
   Gavin 13 Dec 21:48: "Don't forget the odd glimpse of the Rabbit! (at the end, stage 5, it needs to be noticed? Not too in your face)".
   L1-L4: ONE rare glimpse per level at a random spot (pops out from behind a bin / bistro table / Morris column, then darts off).
   L5 (the Arc): 2-4 slightly bigger glimpses, one of them a pause-and-look (stands, taps the gold pocket watch, eyes the rider). */
interface RbSpot { y: number; x: number; prop: 0 | 1 | 2; look: boolean; t0: number; big: boolean; }
let RB_SPOTS: RbSpot[] = [];
let RB_G: Game | null = null;
export let RB_SHOWN = 0;
function rbBuild(g: Game): void {
  const L = lvlOf(g);
  RB_SPOTS = [];
  const n = L === 5 ? 2 + Math.floor(Math.random() * 3) : 1;
  const nl = g.lots.length, lo = 2, hi = Math.max(lo, nl - 2);
  const band = (hi - lo + 1) / n;
  const lookIdx = L === 5 ? Math.floor(Math.random() * n) : -1;
  const first = Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const li = Math.min(hi, lo + Math.floor(band * i + Math.random() * band));
    const lot = g.lots[li];
    let sy = lot.yL + 104, bd = -1; // pick the clearest bit of pavement in this lot (furthest from any sidewalk-side hazard / pedestrian)
    for (let k = 0; k < 10; k++) {
      const cy = lot.yL + 60 + Math.random() * 120; let d = 1e9;
      for (const h of g.hz) if (h.x0 < 45) d = Math.min(d, Math.abs(h.y0 - cy));
      for (const o of g.stage.oldMen) d = Math.min(d, Math.abs(o.y - cy) * 0.8);
      const busy = [VAN_Y[lvlOf(g)] || -9999, ...(g.stage.bbqY || []), ...(g.stage.petrolY || []), ...crowdSpots(g)];
      for (const by0 of busy) d = Math.min(d, Math.abs(by0 - cy) * 0.45);
      if (d > bd) { bd = d; sy = cy; }
    }
    RB_SPOTS.push({ y: sy, x: -12, prop: ((first + i) % 3) as 0 | 1 | 2, look: i === lookIdx, t0: -1, big: L === 5 });
  }
  (window as unknown as { __rbSpots?: () => RbSpot[] }).__rbSpots = () => RB_SPOTS;
}
function rbTick(g: Game): void {
  if (RB_G !== g) { RB_G = g; rbBuild(g); }
  for (const s of RB_SPOTS) if (s.t0 < 0 && s.y - g.py < 175 && s.y - g.py > -10) { s.t0 = g.time; RB_SHOWN++; }
}
function rbProp(ctx: CanvasRenderingContext2D, kind: 0 | 1 | 2, bx: number, by: number): void {
  ellipse(ctx, bx, by - 1, 15, 4, "rgba(0,0,0,0.28)");
  if (kind === 0) { // green wheelie bin
    ctx.fillStyle = "#10261a"; ctx.fillRect(bx - 11, by - 29, 22, 28);
    ctx.fillStyle = "#2f8a52"; ctx.fillRect(bx - 10, by - 28, 20, 26);
    ctx.fillStyle = "#43a96a"; ctx.fillRect(bx - 9, by - 27, 4, 24);
    ctx.fillStyle = "#1d5c37"; ctx.fillRect(bx - 12, by - 33, 24, 6);
    ctx.fillStyle = "#2f8a52"; ctx.fillRect(bx - 11, by - 32, 22, 3);
    ctx.fillStyle = "#e8e8e8"; ctx.fillRect(bx - 3, by - 20, 7, 4);
    ctx.fillStyle = "#222"; ctx.fillRect(bx + 6, by - 4, 5, 4);
  } else if (kind === 1) { // bistro table with a stripy cloth to the floor
    ctx.fillStyle = "#3a1010"; ctx.fillRect(bx - 13, by - 24, 26, 23);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? "#f4efe4" : "#c8283a"; ctx.fillRect(bx - 12 + i * 4, by - 23, 4, 21); }
    ellipse(ctx, bx, by - 24, 14, 5, "#10101a"); ellipse(ctx, bx, by - 24, 13, 4, "#f4efe4");
    ctx.fillStyle = "#c8283a"; ctx.fillRect(bx + 3, by - 30, 2, 5); ctx.fillStyle = "#cfe8ff"; ctx.fillRect(bx - 6, by - 29, 3, 5);
  } else { // Morris advertising column
    ctx.fillStyle = "#10261a"; ctx.fillRect(bx - 12, by - 47, 24, 46);
    ctx.fillStyle = "#1f6b4a"; ctx.fillRect(bx - 11, by - 46, 22, 44);
    ctx.fillStyle = "#f2e6c8"; ctx.fillRect(bx - 9, by - 38, 18, 20);
    ctx.fillStyle = "#e8508a"; ctx.fillRect(bx - 7, by - 36, 6, 7); ctx.fillStyle = "#ffd23f"; ctx.fillRect(bx + 1, by - 34, 6, 9); ctx.fillStyle = "#3a7aff"; ctx.fillRect(bx - 7, by - 27, 14, 5);
    ctx.fillStyle = "#14402c"; ctx.fillRect(bx - 13, by - 51, 26, 6); ctx.fillRect(bx - 2, by - 56, 4, 5);
  }
}
function rbDraw(ctx: CanvasRenderingContext2D, g: Game, cam: number, s: RbSpot): void {
  const e = g.time - s.t0;
  const RUN = s.look ? 2.5 : 1.7, DUR = RUN + 0.9;
  const bp = proj(s.x, s.y, 0, cam), bx = Math.round(bp[0]), by = Math.round(bp[1]);
  if (s.t0 < 0 || e < 0 || e > DUR) { return; }
  (window as unknown as { __rbLast?: object }).__rbLast = { bx, by, cw: ctx.canvas.width, e };
  const sc = s.big ? 1.18 : 1, ease = (k: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
  const prop = (): void => rbProp(ctx, s.prop, bx, by);
  ctx.save(); ctx.imageSmoothingEnabled = true;
  if (e < RUN) {
    const im = r2img(s.look ? "rabbit_stand" : "rabbit_peek");
    if (im) {
      const h = (s.look ? 46 : 41) * sc, w = im.naturalWidth * h / im.naturalHeight;
      const sl = ease((e - (s.look ? 0.35 : 0.1)) / 0.55);
      const rx = bx + (s.look ? 2 + sl * (14 + w / 2) : -2 + sl * (12 + w / 2)), bob = Math.sin(e * 5) * 0.8;
      ctx.drawImage(im, rx - w / 2, by - h + 2 + bob, w, h);
      if (s.look && e > 1.0 && e < RUN - 0.2) { ctx.fillStyle = "rgba(255,230,120," + (0.55 + 0.4 * Math.sin(e * 14)) + ")"; ctx.fillRect(Math.round(rx + w * 0.42), Math.round(by - h * 0.62), 2, 2); ctx.fillRect(Math.round(rx + w * 0.42) - 1, Math.round(by - h * 0.62) + 1, 4, 0.8); }
    }
    ctx.restore(); prop(); return;
  }
  prop();
  const im = r2img("rabbit_dart");
  if (im) {
    const k = e - RUN, wp = proj(s.x - 105 * k, s.y + 16 * k, 0, cam);
    const h = 33 * sc, w = im.naturalWidth * h / im.naturalHeight;
    ctx.globalAlpha = Math.max(0, Math.min(1, (DUR - e) / 0.35));
    ctx.translate(Math.round(wp[0]), Math.round(wp[1]) - Math.abs(Math.sin(k * 18)) * 3);
    ctx.scale(-1, 1); // sprite faces right; he bolts left, off the street
    ctx.drawImage(im, -w / 2, -h + 2, w, h);
  }
  ctx.restore();
}

export function drawRound2Scenery(ctx: CanvasRenderingContext2D, g: Game, cam: number, vis: (y: number) => boolean, add: (x: number, y: number, f: () => void) => void, t: number): void {
  R2_LVL = lvlOf(g);
  const vy = VAN_Y[R2_LVL];
  if (vy && vis(vy)) add(-30, vy - 26, () => drawVanItch(ctx, g, cam, vy, t));
  for (const sp of RB_SPOTS) if (sp.t0 >= 0 && vis(sp.y)) add(sp.x, sp.y, () => rbDraw(ctx, g, cam, sp));
}
let GAV_LIVES = -1, GAV_KIN_T = -99, GAV_SCORE_STEP = 0, GAV_LVL = -1, GAV_TRUMP = false, GAV_ROVER = false, GAV_FART_RR = 0;
export function round2Tick(g: Game, sfx: (n: SoundName) => void): void {
  const L = lvlOf(g);
  rbTick(g);
  if (L !== GAV_LVL) { GAV_LVL = L; GAV_TRUMP = false; GAV_ROVER = false; GAV_LIVES = g.lives; GAV_SCORE_STEP = Math.floor(g.score / 2500); FART = null; FART_NEXT = -1; VAN_DONE.delete(L); }
  if (g.time < 0.5) { VAN_DONE.delete(L); GAV_TRUMP = false; GAV_ROVER = false; GAV_LIVES = g.lives; }
  if (g.lives < GAV_LIVES && g.time - GAV_KIN_T > 14) { GAV_KIN_T = g.time; frVoice(g, GAV_VO.kinell); }
  GAV_LIVES = g.lives;
  const step = Math.floor(g.score / 2500);
  if (step > GAV_SCORE_STEP) { GAV_SCORE_STEP = step; frVoice(g, GAV_VO.alltime); }
  if (!GAV_TRUMP && L >= 2) { const v = g.hz.find((h: Hz) => h.kind === "plasterer" && h.y - g.py > 60 && h.y - g.py < 200); if (v) { GAV_TRUMP = true; frVoice(g, GAV_VO.trump); } }
  if (!GAV_ROVER && L >= 3 && g.py > g.length * 0.42) { GAV_ROVER = true; frVoice(g, GAV_VO.roverum); }
  const vy = VAN_Y[L];
  if (vy && !VAN_DONE.has(L) && vy - g.py < 230 && vy - g.py > 30) { VAN_DONE.add(L); ITCH_SAY = g.time + 2.4; frVoice(g, GAV_VO.itch, true); frVoice(g, GAV_VO.whistle); }
  const b = BO_LAST;
  if (b && g.time - b.at < 0.4 && b.y - g.py > 20 && b.y - g.py < 300) {
    if (FART_NEXT < 0) FART_NEXT = g.time + 3;
    if (g.time >= FART_NEXT && !(FART && FART.until > g.time)) {
      FART = { key: b.key, x: b.x, y: b.y, at: g.time, until: g.time + 2.4, dir: b.dir }; FART_COUNT++;
      FART_NEXT = g.time + 11 + mrnd() * 9;
      sfx("fart");
      const kinds: ReactKind[] = ["sick", "breath", "cover"]; let n = Math.floor(mrnd() * 3);
      for (const h of g.hz) if (Math.abs(h.y - b.y) < 140 && h.x < 70) REACT.set(h, { k: kinds[(n++) % 3], until: g.time + 2.8 });
      for (const m of g.oldMen) if (Math.abs(m.y - b.y) < 140) REACT.set(m, { k: kinds[(n++) % 3], until: g.time + 2.8 });
      if ((GAV_FART_RR++ % 2) === 0) frVoice(g, GAV_FART_RR % 4 === 1 ? GAV_VO.oreyt : GAV_VO.tekpiss);
    }
  } else if (!b || g.time - b.at > 2) FART_NEXT = -1;
}

/* ================= ROUND 3: WALK LAB (Gavin 13 Dec 22:49: "study human walking ... dots ... a more natural template for our sprites ... a handful for randomness") =================
   Curves = MediaPipe dots on Muybridge's public-domain walking plate (pl.443), loop-fitted (3 harmonics) -> foot travel, foot lift, body bob, arm/shoulder swing.
   Each caricature is cut into torso + two legs at a hip line; legs are sheared/squashed from the hip pivot (foot plants and lifts), torso bobs, sways and counter-twists.
   Phase advances with DISTANCE walked (not time), so feet don't skate. Purely visual: hitboxes untouched. */
const WK_DX = [-0.631,-0.498,-0.361,-0.222,-0.088,0.036,0.139,0.209,0.233,0.205,0.124,0.002,-0.141,-0.283,-0.403,-0.488,-0.536,-0.553,-0.551,-0.547,-0.557,-0.593,-0.658,-0.744,-0.837,-0.919,-0.976,-1.000,-0.987,-0.938,-0.857,-0.752];
const WK_LIFT = [0.472,0.379,0.322,0.287,0.258,0.223,0.180,0.130,0.077,0.029,0.000,0.013,0.087,0.216,0.360,0.466,0.496,0.450,0.359,0.270,0.218,0.224,0.293,0.423,0.598,0.781,0.928,1.000,0.982,0.887,0.747,0.599];
const WK_BOB = [-0.219,0.028,0.239,0.395,0.491,0.535,0.539,0.521,0.498,0.479,0.467,0.461,0.455,0.443,0.421,0.388,0.345,0.292,0.226,0.144,0.039,-0.093,-0.253,-0.435,-0.625,-0.799,-0.932,-1.000,-0.986,-0.885,-0.707,-0.475];
const WK_ARM = [-0.053,-0.217,-0.345,-0.378,-0.283,-0.060,0.251,0.582,0.854,1.000,0.984,0.810,0.522,0.186,-0.124,-0.351,-0.467,-0.479,-0.422,-0.342,-0.282,-0.262,-0.282,-0.317,-0.334,-0.303,-0.217,-0.090,0.043,0.136,0.155,0.086];
interface WalkT { stride: number; lift: number; bob: number; sway: number; lean: number; twist: number; cyc: number; }
export const WALK_T: Record<string, WalkT> = {
  stroll:  { stride: 1.0,  lift: 1.0,  bob: 1.0, sway: 1.0, lean: 0,    twist: 1.0, cyc: 1.0 },
  brisk:   { stride: 1.2,  lift: 1.1,  bob: 1.1, sway: 0.7, lean: 2.5,  twist: 1.3, cyc: 1.15 },
  shuffle: { stride: 0.5,  lift: 0.4,  bob: 0.5, sway: 1.5, lean: 6,    twist: 0.5, cyc: 0.6 },
  swagger: { stride: 1.1,  lift: 0.9,  bob: 1.3, sway: 2.4, lean: -2.5, twist: 1.9, cyc: 1.05 },
  hurried: { stride: 1.3,  lift: 1.35, bob: 1.2, sway: 0.6, lean: 5,    twist: 1.1, cyc: 1.0 },
};
const WALK_NAMES = Object.keys(WALK_T);
const WALK_OF: Record<string, string> = { gendarme: "stroll", protestor: "stroll", blocsign: "stroll", lebiro: "brisk", karen: "brisk", baker: "shuffle", mackerel: "swagger", mime: "swagger", blocmega: "swagger", waiter: "hurried", tinfoil: "hurried", blader: "swagger", jogger: "hurried" };
/* EXTRAS get a random walk style per person (stroll / brisk / shuffle / swagger / hurried) so no two move in step; the main cast keep their signature walk. */
const WALK_MAIN = new Set<string>(["mackerel", "lebiro", "karen", "tinfoil"]);
const WALK_RIG: Record<string, [number, number]> = { gendarme: [0.67, 0.524], protestor: [0.67, 0.356], waiter: [0.66, 0.351], mackerel: [0.67, 0.455], lebiro: [0.67, 0.432], mime: [0.62, 0.611], tinfoil: [0.65, 0.504], blocsign: [0.66, 0.628], blocmega: [0.66, 0.536] };
interface WalkS { x: number; y: number; ph: number; w: number; fwd: number; tpl: WalkT; k: number; idle: number; rp: number; tn: number; sw: number; }
const WALK_ST: WeakMap<object, WalkS> = new WeakMap<object, WalkS>();
const WALK_PARTS: Map<string, { torso: HTMLCanvasElement; legA: HTMLCanvasElement; legB: HTMLCanvasElement; hipPx: number; splitPx: number } | null> = new Map();
export let WALK_ON = true;
export function setWalkOn(v: boolean): void { WALK_ON = v; }
function walkParts(c: string, k: { cv: HTMLCanvasElement; w: number; h: number }): { torso: HTMLCanvasElement; legA: HTMLCanvasElement; legB: HTMLCanvasElement; hipPx: number; splitPx: number } | null {
  if (WALK_PARTS.has(c)) return WALK_PARTS.get(c) || null;
  const rg = WALK_RIG[c];
  if (!rg) { WALK_PARTS.set(c, null); return null; }
  const W2 = k.cv.width, H2 = k.cv.height, hip = Math.round(rg[0] * H2), sp = Math.round(rg[1] * W2);
  const mk = (w: number, h: number): HTMLCanvasElement => { const cv = document.createElement("canvas"); cv.width = Math.max(1, w); cv.height = Math.max(1, h); return cv; };
  const torso = mk(W2, hip + 6); torso.getContext("2d")?.drawImage(k.cv, 0, 0);
  const legA = mk(sp + 1, H2 - hip + 2); legA.getContext("2d")?.drawImage(k.cv, 0, -(hip - 2));
  const legB = mk(W2 - sp + 1, H2 - hip + 2); legB.getContext("2d")?.drawImage(k.cv, -(sp - 1), -(hip - 2));
  const p = { torso, legA, legB, hipPx: hip / 2, splitPx: sp / 2 };
  WALK_PARTS.set(c, p);
  return p;
}
function wk(a: number[], ph: number): number { const n = a.length, f = ((ph % 1) + 1) % 1 * n, i = Math.floor(f), t = f - i; return a[i % n] * (1 - t) + a[(i + 1) % n] * t; }
function walkState(obj: object, c: string, wx: number, wy: number): WalkS {
  let s = WALK_ST.get(obj);
  if (!s) {
    const ov = (obj as { wt?: string }).wt;
    const base = (ov && WALK_T[ov]) ? ov : WALK_MAIN.has(c) ? (WALK_OF[c] || "stroll") : WALK_NAMES[Math.floor(Math.random() * WALK_NAMES.length)];
    s = { x: wx, y: wy, ph: Math.random(), w: 0, fwd: 1, tpl: WALK_T[base], k: 0.85 + Math.random() * 0.3, idle: Math.random() * 6, rp: Math.random() * 6.283, tn: WALK_MAIN.has(c) ? 0.5 : 0.6 + Math.random() * 0.8, sw: 0.6 + Math.random() * 1.0 };
    WALK_ST.set(obj, s);
  }
  const dx = wx - s.x, dy = wy - s.y, d = Math.hypot(dx, dy);
  s.x = wx; s.y = wy;
  if (d > 30) return s; // teleport / respawn: no stride jump
  const H = CAST_H[c] || 62, cyc = H * 0.95 * s.tpl.cyc * s.k; // world px walked per full gait cycle (two steps)
  s.ph += d / cyc;
  s.w += ((d > 0.05 ? 1 : 0) - s.w) * 0.12;
  s.idle += 0.016;
  const sx = proj(dx, dy, 0, 0)[0] - proj(0, 0, 0, 0)[0];
  if (Math.abs(sx) > 0.02) s.fwd = sx > 0 ? 1 : -1;
  return s;
}
/** apparent screen-space travel facing (round 2): a person who is really walking faces the way they visibly drift across the screen (camera scroll included); idle people keep the given facing. */
const TRV: WeakMap<object, { x: number; y: number; sx: number; mv: number; acc: number; left: boolean; init: boolean }> = new WeakMap();
export function travelFlip(obj: object, x: number, y: number, cam: number, dflt: boolean): boolean {
  const sx = x + (y - cam) * 0.58;
  let s = TRV.get(obj);
  if (!s) { s = { x, y, sx, mv: 0, acc: 0, left: dflt, init: true }; TRV.set(obj, s); return dflt; }
  const d = Math.hypot(x - s.x, y - s.y);
  if (d > 30) { s.x = x; s.y = y; s.sx = sx; s.mv = 0; s.acc = 0; return dflt; }
  s.mv = s.mv * 0.9 + d; s.acc = s.acc * 0.85 + (sx - s.sx);
  s.x = x; s.y = y; s.sx = sx;
  if (s.mv < 0.25) { s.left = dflt; return dflt; }
  if (s.acc < -0.3) s.left = true; else if (s.acc > 0.3) s.left = false;
  return s.left;
}
/** walking caricature: same footprint/anchor as drawCast (feet at by), returns false when there is no caricature */
export function drawCastWalk(ctx: CanvasRenderingContext2D, kind: string, bx: number, by: number, flip: boolean, obj: object, wx: number, wy: number): boolean {
  const c = CAST_OF[kind];
  const k = c ? castCanvas(c) : null;
  if (!k || !c) return false;
  if (!WALK_ON || !(c in WALK_OF)) return drawCast(ctx, kind, bx, by, flip);
  const s = walkState(obj, c, wx, wy), T = s.tpl, w = s.w, ph = s.ph, h = k.h;
  const bob = -(wk(WK_BOB, ph * 2) * 0.5 + 0.5) * T.bob * w * h * 0.022 + Math.sin(s.idle * 1.6) * (1 - w) * 0.4;
  const arm = wk(WK_ARM, ph);
  const sway = (Math.sin(ph * Math.PI * 2) * T.sway * 1.6 * w) * Math.PI / 180;
  const lean = T.lean * w * Math.PI / 180, twist = arm * T.twist * 1.4 * w * Math.PI / 180;
  /* random per-person body life: slow independent lean-sway + a small "glance" turn (squash only, never a flip, so travel-facing stays right) */
  const rnd = (Math.sin(s.idle * 0.85 + s.rp) * 1.3 + Math.sin(s.idle * 0.37 + s.rp * 2.1) * 0.9) * s.tn * Math.PI / 180 + Math.sin(ph * Math.PI * 2 + s.rp) * s.sw * 0.5 * w * Math.PI / 180;
  const glance = 1 - 0.09 * s.tn * (0.5 + 0.5 * Math.sin(s.idle * 0.6 + s.rp * 3));
  const parts = walkParts(c, k);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(Math.round(bx), Math.round(by));
  if (CAST_LEFT.has(c)) flip = !flip;
  if (flip) ctx.scale(-1, 1);
  const fwdL = CAST_LEFT.has(c) ? -1 : 1; /* legs always swing the way the sprite faces */
  if (!parts) { // no leg rig (skirt / prop at the feet): body bob + sway only
    ctx.translate(0, bob); ctx.rotate(sway * 0.6 + lean * 0.5 * fwdL + rnd); ctx.scale(glance, 1);
    ctx.drawImage(k.cv, -k.w / 2, -k.h, k.w, k.h); ctx.restore(); return true;
  }
  const legLen = h - parts.hipPx, hipY = -h + parts.hipPx, x0 = -k.w / 2;
  const leg = (cv: HTMLCanvasElement, lx: number, q: number): void => {
    const fdx = wk(WK_DX, q) * T.stride * s.k * w * legLen * 0.42 * fwdL;
    const lift = wk(WK_LIFT, q) * T.lift * w * legLen * 0.2;
    ctx.save();
    ctx.translate(0, hipY + bob * 0.85);
    ctx.transform(1, 0, fdx / legLen, (legLen - lift) / legLen, 0, 0);
    ctx.drawImage(cv, lx, -1, cv.width / 2, cv.height / 2);
    ctx.restore();
  };
  leg(parts.legB, x0 + parts.splitPx - 0.5, ph + 0.5);
  leg(parts.legA, x0, ph);
  ctx.save();
  ctx.translate(0, hipY + bob);
  ctx.rotate(sway + lean * fwdL + twist + rnd); ctx.scale(glance, 1);
  ctx.drawImage(parts.torso, x0, -parts.hipPx, k.w, parts.torso.height / 2);
  ctx.restore();
  ctx.restore();
  return true;
}

if (typeof window !== "undefined") {
  const wv = window as unknown as { __pbWalk?: (v: boolean) => void; __walkLab?: (ctx: CanvasRenderingContext2D, kind: string, bx: number, by: number, flip: boolean, obj: object, wx: number, wy: number) => boolean; __preloadCast?: () => void };
  wv.__pbWalk = setWalkOn; wv.__walkLab = drawCastWalk; wv.__preloadCast = preloadCast;
}
