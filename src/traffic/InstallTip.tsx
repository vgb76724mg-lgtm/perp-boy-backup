import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { inAppBrowser, isStandalone, logEvent, platform, primeInstall } from "./traffic";

/* Install tip ("Get the app"): skippable card, shown once per phone automatically, never in the installed app.
   No Follow step. Steps: iPhone = COPY LINK, paste into Safari, Share, Add to Home Screen. Android = Chrome, menu, Install app / Add to Home screen. */
const SEEN = "pb_get_app_seen_v1";
export const INSTALL_LINK = "https://perp-boy-backup.onrender.com/play";
export function installTipEligible(): boolean {
  try { return !isStandalone() && localStorage.getItem(SEEN) !== "1" && localStorage.getItem("pb_install_tip_v1") !== "dismissed"; } catch { return false; }
}
export function markInstallTipSeen(): void { try { localStorage.setItem(SEEN, "1"); } catch { /* ignore */ } }
export function inXBrowser(): boolean {
  try { if (new URLSearchParams(window.location.search).get("xtip") === "1") return !isStandalone(); } catch { /* ignore */ }
  return !isStandalone() && inAppBrowser() === "X";
}

export default function InstallTip({ onClose }: { handle?: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const plat = platform();
  useEffect(() => { logEvent("install_tip"); void primeInstall(); markInstallTipSeen(); }, []);
  const copy = async (): Promise<void> => {
    logEvent("copy_link", { src: "get_app" });
    try { await navigator.clipboard.writeText(INSTALL_LINK); setCopied(true); } catch { window.prompt("Copy this link:", INSTALL_LINK); setCopied(true); }
  };
  const card: CSSProperties = { position: "relative", width: "min(350px,100%)", maxHeight: "92dvh", overflowY: "auto", boxSizing: "border-box", background: "#14100a", color: "#f4f6fa", border: "3px solid #ffd166", borderRadius: 18, padding: "18px 16px 14px", textAlign: "center", display: "flex", flexDirection: "column", gap: 10, fontFamily: "ui-monospace, Menlo, monospace" };
  const step: CSSProperties = { textAlign: "left", fontSize: 14, lineHeight: 1.4 };
  const n = (k: string) => <b style={{ color: "#ffd166" }}>{k}.</b>;
  const ios = (
    <div data-testid="install-ios" style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ fontSize: 12, fontWeight: 900, color: "#e9d8a6", letterSpacing: "0.08em" }}>📱 iPHONE</div>
      <div style={step}>{n("1")} Tap <b>COPY LINK</b> below</div>
      <button data-testid="install-copy" onClick={() => void copy()} style={{ minHeight: 46, borderRadius: 12, border: "none", background: copied ? "#3ee07a" : "#f4f6fa", color: "#0b0907", font: "900 14px ui-monospace, Menlo, monospace", cursor: "pointer" }}>{copied ? "✅ LINK COPIED" : "🔗 COPY LINK"}</button>
      <div style={{ fontSize: 10, color: "#8a8068", wordBreak: "break-all" }}>{INSTALL_LINK}</div>
      <div style={step}>{n("2")} Paste into <b>Safari</b></div>
      <div style={step}>{n("3")} Tap <b>Share</b> (the up-arrow button)</div>
      <div style={step}>{n("4")} Tap <b>"Add to Home Screen"</b> <span style={{ display: "inline-block", border: "2px solid #f4f6fa", borderRadius: 5, padding: "0 5px" }}>＋</span></div>
    </div>
  );
  const android = (
    <div data-testid="install-android-manual" style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ fontSize: 12, fontWeight: 900, color: "#e9d8a6", letterSpacing: "0.08em" }}>🤖 ANDROID</div>
      <div style={step}>Open in <b>Chrome</b>, tap the <b>⋮</b> menu, then <b>"Install app / Add to Home screen"</b>.</div>
    </div>
  );
  return (
    <div data-testid="install-tip" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 95, background: "rgba(7,9,15,.82)", display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
      <div style={card}>
        <button aria-label="Close" data-testid="install-close" onClick={onClose} style={{ position: "absolute", right: 8, top: 6, background: "none", border: "none", color: "#8a8068", fontSize: 20, cursor: "pointer" }}>✕</button>
        <div style={{ color: "#ffd166", fontWeight: 900, fontSize: 20, letterSpacing: "0.04em" }}>📲 GET THE APP</div>
        <div style={{ color: "#e9d8a6", fontSize: 12, lineHeight: 1.4 }}>Free, no app store. Opens full-screen from your home screen.</div>
        {plat === "android" ? <>{android}{ios}</> : <>{ios}{android}</>}
        <button data-testid="install-skip" onClick={onClose} style={{ minHeight: 40, borderRadius: 12, border: "2px solid #8a8068", background: "transparent", color: "#e9d8a6", font: "900 13px ui-monospace, Menlo, monospace", cursor: "pointer" }}>SKIP</button>
      </div>
    </div>
  );
}
