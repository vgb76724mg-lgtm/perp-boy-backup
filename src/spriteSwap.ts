/* PREVIEW ONLY (branch gimp-tester): SPRITE SWAP REGISTRY ("drop them through the toolbox").
   Drop-in replacements live here, in ONE place. Level data (the bones) is untouched.
   Each swap is one line: set it to false (or "" for the gimps) and the old sprite is back.
   UK (L1-5) street people are still the old pixel sprites; the unfinished ones listed below get the approved caricature + dot-study walk rig. */

import { GIMP, drawGimp, mixedLook } from "./npcs/gimpTester";
import { drawCastWalk, travelFlip, preloadCast } from "./paris/game/engine";

type Ctx = CanvasRenderingContext2D;
interface H { kind: string; x: number; y: number; t: number; dir: number }

/* ---- GIMPS: tester looks via ?gimp=A|B|C (no query = current sprites) ---- */
export const SWAP_GIMPS = true;

/* ---- UNFINISHED UK SPRITES -> approved Old Bo caricature set + walk rig ---- */
export const SWAP_KAREN = true;    // UK Karen: pixel -> cast_karen caricature, brisk walk
export const SWAP_SKATER = true;   // UK skater: pixel -> cast_blader caricature
export const SWAP_TINFOIL = true;  // UK Tinfoil Guy: pixel -> cast_tinfoil caricature
// UK cop stays: its caricature would be the French gendarme. Granny, warden, youtuber, dog walker, clown: no caricature yet.

const UK_CAST: Record<string, { on: boolean; cast: string; halfW: number }> = {
  karen: { on: SWAP_KAREN, cast: "man3", halfW: 13 },
  skater: { on: SWAP_SKATER, cast: "skater", halfW: 12 },
  tinfoil: { on: SWAP_TINFOIL, cast: "tinfoil", halfW: 12 },
};
let preloaded = false;

/** returns true when a replacement was drawn (caller then skips only the old sprite body) */
export function swapSprite(ctx: Ctx, bx: number, by: number, h: H, t: number, cam: number): boolean {
  if (SWAP_GIMPS && (h.kind === "dopeyPink" || h.kind === "dopeyGreen")) { drawGimp(ctx, GIMP || mixedLook(h), bx, by, h, t); return true; } // preview: mixed A/B/C at random; ?gimp=A|B|C forces one look
  const u = UK_CAST[h.kind];
  if (!u || !u.on) return false;
  if (!preloaded) { preloaded = true; preloadCast(); }
  // old pixel sprites are anchored on their right edge (bx); caricatures are centred, so centre on the old footprint
  const cx = bx - u.halfW;
  const flip = travelFlip(h, h.x, h.y, cam, h.dir < 0);
  return drawCastWalk(ctx, u.cast, cx, by, flip, h, h.x, h.y);
}
