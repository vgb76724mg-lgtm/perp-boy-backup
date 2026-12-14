/* PERP BOY BIKE MOTION RIG (13 Dec 2026, Olly)
   Rider/bike puppet for the caricature BMX sprite (cast_perp.png split into cast_perp_bike.png + cast_perp_upper.png,
   legs + cranks code-drawn). Pure drawing: reads game state, never writes it, so hitboxes and gameplay are unchanged.
   Crank-cycle leg geometry from the bike-fit study (/workspace/perp_boy_bike_motion/01_DOT_STUDY_SHEET.png). */
export interface RigGame { time: number; pedal: number; speed: number; lean: number; crashT: number; throwAnim: number; px?: number; py?: number; stage: { baseSpeed: number; maxSpeed: number; minSpeed: number }; }
type Game = RigGame;

type V = [number, number];
export interface RigPose { theta: number; roll: number; standT: number; tuckT: number; throwP: number; pedalling: boolean; pitch: number;
  /** on-screen travel heading measured up from horizontal, on the side the rider faces (rad, 0.22..1.25) */ head: number; /** v6: Mk 1 code-drawn bike follows the true on-screen heading (no 85% / 0.92 clamp), max ~80 deg */ headMk: number;
  /** horizontal mirror scale: +1 faces right, -1 faces left (eases through 0 for a quick turn-around) */ flipS: number;
  /** +1 / -1: which way the rider currently faces */ facing: number;
  /** raw screen travel angle, rad from +x, y up (0..PI). For tests / HUD */ travel: number; }

/* ---- sprite landmarks (source px of the 308x420 PNG; rider faces right) ---- */
const SRC_H = 420;
const GROUND: V = [158, 399];          // midpoint of the two tyre contact patches
const BB: V = [148, 327];              // bottom bracket / chainring centre
const CRANK = 23;                      // crank arm length
const HIP_N: V = [163, 232];           // near hip (hidden under the shorts)
const HIP_F: V = [130, 236];           // far hip
const PIVOT: V = [150, 242];           // upper-body pivot (saddle/hips)
const L_THIGH = 60, L_SHIN = 62;
const REV_PX = 80;                     // world px travelled per crank revolution (BMX gearing, reads as a brisk cadence)

/* ---- road-plane fix: side-view art mapped onto the vertical plane along the isometric travel direction.
   Verticals stay vertical (rider upright), the wheel contact line follows the road (DX,DY)=(0.58,-0.82) partially:
   full alignment (b=-1.2) over-skews the hand-drawn rear-3/4 art, so the tyre line is laid at ~45 deg with the rider kept bolt upright. */
export const BIKE_SHEAR = { a: 0.95, b: -0.5 };

export type RigState = ReturnType<typeof newRigState>;
export function newRigState() { return { hx: 0.58, hy: 0.82, px: NaN, py: NaN, facing: 1, flipS: 1, thr: 0, thrA: 0, pitch: 0, pitchV: 0, t: -1, pedal: 0, theta: 0.6, v: 0, acc: 0, roll: 0, rollV: 0, lean: 0, wob: 0, wobP: 0, stand: 0, tuck: 0, coast: 0 }; }
let ST = newRigState();
export function resetBikeRig(): void { ST = newRigState(); }

/* ---- v3: travel heading. The sprite's heading follows the real on-screen velocity of the rider: the road direction (DX,DY) plus the sideways
   steering motion (g.px). Right-steer swings the nose toward horizontal-right, left-steer swings it up-and-left; past vertical the whole rider mirrors
   so the front wheel always leads. ---- */
const ROAD_DX = 0.58, ROAD_DY = -0.82;                 // = DX, DY in game/types.ts (screen step per world y)
export const HEAD_MIN = 0.22, HEAD_MAX = 0.92;          // 12.6 .. 52.7 deg (v4: steeper squashed the art to a sliver near vertical travel): limits of what the hand-drawn art can be sheared to
export const THROW_T = 0.5;                             // seconds the rig plays the throw (game's own throwAnim is 0.25 s)
const FLIP_ON = true;
/** the hand-drawn art can't be sheared as hard as the true road angle (it goes thin), so the drawn heading follows the true heading at 85% */
export const HEAD_K = 0.85;

/** advance the rig from game state (call once per drawn frame) */
export function rigFromGame(g: Game, S: RigState = ST): RigPose {
  const dtR = S.t < 0 ? 0 : g.time - S.t;               // true elapsed game time since the last rig update
  const dt = Math.min(0.05, Math.max(0, dtR));
  if (S.t < 0 || g.time < S.t) { S.pedal = g.pedal; S.v = g.speed; S.lean = g.lean; S.px = g.px ?? NaN; S.py = g.py ?? NaN; }
  S.t = g.time;
  const crashed = g.crashT > 0;
  const dPed = Math.max(0, g.pedal - S.pedal); S.pedal = g.pedal;
  const acc = dt > 0 ? (g.speed - S.v) / dt : 0; S.v = g.speed;
  S.acc += (acc - S.acc) * Math.min(1, dt * 6);
  const st = g.stage;
  // coasting: braking (decelerating, or held below cruise speed), or crashed -> feet stop, cranks drift level and freewheel
  const slowed = g.speed < st.baseSpeed - 1.5;
  const coastT = crashed || S.acc < -8 || slowed ? 1 : 0;
  S.coast += (coastT - S.coast) * Math.min(1, dt * 14);
  // v4: legs and cranks share ONE phase (theta). While coasting/braking theta is simply held, so the cranks AND the legs freeze together on the spot
  if (S.coast < 0.5) S.theta += dPed * (Math.PI * 2 / REV_PX);
  // v5: when the feet stop, the cranks+legs settle in ~0.15 s to the nearest LEVEL phase (0 or pi: one foot forward, one back) so BOTH legs read clearly while held (v4 could freeze on a phase where the near leg hid against the frame)
  else { const tgt = Math.round(S.theta / Math.PI) * Math.PI; S.theta += (tgt - S.theta) * Math.min(1, dt * 16); }
  // standing on the pedals while accelerating; forward tuck near top speed
  const standT = !crashed && S.acc > 10 ? 1 : 0;
  S.stand += (standT - S.stand) * Math.min(1, dt * (standT ? 7 : 3));
  const fast = st.maxSpeed > st.baseSpeed ? Math.max(0, Math.min(1, (g.speed - st.baseSpeed) / (st.maxSpeed - st.baseSpeed))) : 0;
  S.tuck += ((crashed ? 0 : fast) - S.tuck) * Math.min(1, dt * 4);
  // lean into steering: damped spring (slight overshoot, settles back upright) + wobble kick on sharp dodges
  const leanVel = dt > 0 ? (g.lean - S.lean) / dt : 0; S.lean = g.lean;
  if (Math.abs(leanVel) > 5 && !crashed) S.wob = Math.max(S.wob, Math.min(0.07, Math.abs(leanVel) * 0.006));
  const target = crashed ? 0 : g.lean * 0.2;
  S.rollV += ((target - S.roll) * 90 - S.rollV * 13) * dt;
  S.roll += S.rollV * dt;
  S.wobP += dt * Math.PI * 2 * 5.5; S.wob *= Math.exp(-3.2 * dt);
  // pitch: nose lifts when accelerating, dips when braking, rocks with each pedal stroke, tucks forward at speed, hops on a wobble
  const pTarget = crashed ? 0 : Math.max(-0.09, Math.min(0.11, S.acc * 0.0022)) - 0.04 * S.tuck + 0.02 * Math.sin(S.theta * 2) * (1 - S.coast) + S.wob * 0.5 * Math.sin(S.wobP * 1.3);
  S.pitchV += ((pTarget - S.pitch) * 70 - S.pitchV * 11) * dt; S.pitch += S.pitchV * dt;
  // ---- travel heading from the real on-screen velocity ----
  let vx = ROAD_DX * g.speed + 85 * g.lean, vy = -ROAD_DY * g.speed;          // fallback when the host passes no position
  if (typeof g.px === "number" && typeof g.py === "number") {
    if (dtR > 1e-4 && Number.isFinite(S.px)) { const dpx = (g.px - S.px) / dtR, dpy = (g.py as number - S.py) / dtR; if (Math.abs(dpx) < 400 && Math.abs(dpy) < 400) { vx = dpx + ROAD_DX * dpy; vy = -ROAD_DY * dpy; } else { vx = NaN; vy = NaN; } } // teleport / restart guard
    else { vx = NaN; vy = NaN; }                                              // same-instant redraw: keep the heading we have
    S.px = g.px; S.py = g.py as number;
  }
  const vn = Math.hypot(vx, vy);
  if (Number.isFinite(vn) && vn > 8 && !crashed) {
    const k = 1 - Math.exp(-Math.max(dt, 1 / 120) * 14);
    S.hx += (vx / vn - S.hx) * k; S.hy += (vy / vn - S.hy) * k;
  }
  const travel = Math.atan2(S.hy, S.hx);                                       // 0..PI, y up
  if (FLIP_ON) { if (S.facing > 0 && S.hx < -0.12) S.facing = -1; else if (S.facing < 0 && S.hx > 0.12) S.facing = 1; }
  S.flipS = FLIP_ON ? S.facing : 1;   // v4: clean instant mirror (the eased turn-around squashed the rider to a sliver for a few frames)
  const side = S.facing > 0 ? travel : Math.PI - travel;
  const head = Math.max(HEAD_MIN, Math.min(HEAD_MAX, side * HEAD_K));
  const headMk = Math.max(0.2, Math.min(1.4, side)); // v6: the code-drawn Mk 1 bike can be sheared to the full path angle, so it tracks the real travel direction (was up to ~20 deg flatter)
  // ---- throw: the rig plays its own 0.5 s sequence, started by the game's real throw event (throwAnim jumps up) ----
  if (g.throwAnim > S.thrA + 1e-6 && g.throwAnim > 0.2) S.thr = 1e-4;
  S.thrA = g.throwAnim;
  if (S.thr > 0) { S.thr += dt; if (S.thr >= THROW_T || crashed) S.thr = 0; }
  const throwP = S.thr > 0 ? S.thr / THROW_T : 0;
  return { theta: S.theta, roll: S.roll + S.wob * Math.sin(S.wobP), standT: S.stand, tuckT: S.tuck, throwP, pedalling: S.coast < 0.5, pitch: S.pitch, head, headMk, flipS: S.flipS, facing: S.facing, travel };
}

/** shear that lays the side-view art along the on-screen heading (verticals stay vertical) */
export function shearForHead(head: number): { a: number; b: number } { return { a: Math.max(0.62, Math.cos(head)), b: -Math.sin(head) }; }
const sstep = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** throw timeline helpers (0..1): arm reach, torso twist */
export function throwKeys(u: number): { cock: number; ext: number; rel: boolean } {
  // cock: 0 rest -> 1 arm reaches back (u 0..0.12); ext: 0 -> 1 whips out (0.12..0.2), holds, then returns (0.55..1)
  const cock = sstep(u / 0.12) * (1 - sstep((u - 0.12) / 0.08));
  const ext = sstep((u - 0.12) / 0.08) * (1 - sstep((u - 0.55) / 0.45));
  return { cock, ext, rel: u >= 0.2 };
}
export function throwTwist(u: number): number { return sstep(u / 0.2) * (1 - sstep((u - 0.5) / 0.5)); }
/** v4 anatomical throw, as an arm ANGLE offset from the rest (grip) angle, in the rider's forward frame (+ = swings down/back, - = up/forward).
 *  wind back +50 deg (u 0..0.14), whip forward 110 deg to -60 (0.14..0.34, paper released at 0.25), ease back to the grip (0.34..1). Never a full turn. */
export const THROW_BACK = 50 * Math.PI / 180, THROW_FWD = 110 * Math.PI / 180;
export function throwAngle(u: number): number {
  if (u <= 0.14) return THROW_BACK * sstep(u / 0.14);
  if (u <= 0.34) return THROW_BACK - THROW_FWD * sstep((u - 0.14) / 0.2);
  return (THROW_BACK - THROW_FWD) * (1 - sstep((u - 0.34) / 0.66));
}
/** arm reach factor (1 = rest length): straightens on the whip */
export function throwReach(u: number): number { return 1 + 0.3 * sstep((u - 0.1) / 0.2) * (1 - sstep((u - 0.4) / 0.5)); }
/** last drawn wheel hubs in canvas px (rear, front) for the facing audit */
export function noteWheels(r: { x: number; y: number }, f: { x: number; y: number }): void {
  if (typeof window !== "undefined") (window as unknown as Record<string, unknown>).__rigWheels = { rx: r.x, ry: r.y, fx: f.x, fy: f.y, ts: performance.now() };
}
/** hand offset from the shoulder in px for the throw: rest -> reach back -> arm out -> rest. facing<0 (mirrored rider) mirrors the throw targets so the paper still goes screen-left. */
export function throwHand(u: number, rest: V, len: number, facing: number, lift = 0.38): V {
  const { cock, ext } = throwKeys(u);
  const sg = facing >= 0 ? 1 : -1;
  const cx = -0.6 * len * sg, cy = 0.35 * len, ex = -0.95 * len * sg, ey = -lift * len;
  const k = Math.max(0, 1 - cock - ext);
  return [rest[0] * k + cx * cock + ex * ext, rest[1] * k + cy * cock + ey * ext];
}
/** 2-bone arm: elbow always below the shoulder-hand line */
export function elbow2(s: V, h: V, l1: number, l2: number): V {
  const dx = h[0] - s[0], dy = h[1] - s[1]; let d = Math.hypot(dx, dy); d = Math.max(1e-3, Math.min(d, l1 + l2 - 0.3));
  const a = Math.atan2(dy, dx), c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), q = Math.acos(c);
  const e1: V = [s[0] + Math.cos(a - q) * l1, s[1] + Math.sin(a - q) * l1], e2: V = [s[0] + Math.cos(a + q) * l1, s[1] + Math.sin(a + q) * l1];
  return e1[1] > e2[1] ? e1 : e2;
}

function ik(h: V, f: V, l1: number, l2: number): V {
  const dx = f[0] - h[0], dy = f[1] - h[1];
  let d = Math.hypot(dx, dy); d = Math.min(d, l1 + l2 - 0.5);
  const a = Math.atan2(dy, dx);
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const k = a - Math.acos(c); // knee bends forward (+x) for a right-facing rider
  return [h[0] + Math.cos(k) * l1, h[1] + Math.sin(k) * l1];
}
function limb(ctx: CanvasRenderingContext2D, p: V, q: V, w0: number, w1: number, fill: string, edge: string, hi: string): void {
  const a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = -Math.sin(a), ny = Math.cos(a);
  ctx.beginPath();
  ctx.moveTo(p[0] + nx * w0, p[1] + ny * w0); ctx.lineTo(q[0] + nx * w1, q[1] + ny * w1);
  ctx.arc(q[0], q[1], w1, a + Math.PI / 2, a - Math.PI / 2, true);
  ctx.lineTo(p[0] - nx * w0, p[1] - ny * w0);
  ctx.arc(p[0], p[1], w0, a - Math.PI / 2, a + Math.PI / 2, true);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = edge; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p[0] - nx * w0 * 0.45, p[1] - ny * w0 * 0.45); ctx.lineTo(q[0] - nx * w1 * 0.45, q[1] - ny * w1 * 0.45);
  ctx.lineWidth = Math.max(2, w1 * 0.45); ctx.strokeStyle = hi; ctx.lineCap = "round"; ctx.stroke(); ctx.lineCap = "butt";
}
function frogFoot(ctx: CanvasRenderingContext2D, ank: V, ang: number, fill: string, edge: string): void {
  ctx.save(); ctx.translate(ank[0], ank[1]); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(-6, -8); ctx.quadraticCurveTo(12, -11, 26, -5);
  ctx.arc(28, -1, 4.5, -Math.PI / 2, Math.PI / 2); ctx.lineTo(20, 4); ctx.arc(21, 6, 3.5, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(4, 9, -7, 5); ctx.quadraticCurveTo(-11, -1, -6, -8); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = edge; ctx.stroke(); ctx.restore();
}
function leg(ctx: CanvasRenderingContext2D, hip: V, pedal: V, ankling: number, far: boolean): void {
  const fill = far ? "#1b2c58" : "#2c4a8c", edge = "#060b18", hi = far ? "#34508f" : "#6a93d6"; // v6: DENIM legs with a near-black outline so they never blend into the green bike
  const shoe = far ? "#b9bdc8" : "#f4f4f4";
  const ang = ankling; // foot angle: heel drops on the down-stroke, toes point at the bottom ("ankling")
  const ank: V = [pedal[0] - 10 * Math.cos(ang) + 6 * Math.sin(ang), pedal[1] - 10 * Math.sin(ang) - 6 * Math.cos(ang)];
  const knee = ik(hip, ank, L_THIGH, L_SHIN);
  limb(ctx, hip, knee, 19, 14, fill, edge, hi);
  limb(ctx, knee, ank, 14, 9, fill, edge, hi);
  // knee cap + shin shadow so the legs read as modelled frog legs, not tubes
  ctx.beginPath(); ctx.arc(knee[0], knee[1], 10, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = edge; ctx.stroke();
  ctx.beginPath(); ctx.arc(knee[0] - 3, knee[1] - 4, 4, 0, Math.PI * 2); ctx.fillStyle = hi; ctx.globalAlpha = 0.8; ctx.fill(); ctx.globalAlpha = 1;
  const sa = Math.atan2(ank[1] - knee[1], ank[0] - knee[0]);
  ctx.beginPath(); ctx.moveTo(knee[0] + Math.sin(sa) * 6, knee[1] - Math.cos(sa) * 6); ctx.lineTo(ank[0] + Math.sin(sa) * 4, ank[1] - Math.cos(sa) * 4);
  ctx.lineWidth = 3; ctx.strokeStyle = far ? "#0b1330" : "#14234a"; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
  frogFoot(ctx, ank, ang, shoe, edge);
}
function crankArm(ctx: CanvasRenderingContext2D, p: V, far: boolean): void {
  ctx.lineCap = "round"; ctx.strokeStyle = "#141414"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(BB[0], BB[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
  ctx.strokeStyle = far ? "#3a3a3a" : "#6a6a6a"; ctx.lineWidth = 3; ctx.stroke(); ctx.lineCap = "butt";
  ctx.fillStyle = "#101010"; ctx.fillRect(p[0] - 11, p[1] - 3.5, 22, 7); ctx.fillStyle = far ? "#5a3a1a" : "#b06a2a"; ctx.fillRect(p[0] - 8, p[1] - 1.5, 16, 3);
}

const PRE = new Map<object, { k: number; cv: HTMLCanvasElement }>();
/** layer pre-scaled to 2x its on-screen size (same trick as castCanvas) so tubes and shading stay crisp instead of mushing in a 7:1 downscale */
function pre(img: CanvasImageSource, k: number): CanvasImageSource {
  if (typeof document === "undefined") return img;
  const key = img as object, c = PRE.get(key);
  if (c && Math.abs(c.k - k) < 0.01) return c.cv;
  const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(308 * k)); cv.height = Math.max(1, Math.round(SRC_H * k));
  const x = cv.getContext("2d"); if (!x) return img; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  const mid = document.createElement("canvas"); mid.width = Math.round(308 * Math.max(k, 0.5)); mid.height = Math.round(SRC_H * Math.max(k, 0.5));
  const mx = mid.getContext("2d"); if (mx) { mx.imageSmoothingEnabled = true; mx.imageSmoothingQuality = "high"; mx.drawImage(img, 0, 0, mid.width, mid.height); x.drawImage(mid, 0, 0, cv.width, cv.height); } else x.drawImage(img, 0, 0, cv.width, cv.height);
  PRE.set(key, { k, cv }); return cv;
}

const ARM_S: V = [188, 134];
const HUB_R: V = [60, 343], HUB_F: V = [255, 318];   // wheel hubs (source px) for the facing audit            // near shoulder (source px)
const ARM_L1 = 50, ARM_L2 = 48;
const ARM_REST: V = [74, 24];           // hand offset from the shoulder when on the grip
/** the grip the hand just left (the baked arm layer is removed during the throw); drawn in sprite space */
function emptyGrip(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = "round"; ctx.strokeStyle = "#0c0c0c"; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(244, 168); ctx.lineTo(270, 160); ctx.stroke();
  ctx.strokeStyle = "#555"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(246, 165); ctx.lineTo(268, 157); ctx.stroke(); ctx.lineCap = "butt";
}
/** v4 throwing arm, drawn in SCREEN space from the shoulder pivot: starts exactly on the grip, winds back ~50 deg, whips forward ~110 deg and returns.
 *  grip = the rest hand position in screen px relative to the shoulder; fc = which way the rider faces (forward frame mirrors with it). */
function throwArmScreen(ctx: CanvasRenderingContext2D, u: number, fc: number, grip: V, s: number): void {
  const d0 = Math.hypot(grip[0], grip[1]);
  const aRest = Math.atan2(grip[1], grip[0] * fc);          // rest angle in the forward frame (y down)
  let a = aRest + throwAngle(u); a = Math.max(-0.45, Math.min(2.2, a)); // never above ~25 deg up-forward (keeps clear of the head), never past straight-back
  const dist = Math.min(d0 * throwReach(u), (ARM_L1 + ARM_L2 - 3) * s);
  const hand: V = [Math.cos(a) * dist * fc, Math.sin(a) * dist];
  const l1 = ARM_L1 * s, l2 = ARM_L2 * s;
  const el = elbow2([0, 0], hand, l1, l2);
  const w = s;                                              // limb widths scale with the sprite
  limb(ctx, [0, 0], el, 19 * w, 15 * w, "#5f951c", "#1f3509", "#93c23e");
  limb(ctx, el, hand, 14 * w, 11 * w, "#5f951c", "#1f3509", "#93c23e");
  limb(ctx, [0, 0], [el[0] * 0.55, el[1] * 0.55], 21 * w, 17 * w, "#1456c8", "#0a2f78", "#3f84ea"); // blue short sleeve
  ctx.beginPath(); ctx.arc(hand[0], hand[1], 12 * w, 0, Math.PI * 2); ctx.fillStyle = "#5f951c"; ctx.fill(); ctx.lineWidth = 3 * w; ctx.strokeStyle = "#1f3509"; ctx.stroke();
  if (u < 0.25) { // rolled paper in the hand until the release
    ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(Math.atan2(hand[1] - el[1], hand[0] - el[0]) + 0.5); ctx.scale(w, w);
    ctx.fillStyle = "#111118"; ctx.fillRect(-22, -8, 36, 16); ctx.fillStyle = "#f4f1e8"; ctx.fillRect(-19, -5.5, 30, 11); ctx.fillStyle = "#d82020"; ctx.fillRect(-5, -5.5, 5, 11);
    ctx.restore();
  }
}

/** draws the rider at the current origin (= tyre contact midpoint on the road), heightPx = world height of the sprite */
export function drawBikeRig(ctx: CanvasRenderingContext2D, bike: CanvasImageSource, upper: CanvasImageSource, heightPx: number, p: RigPose, shear?: { a: number; b: number }, upperNoArm?: CanvasImageSource | null): void {
  const s = heightPx / SRC_H;
  const sh = shear || shearForHead(p.head);
  const bikeL = pre(bike, s * 2);
  const throwing = p.throwP > 0;
  const upperL = pre(throwing && upperNoArm ? upperNoArm : upper, s * 2);
  const tw = throwing ? throwTwist(p.throwP) : 0;
  ctx.save();
  ctx.rotate(p.roll);
  const Mroll = ctx.getTransform();
  if (Math.abs(p.flipS - 1) > 1e-3) ctx.scale(Math.abs(p.flipS) < 0.04 ? (p.flipS < 0 ? -0.04 : 0.04) : p.flipS, 1);
  ctx.transform(sh.a, sh.b, 0, 1, 0, 0);
  ctx.rotate(-p.pitch);
  ctx.scale(s, s); ctx.translate(-GROUND[0], -GROUND[1]);
  const th = p.theta;
  const stroke = Math.sin(th * 2);                     // two power strokes per revolution
  const bob = (1 - Math.cos(th * 2)) * 1.6 * (1 - p.standT);
  const rock = p.standT * Math.sin(th) * 0.05;         // out-of-the-saddle bike rock
  const fc = p.facing >= 0 ? 1 : -1;
  const ox = 6 * p.standT + 5 * p.tuckT - 3 * tw + stroke * 0.8;
  const oy = -15 * p.standT + 4 * p.tuckT + bob;
  const rotU = 0.11 * p.tuckT + 0.04 * p.standT - 0.08 * tw;
  const pn: V = [BB[0] + Math.cos(th) * CRANK, BB[1] + Math.sin(th) * CRANK];
  const pf: V = [BB[0] - Math.cos(th) * CRANK, BB[1] - Math.sin(th) * CRANK];
  const ankN = 0.12 + 0.28 * Math.sin(th - 0.4), ankF = 0.12 + 0.28 * Math.sin(th + Math.PI - 0.4);
  const hipN: V = [HIP_N[0] + ox, HIP_N[1] + oy], hipF: V = [HIP_F[0] + ox, HIP_F[1] + oy];
  { const M = ctx.getTransform(); noteWheels(M.transformPoint(new DOMPoint(HUB_R[0], HUB_R[1])), M.transformPoint(new DOMPoint(HUB_F[0], HUB_F[1]))); }
  if (rock) { ctx.translate(BB[0], BB[1]); ctx.rotate(rock); ctx.translate(-BB[0], -BB[1]); }
  const SK = typeof window !== "undefined" ? ((window as unknown as Record<string, number>).__rigSkip | 0) : 0; // test hook: 1 = skip far leg, 2 = skip near leg
  if (!(SK & 1)) leg(ctx, hipF, pf, ankF, true);
  crankArm(ctx, pf, true);
  ctx.drawImage(bikeL, 0, 0, 308, SRC_H);
  crankArm(ctx, pn, false);
  if (!(SK & 2)) leg(ctx, hipN, pn, ankN, false);
  ctx.save(); ctx.translate(PIVOT[0] + ox, PIVOT[1] + oy); ctx.rotate(rotU); ctx.translate(-PIVOT[0], -PIVOT[1]);
  ctx.drawImage(upperL, 0, 0, 308, SRC_H);
  if (throwing && upperNoArm) {
    emptyGrip(ctx);
    const Mi = Mroll.inverse(), Mc = ctx.getTransform();
    const pt = Mi.transformPoint(Mc.transformPoint(new DOMPoint(ARM_S[0], ARM_S[1])));
    const pg = Mi.transformPoint(Mc.transformPoint(new DOMPoint(ARM_S[0] + ARM_REST[0], ARM_S[1] + ARM_REST[1])));
    ctx.save(); ctx.setTransform(Mroll); ctx.translate(pt.x, pt.y); throwArmScreen(ctx, p.throwP, fc, [pg.x - pt.x, pg.y - pt.y], s); ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
