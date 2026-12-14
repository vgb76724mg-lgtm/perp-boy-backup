import { effective } from "./markers";
import type { Marker } from "./markers";

/* Owner-only marker overlay: draws every marker of the current level as a coloured dot with a label, on top of the finished frame.
   Only called when markerOverlayOn() (Owner PIN session or ?dev=1). Players never reach this code path. */
type Pt = [number, number];
interface Hz { kind: string; x: number; y: number }
interface Dir { mk: { markers: Marker[] }; mkFired: Set<string>; mkHz: Map<string, unknown> }
const COL: Record<string, string> = { pass: "#3cff7a", point: "#35d8ff", sfx: "#ffa530", loop: "#c070ff", engine: "#9aa3b5" };

export function drawMarkerOverlay(ctx: CanvasRenderingContext2D, g: { py: number; hz: Hz[] }, D: Dir, proj: (x: number, y: number, h: number, cam: number) => Pt, ahead: number, W: number, H: number): void {
  const cam = g.py - ahead;
  ctx.save();
  ctx.font = "bold 7px monospace"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.lineJoin = "round";
  let row = 0;
  for (const m0 of D.mk.markers) {
    const m = effective(m0);
    const live = D.mkHz.get(m0.id) as Hz | undefined;
    const wx = (live ? live.x : m0.x ?? 15) + m.dx, wy = (live ? live.y : m0.y) + m.dy;
    const p = proj(wx, wy, 0, cam);
    if (p[1] < -14 || p[1] > H + 14) continue;
    const fired = D.mkFired.has(m0.id), col = m.enabled ? (COL[m.kind] || "#fff") : "#ff4d4d";
    // trigger window: from "lead" px before the sprite to 24 px past it
    if (m.kind === "pass" || m.kind === "point") {
      const a = proj(wx, wy - m.lead, 0, cam), b = proj(wx, wy + 24, 0, cam);
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const x = Math.max(6, Math.min(W - 6, p[0])), y = p[1];
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
    if (fired) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); } else { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = "#000"; ctx.lineWidth = 1; ctx.stroke(); }
    if (!m.enabled) { ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); }
    const tag = m.id.replace(/^L\d+-/, "") + " y" + Math.round(m0.y + m.dy);
    const tx = x > W - 92 ? x - 8 - ctx.measureText(tag).width : x + 8, ty = y + ((row++ % 2) ? 7 : -1);
    ctx.textAlign = "left"; ctx.lineWidth = 2.5; ctx.strokeStyle = "#000"; ctx.strokeText(tag, tx, ty); ctx.fillStyle = col; ctx.fillText(tag, tx, ty);
  }
  // legend
  ctx.globalAlpha = 0.85; ctx.fillStyle = "#000"; ctx.fillRect(2, H - 15, 206, 12);
  ctx.globalAlpha = 1; ctx.font = "bold 7px monospace"; let lx = 6;
  for (const [k, c] of Object.entries(COL)) { ctx.fillStyle = c; ctx.fillRect(lx, H - 12, 5, 5); ctx.fillStyle = "#fff"; ctx.fillText(k, lx + 7, H - 9); lx += 8 + ctx.measureText(k).width + 6; }
  ctx.restore();
}
