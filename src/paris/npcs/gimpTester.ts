/* PREVIEW ONLY (branch gimp-tester). See spriteSwap.ts for the drop-in registry.
   Gavin's "gimps" = the dopeyPink / dopeyGreen pair on UK Level 5. ?gimp=A|B|C swaps them for a cartoon
   person in a tight shiny black PVC bodysuit, with an original goofy out-of-sync jig.
   Walk uses the toolbox dot-study walk curves (walk_cycles: WK_DX foot travel, WK_LIFT foot lift, WK_BOB).
   Visual only: hitboxes, movement and scoring untouched. Family-friendly, fully covered, no logos. */

export type GimpLook = "" | "A" | "B" | "C";
const LOOKS: GimpLook[] = ["A", "B", "C"];
const MIXED: WeakMap<object, GimpLook> = new WeakMap<object, GimpLook>();
/** preview default: each gimp gets a random look the first time it is drawn (once per spawn) */
export function mixedLook(h: object): GimpLook {
  let l = MIXED.get(h);
  if (!l) { l = LOOKS[Math.floor(Math.random() * 3)]; MIXED.set(h, l); }
  return l;
}
export const GIMP: GimpLook = (() => {
  try {
    const v = (new URLSearchParams(window.location.search).get("gimp") || "").toUpperCase();
    return v === "A" || v === "B" || v === "C" ? v : "";
  } catch { return ""; }
})();

/* Owner dial (behind the Owner PIN, Settings): how often the idle dance bursts happen. 1 = default,
   0 = no idle bursts (pair dances still happen), 3 = nearly always. Saved on this phone only. */
export const GIMP_DANCE_KEY = "pb_gimp_dance_freq_v1";
export function gimpDanceFreq(): number {
  try {
    const q = new URLSearchParams(window.location.search).get("gimpdance");
    const v = q !== null ? Number(q) : Number(localStorage.getItem(GIMP_DANCE_KEY) ?? "1");
    return Number.isFinite(v) ? Math.min(3, Math.max(0, v)) : 1;
  } catch { return 1; }
}
export function setGimpDanceFreq(v: number): void {
  try { localStorage.setItem(GIMP_DANCE_KEY, String(Math.min(3, Math.max(0, v)))); } catch { /* ignore */ }
}

// toolbox walk-lab curves, 32 samples per cycle
const WK_DX = [-0.631,-0.498,-0.361,-0.222,-0.088,0.036,0.139,0.209,0.233,0.205,0.124,0.002,-0.141,-0.283,-0.403,-0.488,-0.536,-0.553,-0.551,-0.547,-0.557,-0.593,-0.658,-0.744,-0.837,-0.919,-0.976,-1.000,-0.987,-0.938,-0.857,-0.752];
const WK_LIFT = [0.472,0.379,0.322,0.287,0.258,0.223,0.180,0.130,0.077,0.029,0.000,0.013,0.087,0.216,0.360,0.466,0.496,0.450,0.359,0.270,0.218,0.224,0.293,0.423,0.598,0.781,0.928,1.000,0.982,0.887,0.747,0.599];
const WK_BOB = [-0.219,0.028,0.239,0.395,0.491,0.535,0.539,0.521,0.498,0.479,0.467,0.461,0.455,0.443,0.421,0.388,0.345,0.292,0.226,0.144,0.039,-0.093,-0.253,-0.435,-0.625,-0.799,-0.932,-1.000,-0.986,-0.885,-0.707,-0.475];
function wk(a: number[], ph: number): number { const n = a.length, f = (((ph % 1) + 1) % 1) * n, i = Math.floor(f), t = f - i; return a[i % n] * (1 - t) + a[(i + 1) % n] * t; }

interface Seen { x: number; y: number; face: number; ph: number }
const SEEN: WeakMap<object, Seen> = new WeakMap<object, Seen>();
let CUR: Seen[] = [];
let PREV: Seen[] = [];
let LAST_T = -1;

const OUT = "#6f6f92";      // lilac rim so the black suit reads on dusk pavement
const PVC = "#14141c", PVC_MID = "#2a2a3a", PVC_HI = "#5c5c80", SHINE = "#d8d8f4";

function r(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

export function drawGimp(ctx: CanvasRenderingContext2D, look: GimpLook, bx: number, by: number, h: { x: number; y: number; t: number; kind: string }, t: number): void {
  if (t !== LAST_T) { PREV = CUR; CUR = []; LAST_T = t; }
  let s = SEEN.get(h);
  if (!s) { s = { x: h.x, y: h.y, face: 1, ph: h.kind === "dopeyPink" ? 0 : 0.37 }; SEEN.set(h, s); }
  const dx = h.x - s.x;
  if (Math.abs(dx) > 0.005) { s.face = dx > 0 ? 1 : -1; s.ph += Math.abs(dx) / 22; } // gait phase from distance walked
  s.x = h.x; s.y = h.y;
  CUR.push(s);
  const pair = PREV.some((o) => o !== s && Math.hypot(o.x - h.x, o.y - h.y) < 48);

  const freq = gimpDanceFreq();
  const period = 6;
  const burstLen = Math.min(period - 0.4, 1.6 * freq);
  const cyc = (h.t + h.y * 0.013) % period;
  const burst = freq > 0 && cyc < burstLen ? Math.min(1, Math.min(cyc, burstLen - cyc) * 4) : 0;
  const d = pair ? 1 : burst;

  const seed = h.kind === "dopeyPink" ? 0 : 1.9; // out of sync with its partner
  const tt = h.t;
  const ph = s.ph;
  // dance parts, each on its own wonky rhythm
  const flapL = Math.sin(tt * 9 + seed);
  const flapR = Math.sin(tt * 9 + seed + 2.1 + (seed ? 0.7 : 0));
  const knee = d * Math.sin(tt * 11 + seed * 1.3);
  const jig = d * Math.abs(Math.sin(tt * 6 + seed));
  const headBob = d * Math.sin(tt * 8 + seed + 1) * 1.6;
  const headTilt = d * Math.sin(tt * 5 + seed) * 0.2;
  const hop = jig * 2;
  const bob = -(wk(WK_BOB, ph * 2) * 0.5 + 0.5) * 1.2 * (1 - d) - jig * 1.2;

  const cx = bx - 12; // same anchor as the old sprite (drawn to the left of bx)
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(by - hop));
  ctx.scale(0.74, 0.74); // match the old dopey sprite height (~26 px)
  ctx.scale(s.face, 1);

  // legs: dot-study walk (foot travel + lift), wobbling knees when dancing
  const legLen = 10;
  for (const [side, q] of [[-1, ph], [1, ph + 0.5]] as [number, number][]) {
    const fdx = (1 - d) * wk(WK_DX, q) * 2.6 + (side < 0 ? knee * 1.6 : -knee * 1.6);
    const lift = (1 - d) * wk(WK_LIFT, q) * 1.8 + d * (side < 0 ? Math.max(0, knee) : Math.max(0, -knee)) * 2;
    const lx = side < 0 ? -6 : 1;
    r(ctx, lx + fdx - 1, -13 + bob * 0.5, 6, legLen - lift + 1, OUT);
    r(ctx, lx + fdx, -12 + bob * 0.5, 4, legLen - lift - 1, PVC);
    r(ctx, lx + fdx, -11 + bob * 0.5, 1, 6, PVC_HI);
    r(ctx, lx + fdx - 1, -4 - lift, 7, 4, OUT);
    r(ctx, lx + fdx, -3 - lift, 5, 2, PVC_MID);
    r(ctx, lx + fdx + 3, -3 - lift, 2, 1, SHINE);
  }

  // torso: tight shiny bodysuit
  const ty = -28 + bob;
  r(ctx, -8, ty - 1, 16, 17, OUT);
  r(ctx, -7, ty, 14, 15, PVC);
  r(ctx, -6, ty + 1, 2, 12, PVC_HI);
  r(ctx, -6, ty + 2, 1, 6, SHINE);
  r(ctx, 4, ty + 1, 2, 12, PVC_MID);
  r(ctx, -1, ty + 1, 1, 13, "#44445c"); // zip line
  r(ctx, 0, ty + 1, 1, 1, SHINE);
  r(ctx, -7, ty + 13, 14, 2, "#0b0b12");

  // arms: walk swing, or floppy flaps when dancing
  const arm = (side: number, fl: number): void => {
    const ax = side < 0 ? -11 : 7;
    const swing = (1 - d) * side * wk(WK_DX, ph + (side < 0 ? 0.5 : 0)) * 2;
    const up = d * (5 + fl * 7);
    const ay = ty + 2 - up + swing;
    r(ctx, ax - 1, ay - 1, 6, 12, OUT);
    r(ctx, ax, ay, 4, 10, PVC);
    r(ctx, ax, ay + 1, 1, 6, PVC_HI);
    r(ctx, ax - 1, ay + 9, 6, 4, OUT); r(ctx, ax, ay + 10, 4, 2, PVC_MID);
  };
  arm(-1, flapL);
  arm(1, flapR);

  // head / hood
  ctx.save();
  ctx.translate(0, ty + headBob);
  ctx.rotate(headTilt);
  r(ctx, -7, -14, 14, 15, OUT);
  r(ctx, -6, -13, 12, 13, PVC);
  r(ctx, -5, -12, 2, 7, PVC_HI);
  r(ctx, -5, -12, 1, 3, SHINE);
  if (look === "A") { // full hood, zip mouth
    r(ctx, -4, -9, 4, 2, "#e6ecff"); r(ctx, 1, -9, 4, 2, "#e6ecff");
    r(ctx, -3, -9, 1, 2, "#20202c"); r(ctx, 2, -9, 1, 2, "#20202c");
    r(ctx, -4, -4, 8, 1, "#9a9abc");
    for (let i = -4; i < 4; i += 2) r(ctx, i, -5, 1, 1, "#c8c8e8");
    r(ctx, 3, -4, 1, 2, "#f0f0ff");
  } else if (look === "B") { // hood with round goggle eyes
    r(ctx, -6, -10, 6, 6, OUT); r(ctx, 1, -10, 6, 6, OUT);
    r(ctx, -5, -9, 4, 4, "#e8f4ff"); r(ctx, 2, -9, 4, 4, "#e8f4ff");
    const gl = Math.round(wk(WK_DX, ph) * 0.8);
    r(ctx, -3 + gl, -8, 1, 2, "#101018"); r(ctx, 4 + gl, -8, 1, 2, "#101018");
    r(ctx, -4, -9, 1, 1, "#ffffff");
    r(ctx, 0, -8, 1, 1, "#3a3a4e");
    r(ctx, -2, -3, 5, 1, "#4a4a66");
  } else { // open-face hood, exaggerated cheeky grin
    r(ctx, -4, -10, 9, 8, OUT);
    r(ctx, -4, -10, 8, 7, "#f1c39a");
    r(ctx, -3, -9, 2, 2, "#ffffff"); r(ctx, 2, -9, 2, 2, "#ffffff");
    r(ctx, -2, -9, 1, 2, "#101018"); r(ctx, 3, -9, 1, 2, "#101018");
    r(ctx, -3, -6, 7, 2, "#7a1a2a");
    r(ctx, -3, -6, 7, 1, "#ffffff");
    r(ctx, 4, -7, 1, 1, "#e8907a");
  }
  // tuft of the gimp's original hair poking out of the top of the hood, with off-colour speckle dots
  const pink = h.kind === "dopeyPink";
  const hair = pink ? "#ff4fd0" : "#3ee84a", hairLo = pink ? "#b82a96" : "#1f9a30", hairHi = pink ? "#ffc2ee" : "#b8ffc0";
  r(ctx, -3, -18, 6, 5, OUT);
  r(ctx, -2, -17, 4, 4, hair); r(ctx, 1, -19, 2, 3, hair); r(ctx, -4, -16, 2, 2, hair);
  r(ctx, -1, -16, 1, 1, hairLo); r(ctx, 1, -15, 1, 1, hairHi); r(ctx, -2, -14, 1, 1, hairHi); r(ctx, 0, -17, 1, 1, hairLo);
  ctx.restore();
  ctx.restore();

  // keep the old floating "?" so it still reads as the same daft pair
  ctx.font = "bold 12px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  const qb = Math.round(Math.sin(tt * 4) * 2) - Math.round(hop);
  ctx.lineWidth = 3; ctx.strokeStyle = "#111118";
  ctx.strokeText("?", cx, by - 46 + qb); ctx.fillStyle = h.kind === "dopeyPink" ? "#ff4fd0" : "#3ee84a";
  ctx.fillText("?", cx, by - 46 + qb);
}
