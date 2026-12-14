/* PREVIEW ONLY (branch gimp-tester): SPRITE SWAP REGISTRY ("drop them through the toolbox").
   Drop-in replacements live here, in ONE place. Level data (the bones) is untouched.
   Each swap is one line: set it to false (or "" for the gimps) and the old sprite is back.
   Paris (L6-10) cast already had the full caricature makeover, so only the gimps are swapped here. */

import { GIMP, drawGimp, mixedLook } from "../npcs/gimpTester";

type Ctx = CanvasRenderingContext2D;
interface H { kind: string; x: number; y: number; t: number; dir: number }

/* ---- GIMPS: tester looks via ?gimp=A|B|C (no query = current sprites) ---- */
export const SWAP_GIMPS = true;

/* ---- UNFINISHED UK SPRITES -> approved Old Bo caricature set + walk rig ---- */
export const SWAP_KAREN = false;    // UK Karen: pixel -> cast_karen caricature, brisk walk
export const SWAP_SKATER = false;   // UK skater: pixel -> cast_blader caricature
export const SWAP_TINFOIL = false;  // UK Tinfoil Guy: pixel -> cast_tinfoil caricature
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
  return false;
}
