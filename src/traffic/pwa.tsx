import { useEffect, useState } from "react";
/* PWA: service-worker registration + "New edition, tap to refresh" toast + Android install-prompt capture. */
declare const __BUILD_ID__: string;
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let bip: BIP | null = null;
const bipListeners = new Set<() => void>();
export function installPrompt(): BIP | null { return bip; }
export function onInstallPrompt(f: () => void): () => void { bipListeners.add(f); return () => { bipListeners.delete(f); }; }

export function registerPwa(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); bip = e as BIP; bipListeners.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { bip = null; void fetch("/api/event", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "install", src: "android" }) }).catch(() => undefined); });
  if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
    window.addEventListener("load", () => { void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined); });
  }
}

/** Checks /version.json (never cached) against this bundle's build id; shows the toast when a new edition is live. */
export function UpdateToast() {
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    let stop = false;
    const check = async (): Promise<void> => {
      try {
        const r = await fetch("/version.json?t=" + Date.now(), { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json() as { build?: string };
        if (!stop && j.build && j.build !== __BUILD_ID__) setFresh(true);
      } catch { /* offline */ }
    };
    void check();
    const vis = (): void => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", vis);
    const t = window.setInterval(() => void check(), 5 * 60 * 1000);
    return () => { stop = true; document.removeEventListener("visibilitychange", vis); window.clearInterval(t); };
  }, []);
  if (!fresh) return null;
  const refresh = async (): Promise<void> => {
    try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); reg?.waiting?.postMessage("skip"); } catch { /* ignore */ }
    try { const keys = await caches.keys(); await Promise.all(keys.filter((k) => k.startsWith("pb-html")).map((k) => caches.delete(k))); } catch { /* ignore */ }
    window.location.reload();
  };
  return (
    <button data-testid="update-toast" onClick={() => void refresh()} style={{ position: "fixed", left: "50%", top: "calc(env(safe-area-inset-top, 0px) + 8px)", transform: "translateX(-50%)", zIndex: 90, background: "#efe4c8", color: "#16110a", border: "3px solid #16110a", borderRadius: 999, padding: "8px 16px", font: "800 13px ui-monospace, Menlo, monospace", letterSpacing: "0.06em", boxShadow: "0 4px 0 #000", cursor: "pointer", whiteSpace: "nowrap" }}>
      🗞️ NEW EDITION, TAP TO REFRESH
    </button>
  );
}
