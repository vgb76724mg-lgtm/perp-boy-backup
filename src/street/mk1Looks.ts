/* MK 1 CARICATURE SWEEP (17 Dec 2026, Gavin t1981u "updated old pixelated sprites on this Mk please", t1982u "We have a Biden").
   Draw-only replacements for the old blocky pixel characters still drawn on Mk 1 Levels 1-5, using the upgraded caricature art already on disk:
   - Old Bo ("Biden") old fellas -> Old Bo By-then bo2_l1 (the Paris / Round 2 approved caricature), gentle 2-frame step bob
   - cop, plasterer, dog walker, warden, YouTuber, pub mate, tracksuit (jogger), granny, goth, trolley, clown, guard dog -> the Wave 1 / Wave 2
     8-frame walk strips in /assets/img/street (steps locked to distance walked)
   - lawn dogs -> cleaned Itch trot frames (read only; itch_sit.png / cast_dog.png untouched)
   Every caller keeps its own position, hitbox, bubbles, labels and state effects; if an image has not loaded the old sprite is drawn as before.
   Owner dial "sprites.mk1Swap" (PIN dock) turns the sweep off to compare with the old pixels. Mk 1 only. */
import { CAST_SHEETS } from "./castManifest";
import { ownerCfgOn } from "../tune/ownerConfig";

type Ctx = CanvasRenderingContext2D;
const IMG = new Map<string, HTMLImageElement>();
function img(file: string): HTMLImageElement | null {
  let im = IMG.get(file);
  if (!im) { im = new Image(); im.src = file; IMG.set(file, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
const on = (): boolean => ownerCfgOn("sprites.mk1Swap");

/* hazard kind -> street strip id (+ drawn height in game px) */
const MAP: Record<string, { id: string; h: number; flipArt?: boolean }> = {
  cop: { id: "cop", h: 48 },
  plasterer: { id: "gav", h: 48 },
  dogwalker: { id: "dogwalker", h: 46 },
  warden: { id: "warden", h: 48 },
  youtuber: { id: "youtuber1", h: 48 },
  pubmate: { id: "pubmate", h: 48 },
  tracksuit: { id: "jogger", h: 48 },
  granny: { id: "granny", h: 44 },
  goth: { id: "goth", h: 48 },
  trolley: { id: "trolley", h: 44 },
  clown: { id: "clown", h: 48 },
  guard: { id: "guarddog", h: 28 },
};
export const MK1_SWAPPED_KINDS = Object.keys(MAP);

interface Track { x: number; y: number; d: number }
const TR = new WeakMap<object, Track>();
function dist(o: object, x: number, y: number): number {
  let s = TR.get(o);
  if (!s) { s = { x, y, d: 0 }; TR.set(o, s); return 0; }
  const dd = Math.hypot(x - s.x, y - s.y);
  if (dd < 30) s.d += dd;
  s.x = x; s.y = y;
  return s.d;
}

function strip(ctx: Ctx, id: string, frame: number, cx: number, by: number, hgt: number, flip: boolean, rot = 0): boolean {
  const sh = CAST_SHEETS[id]; const im = img("/assets/img/street/" + id + ".png");
  if (!sh || !im) return false;
  const n = sh.frames || 8; const f = ((frame % n) + n) % n;
  const k = hgt / sh.fh; const dw = sh.fw * k, dh = sh.fh * k;
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.translate(Math.round(cx), Math.round(by));
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, f * sh.fw, 0, sh.fw, sh.fh, -(flip ? (sh.fw - sh.ax) : sh.ax) * k, -sh.ay * k, dw, dh);
  ctx.restore();
  return true;
}

/** hazard characters. bx = old pixel right edge anchor, by = feet. Returns true when the caricature was drawn. */
export function mk1HazardArt(ctx: Ctx, h: { kind: string; x: number; y: number; dir: number; t: number }, bx: number, by: number, hop = 0): boolean {
  if (!on()) return false;
  const m = MAP[h.kind]; if (!m) return false;
  const sh = CAST_SHEETS[m.id]; if (!sh) return false;
  const d = dist(h, h.x, h.y);
  const k = m.h / sh.fh;
  const fr = h.kind === "clown" ? Math.floor(h.t * 6) % 8 : Math.floor(d / Math.max(0.5, sh.adv * k)) % 8;
  const flip = h.kind === "dogwalker" ? true : h.kind === "trolley" || h.kind === "youtuber" ? false : h.dir < 0;
  return strip(ctx, m.id, fr, bx - 12, by - hop, m.h, flip);
}

/* Old Bo By-then */
const BO_H = 54;
export function mk1BoArt(ctx: Ctx, m: { x: number; y: number; dir: number; anim: number; stun: number }, bx: number, by: number, rot = 0): boolean {
  if (!on()) return false;
  const im = img("/assets/img/bo2_l1.png"); if (!im) return false;
  const k = BO_H / im.naturalHeight; const dw = im.naturalWidth * k;
  const step = Math.floor(m.anim * 4) % 2;
  const bob = rot === 0 && m.stun <= 0 && step === 1 ? -1.5 : 0;
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.translate(Math.round(bx - 16), Math.round(by + bob));
  if (rot) ctx.rotate(rot);
  if (m.dir < 0) ctx.scale(-1, 1); // bo2_l1 faces right
  const lean = rot === 0 && step === 1 ? 0.02 : 0; if (lean) ctx.rotate(lean);
  ctx.drawImage(im, -dw / 2, -BO_H, dw, BO_H);
  ctx.restore();
  return true;
}
export function mk1BoTop(): number { return BO_H; }

/* lawn dogs: cleaned Itch */
export function mk1DogArt(ctx: Ctx, d: { x: number; y: number; state: string; anim: number }, sx: number, sy: number): boolean {
  if (!on()) return false;
  if (!ownerCfgOn("sprites.itchLawnDog")) return false; // live owner dial still turns the cleaned Itch lawn dog off
  const moving = d.state === "chase" || d.state === "back";
  const fr = moving ? Math.floor(dist(d, d.x, d.y) / 3.2) % 8 : Math.floor(d.anim * 1.5) % 2 === 0 ? 0 : 1;
  return strip(ctx, "itch", fr, sx - 8, sy, 24, d.state === "back");
}

/* pavement pups: upgraded Wave 1 pup strips (jack russell / beagle) */
const PUP_TR = new WeakMap<object, { x: number; y: number; d: number }>();
export function mk1PupArt(ctx: Ctx, pup: { x: number; y: number; dir: number; state: string; variant: string }, bx: number, by: number): boolean {
  if (!on()) return false;
  const id = pup.variant === "spotted" ? "pups_beagle" : "pups_jr";
  const sh = CAST_SHEETS[id]; if (!sh) return false;
  let s = PUP_TR.get(pup); if (!s) { s = { x: pup.x, y: pup.y, d: 0 }; PUP_TR.set(pup, s); }
  const dd = Math.hypot(pup.x - s.x, pup.y - s.y); if (dd < 30) s.d += dd; s.x = pup.x; s.y = pup.y;
  const k = 26 / sh.fh;
  const moving = pup.state === "chase" || pup.state === "fetch" || pup.state === "home";
  const fr = moving ? Math.floor(s.d / Math.max(0.5, sh.adv * k)) % 8 : 0;
  return strip(ctx, id, fr, bx, by, 26, pup.dir < 0);
}
