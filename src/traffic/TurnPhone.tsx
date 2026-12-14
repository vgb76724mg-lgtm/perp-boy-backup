import { useEffect, useState } from "react";
import { isStandalone } from "./traffic";

/* Phone held sideways in a browser: the game is a portrait strip, so ask the player to turn the phone back. Not shown in the installed app, tablets or desktops. */
const Q = "(orientation: landscape) and (max-height: 500px) and (pointer: coarse)";
export default function TurnPhone() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia(Q);
    const f = (): void => setOn(m.matches && !isStandalone());
    f();
    m.addEventListener?.("change", f);
    window.addEventListener("resize", f);
    return () => { m.removeEventListener?.("change", f); window.removeEventListener("resize", f); };
  }, []);
  if (!on) return null;
  return (
    <div data-testid="turn-phone" style={{ position: "fixed", inset: 0, zIndex: 2147483000, background: "#0b0d14", color: "#ffd166", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, font: "900 18px ui-monospace, Menlo, monospace", textAlign: "center", letterSpacing: "0.04em" }}>
      <div style={{ fontSize: 44, transform: "rotate(-90deg)" }}>📱</div>
      <div>TURN YOUR PHONE UPRIGHT</div>
      <div style={{ color: "#e9d8a6", fontSize: 12, fontWeight: 700 }}>PERP BOY rides best in portrait</div>
    </div>
  );
}
