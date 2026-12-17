/* PLUG-AND-PLAY ADVERT SLOT layer (17 Dec 2026, OLL-255; Gavin 5:23 PM: "just get the page ready to accept an advertisement, maybe pop something on").
   Own layer: shows whatever creative is set, nothing else. To drop in an advert later, set AD_SLOT_CREATIVE below (or call setAdCreative()
   from a future ad-slot manager tool); no change to the loading screen, the game, audio or levels. kind "placeholder" = our own original card.
   No sound ever plays from this slot (videos are muted), so it can never clash with the game's audio. Owner dials: advert.on, advert.holdMs. */
import { useEffect, useState } from "react";

export interface AdCreative { kind: "placeholder" | "image" | "video"; src?: string; href?: string; caption?: string; alt?: string }
export const AD_SLOT_CREATIVE: AdCreative = { kind: "placeholder" };
let creative: AdCreative = AD_SLOT_CREATIVE;
const subs = new Set<() => void>();
export function setAdCreative(c: AdCreative | null): void { creative = c || AD_SLOT_CREATIVE; subs.forEach((f) => f()); }
export function adCreative(): AdCreative { return creative; }

export default function AdSlot({ accent = "#ffd166" }: { accent?: string }) {
  const [, bump] = useState(0);
  useEffect(() => { const f = (): void => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  const c = creative;
  const frame = { width: "100%", maxWidth: 340, margin: "0 auto", borderRadius: 12, overflow: "hidden", border: "2px dashed " + accent, background: "rgba(255,209,102,0.07)", boxSizing: "border-box" as const };
  const body = c.kind === "image" && c.src
    ? <img src={c.src} alt={c.alt || "Advert"} draggable={false} style={{ display: "block", width: "100%", aspectRatio: "16 / 9", objectFit: "cover" }} />
    : c.kind === "video" && c.src
      ? <video src={c.src} muted autoPlay loop playsInline style={{ display: "block", width: "100%", aspectRatio: "16 / 9", objectFit: "cover" }} />
      : (
        <div style={{ aspectRatio: "16 / 7", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: 10, textAlign: "center" }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.2em", color: accent }}>ADVERT SPACE</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: "#fff", textShadow: "2px 2px 0 #000", letterSpacing: "0.04em" }}>YOUR AD HERE</div>
          <div style={{ fontSize: 11, color: "#c8d0dc" }}>One clean card while Paris loads. No pop-ups, no tracking.</div>
        </div>
      );
  return (
    <div data-testid="ad-slot" data-ad-kind={c.kind} style={{ width: "100%", fontFamily: "'Trebuchet MS', 'Segoe UI', sans-serif" }}>
      <div style={{ fontSize: 9, letterSpacing: "0.18em", color: "#8a93a5", textAlign: "center", marginBottom: 4 }}>ADVERTISEMENT</div>
      <div style={frame}>{c.href ? <a href={c.href} target="_blank" rel="noopener noreferrer" style={{ display: "block", color: "inherit", textDecoration: "none" }}>{body}</a> : body}</div>
      {c.caption && <div style={{ fontSize: 10, color: "#c8d0dc", textAlign: "center", marginTop: 4 }}>{c.caption}</div>}
    </div>
  );
}
