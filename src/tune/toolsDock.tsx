/* OWNER TOOLS DOCK (17 Dec 2026; Gavin: "build access for our tools").
   A lightweight plug-in registry shown ONLY inside the PIN-protected owner panel (OwnerVoiceTuning renders it after the PIN check).
   A future tool (sprite adjuster, ad-slot manager, crosshair editor ...) registers itself with registerOwnerTool() from its own
   file and appears here; it needs no change to this dock or to any game, audio or level code. Built in: "Dials" (every
   ownerConfig dial, grouped) plus placeholder slots for the planned tools. */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { DIALS, exportOwnerCfgJson, onOwnerCfgChange, ownerCfg, ownerCfgCustom, resetOwnerCfg, setOwnerCfg } from "./ownerConfig";
import type { DialGroup } from "./ownerConfig";

export interface OwnerTool { id: string; label: string; render?: () => ReactNode; placeholder?: boolean }
const tools = new Map<string, OwnerTool>();
const tsubs = new Set<() => void>();
export function registerOwnerTool(t: OwnerTool): () => void { tools.set(t.id, t); tsubs.forEach((f) => f()); return () => { tools.delete(t.id); tsubs.forEach((f) => f()); }; }
export function ownerTools(): OwnerTool[] { return [...tools.values()]; }
// planned tools: empty slots until each tool is built and registers itself under the same id
for (const [id, label] of [["sprite-adjuster", "Sprite adjuster"], ["ad-slot-manager", "Ad-slot manager"], ["crosshair-editor", "Crosshair editor"]]) tools.set(id, { id, label, placeholder: true });

const GROUP_LABEL: Record<DialGroup, string> = { loading: "Loading screen", preload: "Paris preload", advert: "Advert slot", voice: "Voice safety timing", levels: "Levels", sprites: "Sprites", street: "Street cast (shuffle-bag)", avenue: "The Avenue cast", voiceSlots: "Per-sprite voice slots (on/off + max per lap)", spare: "Spare trip-lines", combo: "Combo streaks & arcade juice", medals: "End-of-run medal & beat-your-best", hint: "First-time gesture hint" };

function Dials({ accent }: { accent: string }) {
  const [, bump] = useState(0);
  useEffect(() => onOwnerCfgChange(() => bump((n) => n + 1)), []);
  const groups = [...new Set(DIALS.map((d) => d.group))];
  return (
    <div data-testid="owner-dials">
      {groups.map((g) => (
        <div key={g} style={{ marginBottom: 6 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: accent, marginBottom: 2 }}>{GROUP_LABEL[g]}</div>
          {DIALS.filter((d) => d.group === g).map((d) => (
            <label key={d.id} style={{ display: "block", fontSize: 10, marginBottom: 3, opacity: d.spare ? 0.55 : 1 }}>
              {d.label}: <b>{ownerCfg(d.id)}{d.unit}</b>{ownerCfgCustom(d.id) ? " (custom)" : ""}
              {d.toggle
                ? <input data-testid={"owner-dial-" + d.id} type="checkbox" checked={ownerCfg(d.id) >= 0.5} onChange={(e) => setOwnerCfg(d.id, e.target.checked ? 1 : 0)} style={{ marginLeft: 6, accentColor: accent }} />
                : <input data-testid={"owner-dial-" + d.id} type="range" min={d.min} max={d.max} step={d.step} value={ownerCfg(d.id)} onChange={(e) => setOwnerCfg(d.id, Number(e.target.value))} style={{ width: "100%", accentColor: accent }} />}
            </label>
          ))}
        </div>
      ))}
      <button type="button" data-testid="owner-dials-reset" onClick={() => resetOwnerCfg()} style={{ minHeight: 28, fontSize: 10, borderRadius: 8, border: "1px solid #4a5263", background: "#141824", color: "#c8d0dc", fontWeight: 800, padding: "0 8px", marginRight: 6 }}>Reset dials</button>
      <button type="button" data-testid="owner-dials-export" onClick={() => { void navigator.clipboard?.writeText(exportOwnerCfgJson()).catch(() => undefined); }} style={{ minHeight: 28, fontSize: 10, borderRadius: 8, border: "1px solid " + accent, background: "#141824", color: accent, fontWeight: 800, padding: "0 8px" }}>Copy dials</button>
    </div>
  );
}

export default function OwnerToolsDock({ accent = "#ffd23f" }: { accent?: string }) {
  const [sel, setSel] = useState("dials");
  const [, bump] = useState(0);
  useEffect(() => { const f = (): void => bump((n) => n + 1); tsubs.add(f); return () => { tsubs.delete(f); }; }, []);
  const list: OwnerTool[] = [{ id: "dials", label: "Dials" }, ...ownerTools()];
  const cur = list.find((t) => t.id === sel) || list[0];
  return (
    <div data-testid="owner-tools-dock" style={{ marginTop: 8, padding: 6, border: "1px dashed " + accent, borderRadius: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 4 }}>🧰 TOOLS (owner only)</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 6 }}>
        {list.map((t) => <button type="button" key={t.id} data-testid={"owner-tool-" + t.id} onClick={() => setSel(t.id)} style={{ minHeight: 26, fontSize: 10, borderRadius: 999, border: "1px solid " + (t.id === cur.id ? accent : "#4a5263"), background: t.id === cur.id ? "#232a3a" : "#141824", color: t.placeholder ? "#8a93a5" : "#fff", fontWeight: 800, padding: "0 8px" }}>{t.label}{t.placeholder ? " (soon)" : ""}</button>)}
      </div>
      {cur.id === "dials" ? <Dials accent={accent} /> : cur.render ? cur.render() : <div style={{ fontSize: 10, opacity: 0.7 }}>Empty slot: this tool plugs in here when it is built.</div>}
    </div>
  );
}
