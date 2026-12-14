import type { ShareData } from "./card";
import { fmtScore } from "./card";
/* Level-matched Daily Perp editions: headline, subline, quote and the photo cast.
   Mk 1 L1 = Bo in his SUIT; L2-5 = dressing gown + falling polka-dot pants; Paris L6-10 = Paris Bo.
   In-game satirical names only, all art is our own sprites. Kept in step with server/share.mjs EDITION_HEADLINES. */
export type Cast = { src: string; x: number; y: number; h: number }; // photo-relative: x, y, h as fractions of the photo height
export interface Edition { world: "mk1-suit" | "mk1-gown" | "paris" | "clear"; heads: [string, string][]; head: [string, string]; sub: string; quote: string; photo: string; bg: "street" | "paris"; cast: Cast[] }

const PERP = (x: number): Cast => ({ src: "/share/perp.webp", x, y: 0.31, h: 0.66 });
export function headIndex(score: number, n: number): number { return Math.floor(Math.max(0, score) / 10) % n; }

export function editionFor(d: ShareData): Edition {
  const s = fmtScore(d.score);
  let e: Omit<Edition, "head">;
  if (d.clear) e = {
    world: "clear", heads: [["FULL ROUND", "DELIVERED!"]],
    sub: "Rider delivers the lot for " + s + " as Paris looks away", quote: "\"Not again, sir,\" said Minder A, picking up the evidence.",
    photo: "Bo By-then, seconds before the incident.", bg: "paris", cast: [PERP(0.03), { src: "/share/pair_drop.webp", x: 0.4, y: 0.08, h: 0.9 }],
  };
  else if (d.level <= 1) e = {
    world: "mk1-suit", heads: [["BO BY-THEN", "SUITED & BOOTED"], ["SUIT YOURSELF,", "BO!"], ["BO'S BIG DAY", "OUT: CHAOS"]],
    sub: "Rider scores " + s + " on " + d.place + " as Bo shows off his best suit", quote: "\"Lovely suit, sir,\" said Minder A, nervously.",
    photo: "Bo By-then, suited and booted, before the round began.", bg: "street",
    cast: [PERP(0.03), { src: "/share/bo_suit.webp", x: 0.5, y: 0.05, h: 0.93 }, { src: "/share/minder_idle.webp", x: 0.96, y: 0.2, h: 0.78 }],
  };
  else if (d.level <= 5) e = {
    world: "mk1-gown", heads: [["BO'S PANTS:", "DOWN!"], ["GOWN & OUT!", "BO'S BAD DAY"], ["POLKA-DOT", "PANIC!"]],
    sub: "Rider scores " + s + " on " + d.place + " as Minder A looks away", quote: "\"Not again, sir,\" said Minder A, picking up the evidence.",
    photo: "Bo By-then, seconds before the incident.", bg: "street", cast: [PERP(0.03), { src: "/share/pair_drop.webp", x: 0.4, y: 0.08, h: 0.9 }],
  };
  else e = {
    world: "paris", heads: [["SACRÉ BLEU,", "BO!"], ["OOH LA LA!", "BO IN PARIS"], ["ZUT ALORS!", "PANTS AU REVOIR"]],
    sub: "Rider scores " + s + " in Paris as Monsieur Mackerel smells something fishy", quote: "\"Non, non, non,\" said Madame Le Biro.",
    photo: "Bo By-then in Paris, moments before the pants left the building.", bg: "paris",
    cast: [PERP(0.03), { src: "/share/paris_bo.webp", x: 0.5, y: 0.1, h: 0.86 }, { src: "/share/minder_idle.webp", x: 0.96, y: 0.2, h: 0.78 }],
  };
  return { ...e, head: e.heads[headIndex(d.score, e.heads.length)] };
}

/** A plain British terraced street drawn in code (Mk 1 photo backdrop; no outside art). */
export function drawStreet(p: CanvasRenderingContext2D, w: number, h: number): void {
  const sky = p.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, "#9fb6cc"); sky.addColorStop(1, "#d9e2ea");
  p.fillStyle = sky; p.fillRect(0, 0, w, h);
  const bw = Math.max(60, w / 4.2), top = h * 0.16, base = h * 0.72;
  for (let i = 0, x = -bw * 0.3; x < w; i++, x += bw) {
    p.fillStyle = i % 2 ? "#8c4a36" : "#9a553e"; p.fillRect(x, top + (i % 3) * 6, bw - 2, base - top);
    p.fillStyle = "#5b5f66"; p.fillRect(x - 4, top + (i % 3) * 6 - 10, bw + 6, 12);
    p.fillStyle = "#3b3f46"; p.fillRect(x + bw * 0.55, top - 30 + (i % 3) * 6, 14, 24);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const wx = x + 10 + c * (bw * 0.45), wy = top + 26 + r * ((base - top) * 0.42);
      p.fillStyle = "#e9edf0"; p.fillRect(wx, wy, bw * 0.3, (base - top) * 0.24);
      p.fillStyle = "#6c8aa3"; p.fillRect(wx + 3, wy + 3, bw * 0.3 - 6, (base - top) * 0.24 - 6);
    }
    p.fillStyle = "#2d3a52"; p.fillRect(x + bw * 0.38, base - (base - top) * 0.3, bw * 0.2, (base - top) * 0.3);
  }
  p.fillStyle = "#b9b4aa"; p.fillRect(0, base, w, h * 0.1);
  p.fillStyle = "#55565a"; p.fillRect(0, base + h * 0.1, w, h);
  p.fillStyle = "#e8e3d0"; for (let x = 10; x < w; x += 60) p.fillRect(x, base + h * 0.2, 30, 4);
}
let streetUrl = "";
export function streetDataUrl(): string {
  if (!streetUrl && typeof document !== "undefined") {
    const c = document.createElement("canvas"); c.width = 384; c.height = 200; const p = c.getContext("2d");
    if (p) { drawStreet(p, 384, 200); streetUrl = c.toDataURL("image/jpeg", 0.85); }
  }
  return streetUrl;
}
