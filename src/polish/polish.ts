/* PREVIEW POLISH LAYER (18 Dec 2026, Gavin t2127u "Add them individually so we can switch off or adjust as and when").
   Three isolated, individually switchable polish features, each with its own on/off switch + tuning dials in ownerConfig
   (PIN-protected Tools dock, saved on this device only):
     1. comboJuice  - clean-hit streaks with a rising multiplier, floating "x2 STREAK!" pop-ups, a micro screen-kick
     2. runMedals   - end-of-run Bronze / Silver / Gold / Acid badge + "NEW BEST!" / "X pts from your best" chase
     3. firstTimeHint - 2 s ghost steer/throw hint at the start of Level 1, once per phone (owner "Reset hint" button)
   The Mk 1 and Paris frame loops call polishTick() right after update() and polishDraw() right after render().
   Both calls are allocation-free per frame (fixed pool of 8 streak pop-ups, cached owner values re-read only when the owner
   changes a dial), so the 60 FPS Paris Level 6 Web Audio fix is untouched. Nothing here touches audio. */
import { ownerCfg, ownerCfgOn, onOwnerCfgChange } from "../tune/ownerConfig";

export interface PolishPopup { x: number; y: number; h: number; text: string; color: string; life: number; size?: number }
export interface PolishGame {
  stage: { id: number; lvl?: number }; px: number; py: number; score: number; lives: number; shake: number; time: number;
  flying: unknown[]; pops: PolishPopup[];
}
type Phase = string;

/* ---------- cached owner values (re-read only when a dial changes) ---------- */
const C = {
  comboOn: true, multOn: true, popsOn: true, kickOn: true, kick: 0.35, x2: 3, x3: 5, x4: 10, missBreaks: true,
  medalOn: true, bronze: 1500, silver: 3000, gold: 5000, acid: 7500, chase: true,
  hintOn: true, hintS: 2, hintLevel: 1,
};
function refresh(): void {
  C.comboOn = ownerCfgOn("combo.on"); C.multOn = ownerCfgOn("combo.multOn"); C.popsOn = ownerCfgOn("combo.popsOn");
  C.kickOn = ownerCfgOn("combo.kickOn"); C.kick = ownerCfg("combo.kick", 0.35);
  C.x2 = ownerCfg("combo.x2At", 3); C.x3 = ownerCfg("combo.x3At", 5); C.x4 = ownerCfg("combo.x4At", 10);
  C.missBreaks = ownerCfgOn("combo.missBreaks");
  C.medalOn = ownerCfgOn("medals.on"); C.bronze = ownerCfg("medals.bronze", 1500); C.silver = ownerCfg("medals.silver", 3000);
  C.gold = ownerCfg("medals.gold", 5000); C.acid = ownerCfg("medals.acid", 7500); C.chase = ownerCfgOn("medals.chase");
  C.hintOn = ownerCfgOn("hint.on"); C.hintS = ownerCfg("hint.seconds", 2); C.hintLevel = ownerCfg("hint.level", 1);
}
try { refresh(); onOwnerCfgChange(refresh); } catch { /* no window */ }

/* ---------- test / debug stats (window.__pbPolish) ---------- */
interface Stats { hits: number; bestStreak: number; streak: number; mult: number; bonus: number; streakPops: number; kicks: number; medal: string; endShown: number; hintShown: number; hintVisible: boolean; prevBest: number }
const S: Stats = { hits: 0, bestStreak: 0, streak: 0, mult: 1, bonus: 0, streakPops: 0, kicks: 0, medal: "", endShown: 0, hintShown: 0, hintVisible: false, prevBest: 0 };
try { (window as unknown as { __pbPolish?: Stats }).__pbPolish = S; } catch { /* ignore */ }

/* ---------- per-game state ---------- */
interface St {
  g: PolishGame | null; score: number; lives: number; flying: number; streak: number; mult: number;
  pops: PolishPopup[]; kickT: number; kickDur: number; kickCss: boolean; prevBest: number; endDone: boolean; medal: number; armed: boolean;
  hintT: number; hintActive: boolean; hintChecked: boolean; hintPending: boolean;
}
const POOL = 8;
const st: St = {
  g: null, score: 0, lives: 0, flying: 0, streak: 0, mult: 1,
  pops: Array.from({ length: POOL }, (): PolishPopup => ({ x: 0, y: 0, h: 0, text: "", color: "#ffffff", life: 0, size: 11 })),
  kickT: 0, kickCss: false, kickDur: 0.14, prevBest: 0, endDone: false, medal: 0, armed: false, hintT: 0, hintActive: false, hintChecked: false, hintPending: false,
};
let poolNext = 0;

export const BEST_KEY = "perpboy_v5_best";          // the game's own personal-best key (shared Mk 1 + Paris)
export const HINT_KEY = "pb_first_gesture_hint_v1"; // once-per-phone flag for the Level 1 gesture hint
function readBest(): number { try { const v = Number(window.localStorage.getItem(BEST_KEY) || "0"); return isFinite(v) && v > 0 ? Math.floor(v) : 0; } catch { return 0; } }
function hintSeen(): boolean { try { return window.localStorage.getItem(HINT_KEY) === "1"; } catch { return false; } }
function markHintSeen(): void { try { window.localStorage.setItem(HINT_KEY, "1"); } catch { /* storage unavailable */ } }
/** owner "Reset hint": forget the once-per-phone flag so the Level 1 hint shows again on the next Level 1 start */
export function resetFirstTimeHint(): void { try { window.localStorage.removeItem(HINT_KEY); } catch { /* ignore */ } st.hintChecked = false; }

function multFor(streak: number): number {
  if (!C.multOn) return 1;
  if (streak >= C.x4) return 4;
  if (streak >= C.x3) return 3;
  if (streak >= C.x2) return 2;
  return 1;
}
const MULT_COL = ["#ffffff", "#ffffff", "#ffd23f", "#ff9a3f", "#ff5fa2"];

function streakPop(g: PolishGame, text: string, color: string): void {
  const p = st.pops[poolNext]; poolNext = (poolNext + 1) % POOL;
  p.x = g.px; p.y = g.py; p.h = 58; p.text = text; p.color = color; p.life = 1.1; p.size = 12;
  S.streakPops += 1;
}

function levelNo(g: PolishGame, world: "mk1" | "paris"): number { return world === "paris" ? (g.stage.lvl || 1) + 5 : g.stage.id; }

function newRun(g: PolishGame): void {
  st.g = g; st.score = g.score; st.lives = g.lives; st.flying = g.flying.length; st.streak = 0; st.mult = 1;
  for (const p of st.pops) p.life = 0;
  st.kickT = 0; st.endDone = false; st.medal = 0; st.armed = g.score === 0;
  st.prevBest = readBest(); S.prevBest = st.prevBest;
  st.hintT = 0; st.hintActive = false; st.hintChecked = false; st.hintPending = false;
  S.streak = 0; S.mult = 1;
}

/** call right after update() while playing. ev = update() result ("clear" | "over" | null). dt seconds. */
export function polishTick(g: PolishGame, phase: Phase, ev: string | null, dt: number, world: "mk1" | "paris"): void {
  if (st.g !== g) newRun(g);
  else if (st.endDone && !ev) st.endDone = false; // extra-life continue: the next end gets its own medal
  if (!st.armed && g.score === 0 && g.lives > 0) { st.armed = true; st.prevBest = readBest(); S.prevBest = st.prevBest; }
  if (phase === "playing") {
    // streak pop-ups drift up and fade (pool, no allocation)
    for (let i = 0; i < POOL; i++) { const p = st.pops[i]; if (p.life > 0) { p.life -= dt; p.h += 22 * dt; } }
    if (st.kickT > 0) st.kickT -= dt;
    if (C.comboOn) {
      if (g.lives < st.lives) { st.streak = 0; st.mult = 1; }
      else if (!ev) {
        const gained = g.score - st.score;
        if (gained > 0 && gained <= 1000) {
          // one or more clean hits this frame (100 / 150 / 250 each)
          const n = gained >= 250 && gained % 250 === 0 ? gained / 250 : 1;
          for (let k = 0; k < n; k++) {
            st.streak += 1; S.hits += 1;
            const m = multFor(st.streak);
            if (m > 1) {
              const bonus = Math.round((n === 1 ? gained : 250) * (m - 1));
              g.score += bonus; S.bonus += bonus;
              if (C.popsOn && (m > st.mult || k === n - 1)) streakPop(g, "+" + bonus + "  x" + m + " STREAK!", MULT_COL[m]);
              if (C.kickOn && C.kick > 0 && m > st.mult) { st.kickT = st.kickDur; S.kicks += 1; }
            }
            st.mult = m;
          }
          if (st.streak > S.bestStreak) S.bestStreak = st.streak;
        } else if (C.missBreaks && g.flying.length < st.flying && gained <= 0) {
          st.streak = 0; st.mult = 1; // a thrown paper vanished without scoring = a miss
        }
      }
    } else { st.streak = 0; st.mult = 1; }
    st.score = g.score; st.lives = g.lives; st.flying = g.flying.length;
    S.streak = st.streak; S.mult = st.mult;
    // first-time gesture hint: opening seconds of Level 1, once per phone
    if (!st.hintChecked && g.time > 0.05) {
      st.hintChecked = true;
      if (C.hintOn && levelNo(g, world) === C.hintLevel && !hintSeen()) {
        if (document.querySelector('[data-testid="install-tip"]')) st.hintPending = true; // wait until the Get-the-app card is closed
        else { st.hintActive = true; st.hintT = 0; markHintSeen(); S.hintShown += 1; }
      }
    }
        if (st.hintPending && C.hintOn && !document.querySelector('[data-testid="install-tip"]')) { st.hintPending = false; st.hintActive = true; st.hintT = 0; markHintSeen(); S.hintShown += 1; }
    if (st.hintActive) { if (document.querySelector('[data-testid="install-tip"]')) { /* covered by the install card: hold the hint until it is visible */ } else st.hintT += dt; if (st.hintT >= C.hintS || !C.hintOn) st.hintActive = false; }
    S.hintVisible = st.hintActive;
  }
  if (ev && !st.endDone) {
    st.endDone = true;
    const sc = Math.floor(g.score);
    st.medal = !C.medalOn ? 0 : sc >= C.acid ? 4 : sc >= C.gold ? 3 : sc >= C.silver ? 2 : sc >= C.bronze ? 1 : 0;
  }
}

const MEDAL_NAME = ["", "BRONZE", "SILVER", "GOLD", "ACID"];
const MEDAL_COL = ["", "#d08a4a", "#d8dde6", "#ffd23f", "#b6ff3b"];
const MEDAL_RIM = ["", "#7a4a1e", "#7c8594", "#a07800", "#4f8a00"];

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, col: string, size: number, align: CanvasTextAlign = "center"): void {
  ctx.font = "900 " + size + "px Arial, sans-serif"; ctx.textAlign = align; ctx.textBaseline = "top";
  ctx.lineWidth = 3; ctx.strokeStyle = "#000000"; ctx.lineJoin = "round"; ctx.strokeText(text, x, y);
  ctx.fillStyle = col; ctx.fillText(text, x, y);
}

/** call right after render(). phase = current phase. */
export function polishDraw(ctx: CanvasRenderingContext2D, g: PolishGame, phase: Phase, t: number, world: "mk1" | "paris"): void {
  if (st.g !== g) return;
  const W = 384, H = 480;
  if (phase === "playing" || phase === "paused") {
    // micro screen-kick: a tiny decaying nudge of the canvas element itself (subtle, never nauseating; cleared when done)
    const cv = ctx.canvas as HTMLCanvasElement;
    if (st.kickT > 0 && C.kickOn && C.comboOn) {
      const a = 3 * C.kick * (st.kickT / st.kickDur);
      const dx = ((Math.floor(t * 50) & 1) ? a : -a);
      cv.style.transform = "translateX(" + dx.toFixed(2) + "px)"; st.kickCss = true;
    } else if (st.kickCss) { cv.style.transform = ""; st.kickCss = false; }
    if (C.comboOn) {
      for (let i = 0; i < POOL; i++) {
        const p = st.pops[i]; if (p.life <= 0) continue;
        ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2);
        // same projection as the engine's own pop-ups (AX 168, AY 470, cam = py - 100)
        const sx = 168 + p.x + (p.y - g.py + 100) * 0.58, sy = 470 - (p.y - g.py + 100) * 0.82 - p.h;
        label(ctx, p.text, Math.max(64, Math.min(W - 64, sx)), sy, p.color, p.size || 12);
        ctx.restore();
      }
      if (st.streak >= 2) {
        const m = st.mult;
        label(ctx, m > 1 ? "x" + m + " STREAK  " + st.streak : "STREAK " + st.streak, W - 8, 30, MULT_COL[m], 11, "right");
      }
    }
    if (st.hintActive && C.hintOn) drawHint(ctx, st.hintT, C.hintS, t);
    return;
  }
  if (st.kickCss) { (ctx.canvas as HTMLCanvasElement).style.transform = ""; st.kickCss = false; }
  if ((phase === "over" || phase === "clear") && C.medalOn && st.endDone) {
    S.endShown += 1;
    ctx.save();
    const sc = Math.floor(g.score);
    // slim strip on the end screen's message line (canvas y ~84-97): the only band not covered by the initials dials,
    // NEXT button and share buttons that sit over the lower part of the canvas.
    const top = 83, hgt = 15;
    ctx.fillStyle = "#08041e"; ctx.fillRect(22, top, W - 44, hgt);
    // medal badge (small disc + name) on the left
    const cx = 36, cy = top + hgt / 2, r = 6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (st.medal > 0) { ctx.fillStyle = MEDAL_COL[st.medal]; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = MEDAL_RIM[st.medal]; ctx.stroke(); S.medal = MEDAL_NAME[st.medal]; }
    else { ctx.lineWidth = 1.5; ctx.strokeStyle = "#6a7385"; ctx.stroke(); S.medal = "NONE"; }
    labelMid(ctx, st.medal > 0 ? MEDAL_NAME[st.medal] : "NO MEDAL", 47, cy, st.medal > 0 ? MEDAL_COL[st.medal] : "#8a93a5", 9, "left");
    // chase text on the right
    const prev = st.prevBest;
    let line: string, col: string, frac: number;
    if (prev <= 0) { line = "FIRST RUN! BEST " + sc; col = "#ff5fa2"; frac = 1; }
    else if (sc > prev) { line = "NEW BEST! +" + (sc - prev); col = "#ff5fa2"; frac = 1; }
    else if (sc === prev) { line = "MATCHED YOUR BEST!"; col = "#ffd23f"; frac = 1; }
    else { line = (prev - sc) + " PTS OFF YOUR BEST"; col = "#5ff0ff"; frac = Math.max(0, sc / prev); }
    if (C.chase) {
      // shrink the chase text if it would run into the medal name on the left
      ctx.font = "900 9px Arial, sans-serif";
      const leftEnd = 47 + ctx.measureText(st.medal > 0 ? MEDAL_NAME[st.medal] : "NO MEDAL").width + 8;
      let fs = 9; while (fs > 6 && W - 30 - ctx.measureText(line).width < leftEnd) { fs -= 0.5; ctx.font = "900 " + fs + "px Arial, sans-serif"; }
      labelMid(ctx, line, W - 30, cy, col, fs, "right");
      // thin progress-to-best bar along the strip's bottom edge
      ctx.fillStyle = "#1a1f2c"; ctx.fillRect(22, top + hgt - 2, W - 44, 2);
      ctx.fillStyle = col; ctx.fillRect(22, top + hgt - 2, Math.round((W - 44) * frac), 2);
    }
    ctx.restore();
  }
  void world;
}

function labelMid(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, col: string, size: number, align: CanvasTextAlign = "center"): void {
  ctx.font = "900 " + size + "px Arial, sans-serif"; ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.lineWidth = 2.5; ctx.strokeStyle = "#000000"; ctx.lineJoin = "round"; ctx.strokeText(text, x, y);
  ctx.fillStyle = col; ctx.fillText(text, x, y);
}

/* ghost steer / throw hint: translucent thumbs + arrows, never blocks input (canvas only) */
function drawHint(ctx: CanvasRenderingContext2D, ht: number, dur: number, t: number): void {
  const fade = Math.min(1, ht / 0.2, Math.max(0, (dur - ht) / 0.3));
  if (fade <= 0) return;
  ctx.save(); ctx.globalAlpha = 0.85 * fade;
  const sway = Math.sin(t * 4) * 14;
  const y = 318;
  // left thumb ghost swiping left/right
  ctx.beginPath(); ctx.arc(192 + sway, y, 20, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(140, y); ctx.lineTo(112, y); ctx.moveTo(112, y); ctx.lineTo(122, y - 8); ctx.moveTo(112, y); ctx.lineTo(122, y + 8);
  ctx.moveTo(244, y); ctx.lineTo(272, y); ctx.moveTo(272, y); ctx.lineTo(262, y - 8); ctx.moveTo(272, y); ctx.lineTo(262, y + 8); ctx.stroke();
  label(ctx, "SLIDE TO STEER", 192, y + 28, "#ffd23f", 13);
  // throw ghost tap (top-right)
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  ctx.beginPath(); ctx.arc(296, 372, 16 + pulse * 6, 0, Math.PI * 2); ctx.strokeStyle = "#7dff6a"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(296, 372, 13, 0, Math.PI * 2); ctx.fillStyle = "rgba(125,255,106,0.35)"; ctx.fill();
  label(ctx, "TAP TO THROW", 296, 346, "#7dff6a", 11);
  ctx.restore();
}
