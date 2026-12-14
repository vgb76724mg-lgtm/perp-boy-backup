import { safeModeOn } from "../safeMode";
import LikePostEnd from "../LikePostEnd";
import BragOnX from "../BragOnX";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { ShareData } from "./card";
import { drawDailyPerpCard, cardJpeg, dataUrlToFile, fmtScore, headlineLines, subhead, loadDailyPerpFonts } from "./card";
import { editionFor, streetDataUrl } from "./edition";
import InstallTip, { installTipEligible } from "../traffic/InstallTip";
import { logEvent } from "../traffic/traffic";
import { pickCaption, intentUrl, newShareId } from "./captions";

/* "The Daily Perp" end screen (game over / full clear). Design box 390x844, scaled to fit any phone.
   PLAY AGAIN + red SHARE MY SCORE + phone-only SHARE WITH VIDEO; the small Follow button lives ONLY here (in-game). */
const ADVERT = "/media/advert-latest.mp4";
const INK = "#16110a";
const isPhone = (): boolean => typeof navigator !== "undefined" && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)));
function canShareFile(type: string, name: string): boolean {
  try { const n = navigator as Navigator & { canShare?: (d: ShareData_) => boolean }; return !!n.share && !!n.canShare && n.canShare({ files: [new File([new Uint8Array(8)], name, { type })] }); } catch { return false; }
}
type ShareData_ = { files?: File[]; text?: string; url?: string; title?: string };
let advertBlob: Promise<Blob | null> | null = null;
const getAdvert = (): Promise<Blob | null> => (advertBlob ??= fetch(ADVERT, { cache: "no-cache" }).then((r) => (r.ok ? r.blob() : null)).catch(() => { advertBlob = null; return null; }));

export default function DailyPerpEnd(props: ShareData & { onPlayAgain: () => void; onScoreboard: () => void; followHandle?: string; onExtraLife?: () => void; pinnedPostUrl?: string; bragRank?: number; font?: string }) {
  const { onPlayAgain, onScoreboard, followHandle, onExtraLife } = props;
  const [tip, setTip] = useState(false);
  useEffect(() => { // install tip: only after a completed run, once per visit, until dismissed forever
    try { if (!installTipEligible() || sessionStorage.getItem("pb_tip_seen")) return; } catch { return; }
    const t = window.setTimeout(() => { try { sessionStorage.setItem("pb_tip_seen", "1"); } catch { /* ignore */ } setTip(true); }, (onExtraLife && !props.clear) ? 9000 : 1600); /* never cover SHARE FOR AN EXTRA LIFE on the first game over: tip waits 9s while that offer is up */
    return () => window.clearTimeout(t);
  }, []);
  const d: ShareData = useMemo(() => ({ score: props.score, level: props.level, papers: props.papers, total: props.total, clear: props.clear, place: props.place }), [props.score, props.level, props.papers, props.total, props.clear, props.place]);
  const [scale, setScale] = useState(1);
  const [ready, setReady] = useState(false);
  const [card, setCard] = useState<string>("");
  const [note, setNote] = useState("");
  const [gone, setGone] = useState(false);
  const idRef = useRef(newShareId());
  const sentRef = useRef<Promise<boolean> | null>(null);
  const phone = useMemo(isPhone, []);
  const videoOk = useMemo(() => phone && canShareFile("video/mp4", "perp-boy.mp4"), [phone]);
  const picOk = useMemo(() => phone && !videoOk && canShareFile("image/jpeg", "perp-boy.jpg"), [phone, videoOk]);
  const shareUrl = (typeof window !== "undefined" ? window.location.origin : "") + "/s/" + idRef.current;

  useEffect(() => {
    const fit = (): void => setScale(Math.min(window.innerWidth / 390, window.innerHeight / 844));
    fit(); window.addEventListener("resize", fit);
    const t = window.setTimeout(() => setReady(true), 750);
    void loadDailyPerpFonts();
    let alive = true;
    void drawDailyPerpCard(d).then((c) => { if (alive) setCard(cardJpeg(c)); }).catch(() => undefined);
    if (videoOk) void getAdvert();
    return () => { alive = false; window.removeEventListener("resize", fit); window.clearTimeout(t); };
  }, [d, videoOk]);

  const upload = (): Promise<boolean> => {
    if (!sentRef.current) {
      sentRef.current = fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: idRef.current, ...d, img: card }) })
        .then((r) => r.ok).catch(() => false).then((ok) => { if (!ok) sentRef.current = null; return ok; });
    }
    return sentRef.current;
  };
  useEffect(() => { // retry an interrupted upload when the player comes back from the X app
    const v = (): void => { if (document.visibilityState === "visible" && sentRef.current === null && note !== "") void upload(); };
    document.addEventListener("visibilitychange", v); return () => document.removeEventListener("visibilitychange", v);
  });

  const shareX = (): void => {
    const cap = pickCaption(d);
    void upload(); setNote("sent"); logEvent("share", { src: "x", level: d.level });
    const w = window.open(intentUrl(cap, shareUrl), "_blank", "noopener");
    if (!w) window.location.href = intentUrl(cap, shareUrl);
  };
  const extraLife = async (): Promise<void> => { // one share = one continue, max once per game (trust-based)
    if (!onExtraLife) return;
    const cap = pickCaption(d);
    void upload();
    const n = navigator as Navigator & { share?: (x: ShareData_) => Promise<void> };
    if (phone && n.share) {
      try { await n.share({ text: cap, url: shareUrl }); } catch (e) { if ((e as Error)?.name === "AbortError") return; }
    } else { const w = window.open(intentUrl(cap, shareUrl), "_blank", "noopener"); if (!w) { window.location.href = intentUrl(cap, shareUrl); } }
    logEvent("extra_life", { level: d.level });
    onExtraLife();
  };
  const shareFile = async (): Promise<void> => {
    const cap = pickCaption(d);
    void upload(); setNote("sent"); logEvent("share", { src: videoOk ? "video" : "card", level: d.level });
    let file: File | null = null;
    if (videoOk) { const b = await getAdvert(); if (b) file = new File([b], "perp-boy.mp4", { type: "video/mp4" }); }
    else if (card) file = dataUrlToFile(card, "perp-boy-daily-perp.jpg");
    if (!file) { shareX(); return; }
    try { await navigator.share({ files: [file], text: cap + " " + shareUrl }); } catch (e) { if ((e as Error)?.name !== "AbortError") shareX(); }
  };

  if (gone) return null;
  const [h1, h2] = headlineLines(d);
  const ed = editionFor(d);
  const PH = 188, PW = 356;
  const abs: CSSProperties = { position: "absolute" };
  const btn: CSSProperties = { ...abs, left: 14, right: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, border: "4px solid " + INK, borderRadius: 6, cursor: "pointer", padding: 0, WebkitTapHighlightColor: "transparent", userSelect: "none" };
  const date = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase().replace(",", "");
  return (
    <div data-testid="daily-perp-end" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 65, background: "#cdbb8c", display: "flex", justifyContent: "center", overflow: "hidden", animation: "dpFade .25s ease-out" }}>
      <style>{"@keyframes dpFade{from{opacity:0}to{opacity:1}}@keyframes dpUp{from{transform:translateY(160%)}to{transform:translateY(0)}}"}</style>
      <div style={{ position: "relative", width: 390, height: 844, flex: "0 0 auto", transform: "scale(" + scale + ")", transformOrigin: "top center", background: "radial-gradient(ellipse at 50% 30%,#efe4c8,#e0d1aa 70%,#cdbb8c)", color: INK, fontFamily: "'DP OldI', Georgia, serif", lineHeight: 1.2 }}>
        <div style={{ ...abs, inset: 0, background: "repeating-linear-gradient(0deg,rgba(0,0,0,.025) 0 1px,transparent 1px 3px)", pointerEvents: "none" }} />
        <div style={{ textAlign: "center", font: "54px/1 'DP Fraktur', serif", marginTop: 14 }}>The Daily Perp</div>
        <div style={{ margin: "6px 14px 0", borderTop: "3px solid " + INK, borderBottom: "1px solid " + INK, padding: "3px 0", display: "flex", justifyContent: "space-between", font: "bold 10px 'DP OldB', serif", letterSpacing: "0.1em" }}>
          <span>{date}</span><span>{d.clear ? "FULL ROUND EDITION" : "GAME OVER EDITION"}</span><span>PRICE: 1 DIGNITY</span>
        </div>
        <div data-testid="dp-headline" style={{ margin: "10px 14px 0", font: (Math.max(h1.length, h2.length) > 12 ? 38 : Math.max(h1.length, h2.length) > 11 ? 44 : 50) + "px/.95 'DP Abril', serif", whiteSpace: "nowrap" }}>{h1}<br />{h2}</div>
        <div style={{ margin: "8px 14px 0", font: "italic 15px/1.2 'DP OldI', serif", borderTop: "2px solid " + INK, paddingTop: 5, height: 26, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{subhead(d)}</div>
        <div style={{ ...abs, left: 14, right: 14, top: 240, height: 188, border: "3px solid " + INK, overflow: "hidden", background: ed.bg === "paris" ? "#8a8f99 url(/promo/paris_backdrop.webp) 35% center/cover" : "#8a8f99 url(" + streetDataUrl() + ") center/cover", filter: "grayscale(.75) sepia(.35) contrast(1.05)" }} data-world={ed.world}>
          {ed.cast.map((k) => <img key={k.src} src={k.src} alt="" draggable={false} style={{ ...abs, ...(k.x > 0.9 ? { right: 104 } : { left: k.x * PW }), top: k.y * PH, height: k.h * PH }} />)}
        </div>
        <div style={{ ...abs, right: 6, top: 250, width: 92, height: 92, borderRadius: "50%", border: "5px double #c1121f", color: "#c1121f", transform: "rotate(12deg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "rgba(232,220,191,.9)", font: "24px/1 'DP Anton', sans-serif" }}>
          <div style={{ font: "bold 11px 'DP Oswald', sans-serif", letterSpacing: "0.2em" }}>{d.clear ? "FULL" : "GAME"}</div>{d.clear ? "CLEAR" : "OVER"}
        </div>
        <div style={{ ...abs, left: 14, right: 14, top: 432, font: "italic 10px 'DP OldI', serif" }}>{ed.photo}</div>
        <div data-testid="dp-stats" style={{ ...abs, left: 14, right: 14, top: 452, display: "flex", border: "3px solid " + INK, background: "rgba(255,255,255,.25)" }}>
          {([["SCORE", fmtScore(d.score)], ["LEVEL", d.level + (d.level >= 6 ? " · PARIS" : "")], ["PAPERS", d.papers + " / " + d.total]] as [string, string][]).map(([k, v], i) => (
            <div key={k} style={{ flex: 1, padding: "5px 8px", borderLeft: i ? "2px solid " + INK : "none" }}>
              <div style={{ font: "bold 10px 'DP Oswald', sans-serif", letterSpacing: "0.16em" }}>{k}</div>
              <div style={{ font: (v.length > 9 ? 22 : 28) + "px/1.05 'DP Anton', sans-serif", whiteSpace: "nowrap" }}>{v}</div>
            </div>
          ))}
        </div>
        {onExtraLife && !d.clear ? (
          <>
          <button data-testid="dp-extra-life" onClick={() => { if (safeModeOn()) { onExtraLife?.(); return; } void extraLife(); }} style={{ ...btn, top: 518, height: 38, left: 40, right: 40, borderWidth: 3, borderRadius: 999, background: "#ffd23f", color: INK, boxShadow: "0 3px 0 #7a5a00", font: "bold 15px 'DP Oswald', sans-serif", letterSpacing: "0.06em" }}>{safeModeOn() ? "▶ CONTINUE FREE" : "❤️ SHARE FOR AN EXTRA LIFE"}</button>
        {!!onExtraLife && !d.clear && safeModeOn() && <button data-testid="dp-extra-life-share-optional" onClick={() => void extraLife()} style={{ ...abs, left: 60, right: 60, top: 244, height: 18, background: "rgba(20,16,10,0.82)", border: "1px solid #ffd23f", borderRadius: 9, color: "#ffd23f", textDecoration: "none", font: "bold 11px 'DP Oswald', sans-serif", letterSpacing: "0.06em", cursor: "pointer", padding: 0 }}>❤️ SHARE FOR AN EXTRA LIFE (optional, nothing locked)</button>}
          </>

        ) : <div style={{ ...abs, left: 14, right: 14, top: 524, textAlign: "center", font: "italic 15px/1.2 'DP OldI', serif" }}>{ed.quote}</div>}
        <div data-testid="dp-promo-row" style={{ ...abs, left: 14, right: 14, top: 392, height: 34, display: "flex", gap: 6, alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <LikePostEnd key={d.clear ? "clear" : "over"} screen={d.clear ? "clear" : "over"} pinnedPostUrl={props.pinnedPostUrl} font={props.font || "'DP Oswald', sans-serif"} />
          <BragOnX rank={props.bragRank || 0} score={d.score} pinnedPostUrl={props.pinnedPostUrl} font={props.font || "'DP Oswald', sans-serif"} compact />
        </div>
        <div style={{ ...abs, left: 0, right: 0, top: 560, height: 284, animation: "dpUp .45s cubic-bezier(.2,.9,.3,1.15)" }}>
          <button data-testid="dp-play-again" onClick={() => { if (ready) onPlayAgain(); }} style={{ ...btn, top: 6, height: 86, background: INK, boxShadow: "0 5px 0 #7a1010", opacity: ready ? 1 : 0.85 }}>
            <span style={{ font: "44px 'DP Anton', Impact, sans-serif", color: "#ffd23f", letterSpacing: "0.06em" }}>▶ PLAY AGAIN</span>
          </button>
          <button data-testid="dp-share" onClick={shareX} style={{ ...btn, top: 106, height: 54, background: "#c1121f", boxShadow: "0 4px 0 #6b0a10", color: "#fff6e0", font: "bold 21px 'DP Oswald', sans-serif", letterSpacing: "0.07em" }}>
            <span style={{ font: "900 21px Arial, sans-serif" }}>𝕏</span>SHARE MY SCORE
          </button>
          {(videoOk || picOk) && (
            <button data-testid="dp-share-video" onClick={() => { void shareFile(); }} style={{ ...btn, top: 170, height: 42, left: 54, right: 54, borderWidth: 3, borderRadius: 999, background: "rgba(255,255,255,.35)", color: INK, font: "bold 15px 'DP Oswald', sans-serif", letterSpacing: "0.08em" }}>
              {videoOk ? "🎬 SHARE WITH VIDEO" : "📷 SHARE THE FRONT PAGE"}
            </button>
          )}
          <a data-testid="dp-follow" href={"https://x.com/intent/follow?screen_name=" + encodeURIComponent(followHandle || "gav1n444")} target="_blank" rel="noopener noreferrer"
            style={{ ...abs, left: 104, right: 104, top: (videoOk || picOk) ? 222 : 176, height: 32, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 999, border: "2px solid " + INK, color: INK, textDecoration: "none", font: "bold 13px 'DP Oswald', sans-serif", letterSpacing: "0.08em" }}>
            <span style={{ font: "900 14px Arial, sans-serif" }}>𝕏</span>FOLLOW @{followHandle || "gav1n444"}
          </a>
          <button data-testid="dp-scoreboard" onClick={() => { setGone(true); onScoreboard(); }} style={{ ...abs, left: 0, right: 0, top: (videoOk || picOk) ? 258 : 218, margin: "0 auto", width: 220, height: 22, border: "none", background: "transparent", color: "#6b5a3a", font: "bold 11px 'DP Oswald', sans-serif", letterSpacing: "0.12em", cursor: "pointer" }}>
            🏆 SCOREBOARD &amp; INITIALS ▸
          </button>
        </div>
        {tip && <InstallTip handle={followHandle || "gav1n444"} onClose={() => setTip(false)} />}
        {note === "sent" && <div data-testid="dp-note" style={{ ...abs, left: 0, right: 0, top: 548, textAlign: "center", font: "bold 10px 'DP Oswald', sans-serif", letterSpacing: "0.14em", color: "#c1121f" }}>HOLD THE FRONT PAGE: YOUR CARD IS READY</div>}
      </div>
    </div>
  );
}
