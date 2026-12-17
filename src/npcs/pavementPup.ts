import { mk1PupArt } from "../street/mk1Looks"; // MK 1 CARICATURE SWEEP: upgraded pup strips
/* Human-scale glossy PVC Pavement Pups.
   Three costumes from the approved street sheet: black crouch, rainbow-stripe sprint, spotted stand.
   They chase Perp Boy, crash him if they tag him, and score +150 FETCH! once when papered. */

import { AX, AY, DX, DY } from "../game/types";
import type { SoundName } from "../game/types";

export type PupVariant = "black" | "rainbow" | "spotted";
export type PupState = "idle" | "chase" | "fetch" | "happy" | "home";

export interface Pup {
  variant: PupVariant;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  state: PupState;
  dir: number;
  anim: number;
  barkT: number;
  barkN: number;
  chaseT: number;
  scored: boolean;
  bitten: boolean;
  fetchX: number;
  fetchY: number;
  yell: number;
  line: string;
  drawn: boolean;
}

interface FxPop { x: number; y: number; h: number; text: string; color: string; life: number; size?: number }
interface FxPart { x: number; y: number; h: number; vx: number; vy: number; vh: number; life: number; color: string; size: number }

export interface PupHost {
  px: number;
  py: number;
  score: number;
  pups: Pup[];
  pops: FxPop[];
  parts: FxPart[];
  invuln: number;
  crashT: number;
}

interface PaperShot { x: number; y: number; h: number; ground: boolean }

const AGGRO = 150;
const CHASE_SPEED = 104;
const FETCH_SPEED = 120;

/** Lawn and pavement spots, clear of mailboxes (x ≈ -11) and the riding line. */
export function pupSpots(stageId: number): { x: number; y: number }[] {
  return (SPOTS[stageId] || []).map((s) => ({ x: s.x, y: s.y }));
}

const SPOTS: Record<number, { x: number; y: number; variant: PupVariant }[]> = {
  1: [{ x: -78, y: 820, variant: "black" }],
  2: [
    { x: 30, y: 780, variant: "rainbow" },
    { x: -76, y: 1680, variant: "spotted" },
  ],
  3: [
    { x: -78, y: 900, variant: "black" },
    { x: 30, y: 1720, variant: "rainbow" },
  ],
  4: [
    { x: -76, y: 1200, variant: "black" },
    { x: 28, y: 1920, variant: "rainbow" },
  ],
  5: [
    { x: 30, y: 860, variant: "rainbow" },
    { x: 28, y: 1810, variant: "black" },
  ],
};

export function spawnPups(stageId: number): Pup[] {
  return (SPOTS[stageId] || []).map((s) => ({
    variant: s.variant,
    x: s.x,
    y: s.y,
    homeX: s.x,
    homeY: s.y,
    state: "idle",
    dir: s.x < 0 ? 1 : -1,
    anim: 0,
    barkT: 0.4,
    barkN: 0,
    chaseT: 0,
    scored: false,
    bitten: false,
    fetchX: s.x,
    fetchY: s.y,
    yell: 0,
    line: "",
    drawn: false,
  }));
}

function moveToward(o: { x: number; y: number }, tx: number, ty: number, step: number): void {
  const dx = tx - o.x;
  const dy = ty - o.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= step || d === 0) { o.x = tx; o.y = ty; return; }
  o.x += (dx / d) * step;
  o.y += (dy / d) * step;
}

function bark(g: PupHost, pup: Pup, sfx: (n: SoundName) => void, line: string): void {
  pup.line = line;
  pup.yell = 0.75;
  pup.barkN += 1;
  sfx("bark");
  g.pops.push({ x: pup.x, y: pup.y, h: 38, text: line, color: "#ffffff", life: 0.65, size: 11 });
}

export function updatePups(g: PupHost, dt: number, sfx: (n: SoundName) => void, crashed: boolean, onCrash: () => void): void {
  for (const pup of g.pups) {
    pup.anim += dt;
    if (pup.yell > 0) pup.yell -= dt;
    if (pup.state === "fetch") {
      pup.dir = pup.fetchX >= pup.x ? 1 : -1;
      moveToward(pup, pup.fetchX, pup.fetchY, FETCH_SPEED * dt);
      pup.barkT -= dt;
      if (pup.barkT <= 0) { pup.barkT = 0.55; bark(g, pup, sfx, "WOOF! FETCH!"); }
      const dx = pup.fetchX - pup.x;
      const dy = pup.fetchY - pup.y;
      if (dx * dx + dy * dy < 36) { pup.state = "happy"; pup.line = "WOOF! FETCH!"; pup.yell = 1.4; }
      continue;
    }
    if (pup.state === "happy") {
      pup.dir = pup.homeX < 0 ? 1 : -1;
      continue;
    }
    if (pup.state === "home") {
      moveToward(pup, pup.homeX, pup.homeY, 70 * dt);
      pup.dir = pup.homeX >= pup.x ? 1 : -1;
      if (Math.abs(pup.x - pup.homeX) < 1 && Math.abs(pup.y - pup.homeY) < 1) pup.state = "idle";
      continue;
    }
    if (pup.state === "idle") {
      pup.dir = pup.homeX < 0 ? 1 : -1;
      const ahead = pup.homeY - g.py;
      if (!pup.bitten && !pup.scored && !crashed && ahead < AGGRO && ahead > -12) {
        pup.state = "chase";
        pup.chaseT = 0;
        pup.barkT = 0;
      }
      continue;
    }
    pup.chaseT += dt;
    pup.dir = g.px >= pup.x ? 1 : -1;
    moveToward(pup, g.px, g.py + 6, CHASE_SPEED * dt);
    pup.barkT -= dt;
    if (pup.barkT <= 0) {
      pup.barkT = 0.7;
      bark(g, pup, sfx, pup.barkN % 2 === 0 ? "WOOF!" : "GOOD BOY!");
    }
    if (!crashed && g.invuln <= 0 && !pup.scored && Math.abs(g.px - pup.x) < 11 && Math.abs(g.py - pup.y) < 11) {
      pup.state = "home";
      pup.bitten = true;
      pup.chaseT = 0;
      onCrash();
      continue;
    }
    if (g.py - pup.y > 78 || pup.chaseT > 5.2) { pup.state = "home"; pup.chaseT = 0; }
  }
}

export function paperHitsPup(g: PupHost, p: PaperShot): boolean {
  if (p.ground || p.h <= 0 || p.h >= 52) return false;
  for (const pup of g.pups) {
    if (pup.scored || pup.state === "happy") continue;
    if (Math.abs(p.x - pup.x) >= 14 || Math.abs(p.y - pup.y) >= 14) continue;
    pup.scored = true;
    pup.bitten = true;
    pup.fetchX = p.x;
    pup.fetchY = p.y;
    pup.state = "fetch";
    pup.barkT = 0.15;
    pup.line = "WOOF! FETCH!";
    pup.yell = 1.6;
    g.score += 150;
    g.pops.push({ x: pup.x, y: pup.y, h: 56, text: "+150 FETCH!", color: "#ffd23f", life: 1.3, size: 13 });
    const cols = ["#ffd23f", "#ffffff", "#ff8c1a", "#3ccb4a", "#2f7df0"];
    for (let i = 0; i < 14; i++) {
      g.parts.push({
        x: pup.x, y: pup.y, h: 20,
        vx: (Math.random() - 0.5) * 100, vy: (Math.random() - 0.5) * 100,
        vh: 36 + Math.random() * 60, life: 0.5 + Math.random() * 0.35,
        color: cols[i % cols.length], size: 2,
      });
    }
    return true;
  }
  return false;
}

const PAL: Record<string, string> = {
  B: "#2a2a36",
  H: "#9aa0be",
  W: "#ffffff",
  e: "#3a3048",
  i: "#e7a0b8",
  Y: "#f8f8fc",
  Z: "#101018",
  N: "#0c0c12",
  P: "#ff6f91",
  S: "#f6c9a0",
  D: "#d99a6c",
  O: "#14141c",
  o: "#5a5a70",
  t: "#07070c",
  r: "#e0242e",
  U: "#f6f6fb",
  u: "#c6c6d6",
  s: "#1c1c26",
  "1": "#f03a3a",
  "2": "#ff8c1a",
  "3": "#ffe033",
  "4": "#3ccb4a",
  "5": "#2f7df0",
  "6": "#9a4fe0",
};

/* Crouch: hands-and-knees black PVC, floppy ears, rainbow collar, red lead, chunky boots. */
const CROUCH = [
  ".............ee........",
  "........ee..eiie.......",
  "...r......eBBBBee......",
  "..rr......BHBBBBYY.....",
  ".BBBB.....BBBBBYZZB....",
  "BBBBBB....BBBBBNNB.....",
  "BHHHHB....BBPPPB.......",
  ".BBBBBBBBBSSSSS........",
  "..BBBBBBBBSDDD.........",
  "...BB1123456...........",
  "..BB...BB..............",
  ".SOO...SBB.............",
  "oOOO..oOOO.............",
  ".tttt..ttt.............",
];

/* Sprint: hunched fetch stride, trainers, collar. Rainbow costumes stripe the torso. */
const SPRINT = [
  "................ee.....",
  ".........ee....eiie....",
  "........eBB...eBBBBe...",
  "......r.BHB...BBYYBB...",
  ".....BBBBBB...BBZZNB...",
  "....BBHHHHBB..BBNNB....",
  "....BBBBBBBBBBPPB......",
  ".....BBBBBBBSSSS.......",
  ".....1123456SDD........",
  "....BB....BBB..........",
  "...BB......SBB.........",
  "..OOO.....oOOO.........",
  ".oOOOo...oOOOO.........",
  "..tttt....ttttt........",
];

/* Upright beg: paws up, vinyl hood, collar, boots. Spotted costumes repaint the suit. */
const STAND = [
  "...ee.....ee...",
  "..eiie...eiie..",
  "..eBBBe.eBBBe..",
  "...BBBBBBBBB...",
  "...BYYBBBYYB...",
  "...BZZBBBZZB...",
  "...BBBNNNBB....",
  "...SSSPPPSS....",
  "....SSSSSS.....",
  "...11234566....",
  "....BBBBBB.....",
  "...BBBBBBBB....",
  "..SB......BS...",
  ".SSS......SSS..",
  "..BB......BB...",
  "..OO......OO...",
  ".oOO......OOo..",
  "..tt......tt...",
];

const RAINBOW = ["#f03a3a", "#ff8c1a", "#ffe033", "#3ccb4a", "#2f7df0", "#9a4fe0"];

function paint(rows: string[], variant: PupVariant): HTMLCanvasElement {
  const h = rows.length;
  const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const src = document.createElement("canvas");
  src.width = w;
  src.height = h;
  const g = src.getContext("2d");
  if (!g) return src;
  const body = (ch: string, x: number, y: number): string => {
    if (variant === "spotted" && (ch === "B" || ch === "H")) {
      const spot = ((x * 3 + y * 5) % 11) === 0 || ((x * 5 + y) % 13) === 0;
      if (spot) return "#1c1c26";
      return ch === "H" ? "#ffffff" : "#f3f3f8";
    }
    if (variant === "rainbow" && ch === "B" && y >= 4 && y <= 8) return RAINBOW[y % 6];
    if (variant === "spotted" && ch === "r") return "";
    return PAL[ch] || "";
  };
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row.charAt(x);
      if (ch === "." || ch === " ") continue;
      const col = body(ch, x, y);
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  const c = document.createElement("canvas");
  c.width = w + 2;
  c.height = h + 2;
  const o = c.getContext("2d");
  if (!o) return src;
  o.drawImage(src, 1, 1);
  const data = o.getImageData(0, 0, c.width, c.height);
  const pix = data.data;
  const alpha = new Uint8Array(c.width * c.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = pix[i * 4 + 3];
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && alpha[y * c.width + x] > 0;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (alpha[y * c.width + x] > 0) continue;
      if (!(on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) continue;
      const i = ((y * c.width) + x) * 4;
      pix[i] = 12; pix[i + 1] = 12; pix[i + 2] = 18; pix[i + 3] = 255;
    }
  }
  o.putImageData(data, 0, 0);
  return c;
}

const SPR: Partial<Record<string, HTMLCanvasElement>> = {};
function sprite(pose: "crouch" | "sprint" | "stand", variant: PupVariant): HTMLCanvasElement {
  const key = pose + ":" + variant;
  const hit = SPR[key];
  if (hit) return hit;
  const rows = pose === "stand" ? STAND : pose === "sprint" ? SPRINT : CROUCH;
  const c = paint(rows, variant);
  SPR[key] = c;
  return c;
}

function poseFor(pup: Pup): "crouch" | "sprint" | "stand" {
  if (pup.state === "chase" || pup.state === "fetch") return "sprint";
  if (pup.state === "happy") return "crouch";
  if (pup.variant === "spotted") return "stand";
  if (pup.variant === "rainbow") return "sprint";
  return "crouch";
}

function proj(x: number, y: number, h: number, cam: number): [number, number] {
  return [AX + x + (y - cam) * DX, AY + (y - cam) * DY - h];
}

function bubble(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, fg: string): void {
  ctx.font = "bold 8px monospace";
  const w = Math.ceil(ctx.measureText(s).width) + 8;
  const bx = Math.round(x - w / 2);
  const by = Math.round(y - 12);
  ctx.fillStyle = "#111118";
  ctx.fillRect(bx - 1, by - 1, w + 2, 13);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx, by, w, 11);
  ctx.fillRect(Math.round(x) - 1, by + 11, 3, 3);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s, Math.round(x), by + 6);
}

export function drawPup(ctx: CanvasRenderingContext2D, cam: number, pup: Pup, t: number): void {
  pup.drawn = true;
  const feet = proj(pup.x, pup.y, 0, cam);
  const bx = Math.round(feet[0]);
  const by = Math.round(feet[1]);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(bx, by, 12, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const pose = poseFor(pup);
  const s = sprite(pose, pup.variant);
  const hop = pup.state === "chase" || pup.state === "fetch" ? Math.round(Math.abs(Math.sin(pup.anim * 14)) * 3) : 0;
  if (!mk1PupArt(ctx, pup, bx, by - hop)) { // upgraded caricature pup (pixel pup until loaded); paper + bubble below still draw
    ctx.save();
    ctx.translate(bx, by - hop);
    if (pup.dir < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s, -s.width, -s.height * 2, s.width * 2, s.height * 2);
    const glossX = -s.width + 8 + Math.floor((t * 10) % Math.max(4, s.width - 6));
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(glossX, -s.height * 2 + 10, 2, 2);
    ctx.restore();
  }
  if (pup.variant === "black" && (pup.state === "idle" || pup.state === "happy") && pose === "crouch") {
    ctx.fillStyle = "#2a6ad8";
    ctx.fillRect(bx + (pup.dir < 0 ? -18 : 10), by - 4, 8, 4);
    ctx.fillStyle = "#9fd0ff";
    ctx.fillRect(bx + (pup.dir < 0 ? -17 : 11), by - 4, 3, 1);
  }
  if ((pup.state === "fetch" || pup.state === "happy") && pup.scored) {
    const px = bx + (pup.dir < 0 ? -8 : 6);
    const py = by - 20 - hop;
    ctx.fillStyle = "#f4f1e8";
    ctx.fillRect(px, py, 7, 4);
    ctx.fillStyle = "#e0242e";
    ctx.fillRect(px, py + 1, 7, 1);
  }
  if (pup.yell > 0 && pup.line) bubble(ctx, pup.line, bx, by - s.height * 2 - hop - 4, pup.line.indexOf("FETCH") >= 0 ? "#c47a00" : "#202028");
}
