import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { CHATTER_ORDER, getChatter, onChatterChange, setChatter } from "./voiceTune";
import type { Chatter } from "./voiceTune";

const LABEL: Record<Chatter, string> = { quiet: "QUIET", normal: "NORMAL", busy: "BUSY" };
const HINT: Record<Chatter, string> = { quiet: "Fewer lines, more breathing room", normal: "The usual spacing", busy: "Lines come a bit more often" };

/** Player setting "Voice chatter": Quiet / Normal / Busy. Saved in localStorage on this device (browser and installed app). */
export default function VoiceChatterSetting({ accent = "#ffd23f" }: { accent?: string }) {
  const [c, setC] = useState<Chatter>(() => getChatter());
  useEffect(() => onChatterChange(() => setC(getChatter())), []);
  const btn = (on: boolean): CSSProperties => ({ flex: "1 1 0", minHeight: 38, borderRadius: 10, cursor: "pointer", fontWeight: 900, fontSize: 12, letterSpacing: "0.06em", border: "2px solid " + (on ? accent : "#2a3245"), background: on ? accent : "rgba(255,255,255,0.03)", color: on ? "#0a0d14" : "#c8d0dc", fontFamily: "inherit" });
  return (
    <div data-testid="voice-chatter" style={{ marginTop: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, marginBottom: 6 }}><span>Voice chatter</span><span data-testid="voice-chatter-value" style={{ color: accent }}>{LABEL[c]}</span></div>
      <div role="radiogroup" aria-label="Voice chatter" style={{ display: "flex", gap: 6 }}>
        {CHATTER_ORDER.map((k: Chatter) => (
          <button key={k} type="button" role="radio" aria-checked={c === k} data-testid={"voice-chatter-" + k} onClick={() => setChatter(k)} style={btn(c === k)}>{LABEL[k]}</button>
        ))}
      </div>
      <div style={{ fontSize: 10, opacity: 0.7, marginTop: 5 }}>{HINT[c]}. Every line still plays in full. Saved on this phone.</div>
    </div>
  );
}
