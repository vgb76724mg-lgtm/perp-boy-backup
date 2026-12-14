/* Clowns and burning fire drums ramp from Level 3.
   British street kit (wheelie bins, cones, roadworks barriers) is rolled fresh every run. */

import type { HzSpawn, StageConfig } from "../game/types";
import { LOT, MAIL_X, MAIL_Y } from "../game/types";
import { pupSpots } from "./pavementPup";

export type StreetKind = "wheelie" | "cone" | "works";

/** 0, 0, 1, 2, 4 from Level 1. Pavement, clear of Karens, pups, flags, and Antifa. */
const CLOWNS: Record<number, HzSpawn[]> = {
  3: [{ kind: "clown", x: 18, y: 1840 }],
  4: [
    { kind: "clown", x: 20, y: 300 },
    { kind: "clown", x: 22, y: 1180 },
  ],
  5: [
    { kind: "clown", x: 16, y: 390 },
    { kind: "clown", x: 16, y: 1230 },
    { kind: "clown", x: 16, y: 2340 },
  ],
};

/** Same ramp. Kerb / road-edge so a riding line stays open. */
const DRUMS: Record<number, HzSpawn[]> = {
  3: [{ kind: "drum", x: 36, y: 980 }],
  4: [
    { kind: "drum", x: 36, y: 240 },
    { kind: "drum", x: 40, y: 1500 },
  ],
  5: [
    { kind: "drum", x: 44, y: 805 },
    { kind: "drum", x: 44, y: 1335 },
    { kind: "drum", x: 44, y: 1955 },
    { kind: "drum", x: 44, y: 2410 },
  ],
};

const STREET_COUNTS = [2, 4, 6, 6, 8]; // L4 8->6, L5 11->8 (Gavin 12:07 AM: thin by a few)

/** Lawn flagpoles, mirrored from the level layout so a bin never sits on a pole. */
const FLAGS: Record<number, number[]> = {
  1: [1213],
  2: [453, 1204],
  3: [453, 1023, 1593],
  4: [263, 651, 1023, 1778, 2163],
  5: [263, 632, 833, 1023, 1413, 1783, 2166],
};

export function withParade(st: StageConfig): StageConfig {
  const hazards = st.hazards.filter((h) => h.kind !== "clown" && h.kind !== "drum");
  return {
    ...st,
    hazards: [...hazards, ...(CLOWNS[st.id] || []), ...(DRUMS[st.id] || [])],
  };
}

interface Spot { x: number; y: number }

function reserved(st: StageConfig): Spot[] {
  const out: Spot[] = [];
  for (const h of st.hazards) out.push({ x: h.x, y: h.y });
  for (const o of st.oldMen) out.push({ x: 14, y: o.y });
  for (const p of pupSpots(st.id)) out.push(p);
  for (const y of FLAGS[st.id] || []) out.push({ x: -44, y });
  for (let i = 0; i < st.lots.length; i++) {
    const shift = st.mailShift.filter((m) => m.lot === i);
    const dx = shift.reduce((v, m) => v + m.dx, 0);
    const dy = shift.reduce((v, m) => v + m.dy, 0);
    out.push({ x: MAIL_X + dx, y: st.firstLot + i * LOT + MAIL_Y + dy });
  }
  const finish = st.firstLot + st.lots.length * LOT + 60;
  out.push({ x: 40, y: finish });
  out.push({ x: 0, y: finish + 130 });
  return out;
}

function blocked(x: number, y: number, spots: Spot[]): boolean {
  for (const s of spots) {
    const dx = Math.abs(x - s.x);
    const dy = Math.abs(y - s.y);
    if (dy < 58 && dx < 20) return true;
  }
  return false;
}

/** A fresh mix of wheelie bins, cones, and sawhorse barriers. One obstacle per stretch, so a lane stays open. */
export function rollBritish(st: StageConfig): HzSpawn[] {
  const n = STREET_COUNTS[st.id - 1] || 0;
  const bag: StreetKind[] = [];
  const cycle: StreetKind[] = ["wheelie", "cone", "works"];
  while (bag.length < n) bag.push(...cycle);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = bag[i];
    bag[i] = bag[j];
    bag[j] = t;
  }
  const taken = reserved(st);
  const placed: HzSpawn[] = [];
  const finish = st.firstLot + st.lots.length * LOT + 60;
  const lanes = [6, 32, 58, 86];
  const trySpot = (kind: StreetKind, x: number, y: number): boolean => {
    if (y > finish - 140 || y < 240) return false;
    if (placed.some((p) => Math.abs(p.y - y) < 84)) return false;
    if (blocked(x, y, taken)) return false;
    placed.push({ kind, x, y });
    return true;
  };
  let guard = 0;
  while (placed.length < n && guard < 2500) {
    guard += 1;
    const kind = bag[placed.length];
    // Sawhorses sit on one side only: pavement (pass on the road) or the far lane (pass on the pavement).
    const x = kind === "works" ? (Math.random() < 0.5 ? 12 : 86) : lanes[Math.floor(Math.random() * lanes.length)];
    const y = Math.round(260 + Math.random() * (finish - 460));
    trySpot(kind, x, y);
  }
  // If the street is crowded, walk a fixed kerb/road grid so the count still lands.
  for (let y = 280; placed.length < n && y < finish - 140; y += 90) {
    const kind = bag[placed.length];
    const x = kind === "works" ? 86 : 58;
    trySpot(kind, x, y);
  }
  return placed;
}

const BIN = ["#2c3138", "#1e7a3a", "#1d4e86"];
const BIN_LID = ["#3e4652", "#2f9a4e", "#2f6cb0"];

export function drawWheelie(ctx: CanvasRenderingContext2D, bx: number, by: number, variant: number, wobble: number): void {
  const shake = wobble > 0 ? Math.round(Math.sin(wobble * 40) * 2) : 0;
  const x = bx + shake;
  const body = BIN[variant % 3];
  const lid = BIN_LID[variant % 3];
  ctx.fillStyle = "#141418";
  ctx.fillRect(x - 7, by - 5, 4, 4);
  ctx.fillRect(x + 3, by - 5, 4, 4);
  ctx.fillStyle = "#6a6a72";
  ctx.fillRect(x - 6, by - 4, 2, 2);
  ctx.fillRect(x + 4, by - 4, 2, 2);
  ctx.fillStyle = body;
  ctx.fillRect(x - 8, by - 20, 16, 16);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(x - 7, by - 19, 3, 12);
  ctx.fillStyle = "#101014";
  ctx.fillRect(x - 8, by - 20, 16, 1);
  ctx.fillStyle = lid;
  ctx.fillRect(x - 9, by - 24, 18, 5);
  ctx.fillStyle = "#f2f2f4";
  ctx.fillRect(x - 8, by - 23, 6, 1);
  ctx.fillStyle = "#1a1a1e";
  ctx.fillRect(x + 4, by - 23, 3, 2);
}

export function drawCone(ctx: CanvasRenderingContext2D, bx: number, by: number, wobble: number): void {
  const shake = wobble > 0 ? Math.round(Math.sin(wobble * 46) * 2) : 0;
  const x = bx + shake;
  ctx.fillStyle = "#ff7a14";
  ctx.fillRect(x - 6, by - 4, 12, 3);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - 5, by - 7, 10, 2);
  ctx.fillStyle = "#ff7a14";
  ctx.fillRect(x - 4, by - 13, 8, 6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x - 3, by - 15, 6, 2);
  ctx.fillStyle = "#ff7a14";
  ctx.fillRect(x - 2, by - 21, 4, 6);
  ctx.fillStyle = "#ffd2a8";
  ctx.fillRect(x - 1, by - 20, 1, 4);
}

export function drawWorks(ctx: CanvasRenderingContext2D, bx: number, by: number, wobble: number): void {
  const shake = wobble > 0 ? Math.round(Math.sin(wobble * 36) * 1) : 0;
  const x = bx + shake;
  ctx.fillStyle = "#2a2418";
  ctx.fillRect(x - 14, by - 12, 2, 12);
  ctx.fillRect(x + 12, by - 12, 2, 12);
  ctx.fillRect(x - 10, by - 10, 2, 8);
  ctx.fillRect(x + 8, by - 10, 2, 8);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#ffd23f" : "#161616";
    ctx.fillRect(x - 14 + i * 3, by - 16, 3, 5);
  }
  ctx.fillStyle = "#fff4c0";
  ctx.fillRect(x - 14, by - 16, 9, 1);
}
