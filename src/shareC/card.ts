import { editionFor, drawStreet } from "./edition";
/* The Daily Perp score card: drawn in code on a 1200x628 canvas (all text rendered here, never baked into art).
   Bottom-left stays text-free because X draws its domain label there. No follow ask on the card, ever. */
export interface ShareData { score: number; level: number; papers: number; total: number; clear: boolean; place: string }

const FONTS: [string, string, string?][] = [
  ["DP Fraktur", "/share/fonts/fraktur.ttf"], ["DP Abril", "/share/fonts/abril.ttf"], ["DP Anton", "/share/fonts/anton.ttf"],
  ["DP Oswald", "/share/fonts/oswald.ttf"], ["DP Old", "/share/fonts/oldstd.ttf"], ["DP OldI", "/share/fonts/oldstd-italic.ttf"], ["DP OldB", "/share/fonts/oldstd-bold.ttf"],
];
let fontsP: Promise<void> | null = null;
export function loadDailyPerpFonts(): Promise<void> {
  if (!fontsP) {
    fontsP = Promise.all(FONTS.map(async ([fam, url]) => {
      try { const f = new FontFace(fam, "url(" + url + ")"); await f.load(); document.fonts.add(f); } catch { /* fall back to system fonts */ }
    })).then(() => undefined);
  }
  return fontsP;
}
const imgCache = new Map<string, Promise<HTMLImageElement | null>>();
export function loadImg(src: string): Promise<HTMLImageElement | null> {
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    imgCache.set(src, p);
  }
  return p;
}
export const fmtScore = (n: number): string => Math.max(0, Math.floor(n)).toLocaleString("en-US");
export function headlineLines(d: ShareData): [string, string] { return editionFor(d).head; }
export function subhead(d: ShareData): string { return editionFor(d).sub; }

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, sp: number, align: "left" | "center" | "right"): void {
  const ws = [...text].map((c) => ctx.measureText(c).width);
  const total = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
  let cx = align === "left" ? x : align === "center" ? x - total / 2 : x - total;
  const prev = ctx.textAlign; ctx.textAlign = "left";
  [...text].forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + sp; });
  ctx.textAlign = prev;
}
function fitFont(ctx: CanvasRenderingContext2D, text: string, fam: string, size: number, maxW: number): number {
  let s = size; ctx.font = s + "px " + fam;
  while (s > 20 && ctx.measureText(text).width > maxW) { s -= 2; ctx.font = s + "px " + fam; }
  return s;
}

export async function drawDailyPerpCard(d: ShareData): Promise<HTMLCanvasElement> {
  await loadDailyPerpFonts();
  const ed = editionFor(d);
  const [bg, ...cast] = await Promise.all([ed.bg === "paris" ? loadImg("/promo/paris_backdrop.webp") : Promise.resolve(null), ...ed.cast.map((k) => loadImg(k.src))]);
  const W = 1200, H = 628;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const ink = "#16110a";
  const g = ctx.createRadialGradient(600, 250, 50, 600, 300, 760);
  g.addColorStop(0, "#efe4c8"); g.addColorStop(0.7, "#e0d1aa"); g.addColorStop(1, "#cdbb8c");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(0,0,0,0.025)"; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = ink; ctx.textBaseline = "alphabetic";
  ctx.font = "84px 'DP Fraktur', serif"; ctx.textAlign = "center"; ctx.fillText("The Daily Perp", W / 2, 96);
  ctx.fillRect(40, 118, W - 80, 4); ctx.fillRect(40, 146, W - 80, 1.5);
  ctx.font = "bold 16px 'DP OldB', serif";
  const date = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).toUpperCase().replace(",", "");
  spaced(ctx, date, 40, 140, 2.2, "left"); spaced(ctx, d.clear ? "FULL ROUND EDITION" : "BEAT THE HIGH SCORE EDITION", W / 2, 140, 2.2, "center"); spaced(ctx, "PRICE: ONE (1) DIGNITY", W - 40, 140, 2.2, "right");
  const [h1, h2] = headlineLines(d);
  ctx.textAlign = "left";
  const hs = Math.min(fitFont(ctx, h1, "'DP Abril', serif", 112, 700), fitFont(ctx, h2, "'DP Abril', serif", 112, 700));
  ctx.font = hs + "px 'DP Abril', serif"; ctx.fillText(h1, 44, 252); ctx.fillText(h2, 44, 252 + hs * 0.95);
  ctx.fillRect(46, 386, 690, 2);
  const ss = fitFont(ctx, subhead(d), "'DP OldI', serif", 31, 690);
  ctx.font = "italic " + ss + "px 'DP OldI', serif"; ctx.fillText(subhead(d), 46, 428);
  // stats box (ends above X's bottom-left label zone)
  const bx = 46, by = 452, bw = 690, bh = 78;
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = ink;
  ctx.lineWidth = 3; ctx.strokeStyle = ink; ctx.strokeRect(bx, by, bw, bh);
  const cols: [string, string][] = [["SCORE", fmtScore(d.score)], ["LEVEL REACHED", d.level + (d.level >= 6 ? " · PARIS" : "")], ["PAPERS DELIVERED", d.papers + " / " + d.total]];
  cols.forEach(([k, v], i) => {
    const x = bx + (bw / 3) * i;
    if (i) ctx.fillRect(x - 1, by, 2, bh);
    ctx.font = "bold 14px 'DP Oswald', sans-serif"; spaced(ctx, k, x + 14, by + 24, 2.6, "left");
    ctx.font = fitFont(ctx, v, "'DP Anton', sans-serif", 46, bw / 3 - 26) + "px 'DP Anton', sans-serif"; ctx.fillText(v, x + 14, by + 68);
  });
  ctx.font = "bold 17px 'DP Oswald', sans-serif"; spaced(ctx, "PLAY FREE ▸ PERP BOY — DELIVER THE NEWS. DODGE THE PROTESTERS.", W - 36, 600, 2.4, "right");
  // photo
  const px = 780, py = 160, pw = 384, ph = 380;
  const pc = document.createElement("canvas"); pc.width = pw; pc.height = ph;
  const p = pc.getContext("2d");
  if (p) {
    p.fillStyle = "#8a8f99"; p.fillRect(0, 0, pw, ph);
    if (bg) { const s = Math.max(pw / bg.width, ph / bg.height); const iw = bg.width * s, ih = bg.height * s; p.drawImage(bg, (pw - iw) * 0.4, (ph - ih) / 2, iw, ih); }
    else drawStreet(p, pw, ph);
    // cast: x is a fraction of the photo WIDTH (0 = left edge, 1 = right edge for the sprite's right side when > 0.9)
    ed.cast.forEach((k, i) => { const im = cast[i]; if (!im) return; const h = k.h * ph, w = (im.width * h) / im.height; const x = k.x > 0.9 ? pw - w - 6 : k.x * pw; p.drawImage(im, x, k.y * ph, w, h); });
    const id = p.getImageData(0, 0, pw, ph); const a = id.data;
    for (let i = 0; i < a.length; i += 4) { // newsprint: mostly grey with a sepia tint (works on every browser, no ctx.filter needed)
      const gr = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2];
      const r = gr * 0.75 + a[i] * 0.25, gg = gr * 0.75 + a[i + 1] * 0.25, b = gr * 0.75 + a[i + 2] * 0.25;
      a[i] = Math.min(255, r * 1.02 + 14); a[i + 1] = Math.min(255, gg * 0.98 + 8); a[i + 2] = Math.min(255, b * 0.85);
    }
    p.putImageData(id, 0, 0);
    ctx.drawImage(pc, px, py);
  }
  ctx.lineWidth = 4; ctx.strokeRect(px, py, pw, ph);
  ctx.font = "italic 14px 'DP OldI', serif"; ctx.fillText(ed.photo, px, 560, pw); ctx.fillText("Minder A was unavailable for comment.", px, 577, pw);
  // red stamp
  ctx.save(); ctx.translate(1095, 460); ctx.rotate((12 * Math.PI) / 180);
  ctx.fillStyle = "rgba(232,220,191,0.9)"; ctx.beginPath(); ctx.arc(0, 0, 75, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#c1121f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 73, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 65, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#c1121f"; ctx.textAlign = "center";
  ctx.font = "bold 16px 'DP Oswald', sans-serif"; spaced(ctx, d.clear ? "FULL" : "GAME", 0, -24, 3, "center");
  ctx.font = "38px 'DP Anton', sans-serif"; ctx.fillText(d.clear ? "CLEAR" : "OVER", 0, 16);
  ctx.font = "bold 15px 'DP Oswald', sans-serif"; spaced(ctx, fmtScore(d.score) + " PTS", 0, 40, 2, "center");
  ctx.restore();
  return c;
}
export function cardJpeg(c: HTMLCanvasElement): string { return c.toDataURL("image/jpeg", 0.82); }
export function dataUrlToFile(u: string, name: string): File | null {
  try { const b = atob(u.split(",")[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new File([a], name, { type: "image/jpeg" }); } catch { return null; }
}
