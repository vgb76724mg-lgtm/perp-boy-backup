import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from "react";
import { cleanCode, wsUrl } from "./room";
import type { PadInput } from "./room";

/* TV MODE v1: the phone controller. Full-screen, no scroll, no zoom, multi-touch (steer with one thumb while throwing with the other). */

type Link = "idle" | "connecting" | "connected" | "tv-away" | "reconnecting" | "no-room";
const HAPTIC = "pb_pad_haptic_v1";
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

  const buzz = useCallback((ms: number): void => { if (haptic) { try { navigator.vibrate?.(ms); } catch { /* no vibration */ } } }, [haptic]);

  // held buttons: each button tracks its own pointer ids so two thumbs never cancel each other
  const holds = useRef<Record<string, Set<number>>>({ left: new Set(), right: new Set(), fast: new Set(), slow: new Set() });
  const [lit, setLit] = useState<Record<string, boolean>>({});
  const recompute = useCallback((): void => {
    const h = holds.current;
    const steer = h.left.size && !h.right.size ? -1 : h.right.size && !h.left.size ? 1 : 0;
    const speed = h.fast.size && !h.slow.size ? 1 : h.slow.size && !h.fast.size ? -1 : 0;
    if (steer !== axis.current.steer) { axis.current.steer = steer; send("steer", steer); }
    if (speed !== axis.current.speed) { axis.current.speed = speed; send("speed", speed); }
    setLit({ left: h.left.size > 0, right: h.right.size > 0, fast: h.fast.size > 0, slow: h.slow.size > 0 });
  }, [send]);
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
    <div data-testid="pad" data-link={link} className="pb-pad" style={{ position: "fixed", inset: 0, background: C.bg, color: C.ink, fontFamily: FONT, boxSizing: "border-box", padding: "max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left))", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", overflow: "hidden" }}>
      <style>{".pb-pad-grid{display:grid;gap:10px;height:100%;grid-template-columns:1fr 1fr;grid-template-rows:auto 64px minmax(70px,0.7fr) minmax(110px,1.2fr) minmax(110px,1.3fr);grid-template-areas:'top top' 'sys sys' 'slow fast' 'throw throw' 'left right'}" +
        "@media (orientation:landscape){.pb-pad-grid{grid-template-columns:1fr 1fr 1.1fr 1.6fr;grid-template-rows:auto 1fr 1fr 1fr;grid-template-areas:'top top top top' 'left right sys throw' 'left right fast throw' 'left right slow throw'}}"}</style>
      <div className="pb-pad-grid">
        <div style={{ gridArea: "top", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div data-testid="pad-badge" data-link={link} style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 12px", borderRadius: 999, border: "2px solid " + badge.c, color: badge.c, fontWeight: 900, fontSize: 14 }}>
            <span style={{ width: 9, height: 9, borderRadius: 5, background: badge.c }} />{badge.t}
          </div>
          <div style={{ color: C.gold, fontWeight: 900, letterSpacing: "0.2em", fontSize: 18 }}>📺 {code}</div>
          <button aria-label="Toggle vibration" data-testid="pad-haptic" onClick={() => { const n = !haptic; setHaptic(n); try { localStorage.setItem(HAPTIC, n ? "1" : "0"); } catch { /* private */ } }}
            style={{ border: "2px solid #39405a", background: "transparent", color: haptic ? C.ink : "#6a7086", borderRadius: 10, height: 32, padding: "0 10px", fontFamily: FONT, fontWeight: 800 }}>{haptic ? "📳 On" : "📴 Off"}</button>
        </div>
        <div style={{ gridArea: "sys", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          <button data-testid="pad-start" style={btn(C.green, flash === "start", { fontSize: 15 })} {...tapProps("start", 20)}>▶ START</button>
          <button data-testid="pad-pause" style={btn(C.gold, flash === "pause", { fontSize: 15 })} {...tapProps("pause", 20)}>⏸ PAUSE</button>
          <button data-testid="pad-retry" style={btn("#ff9f43", flash === "retry", { fontSize: 15 })} {...tapProps("retry", 20)}>↻ RETRY</button>
        </div>
        <button data-testid="pad-slow" style={btn("#9aa3b8", !!lit.slow, { gridArea: "slow" })} {...holdProps("slow")}><Big sub="hold">▼ SLOWER</Big></button>
        <button data-testid="pad-fast" style={btn(C.blue, !!lit.fast, { gridArea: "fast" })} {...holdProps("fast")}><Big sub="hold">▲ FASTER</Big></button>
        <button data-testid="pad-throw" style={btn(C.red, flash === "throw", { gridArea: "throw", borderRadius: 26, color: "#fff" })} {...tapProps("throw", 30)}><Big sub="tap to throw a paper">📰 THROW</Big></button>
        <button data-testid="pad-left" aria-label="Steer left" style={btn(C.gold, !!lit.left, { gridArea: "left", fontSize: "clamp(40px, 14vmin, 80px)" })} {...holdProps("left")}>◀</button>
        <button data-testid="pad-right" aria-label="Steer right" style={btn(C.gold, !!lit.right, { gridArea: "right", fontSize: "clamp(40px, 14vmin, 80px)" })} {...holdProps("right")}>▶</button>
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
