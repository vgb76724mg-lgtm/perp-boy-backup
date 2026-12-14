import { safeModeOn } from "../safeMode";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { logEvent, shareToMate, currentSrc, xOnlyPlayer } from "./traffic";
import { intentUrl, newShareId } from "../shareC/captions";

/* Unlock doors for the 15:00 lock. All trust-based: a share counts when the share sheet resolves or the X intent opens. */
const GOLD = "#ffd166";
async function unlock(kind: "share" | "sponsor", src: string): Promise<boolean> {
  try {
    const r = await fetch("/api/unlock", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, src }) });
    const j = await r.json() as { ok?: boolean };
    return j.ok === true;
  } catch { return false; }
}
const pill = (bg: string, fg: string): CSSProperties => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 50, padding: "8px 12px", borderRadius: 12, border: "none", background: bg, color: fg, fontWeight: 900, fontSize: 15, letterSpacing: "0.04em", cursor: "pointer", fontFamily: "inherit", width: "100%", boxSizing: "border-box", textDecoration: "none" });

/** 15-second "Brought to you by…" card. Placeholder copy until a real sponsor buys the slot. */
export function SponsorCard({ seconds = 15, onDone, label = "BROUGHT TO YOU BY…", testid = "sponsor-card" }: { seconds?: number; onDone: () => void; label?: string; testid?: string }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => { logEvent("sponsor_view"); const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000); return () => window.clearInterval(t); }, []);
  return (
    <div data-testid={testid} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(7,9,15,.94)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18, fontFamily: "ui-monospace, Menlo, monospace" }}>
      <div style={{ width: "min(360px,100%)", background: "#efe4c8", color: "#16110a", border: "4px solid #16110a", borderRadius: 10, padding: "18px 16px", textAlign: "center", boxShadow: "0 8px 0 #000" }}>
        <div style={{ fontSize: 12, letterSpacing: "0.22em", fontWeight: 800 }}>{label}</div>
        <div style={{ margin: "12px 0", border: "3px dashed #16110a", borderRadius: 8, padding: "26px 10px", background: "repeating-linear-gradient(45deg,#e6d7b0 0 10px,#efe4c8 10px 20px)" }}>
          <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: "0.04em" }}>YOUR SHOP HERE</div>
          <div style={{ fontSize: 13, marginTop: 6 }}>Sponsor this slot: one clean card between levels.<br />No pop-ups. No tracking. Just your name in lights.</div>
        </div>
        <div style={{ fontSize: 11, color: "#6b5a3a", marginBottom: 10 }}>Want it? Message the creator on X.</div>
        <button data-testid={testid + "-done"} disabled={left > 0} onClick={onDone} style={{ ...pill(left > 0 ? "#b9ad8c" : "#16110a", left > 0 ? "#5c533e" : GOLD), cursor: left > 0 ? "default" : "pointer" }}>{left > 0 ? "CONTINUE IN " + left + "s" : "CONTINUE ▶"}</button>
      </div>
    </div>
  );
}

/** "Not on X?" door: share the game with a mate, or sit through a 15 s sponsor card. Either unlocks 24h. */
export function NotOnXDoor({ onUnlocked, prominent }: { onUnlocked: () => void; prominent: boolean }) {
  const [sponsor, setSponsor] = useState(false);
  const [err, setErr] = useState("");
  const busy = useRef(false);
  const viaShare = async (): Promise<void> => {
    if (busy.current) return; busy.current = true;
    const ok = await shareToMate("mate");
    busy.current = false;
    if (!ok) return;
    logEvent("share", { src: "mate" });
    if (await unlock("share", currentSrc())) onUnlocked(); else setErr("Could not unlock just now. Try again.");
  };
  if (xOnlyPlayer()) return null; // X players: X buttons only (follow / share / like / repost / brag)
  if (sponsor) return <SponsorCard testid="door-sponsor" label="TODAY'S RIDE IS BROUGHT TO YOU BY…" onDone={async () => { setSponsor(false); if (await unlock("sponsor", currentSrc())) onUnlocked(); else setErr("Could not unlock just now. Try again."); }} />;
  return (
    <div data-testid="not-on-x" style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: prominent ? "none" : "1px solid #3a3020", paddingTop: prominent ? 0 : 10 }}>
      <div style={{ color: "#e9d8a6", fontSize: prominent ? 14 : 12, fontWeight: 800, letterSpacing: "0.04em" }}>{prominent ? "UNLOCK 24 HOURS OF FREE PLAY:" : "NOT ON X?"}</div>
      <button data-testid="door-share-mate" onClick={() => void viaShare()} style={pill(prominent ? "linear-gradient(180deg,#4ade80,#16a34a)" : "#1f2a1f", prominent ? "#031a0a" : "#bbf7d0")}>📲 SHARE WITH A MATE</button>
      <button data-testid="door-sponsor-btn" onClick={() => setSponsor(true)} style={pill("transparent", "#e9d8a6")}><span style={{ border: "2px solid #e9d8a6", borderRadius: 10, padding: "8px 12px", width: "100%" }}>📺 WATCH A 15s SPONSOR CARD</span></button>
      {err && <div style={{ color: "#ff8a8a", fontSize: 12 }}>{err}</div>}
    </div>
  );
}

/** Every later 24h: ONE share keeps the player riding (Web Share, or the X intent with a /s/ link). */
export function ShareLock({ onUnlocked, best, freeMinutes, resetText }: { onUnlocked: () => void; best: number; freeMinutes: number; resetText?: string }) {
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => { logEvent("share_lock"); }, []);
  const finish = async (src: string): Promise<void> => {
    logEvent("share", { src });
    if (await unlock("share", src)) { setDone(true); window.setTimeout(onUnlocked, 1200); } else setErr("Could not unlock just now. Tap again.");
  };
  const viaX = (): void => {
    const id = newShareId();
    void fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, score: Math.floor(best), level: 1, papers: 0, total: 0, clear: false }) }).catch(() => undefined);
    const text = best > 0 ? "Back on my PERP BOY round 🐸🚲📰 Best so far: " + Math.floor(best).toLocaleString("en-US") + " pts. Beat that 👇" : "Back on my PERP BOY round 🐸🚲📰 Your move 👇";
    const url = intentUrl(text, window.location.origin + "/s/" + id);
    const w = window.open(url, "_blank", "noopener"); if (!w) window.location.href = url;
    void finish("x");
  };
  const viaMate = async (): Promise<void> => { if (await shareToMate("mate")) void finish("mate"); };
  return (
    <div data-testid="share-lock" style={{ position: "fixed", inset: 0, zIndex: 50, background: "#0b0907", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box", color: "#f4f6fa", fontFamily: "ui-monospace, Menlo, monospace" }}>
      <div style={{ width: "min(380px,100%)", textAlign: "center", background: "#14100a", border: "3px solid " + GOLD, borderRadius: 18, padding: "22px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
        {done ? <div data-testid="share-lock-done" style={{ color: GOLD, fontWeight: 900, fontSize: 22 }}>🎉 RIDE ON! 24 HOURS UNLOCKED</div> : <>
          {safeModeOn() && <button data-testid="safe-continue-share" onClick={() => { setDone(true); window.setTimeout(onUnlocked, 600); }} style={pill("linear-gradient(180deg,#4ade80,#16a34a)", "#031a0a")}>▶ CONTINUE FREE</button>}
          <div style={{ color: GOLD, fontWeight: 900, fontSize: 24, letterSpacing: "0.04em" }}>SHARE TO KEEP RIDING</div>
          <div style={{ color: "#e9d8a6", fontSize: 13, lineHeight: 1.5, fontWeight: 700 }}>{freeMinutes} FREE MINUTES DONE FOR TODAY. ONE SHARE UNLOCKS THE NEXT 24 HOURS.</div>
          <button data-testid="share-lock-x" onClick={viaX} style={pill("#f4f6fa", "#0b0907")}><span style={{ font: "900 18px Arial, sans-serif" }}>𝕏</span> POST MY SCORE</button>
          {!xOnlyPlayer() && <button data-testid="share-lock-mate" onClick={() => void viaMate()} style={pill("linear-gradient(180deg,#4ade80,#16a34a)", "#031a0a")}>📲 SHARE WITH A MATE</button>}
          {err && <div style={{ color: "#ff8a8a", fontSize: 12 }}>{err}</div>}
          {resetText && <div style={{ color: "#8a8068", fontSize: 10 }}>{resetText}</div>}
        </>}
      </div>
    </div>
  );
}
