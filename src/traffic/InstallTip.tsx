import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { appLink, inAppBrowser, isStandalone, logEvent, platform, primeInstall } from "./traffic";
import { installPrompt, onInstallPrompt } from "./pwa";

/* Install tip: only after the first completed run, dismissible forever, never blocks play.
   Step 1 suggests (never requires) Follow @handle; step 2 is the install steps for this phone/browser. */
const DISMISS = "pb_install_tip_v1";
export function installTipEligible(): boolean {
  try { return !isStandalone() && localStorage.getItem(DISMISS) !== "dismissed"; } catch { return false; }
}
const SMS_BODY = (link: string): string => "Your PERP BOY app 🐸🚲 open in Safari/Chrome and Add to Home Screen: " + link;

export default function InstallTip({ handle, onClose }: { handle: string; onClose: () => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [tvSlot, setTvSlot] = useState<string>("");
  useEffect(() => { fetch("/api/link-slots", { cache: "no-store" }).then((r) => r.json()).then((j: { tv?: { show?: boolean; url?: string } }) => { if (j?.tv?.show && j.tv.url) setTvSlot(j.tv.url); }).catch(() => undefined); }, []);
  const [copied, setCopied] = useState(false);
  const [, bump] = useState(0);
  const inApp = inAppBrowser();
  const plat = platform();
  useEffect(() => { logEvent("install_tip"); void primeInstall(); return onInstallPrompt(() => bump((n) => n + 1)); }, []);
  const forever = (): void => { try { localStorage.setItem(DISMISS, "dismissed"); } catch { /* ignore */ } onClose(); };
  const open = async (kind: "sms" | "wa" | "mail"): Promise<void> => {
    const link = await appLink(kind);
    logEvent("text_link", { src: kind });
    const body = SMS_BODY(link);
    const href = kind === "sms" ? (plat === "ios" ? "sms:&body=" : "sms:?body=") + encodeURIComponent(body)
      : kind === "wa" ? "https://wa.me/?text=" + encodeURIComponent(body)
      : "mailto:?subject=" + encodeURIComponent("Your PERP BOY app") + "&body=" + encodeURIComponent(body);
    if (kind === "wa") { const w = window.open(href, "_blank", "noopener"); if (!w) window.location.href = href; } else window.location.href = href;
  };
  const copy = async (): Promise<void> => {
    const link = await appLink("copy");
    logEvent("copy_link", { src: inApp ? "inapp" : "copy" });
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { window.prompt("Copy this link:", link); }
  };
  const bip = installPrompt();
  const card: CSSProperties = { position: "relative", width: "min(370px,100%)", background: "#14100a", color: "#f4f6fa", border: "3px solid #ffd166", borderRadius: 18, padding: "18px 16px 14px", textAlign: "center", display: "flex", flexDirection: "column", gap: 10, fontFamily: "ui-monospace, Menlo, monospace" };
  const btn = (bg: string, fg: string): CSSProperties => ({ minHeight: 46, borderRadius: 12, border: "none", background: bg, color: fg, font: "900 14px ui-monospace, Menlo, monospace", letterSpacing: "0.04em", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none", padding: "6px 10px" });
  const textRow = (
    <div data-testid="text-me" style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid #3a3020", paddingTop: 10 }}>
      <div style={{ color: "#e9d8a6", fontSize: 12, fontWeight: 800 }}>TEXT ME THE APP LINK</div>
      <div style={{ display: "flex", gap: 6 }}>
        <button data-testid="text-sms" onClick={() => void open("sms")} style={{ ...btn("#1f2a1f", "#bbf7d0"), flex: 1 }}>💬 SMS</button>
        <button data-testid="text-wa" onClick={() => void open("wa")} style={{ ...btn("#1f2a1f", "#bbf7d0"), flex: 1 }}>🟢 WhatsApp</button>
        <button data-testid="text-mail" onClick={() => void open("mail")} style={{ ...btn("#1f2a1f", "#bbf7d0"), flex: 1 }}>✉️ Email</button>
      </div>
      <div style={{ color: "#8a8068", fontSize: 10 }}>Sends from your own phone. We never see your number.</div>
    </div>
  );
  return (
    <div data-testid="install-tip" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 75, background: "rgba(7,9,15,.82)", display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
      <div style={card}>
        <button aria-label="Close" data-testid="install-close" onClick={onClose} style={{ position: "absolute", right: 8, top: 6, background: "none", border: "none", color: "#8a8068", fontSize: 20, cursor: "pointer" }}>✕</button>
        <div style={{ color: "#ffd166", fontWeight: 900, fontSize: 20, letterSpacing: "0.04em" }}>📲 GET THE FREE INSTANT APP</div>
        {step === 1 ? <>
          <div style={{ color: "#e9d8a6", fontSize: 13, lineHeight: 1.45 }}>Free, no app store, opens full-screen from your home screen. Your free minutes come with you.</div>
          <a data-testid="install-follow" href={"https://x.com/" + encodeURIComponent(handle || "gav1n444")} target="_blank" rel="noopener" onClick={() => window.setTimeout(() => setStep(2), 400)} style={btn("linear-gradient(180deg,#4ade80,#16a34a)", "#031a0a")}>
            <span style={{ font: "900 16px Arial, sans-serif" }}>𝕏</span> FOLLOW @{handle || "gav1n444"} TO GET THE APP
          </a>
          <button data-testid="install-skip" onClick={() => setStep(2)} style={{ ...btn("transparent", "#e9d8a6"), minHeight: 34, fontSize: 12, textDecoration: "underline" }}>Skip, just show me how ▸</button>
        </> : inApp ? <>
          <div data-testid="install-inapp" style={{ color: "#e9d8a6", fontSize: 13, lineHeight: 1.45 }}>You're inside {inApp}. Open in Safari/Chrome to install. Your game keeps going here either way.</div>
          <button data-testid="install-copy" onClick={() => void copy()} style={btn("#f4f6fa", "#0b0907")}>{copied ? "✅ LINK COPIED, PASTE IT IN SAFARI/CHROME" : "🔗 COPY THE APP LINK"}</button>
          {textRow}
        </> : plat === "ios" ? <>
          <div data-testid="install-ios" style={{ display: "flex", flexDirection: "column", gap: 8, textAlign: "left", fontSize: 14, color: "#f4f6fa" }}>
            <div><b style={{ color: "#ffd166" }}>1.</b> Tap <b>Share</b> <span style={{ display: "inline-block", border: "2px solid #f4f6fa", borderRadius: 5, padding: "0 5px" }}>⬆︎</span> in Safari's bar</div>
            <div><b style={{ color: "#ffd166" }}>2.</b> Scroll down, tap <b>Add to Home Screen</b> <span style={{ display: "inline-block", border: "2px solid #f4f6fa", borderRadius: 5, padding: "0 5px" }}>＋</span></div>
          </div>
          <div aria-hidden style={{ position: "fixed", left: "50%", bottom: 10, transform: "translateX(-50%)", fontSize: 44, color: "#ffd166", animation: "pbBob 1s ease-in-out infinite" }}>⬇</div>
          <style>{"@keyframes pbBob{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,8px)}}"}</style>
        </> : bip ? <>
          <button data-testid="install-android" onClick={() => { void bip.prompt(); void bip.userChoice.then((c) => { if (c.outcome === "accepted") forever(); }); }} style={btn("linear-gradient(180deg,#ffd166,#ffb703)", "#0b0907")}>⬇️ INSTALL PERP BOY</button>
          {plat === "desktop" && textRow}
        </> : plat === "android" ? <>
          <div data-testid="install-android-manual" style={{ textAlign: "left", fontSize: 14 }}><b style={{ color: "#ffd166" }}>1.</b> Tap Chrome's <b>⋮</b> menu<br /><b style={{ color: "#ffd166" }}>2.</b> Tap <b>Add to Home screen</b> / <b>Install app</b></div>
        </> : <>
          <div data-testid="install-desktop" style={{ color: "#e9d8a6", fontSize: 13 }}>On a computer? Send it to your phone:</div>
          {textRow}
        </>}
        <button data-testid="install-dismiss" onClick={forever} style={{ background: "none", border: "none", color: "#8a8068", fontSize: 11, cursor: "pointer", marginTop: 2 }}>Don't show this again</button>
        {tvSlot && <a data-testid="slot-tv" href={tvSlot} {...(/^https?:/i.test(tvSlot) ? { target: "_blank", rel: "noopener" } : {})} style={btn("#f4f6fa", "#0b0907")}>📺 PLAY ON TV</a>}
        <a data-testid="install-more" href="/app" target="_blank" rel="noopener" style={{ color: "#e9d8a6", fontSize: 11, textDecoration: "underline" }}>More info ▸</a>
      </div>
    </div>
  );
}
