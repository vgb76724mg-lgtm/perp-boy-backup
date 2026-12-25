/* ITCH LAWN DOGS (24 Dec 2026, Gavin: "Make itch go live too pls").
   Draw-only: the Mk 1 lawn dogs (sit on the lawn, chase Perp, trot back) are drawn with the cleaned Itch trot sheet
   (/assets/img/street/itch.png, read only) instead of the old grey pixel dog. Same frames, size (height 24), distance-timed
   steps, centre anchor and flip as the fixed mk1DogArt on the layout preview (commit 45020fd). Position, hitbox, shadow,
   barks and "WOOF!" bubbles are untouched. If the sheet has not loaded, or the owner dial sprites.itchLawnDog is off,
   the old pixel dog is drawn exactly as before. Nothing else from the preview caricature sweep is included. */
import { CAST_SHEETS } from "./castManifest";
import { ownerCfgOn } from "../tune/ownerConfig";

type Ctx = CanvasRenderingContext2D;
let ITCH: HTMLImageElement | null = null;
function itchImg(): HTMLImageElement | null {
  if (!ITCH) { ITCH = new Image(); ITCH.src = "/assets/img/street/itch.png"; }
  return ITCH.complete && ITCH.naturalWidth > 0 ? ITCH : null;
}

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

const HGT = 24;

/** lawn dog. sx = world-projected centre x, sy = feet. Returns true when the cleaned Itch was drawn. */
export function itchLawnDogArt(ctx: Ctx, d: { x: number; y: number; state: string; anim: number }, sx: number, sy: number): boolean {
  if (!ownerCfgOn("sprites.itchLawnDog")) return false;
  if (!ownerCfgOn("sprites.mk1Swap")) return false; // caricature sweep off = old pixel lawn dogs
  const sh = CAST_SHEETS["itch"]; const im = itchImg();
  if (!sh || !im) return false;
  const moving = d.state === "chase" || d.state === "back";
  const n = sh.frames || 8;
  const fr = (moving ? Math.floor(dist(d, d.x, d.y) / 3.2) % 8 : Math.floor(d.anim * 1.5) % 2 === 0 ? 0 : 1) % n;
  const k = HGT / sh.fh; const dw = sh.fw * k, dh = sh.fh * k;
  const flip = d.state === "back";
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.translate(Math.round(sx), Math.round(sy));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, fr * sh.fw, 0, sh.fw, sh.fh, -sh.ax * k, -sh.ay * k, dw, dh);
  ctx.restore();
  return true;
}
