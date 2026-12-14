/* Angry Karen newspaper bonus. One +100 per Karen, then a wobble and the rotating FASCIST! voice. */

export const KAREN_ROTATE = 100;

interface KarenActor {
  kind: string;
  x: number;
  y: number;
  scored: boolean;
  wobble: number;
}

interface PaperShot {
  x: number;
  y: number;
  h: number;
  ground: boolean;
}

interface KarenHost {
  score: number;
  hz: KarenActor[];
  shoutQ: number[];
  pops: { x: number; y: number; h: number; text: string; color: string; life: number; size?: number }[];
  parts: { x: number; y: number; h: number; vx: number; vy: number; vh: number; life: number; color: string; size: number }[];
}

export function paperHitsKaren(g: KarenHost, p: PaperShot): boolean {
  if (p.ground || p.h <= 0 || p.h >= 52) return false;
  for (const h of g.hz) {
    if (h.kind !== "karen" || h.scored) continue;
    if (Math.abs(p.x - h.x) >= 13 || Math.abs(p.y - h.y) >= 14) continue;
    h.scored = true;
    h.wobble = 0.85;
    g.score += 100;
    g.shoutQ.push(KAREN_ROTATE);
    g.pops.push({ x: h.x, y: h.y, h: 54, text: "+100 KAREN!", color: "#ffd23f", life: 1.25, size: 13 });
    const cols = ["#ffd23f", "#ffffff", "#ff5ad2", "#e8202a"];
    for (let i = 0; i < 12; i++) {
      g.parts.push({
        x: h.x, y: h.y, h: 28,
        vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90,
        vh: 40 + Math.random() * 50, life: 0.45 + Math.random() * 0.35,
        color: cols[i % cols.length], size: 2,
      });
    }
    return true;
  }
  return false;
}
