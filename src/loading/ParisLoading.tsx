/* PARIS LOADING SCREEN layer (17 Dec 2026, OLL-255). Own layer, drawn over the Paris world while it gets ready:
   - a moving-frog loading bar (our own little frog hops along the bar as files arrive) so players can see it hasn't crashed;
   - the plug-and-play advert slot (src/loading/AdSlot.tsx);
   - it closes when the Paris files are ready AND the shortest show time has passed (owner dials loading.minShowMs, advert.holdMs),
     or after loading.maxWaitMs at the latest, then raises the named cue "paris:ready". Visual only: it plays no sound. */
import { useEffect, useRef, useState } from "react";
import AdSlot from "./AdSlot";
import { cue, ensureParis } from "./parisAssets";
import { ownerCfg, ownerCfgOn } from "../tune/ownerConfig";

/** original frog (drawn here, no outside art): round green body, two eye bumps, a grin and folded legs */
function Frog({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ display: "block" }}>
      <ellipse cx="20" cy="27" rx="15" ry="10" fill="#3fbf4a" stroke="#0b2a10" strokeWidth="2" />
      <ellipse cx="7" cy="34" rx="6" ry="3" fill="#2f9e3a" stroke="#0b2a10" strokeWidth="1.5" />
      <ellipse cx="33" cy="34" rx="6" ry="3" fill="#2f9e3a" stroke="#0b2a10" strokeWidth="1.5" />
      <circle cx="12" cy="15" r="6" fill="#3fbf4a" stroke="#0b2a10" strokeWidth="2" />
      <circle cx="28" cy="15" r="6" fill="#3fbf4a" stroke="#0b2a10" strokeWidth="2" />
      <circle cx="12" cy="15" r="3.2" fill="#fff" /><circle cx="28" cy="15" r="3.2" fill="#fff" />
      <circle cx="13" cy="15.5" r="1.6" fill="#111" /><circle cx="29" cy="15.5" r="1.6" fill="#111" />
      <path d="M11 28 Q20 34 29 28" fill="none" stroke="#0b2a10" strokeWidth="2" strokeLinecap="round" />
      <circle cx="15" cy="24" r="1" fill="#ff8fa3" /><circle cx="25" cy="24" r="1" fill="#ff8fa3" />
    </svg>
  );
}

export default function ParisLoading({ onDone, font }: { onDone: () => void; font?: string }) {
  const [f, setF] = useState(0);
  const [closing, setClosing] = useState(false);
  const t0 = useRef(performance.now());
  const doneRef = useRef(false);
  useEffect(() => {
    let alive = true;
    const finish = (why: string): void => {
      if (doneRef.current || !alive) return; doneRef.current = true;
      const w = window as unknown as { __pbLoading?: { ms: number; why: string } }; w.__pbLoading = { ms: Math.round(performance.now() - t0.current), why };
      setClosing(true); cue("paris:ready", { why });
      window.setTimeout(() => { if (alive) onDone(); }, 220);
    };
    const minMs = Math.max(ownerCfg("loading.minShowMs", 1200), ownerCfgOn("advert.on") ? ownerCfg("advert.holdMs", 0) : 0);
    const maxMs = Math.max(minMs, ownerCfg("loading.maxWaitMs", 6000));
    cue("paris:loading");
    const cap = window.setTimeout(() => finish("max-wait"), maxMs);
    void ensureParis((x) => { if (alive) setF(x); }).then(() => {
      const left = minMs - (performance.now() - t0.current);
      window.setTimeout(() => finish("ready"), Math.max(0, left));
    });
    return () => { alive = false; window.clearTimeout(cap); };
  }, [onDone]);
  const pct = Math.round(f * 100);
  return (
    <div data-testid="paris-loading" style={{ position: "fixed", inset: 0, zIndex: 95, background: "radial-gradient(ellipse at top, #1b2340 0%, #05070d 70%)", display: "flex", alignItems: "center", justifyContent: "center", padding: 14, boxSizing: "border-box", fontFamily: font || "'Trebuchet MS', 'Segoe UI', sans-serif", opacity: closing ? 0 : 1, transition: "opacity 0.2s" }}>
      <style>{"@keyframes pbFrogHop{0%,100%{transform:translateY(0)}45%{transform:translateY(-9px)}}"}</style>
      <div style={{ width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", gap: 14, color: "#fff" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "inline-block", background: "#ffd166", color: "#0b0907", borderRadius: 999, padding: "3px 12px", fontSize: 11, fontWeight: 800, letterSpacing: "0.12em" }}>LEVEL 6</div>
          <div style={{ fontWeight: 800, fontSize: 24, letterSpacing: "0.14em", marginTop: 6, textShadow: "2px 2px 0 #000" }}>PARIS PANIC</div>
          <div style={{ fontSize: 12, color: "#c8d0dc", marginTop: 2 }}>Packing the papers for Paris…</div>
        </div>
        <div data-testid="frog-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ position: "relative", height: 58 }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 6, height: 14, borderRadius: 999, background: "#141824", border: "2px solid #4a5263", overflow: "hidden" }}>
            <div style={{ width: pct + "%", height: "100%", background: "linear-gradient(90deg, #1f8f3a, #49d65a)", transition: "width 0.25s" }} />
          </div>
          <div data-testid="frog" style={{ position: "absolute", bottom: 14, left: "calc(" + pct + "% - " + (pct / 100) * 34 + "px)", transition: "left 0.25s", animation: "pbFrogHop 0.6s ease-in-out infinite" }}><Frog /></div>
          <div style={{ position: "absolute", right: 0, top: 0, fontSize: 11, fontWeight: 800, color: "#49d65a" }}>{pct}%</div>
        </div>
        {ownerCfgOn("advert.on") && <AdSlot />}
      </div>
    </div>
  );
}
