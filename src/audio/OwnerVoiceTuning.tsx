import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { effective, exportMarkersJson, getOvr, hasOvr, levelMarkers, markerOverlayOn, markersOwnerOk, onMarkersChange, resetOvr, setMarkerOverlay, setOvr } from "../triggers/markers";
import { getOwnerFiller, onFillerChange, resetOwnerFiller, setOwnerFiller } from "./filler";
import { onSafeModeChange, safeModeOn, setSafeMode, promoOn, setPromoOn } from "../safeMode";
import type { PromoKey } from "../safeMode";
import { gimpDanceFreq, setGimpDanceFreq } from "../npcs/gimpTester"; // PREVIEW gimp dance dial
import { BO_CHATTER_MAX, BO_CHATTER_MIN, boChatterCustom, boChatterS, boDefaultS, onBoChatterChange, setBoChatter } from "./director";
import { LOOPS_DIAL_MAX, LOOPS_DIAL_MIN, loopsLevelDb, setLoopsLevelDb } from "./loopsLevel";
import { fascistThinPct, setFascistThinPct } from "./director";
import OwnerToolsDock from "../tune/toolsDock";
import { BAKED_TUNING, TUNING, exportTuningJson, hasOwnerOverride, onTuningChange, resetOwnerTuning, saveOwnerTuning } from "./voiceTune";

/* Hidden owner voice tuning inside the game's Settings. Shown only after the existing Owner PIN check
   (POST /api/host/login, the same check /host uses). Values are saved ONLY in this device's localStorage. */
type Draft = { gaps: number[]; overlapChance: number; voiceGainDb: number; musicDuckDb: number; sfxDipDb: number };
const draftOf = (): Draft => ({ gaps: TUNING.gaps.slice(), overlapChance: TUNING.overlapChance, voiceGainDb: TUNING.voiceGainDb, musicDuckDb: TUNING.musicDuckDb, sfxDipDb: TUNING.sfxDipDb });

export default function OwnerVoiceTuning({ level, accent = "#ffd23f" }: { level: number; accent?: string }) {
  const [owner, setOwner] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [pinAsk, setPinAsk] = useState(false);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [d, setD] = useState<Draft>(draftOf);
  const [all, setAll] = useState(false);
  const [exported, setExported] = useState("");
  const [note, setNote] = useState("");
  const [mid, setMid] = useState("");
  const [, bump] = useState(0);
  useEffect(() => {
    fetch("/api/session", { credentials: "include" }).then((r) => r.json()).then((j: { role?: string }) => setOwner(j.role === "owner")).catch(() => setOwner(false));
    const u0 = onBoChatterChange(() => bump((n: number) => n + 1));
    const u1 = onTuningChange(() => setD(draftOf())), u3 = onFillerChange(() => bump((n: number) => n + 1)); const u4 = onSafeModeChange(() => bump((n: number) => n + 1)); const u2 = onMarkersChange(() => bump((n: number) => n + 1));
    return () => { u0(); u1(); u2(); u3(); u4(); };
  }, []);
  useEffect(() => { markersOwnerOk(owner === true); }, [owner]);
  const login = async (): Promise<void> => {
    setErr("");
    try {
      const r = await fetch("/api/host/login", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin }) });
      if (r.ok) { setOwner(true); setPinAsk(false); setPin(""); setOpen(true); } else setErr(r.status === 429 ? "Too many tries. Wait 30 s." : "That PIN didn't work.");
    } catch { setErr("Couldn't check the PIN."); }
  };
  const commit = (n: Draft): void => { setD(n); saveOwnerTuning(n); setNote("Saved on this phone only."); };
  const li = Math.max(0, Math.min(9, level - 1));
  const small: CSSProperties = { minHeight: 32, borderRadius: 8, border: "1px solid #4a5263", background: "#141824", color: "#c8d0dc", fontWeight: 800, fontSize: 11, padding: "0 10px", cursor: "pointer", fontFamily: "inherit" };
  const slider = (id: string, label: string, value: number, min: number, max: number, step: number, unit: string, fn: (v: number) => void) => (
    <div key={id} style={{ marginBottom: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800 }}><span>{label}</span><span data-testid={id + "-value"} style={{ color: accent }}>{value}{unit}</span></div>
      <input data-testid={id} aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(e: { target: { value: string } }) => fn(Number(e.target.value))} style={{ width: "100%", height: 28, accentColor: accent, touchAction: "pan-x" }} />
    </div>
  );
  if (!owner) {
    return (
      <div data-testid="owner-tune-lock" style={{ marginTop: 10, textAlign: "right" }}>
        {!pinAsk ? <button type="button" data-testid="owner-tune-unlock" aria-label="Owner" onClick={() => setPinAsk(true)} style={{ ...small, border: "none", background: "transparent", color: "#4a5263", fontSize: 10 }}>🔒</button> : (
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", alignItems: "center" }}>
            <input data-testid="owner-tune-pin" type="password" inputMode="numeric" autoComplete="current-password" placeholder="Owner PIN" value={pin} onChange={(e: { target: { value: string } }) => setPin(e.target.value)} style={{ minHeight: 32, width: 110, borderRadius: 8, border: "1px solid " + accent, background: "#10141c", color: "#fff", padding: "0 8px" }} />
            <button type="button" data-testid="owner-tune-pin-go" onClick={() => void login()} style={small}>Unlock</button>
            {err && <span style={{ color: "#ff8a8a", fontSize: 10 }}>{err}</span>}
          </div>
        )}
      </div>
    );
  }
  return (
    <div data-testid="owner-tune" style={{ marginTop: 10, borderTop: "1px dashed #2a3245", paddingTop: 8 }}>
      <button type="button" data-testid="owner-tune-toggle" onClick={() => setOpen(!open)} style={{ ...small, width: "100%" }}>{open ? "▾" : "▸"} OWNER VOICE TUNING (this phone only){hasOwnerOverride() ? " • custom" : ""}</button>
      {open && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
            <button type="button" data-testid="owner-tune-scope-level" onClick={() => setAll(false)} style={{ ...small, borderColor: !all ? accent : "#4a5263" }}>LEVEL {level}</button>
            <button type="button" data-testid="owner-tune-scope-all" onClick={() => setAll(true)} style={{ ...small, borderColor: all ? accent : "#4a5263" }}>ALL LEVELS</button>
          </div>
          {slider("owner-gap", all ? "Min gap between lines, all levels" : "Min gap between lines, Level " + level, all ? d.gaps[li] : d.gaps[li], 0, 30, 0.5, " s", (v) => { const g = d.gaps.slice(); if (all) g.fill(v); else g[li] = v; commit({ ...d, gaps: g }); })}
          {all && <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>All: {d.gaps.map((g, i) => "L" + (i + 1) + " " + g).join(" · ")}</div>}
          {slider("owner-bo-chatter", (all ? "Bo chatter: min gap between Bo lines, all levels" : "Bo chatter: min gap between Bo lines, Level " + level) + (boChatterCustom() ? " (custom)" : ""), boChatterS(level), BO_CHATTER_MIN, BO_CHATTER_MAX, 1, " s", (v) => setBoChatter(all ? 0 : level, v))}
          <div style={{ fontSize: 9, opacity: 0.7, marginBottom: 6 }}>Default {boDefaultS(level)} s on this level (hook + final levels 15 s, middle levels 45 s). Bo lines still play in full and rotate. <button type="button" data-testid="owner-bo-chatter-reset" onClick={() => setBoChatter(all ? 0 : level, null)} style={{ ...small, minHeight: 22, fontSize: 9 }}>Bo default</button></div>
          {slider("owner-loops-level", "Loops level (0 = all music loops matched to L2 minus 20%)", loopsLevelDb(), LOOPS_DIAL_MIN, LOOPS_DIAL_MAX, 0.5, " dB", (v) => { setLoopsLevelDb(v); bump((n: number) => n + 1); })}
          {slider("owner-fascist-thin", "Fascist chant thinning (main L2 onwards; 0 = off)", fascistThinPct(), 0, 100, 5, " %", (v) => { setFascistThinPct(v); bump((n: number) => n + 1); })}
          {slider("owner-overlap", "Comic overlap chance (max 0.125)", d.overlapChance, 0, 0.125, 0.005, "", (v) => commit({ ...d, overlapChance: v }))}
          {slider("owner-voice", "Voice gain", d.voiceGainDb, -6, 6, 0.5, " dB", (v) => commit({ ...d, voiceGainDb: v }))}
          {slider("owner-duck", "Music duck under voices", d.musicDuckDb, -20, 0, 0.5, " dB", (v) => commit({ ...d, musicDuckDb: v }))}
          {slider("owner-sfx", "SFX dip under voices", d.sfxDipDb, -12, 0, 0.5, " dB", (v) => commit({ ...d, sfxDipDb: v }))}
          <div style={{ fontSize: 9, opacity: 0.7, margin: "4px 0 6px" }}>Gap 0 = the game's own spacing. Every line still plays in full. Saved only on this phone; send the export to lock it in for everyone.</div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" data-testid="owner-tune-reset" onClick={() => { resetOwnerTuning(); setExported(""); setNote("Back to the built-in tuning."); }} style={small}>Reset to default</button>
            <button type="button" data-testid="owner-tune-export" onClick={() => { const s = exportTuningJson(); setExported(s); void navigator.clipboard?.writeText(s).then(() => setNote("Export copied.")).catch(() => setNote("Copy the export below.")); }} style={{ ...small, borderColor: accent, color: accent }}>Export</button>
          </div>
          {exported && <textarea data-testid="owner-tune-export-text" readOnly value={exported} onFocus={(e: { target: { select: () => void } }) => e.target.select()} style={{ width: "100%", boxSizing: "border-box", marginTop: 6, minHeight: 64, fontSize: 10, background: "#0b0f1c", color: "#f5f7fa", border: "1px solid #2a3245", borderRadius: 8 }} />}
          <div data-testid="owner-safe" style={{ marginTop: 8, borderTop: "1px dashed #2a3245", paddingTop: 6 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11, fontWeight: 800 }}>
              <input data-testid="owner-safe-mode" type="checkbox" checked={safeModeOn()} onChange={(e: { target: { checked: boolean } }) => setSafeMode(e.target.checked)} style={{ width: 20, height: 20, accentColor: accent }} />
              Safe mode (X rules)
            </label>
            <div style={{ fontSize: 9, opacity: 0.7, marginTop: 4 }}>Off by default. On: the Follow unlock, extra-life share and daily share lock become a free CONTINUE; the follow/share ask stays beside it and gates nothing. Saved on this phone only.</div>
          <div data-testid="owner-promo" style={{ marginTop: 8, borderTop: "1px dashed #2a3245", paddingTop: 6 }}>
            <div style={{ opacity: 0.8, marginBottom: 4 }}>Promo buttons (owner only)</div>
            {([["like", "Like button"], ["repost", "Repost button"], ["brag", "Brag on X button"]] as [PromoKey, string][]).map(([key, label]: [PromoKey, string]) => (
              <label key={key} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                <input data-testid={"owner-promo-" + key} type="checkbox" checked={promoOn(key)} onChange={(e: { target: { checked: boolean } }) => setPromoOn(key, e.target.checked)} style={{ width: 20, height: 20, accentColor: accent }} />
                {label} {promoOn(key) ? "(on)" : "(off, hidden)"}
              </label>
            ))}
          </div>
          </div>
          <div data-testid="owner-filler" style={{ marginTop: 8, borderTop: "1px dashed #2a3245", paddingTop: 6 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11, fontWeight: 800 }}>
              <input data-testid="owner-filler-on" type="checkbox" checked={!getOwnerFiller().off} onChange={(e: { target: { checked: boolean } }) => setOwnerFiller({ off: !e.target.checked })} style={{ width: 20, height: 20, accentColor: accent }} />
              Third sound layer (filler) on
            </label>
            {slider("owner-filler-gain", "Filler level (0 = about 15 dB under the voices)", getOwnerFiller().gainDb ?? 0, -30, 6, 1, " dB", (v) => setOwnerFiller({ gainDb: v }))}
            {slider("owner-gimp-dance", "Gimp dance bursts (preview, 0 = pair dances only)", gimpDanceFreq(), 0, 3, 0.5, "x", (v) => { setGimpDanceFreq(v); bump((n: number) => n + 1); })}
            <button type="button" data-testid="owner-filler-reset" onClick={() => resetOwnerFiller()} style={small}>Reset filler</button>
            <div style={{ fontSize: 9, opacity: 0.7, marginTop: 4 }}>Saved on this phone only.</div>
          </div>
          <div data-testid="owner-markers" style={{ marginTop: 8, borderTop: "1px dashed #2a3245", paddingTop: 6 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11, fontWeight: 800 }}>
              <input data-testid="owner-markers-show" type="checkbox" checked={markerOverlayOn()} onChange={(e: { target: { checked: boolean } }) => setMarkerOverlay(e.target.checked)} style={{ width: 20, height: 20, accentColor: accent }} />
              Show trigger markers (dots + labels)
            </label>
            {(() => {
              const list = levelMarkers(level).markers.filter((m) => m.kind !== "engine");
              const cur = list.find((m) => m.id === mid) || list[0];
              if (!cur) return null;
              const e = effective(cur), o = getOvr(cur.id);
              return (
                <div style={{ marginTop: 6 }}>
                  <select data-testid="owner-marker-pick" value={cur.id} onChange={(ev: { target: { value: string } }) => setMid(ev.target.value)} style={{ width: "100%", minHeight: 32, background: "#10141c", color: "#fff", border: "1px solid #4a5263", borderRadius: 8, fontSize: 11 }}>
                    {list.map((m) => <option key={m.id} value={m.id}>{m.id} — {m.label}</option>)}
                  </select>
                  {slider("owner-marker-dy", "Move along the street (px)", e.dy, -300, 300, 5, "", (v) => setOvr(cur.id, { dy: v }))}
                  {slider("owner-marker-lead", "Fire this early (px before the sprite)", e.lead, 0, 300, 5, "", (v) => setOvr(cur.id, { lead: v }))}
                  <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 11, fontWeight: 800 }}>
                    <input data-testid="owner-marker-enabled" type="checkbox" checked={o.enabled ?? cur.enabled} onChange={(ev: { target: { checked: boolean } }) => setOvr(cur.id, { enabled: ev.target.checked })} style={{ width: 20, height: 20, accentColor: accent }} /> Marker on
                  </label>
                </div>
              );
            })()}
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button type="button" data-testid="owner-markers-reset" onClick={() => { resetOvr(); setNote("Markers back to the data files."); }} style={small}>Reset markers{hasOvr() ? " •" : ""}</button>
              <button type="button" data-testid="owner-markers-export" onClick={() => { const s2 = exportMarkersJson(); setExported(s2); void navigator.clipboard?.writeText(s2).then(() => setNote("Marker export copied.")).catch(() => setNote("Copy the export below.")); }} style={{ ...small, borderColor: accent, color: accent }}>Export markers</button>
            </div>
            <div style={{ fontSize: 9, opacity: 0.7, marginTop: 4 }}>Markers are invisible to players. Nudges are saved on this phone only; lock them in for everyone with tune_markers.mjs.</div>
          </div>
          <OwnerToolsDock accent={accent} />
          {note && <div data-testid="owner-tune-note" style={{ fontSize: 10, marginTop: 4, color: accent }}>{note}</div>}
          <div style={{ display: "none" }}>{BAKED_TUNING.gaps.length}</div>
        </div>
      )}
    </div>
  );
}
