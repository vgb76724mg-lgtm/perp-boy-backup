import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from "react";
import { cleanCode, wsUrl } from "./room";
import type { PadInput } from "./room";

/* TV MODE v1: the phone controller. Full-screen, no scroll, no zoom, multi-touch (steer with one thumb while throwing with the other). */

const PAD_CSS =
  ".pb-pad-panel{box-sizing:border-box;padding:max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left))}" +
  ".pb-pad-panel.side{padding-left:max(14px, env(safe-area-inset-left));padding-right:max(14px, env(safe-area-inset-right))}" +
  // forced sideways on an upright phone: the panel is turned, so the physical top/bottom (notch, home bar) become its left/right edges
  ".pb-pad-panel.rot{padding:max(10px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left)) max(14px, env(safe-area-inset-top))}" +
  ".pb-pad-grid{display:grid;gap:10px;height:100%;width:100%}" +
  ".port .pb-pad-grid{grid-template-columns:1fr 1fr;grid-template-rows:auto 40px 56px minmax(64px,0.7fr) minmax(100px,1.2fr) minmax(100px,1.3fr);grid-template-areas:'top top' 'tools tools' 'sys sys' 'slow fast' 'throw throw' 'left right'}" +
  ".side .pb-pad-grid{gap:12px;grid-template-columns:1.1fr 1.1fr 0.8fr 1.1fr;grid-template-rows:44px minmax(0,1fr) minmax(0,1fr);grid-template-areas:'top top top top' 'slow fast throw throw' 'left mid mid right'}" +
  ".pb-pad-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}" +
  ".pb-pad-status,.pb-pad-tools{display:flex;align-items:center;gap:8px;min-width:0}.port .pb-pad-status,.port .pb-pad-tools{gap:5px}" +
  ".side .pb-pad-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:8px}.side .pb-pad-sys{justify-self:center;width:100%;max-width:352px}.side .pb-pad-sys button{font-size:13px!important;padding:0 4px}" +
  ".side .pb-pad-tools{justify-content:flex-end}" +
  ".pb-pad-porttools{justify-content:center;gap:8px}" + ".pb-pad-sys{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,112px);gap:8px;height:100%}" +
  ".side .pb-pad-sys button{border-radius:12px}" +
  "@keyframes pbPadHint{0%{opacity:0}12%{opacity:1}85%{opacity:1}100%{opacity:0}}" +
  ".pb-pad-mid{grid-area:mid;pointer-events:none}" +
  "@media (max-height:360px){.side .pb-pad-grid{grid-template-rows:40px minmax(0,1fr) minmax(0,1fr);gap:8px}}";

type Link = "idle" | "connecting" | "connected" | "tv-away" | "reconnecting" | "no-room";
const HAPTIC = "pb_pad_haptic_v1";
const LAYOUT_KEY = "pb_pad_layout_v1";
const TILT_TRIG_KEY = "pb_pad_tilt_trigger_v1";
const TILT_HINT_KEY = "pb_pad_tilt_hint_seen_v1";
const C = { bg: "#07090f", ink: "#f5f7fa", gold: "#ffd23f", green: "#3ee07a", red: "#ff5a5a", blue: "#4aa8ff" };
const FONT = "ui-monospace, Menlo, Consolas, monospace";

type PadDebug = { link: Link; sent: string[] };
declare global { interface Window { __pbPad?: PadDebug } }

function useNoZoom(): void {
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    const before = meta?.getAttribute("content") || "";
    meta?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
    const b = document.body.style, h = document.documentElement.style;
    const prev = [b.overflow, b.touchAction, b.userSelect, b.overscrollBehavior, h.overflow, b.background];
    b.overflow = "hidden"; b.touchAction = "none"; b.userSelect = "none"; b.overscrollBehavior = "none"; h.overflow = "hidden"; b.background = C.bg;
    const stop = (e: Event): void => { e.preventDefault(); };
    document.addEventListener("gesturestart", stop);
    document.addEventListener("dblclick", stop);
    document.addEventListener("contextmenu", stop);
    return () => {
      meta?.setAttribute("content", before);
      [b.overflow, b.touchAction, b.userSelect, b.overscrollBehavior, h.overflow, b.background] = prev;
      document.removeEventListener("gesturestart", stop); document.removeEventListener("dblclick", stop); document.removeEventListener("contextmenu", stop);
    };
  }, []);
}

export default function PadApp() {
  useNoZoom();
  const [code, setCode] = useState<string>(() => cleanCode(new URLSearchParams(window.location.search).get("room") || ""));
  const [typed, setTyped] = useState<string>("");
  const [link, setLink] = useState<Link>("idle");
  // Sideways (landscape) gamepad: follows the phone's orientation unless the player picks Portrait / Sideways with the top-bar toggle (works with rotation lock).
  const [layoutPref, setLayoutPref] = useState<"auto" | "portrait" | "sideways">(() => { try { const v = localStorage.getItem(LAYOUT_KEY); return v === "portrait" || v === "sideways" ? v : "auto"; } catch { return "auto"; } });
  const [vp, setVp] = useState<{ w: number; h: number }>(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const f = (): void => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", f); window.addEventListener("orientationchange", f);
    return () => { window.removeEventListener("resize", f); window.removeEventListener("orientationchange", f); };
  }, []);
  const screenSideways = vp.w > vp.h;
  const sideways = layoutPref === "auto" ? screenSideways : layoutPref === "sideways";
  const rotatePanel = sideways && !screenSideways; // forced sideways while the phone is physically upright: turn the panel 90°, like holding the phone sideways
  const chooseLayout = (v: "portrait" | "sideways"): void => { setLayoutPref(v); try { localStorage.setItem(LAYOUT_KEY, v); } catch { /* private */ } };
  const [haptic, setHaptic] = useState<boolean>(() => { try { return localStorage.getItem(HAPTIC) !== "0"; } catch { return true; } });
  const wsRef = useRef<WebSocket | null>(null);
  const dbg = useRef<PadDebug>({ link: "idle", sent: [] });
  const axis = useRef<{ steer: number; speed: number }>({ steer: 0, speed: 0 });
  useEffect(() => { window.__pbPad = dbg.current; }, []);
  useEffect(() => { dbg.current.link = link; }, [link]);

  const send = useCallback((k: PadInput, v?: number): void => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try { ws.send(JSON.stringify(v === undefined ? { t: "in", k } : { t: "in", k, v })); dbg.current.sent.push(k + (v === undefined ? "" : ":" + v)); if (dbg.current.sent.length > 50) dbg.current.sent.shift(); } catch { /* reconnecting */ }
  }, []);

  useEffect(() => {
    if (code.length !== 4) { setLink("idle"); return; }
    let alive = true, retry = 0, t = 0, lastMsg = Date.now();
    const open = (): void => {
      if (!alive) return;
      const sock = new WebSocket(wsUrl("pad", code));
      wsRef.current = sock;
      sock.onopen = (): void => { lastMsg = Date.now(); };
      sock.onmessage = (e: MessageEvent): void => {
        lastMsg = Date.now();
        let m: { t?: string; tv?: boolean; connected?: boolean; reason?: string } = {};
        try { m = JSON.parse(String(e.data)); } catch { return; }
        if (m.t === "paired") {
          retry = 0;
          setLink(m.tv ? "connected" : "tv-away");
          // after a reconnect, re-send whatever the thumbs are still holding
          if (axis.current.steer) send("steer", axis.current.steer);
          if (axis.current.speed) send("speed", axis.current.speed);
        } else if (m.t === "tv") setLink(m.connected ? "connected" : "tv-away");
        else if (m.t === "error" && (m.reason === "no_room" || m.reason === "room_closed")) { alive = false; setLink("no-room"); }
        else if (m.t === "error" && m.reason === "replaced") { alive = false; setLink("no-room"); }
      };
      sock.onclose = (): void => {
        if (wsRef.current === sock) wsRef.current = null;
        if (!alive) return;
        setLink("reconnecting");
        t = window.setTimeout(open, Math.min(5000, 400 * 2 ** retry++));
      };
      sock.onerror = (): void => { try { sock.close(); } catch { /* closed */ } };
    };
    setLink("connecting");
    open();
    const hb = window.setInterval(() => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      try { ws.send(JSON.stringify({ t: "hb" })); } catch { /* closing */ }
      if (Date.now() - lastMsg > 12000) { setLink("reconnecting"); try { ws.close(); } catch { /* closed */ } }
    }, 4000);
    const vis = (): void => { if (document.hidden) { axis.current = { steer: 0, speed: 0 }; send("steer", 0); send("speed", 0); } };
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; window.clearTimeout(t); window.clearInterval(hb); document.removeEventListener("visibilitychange", vis); try { wsRef.current?.close(); } catch { /* closed */ } wsRef.current = null; };
  }, [code, send]);

  // Optional Tilt-to-Steer (off by default). Tilting the phone left/right drives the same steer state as the ◀ ▶ buttons.
  const [tiltOn, setTiltOn] = useState<boolean>(false);
  const [tiltTrig, setTiltTrig] = useState<number>(() => { try { const v = Number(localStorage.getItem(TILT_TRIG_KEY)); return v >= 5 && v <= 18 ? v : 9; } catch { return 9; } });
  const tiltTrigRef = useRef<number>(9);
  tiltTrigRef.current = tiltTrig;
  const [gearOpen, setGearOpen] = useState<boolean>(false);
  const saveTrig = (v: number): void => { const n = Math.max(5, Math.min(18, Math.round(v))); setTiltTrig(n); try { localStorage.setItem(TILT_TRIG_KEY, String(n)); } catch { /* private */ } tiltRef.current.dir = 0; setTiltDir(0); window.setTimeout(() => recomputeRef.current(), 0); };
  // one-time 2 s hint: "Tip: tap Tilt to steer by tilting your phone", once per phone
  const [tiltHint, setTiltHint] = useState<boolean>(false);
  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem(TILT_HINT_KEY) === "1"; } catch { /* private */ }
    if (seen) return;
    try { localStorage.setItem(TILT_HINT_KEY, "1"); } catch { /* private */ }
    setTiltHint(true);
    const t = window.setTimeout(() => setTiltHint(false), 2000);
    return () => window.clearTimeout(t);
  }, []);
  const [tiltDir, setTiltDir] = useState<number>(0);
  const [tiltAmt, setTiltAmt] = useState<number>(0); // -1..1 for the little indicator bar
  const [tiltNote, setTiltNote] = useState<string>("");
  const tiltRef = useRef<{ zero: number | null; dir: number; side: boolean; lastSeen: number }>({ zero: null, dir: 0, side: false, lastSeen: 0 });
  const tiltOnRef = useRef<boolean>(false);
  const recomputeRef = useRef<() => void>(() => undefined);
  const sidewaysRef = useRef<boolean>(false);
  sidewaysRef.current = sideways || rotatePanel;
  useEffect(() => {
    if (!tiltOn) return;
    tiltRef.current.zero = null; // re-capture the neutral angle when turned on or when the layout flips
    const onOri = (e: DeviceOrientationEvent): void => {
      if (e.beta === null || e.gamma === null || e.beta === undefined || e.gamma === undefined) return;
      const t = tiltRef.current;
      t.lastSeen = Date.now();
      const side = sidewaysRef.current;
      let ang: number;
      if (!side) ang = e.gamma; // upright phone: left/right roll
      else {
        // sideways phone: the roll axis is beta; which way is "right" depends on which edge is up
        const so = (screen as unknown as { orientation?: { angle?: number; type?: string } }).orientation;
        let a = typeof so?.angle === "number" ? so.angle : typeof (window as unknown as { orientation?: number }).orientation === "number" ? (window as unknown as { orientation: number }).orientation : 90;
        a = ((a % 360) + 360) % 360;
        if (a !== 90 && a !== 270) a = 90; // forced-sideways panel on an upright phone is turned like a 90° landscape
        ang = a === 90 ? e.beta : -e.beta;
      }
      if (t.zero === null || t.side !== side) { t.zero = ang; t.side = side; }
      let d = ang - t.zero;
      if (d > 180) d -= 360; if (d < -180) d += 360;
      // deadzone with a little hysteresis so the edge of the deadzone doesn't flicker
      const enter = tiltTrigRef.current, leave = enter * 0.65;
      let dir = t.dir;
      if (dir === 0) dir = d > enter ? 1 : d < -enter ? -1 : 0;
      else if (dir === 1 && d < leave) dir = d < -enter ? -1 : 0;
      else if (dir === -1 && d > -leave) dir = d > enter ? 1 : 0;
      setTiltAmt(Math.max(-1, Math.min(1, d / 30)));
      if (dir !== t.dir) { t.dir = dir; setTiltDir(dir); recomputeRef.current(); }
    };
    window.addEventListener("deviceorientation", onOri);
    const chk = window.setTimeout(() => { if (tiltOnRef.current && !tiltRef.current.lastSeen) { setTiltNote("No motion sensor found on this phone — use ◀ ▶"); setTiltOn(false); tiltOnRef.current = false; } }, 2500);
    return () => { window.removeEventListener("deviceorientation", onOri); window.clearTimeout(chk); tiltRef.current.dir = 0; setTiltDir(0); setTiltAmt(0); window.setTimeout(() => recomputeRef.current(), 0); };
  }, [tiltOn, sideways, rotatePanel]);
  useEffect(() => { if (!tiltNote) return; const t = window.setTimeout(() => setTiltNote(""), 3000); return () => window.clearTimeout(t); }, [tiltNote]);
  const tiltTimer = useRef<number>(0);
  const tiltLong = useRef<boolean>(false);
  const toggleTilt = async (): Promise<void> => {
    if (tiltOn) { tiltOnRef.current = false; setTiltOn(false); return; }
    if (typeof DeviceOrientationEvent === "undefined") { setTiltNote("Tilt isn't available on this device — use ◀ ▶"); return; }
    const req = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
    if (typeof req === "function") {
      try { const res = await req.call(DeviceOrientationEvent); if (res !== "granted") { setTiltNote("Motion permission was declined — use ◀ ▶"); return; } }
      catch { setTiltNote("Tilt needs a tap to allow motion — try again"); return; }
    }
    tiltRef.current.lastSeen = 0;
    tiltOnRef.current = true; setTiltOn(true);
    setTiltNote("Hold the phone how you like — that's straight ahead");
  };
  const recentreTilt = (): void => { tiltRef.current.zero = null; };

  const buzz = useCallback((ms: number): void => { if (haptic) { try { navigator.vibrate?.(ms); } catch { /* no vibration */ } } }, [haptic]);

  // held buttons: each button tracks its own pointer ids so two thumbs never cancel each other
  const holds = useRef<Record<string, Set<number>>>({ left: new Set(), right: new Set(), fast: new Set(), slow: new Set() });
  const [lit, setLit] = useState<Record<string, boolean>>({});
  const recompute = useCallback((): void => {
    const h = holds.current;
    const btnSteer = h.left.size && !h.right.size ? -1 : h.right.size && !h.left.size ? 1 : 0;
    const steer = btnSteer !== 0 ? btnSteer : tiltOnRef.current ? tiltRef.current.dir : 0; // ◀ ▶ always win over tilt
    const speed = h.fast.size && !h.slow.size ? 1 : h.slow.size && !h.fast.size ? -1 : 0;
    if (steer !== axis.current.steer) { axis.current.steer = steer; send("steer", steer); }
    if (speed !== axis.current.speed) { axis.current.speed = speed; send("speed", speed); }
    setLit({ left: h.left.size > 0 || (steer < 0 && btnSteer === 0), right: h.right.size > 0 || (steer > 0 && btnSteer === 0), fast: h.fast.size > 0, slow: h.slow.size > 0 });
  }, [send]);
  recomputeRef.current = recompute;
  const holdProps = (name: "left" | "right" | "fast" | "slow") => ({
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>): void => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } holds.current[name].add(e.pointerId); buzz(12); recompute(); },
    onPointerUp: (e: RPointerEvent<HTMLButtonElement>): void => { holds.current[name].delete(e.pointerId); recompute(); },
    onPointerCancel: (e: RPointerEvent<HTMLButtonElement>): void => { holds.current[name].delete(e.pointerId); recompute(); },
    onLostPointerCapture: (e: RPointerEvent<HTMLButtonElement>): void => { holds.current[name].delete(e.pointerId); recompute(); },
  });
  const [flash, setFlash] = useState<string>("");
  const tapProps = (k: PadInput, ms: number) => ({
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>): void => { e.preventDefault(); send(k); buzz(ms); setFlash(k); window.setTimeout(() => setFlash((f) => (f === k ? "" : f)), 140); },
  });

  if (code.length !== 4) {
    const ready = typed.length === 4;
    return (
      <div data-testid="pad-join" style={{ position: "fixed", inset: 0, background: C.bg, color: C.ink, fontFamily: FONT, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 20, boxSizing: "border-box", touchAction: "manipulation" }}>
        <div style={{ color: C.gold, fontWeight: 900, fontSize: 26, letterSpacing: "0.08em" }}>🎮 PERP BOY PAD</div>
        <div style={{ fontWeight: 700, opacity: 0.85, textAlign: "center" }}>Type the 4-letter code shown on the TV</div>
        {link === "no-room" && <div data-testid="pad-error" style={{ color: C.red, fontWeight: 800 }}>That code isn't live — check the TV</div>}
        <input data-testid="pad-code-input" value={typed} autoFocus inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={4}
          onChange={(e) => setTyped(cleanCode(e.target.value))}
          onKeyDown={(e) => { if (e.key === "Enter" && ready) setCode(typed); }}
          style={{ width: 230, fontSize: 48, fontWeight: 900, letterSpacing: "0.3em", textAlign: "center", padding: "10px 0 10px 0.3em", borderRadius: 14, border: "3px solid " + C.gold, background: "#10131f", color: C.gold, fontFamily: FONT, outline: "none", textTransform: "uppercase" }} />
        <button data-testid="pad-join-btn" disabled={!ready} onClick={() => setCode(typed)}
          style={{ width: 230, height: 64, borderRadius: 14, border: "none", fontSize: 22, fontWeight: 900, fontFamily: FONT, background: ready ? C.green : "#2a2f3d", color: ready ? "#05230f" : "#7a8091" }}>JOIN TV</button>
        <div style={{ fontSize: 12, opacity: 0.6 }}>Codes never use O, I, 0 or 1</div>
      </div>
    );
  }

  const badge = link === "connected" ? { t: "Connected", c: C.green } : link === "tv-away" ? { t: "TV offline", c: C.gold } : link === "no-room" ? { t: "Code expired", c: C.red } : link === "reconnecting" ? { t: "Reconnecting…", c: C.gold } : { t: "Connecting…", c: C.gold };
  const btn = (bg: string, on: boolean, extra?: CSSProperties): CSSProperties => ({
    border: "none", borderRadius: 18, background: bg, color: "#05070d", fontFamily: FONT, fontWeight: 900, letterSpacing: "0.04em",
    boxShadow: on ? "inset 0 4px 0 rgba(0,0,0,0.35)" : "0 5px 0 rgba(0,0,0,0.45)", transform: on ? "translateY(3px) scale(0.98)" : "none", filter: on ? "brightness(1.25)" : "none",
    transition: "transform 60ms, filter 60ms", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", WebkitTapHighlightColor: "transparent",
    display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", minWidth: 0, minHeight: 0, ...extra,
  });
  const Big = ({ children, sub }: { children: ReactNode; sub?: string }) => <><span style={{ fontSize: "clamp(22px, 7vmin, 44px)", lineHeight: 1 }}>{children}</span>{sub && <span style={{ fontSize: "clamp(10px, 2.8vmin, 14px)", marginTop: 4, opacity: 0.8 }}>{sub}</span>}</>;

  return (
    <div data-testid="pad" data-link={link} data-layout={sideways ? "sideways" : "portrait"} data-rotated={rotatePanel ? "1" : "0"} className="pb-pad" style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", background: C.bg, color: C.ink, fontFamily: FONT, overflow: "hidden", touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}>
      <style>{PAD_CSS}</style>
      <div className={"pb-pad-panel" + (sideways ? " side" : " port") + (rotatePanel ? " rot" : "")}
        style={rotatePanel ? { position: "absolute", left: "50%", top: "50%", width: vp.h, height: vp.w, transform: "translate(-50%, -50%) rotate(90deg)" } : { position: "absolute", inset: 0 }}>
      <div className="pb-pad-grid">
        <div className="pb-pad-top" style={{ gridArea: "top" }}>
          <div className="pb-pad-status">
            <div data-testid="pad-badge" data-link={link} style={{ display: "flex", alignItems: "center", gap: 6, padding: sideways ? "4px 10px" : "4px 7px", borderRadius: 999, border: "2px solid " + badge.c, color: badge.c, fontWeight: 900, fontSize: 13, whiteSpace: "nowrap" }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: badge.c, flex: "0 0 auto" }} />{badge.t}<span style={{ color: C.gold, letterSpacing: "0.14em" }}>· {code}</span>
            </div>
          </div>
          {sideways && (
            <div className="pb-pad-sys">
              <button data-testid="pad-start" style={btn(C.green, flash === "start", { fontSize: 14 })} {...tapProps("start", 20)}>▶ START</button>
              <button data-testid="pad-pause" style={btn(C.gold, flash === "pause", { fontSize: 14 })} {...tapProps("pause", 20)}>⏸ PAUSE</button>
              <button data-testid="pad-retry" style={btn("#ff9f43", flash === "retry", { fontSize: 14 })} {...tapProps("retry", 20)}>↻ RETRY</button>
            </div>
          )}
          {sideways && <div className="pb-pad-tools">
            <button aria-label="Toggle vibration" data-testid="pad-haptic" onClick={() => { const n = !haptic; setHaptic(n); try { localStorage.setItem(HAPTIC, n ? "1" : "0"); } catch { /* private */ } }}
              style={{ border: "2px solid #39405a", background: "transparent", color: haptic ? C.ink : "#6a7086", borderRadius: 10, height: 32, padding: "0 8px", fontFamily: FONT, fontWeight: 800, whiteSpace: "nowrap", touchAction: "manipulation" }}>{haptic ? "📳" : "📴"}</button>
            <button data-testid="pad-layout" data-layout={sideways ? "sideways" : "portrait"} aria-label={sideways ? "Switch to portrait controls" : "Switch to sideways controls"}
              onClick={() => chooseLayout(sideways ? "portrait" : "sideways")}
              style={{ border: "2px solid " + C.gold, background: layoutPref === "auto" ? "transparent" : "rgba(255,210,63,0.16)", color: C.gold, borderRadius: 10, height: 32, padding: sideways ? "0 9px" : "0 6px", fontFamily: FONT, fontWeight: 900, fontSize: 12, whiteSpace: "nowrap", touchAction: "manipulation" }}>{sideways ? "▯ Portrait" : "▭ Sideways"}</button>
            <button data-testid="pad-tilt" data-on={tiltOn ? "1" : "0"} aria-label={tiltOn ? "Tilt steering on: tap to turn off, hold to re-centre" : "Turn tilt steering on"}
              onClick={() => { if (tiltLong.current) { tiltLong.current = false; return; } void toggleTilt(); }}
              onPointerDown={() => { if (!tiltOn) return; tiltTimer.current = window.setTimeout(() => { tiltLong.current = true; recentreTilt(); setTiltNote("Tilt re-centred"); }, 600); }}
              onPointerUp={() => window.clearTimeout(tiltTimer.current)} onPointerLeave={() => window.clearTimeout(tiltTimer.current)} onContextMenu={(e) => { e.preventDefault(); if (tiltOn) recentreTilt(); }}
              style={{ border: "2px solid " + (tiltOn ? C.green : "#39405a"), background: tiltOn ? "rgba(62,224,122,0.18)" : "transparent", color: tiltOn ? C.green : C.ink, borderRadius: 10, height: 32, padding: sideways ? "0 8px" : "0 6px", fontFamily: FONT, fontWeight: 900, fontSize: 12, whiteSpace: "nowrap", touchAction: "manipulation" }}>{tiltOn ? "Tilt: On" : "Tilt: Off"}</button>
            <button data-testid="pad-gear" aria-label="Tilt sensitivity settings" aria-expanded={gearOpen} onClick={() => setGearOpen((o) => !o)}
              style={{ border: "2px solid " + (gearOpen ? C.gold : "#39405a"), background: gearOpen ? "rgba(255,210,63,0.16)" : "transparent", color: C.ink, borderRadius: 10, height: sideways ? 32 : 36, width: sideways ? 36 : 40, padding: 0, fontSize: 16, touchAction: "manipulation" }}>⚙️</button>
          </div>}
        </div>
        {!sideways && (
          <div className="pb-pad-tools pb-pad-porttools" style={{ gridArea: "tools" }}>
            <button data-testid="pad-layout" data-layout="portrait" aria-label="Switch to sideways controls" onClick={() => chooseLayout("sideways")}
              style={{ border: "2px solid " + C.gold, background: layoutPref === "auto" ? "transparent" : "rgba(255,210,63,0.16)", color: C.gold, borderRadius: 10, height: 36, padding: "0 10px", fontFamily: FONT, fontWeight: 900, fontSize: 13, whiteSpace: "nowrap", touchAction: "manipulation" }}>▭ Sideways</button>
            <button data-testid="pad-tilt" data-on={tiltOn ? "1" : "0"} aria-label={tiltOn ? "Tilt steering on: tap to turn off, hold to re-centre" : "Turn tilt steering on"}
              onClick={() => { if (tiltLong.current) { tiltLong.current = false; return; } void toggleTilt(); }}
              onPointerDown={() => { if (!tiltOn) return; tiltTimer.current = window.setTimeout(() => { tiltLong.current = true; recentreTilt(); setTiltNote("Tilt re-centred"); }, 600); }}
              onPointerUp={() => window.clearTimeout(tiltTimer.current)} onPointerLeave={() => window.clearTimeout(tiltTimer.current)}
              style={{ border: "2px solid " + (tiltOn ? C.green : "#39405a"), background: tiltOn ? "rgba(62,224,122,0.18)" : "transparent", color: tiltOn ? C.green : C.ink, borderRadius: 10, height: 36, padding: "0 10px", fontFamily: FONT, fontWeight: 900, fontSize: 13, whiteSpace: "nowrap", touchAction: "manipulation" }}>{tiltOn ? "Tilt: On" : "Tilt: Off"}</button>
            <button aria-label="Toggle vibration" data-testid="pad-haptic" onClick={() => { const n = !haptic; setHaptic(n); try { localStorage.setItem(HAPTIC, n ? "1" : "0"); } catch { /* private */ } }}
              style={{ border: "2px solid #39405a", background: "transparent", color: haptic ? C.ink : "#6a7086", borderRadius: 10, height: 36, padding: "0 10px", fontFamily: FONT, fontWeight: 800, whiteSpace: "nowrap", touchAction: "manipulation" }}>{haptic ? "📳 On" : "📴 Off"}</button>
            <button data-testid="pad-gear" aria-label="Tilt sensitivity settings" aria-expanded={gearOpen} onClick={() => setGearOpen((o) => !o)}
              style={{ border: "2px solid " + (gearOpen ? C.gold : "#39405a"), background: gearOpen ? "rgba(255,210,63,0.16)" : "transparent", color: C.ink, borderRadius: 10, height: sideways ? 32 : 36, width: sideways ? 36 : 40, padding: 0, fontSize: 16, touchAction: "manipulation" }}>⚙️</button>
          </div>
        )}
        {!sideways && (
          <div style={{ gridArea: "sys", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            <button data-testid="pad-start" style={btn(C.green, flash === "start", { fontSize: 15 })} {...tapProps("start", 20)}>▶ START</button>
            <button data-testid="pad-pause" style={btn(C.gold, flash === "pause", { fontSize: 15 })} {...tapProps("pause", 20)}>⏸ PAUSE</button>
            <button data-testid="pad-retry" style={btn("#ff9f43", flash === "retry", { fontSize: 15 })} {...tapProps("retry", 20)}>↻ RETRY</button>
          </div>
        )}
        <button data-testid="pad-slow" style={btn("#9aa3b8", !!lit.slow, { gridArea: "slow" })} {...holdProps("slow")}><Big sub={sideways ? undefined : "hold"}>▼ SLOWER</Big></button>
        <button data-testid="pad-fast" style={btn(C.blue, !!lit.fast, { gridArea: "fast" })} {...holdProps("fast")}><Big sub={sideways ? undefined : "hold"}>▲ FASTER</Big></button>
        <button data-testid="pad-throw" style={btn(C.red, flash === "throw", { gridArea: "throw", borderRadius: 26, color: "#fff" })} {...tapProps("throw", 30)}>
          {sideways ? <><span style={{ fontSize: "clamp(22px, 9vh, 44px)", lineHeight: 1 }}>📰 THROW</span><span style={{ fontSize: 12, marginTop: 4, opacity: 0.85 }}>tap to throw a paper</span></> : <Big sub="tap to throw a paper">📰 THROW</Big>}
        </button>
        {tiltOn && (
          <div data-testid="pad-tilt-bar" data-dir={tiltDir} aria-hidden="true" style={{ position: "absolute", left: "50%", bottom: 4, transform: "translateX(-50%)", width: 120, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.25)", pointerEvents: "none", zIndex: 5 }}>
            <span style={{ position: "absolute", left: "50%", top: -2, width: 2, height: 10, background: "rgba(255,255,255,0.5)" }} />
            <span style={{ position: "absolute", top: 0, height: 6, borderRadius: 3, background: tiltDir === 0 ? "#ffd23f" : "#3ee07a", left: tiltAmt < 0 ? 50 + tiltAmt * 50 + "%" : "50%", width: Math.abs(tiltAmt) * 50 + "%" }} />
          </div>
        )}
        {tiltHint && !tiltNote && <div data-testid="pad-tilt-hint" style={{ position: "absolute", left: "50%", top: sideways ? 52 : 96, transform: "translateX(-50%)", background: "rgba(8,10,20,0.92)", border: "1.5px solid #3ee07a", color: "#3ee07a", borderRadius: 10, padding: "5px 10px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", zIndex: 6, pointerEvents: "none" }}>Tip: tap Tilt to steer by tilting your phone</div>}
        {gearOpen && (
          <div data-testid="pad-gear-pop" role="dialog" aria-label="Tilt sensitivity" style={{ position: "absolute", right: 12, top: sideways ? 50 : 94, width: "min(300px, calc(100% - 24px))", boxSizing: "border-box", background: "rgba(10,16,32,0.97)", border: "2px solid #ffd23f", borderRadius: 12, padding: "10px 12px", zIndex: 20, color: "#f5f7fa", boxShadow: "0 6px 20px rgba(0,0,0,0.5)", touchAction: "manipulation" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontWeight: 900, fontSize: 13, color: "#ffd23f", letterSpacing: "0.06em" }}>⚙️ TILT SENSITIVITY</span>
              <button data-testid="pad-gear-close" onClick={() => setGearOpen(false)} style={{ border: "none", background: "#3ee07a", color: "#05230f", borderRadius: 8, height: 28, padding: "0 10px", fontWeight: 900, fontFamily: FONT }}>Done</button>
            </div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 800, marginBottom: 4 }}>Tilt trigger angle <span data-testid="pad-trig-readout" style={{ color: "#ffd23f" }}>{tiltTrig}°</span> <span style={{ opacity: 0.65, fontWeight: 700 }}>(releases at {(tiltTrig * 0.65).toFixed(1)}°)</span></label>
            <input data-testid="pad-trig-slider" type="range" min={5} max={18} step={1} value={tiltTrig} onChange={(e) => saveTrig(Number(e.target.value))} style={{ width: "100%", accentColor: "#ffd23f" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, opacity: 0.7, fontWeight: 700 }}><span>5° snappy</span><span>18° relaxed</span></div>
            <button data-testid="pad-trig-reset" onClick={() => saveTrig(9)} style={{ marginTop: 8, border: "1.5px solid #39405a", background: "transparent", color: "#f5f7fa", borderRadius: 8, height: 30, padding: "0 10px", fontWeight: 800, fontFamily: FONT, fontSize: 12 }}>Reset default (9°)</button>
          </div>
        )}
        {tiltNote && <div data-testid="pad-tilt-note" style={{ position: "absolute", left: "50%", top: 52, transform: "translateX(-50%)", background: "rgba(8,10,20,0.92)", border: "1.5px solid #ffd23f", color: "#ffd23f", borderRadius: 10, padding: "5px 10px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", zIndex: 6, pointerEvents: "none" }}>{tiltNote}</div>}
        {sideways && <div className="pb-pad-mid" aria-hidden="true" />}
        <button data-testid="pad-left" aria-label="Steer left" style={btn(C.gold, !!lit.left, { gridArea: "left", fontSize: "clamp(40px, 14vmin, 80px)" })} {...holdProps("left")}>◀</button>
        <button data-testid="pad-right" aria-label="Steer right" style={btn(C.gold, !!lit.right, { gridArea: "right", fontSize: "clamp(40px, 14vmin, 80px)" })} {...holdProps("right")}>▶</button>
      </div>
      </div>
      {link === "no-room" && (
        <div style={{ position: "absolute", inset: 0, background: "rgba(7,9,15,0.94)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
          <div style={{ color: C.red, fontWeight: 900, fontSize: 20 }}>That TV code isn't live</div>
          <button onClick={() => { setCode(""); setTyped(""); window.history.replaceState(null, "", window.location.pathname); }} style={btn(C.gold, false, { width: 220, height: 60, fontSize: 18 })}>Enter a new code</button>
        </div>
      )}
    </div>
  );
}
