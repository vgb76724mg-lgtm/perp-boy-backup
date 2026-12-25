import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { qrSvgPath } from "./qr";
import { wsUrl, ROOM_ALPHABET } from "./room";

/* TV MODE v1: the big-screen side. Opens a room on the relay, shows the 4-letter code + an offline QR to /pad?room=XXXX,
   and replays phone input as the game's own keyboard controls (arrows = steer/speed, Space = throw, Enter = start, P = pause, R = retry),
   so the phone drives exactly the same input path as a keyboard - nothing in the game loop is special-cased. */

type Status = "connecting" | "waiting" | "paired" | "offline";
type Held = { left: boolean; right: boolean; up: boolean; down: boolean };
const KEY: Record<keyof Held, string> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown" };
const STORE = "pb_tv_room_v1";

function key(type: "keydown" | "keyup", k: string): void {
  window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
}
function tap(k: string): void { key("keydown", k); key("keyup", k); }

type TvDebug = { code: string; status: Status; events: number; last: string };
declare global { interface Window { __pbTv?: TvDebug } }

export default function TvOverlay() {
  const [code, setCode] = useState<string>("");
  const [status, setStatus] = useState<Status>("connecting");
  const [soundHint, setSoundHint] = useState<boolean>(true);
  const held = useRef<Held>({ left: false, right: false, up: false, down: false });
  const dbg = useRef<TvDebug>({ code: "", status: "connecting", events: 0, last: "" });

  useEffect(() => { window.__pbTv = dbg.current; }, []);
  useEffect(() => { dbg.current.code = code; dbg.current.status = status; }, [code, status]);

  // a real click/key on the TV unlocks browser audio (remote events can't); hide the hint after that
  useEffect(() => {
    const done = (e: Event): void => { if (e.isTrusted) setSoundHint(false); };
    window.addEventListener("pointerdown", done, true);
    window.addEventListener("keydown", done, true);
    return () => { window.removeEventListener("pointerdown", done, true); window.removeEventListener("keydown", done, true); };
  }, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let alive = true;
    let retry = 0;
    let lastMsg = Date.now();
    let reconnectT = 0;
    const setHeld = (name: keyof Held, on: boolean): void => {
      if (held.current[name] === on) return;
      held.current[name] = on;
      key(on ? "keydown" : "keyup", KEY[name]);
    };
    const releaseAll = (): void => { (Object.keys(KEY) as (keyof Held)[]).forEach((n) => setHeld(n, false)); };
    const onInput = (k: string, v: number): void => {
      dbg.current.events++; dbg.current.last = k + (k === "steer" || k === "speed" ? ":" + v : "");
      if (k === "steer") { setHeld(v < 0 ? "right" : "left", false); if (v !== 0) setHeld(v < 0 ? "left" : "right", true); else { setHeld("left", false); setHeld("right", false); } }
      else if (k === "speed") { setHeld(v < 0 ? "up" : "down", false); if (v !== 0) setHeld(v > 0 ? "up" : "down", true); else { setHeld("up", false); setHeld("down", false); } }
      else if (k === "throw") tap(" ");
      else if (k === "start") tap("Enter");
      else if (k === "pause") tap("p");
      else if (k === "retry") tap("r");
    };
    const open = (): void => {
      if (!alive) return;
      setStatus((s) => (s === "paired" ? "offline" : s === "waiting" ? s : "connecting"));
      let saved = "";
      try { saved = sessionStorage.getItem(STORE) || ""; } catch { /* private mode */ }
      const sock = new WebSocket(wsUrl("tv", new RegExp("^[" + ROOM_ALPHABET + "]{4}$").test(saved) ? saved : ""));
      ws = sock;
      sock.onopen = (): void => { retry = 0; lastMsg = Date.now(); };
      sock.onmessage = (e: MessageEvent): void => {
        lastMsg = Date.now();
        let m: { t?: string; code?: string; pad?: boolean; connected?: boolean; k?: string; v?: number } = {};
        try { m = JSON.parse(String(e.data)); } catch { return; }
        if (m.t === "room" && m.code) {
          setCode(m.code);
          try { sessionStorage.setItem(STORE, m.code); } catch { /* private mode */ }
          setStatus(m.pad ? "paired" : "waiting");
        } else if (m.t === "pad") {
          if (!m.connected) releaseAll();
          setStatus(m.connected ? "paired" : "waiting");
        } else if (m.t === "in" && m.k) onInput(m.k, Number(m.v) || 0);
      };
      sock.onclose = (): void => {
        if (ws !== sock) return;
        ws = null;
        releaseAll();
        if (!alive) return;
        setStatus("offline");
        const wait = Math.min(8000, 500 * 2 ** retry++);
        reconnectT = window.setTimeout(open, wait);
      };
      sock.onerror = (): void => { try { sock.close(); } catch { /* closed */ } };
    };
    open();
    const hb = window.setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      try { ws.send(JSON.stringify({ t: "hb" })); } catch { /* reconnect below */ }
      if (Date.now() - lastMsg > 16000) { try { ws.close(); } catch { /* closed */ } }
    }, 5000);
    return () => { alive = false; window.clearInterval(hb); window.clearTimeout(reconnectT); releaseAll(); try { ws?.close(); } catch { /* closed */ } };
  }, []);

  const padUrl = code ? window.location.origin + "/pad?room=" + code : "";
  const qr = useMemo(() => (padUrl ? qrSvgPath(padUrl) : null), [padUrl]);
  const paired = status === "paired";
  const statusText = status === "paired" ? "Phone connected" : status === "waiting" ? "Scan or enter code on phone" : status === "offline" ? "Reconnecting…" : "Opening TV room…";
  const dot = status === "paired" ? "#3ee07a" : status === "waiting" ? "#ffd23f" : "#ff5a5a";

  const card: CSSProperties = paired
    ? { position: "fixed", right: 16, bottom: 16, zIndex: 80, display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderRadius: 999, background: "rgba(8,10,20,0.88)", border: "2px solid #3ee07a", color: "#f5f7fa", font: "800 15px ui-monospace, Menlo, monospace", boxShadow: "0 4px 18px rgba(0,0,0,0.5)", pointerEvents: "none" }
    : { position: "fixed", right: "clamp(12px, 3vw, 40px)", top: "50%", transform: "translateY(-50%)", zIndex: 80, width: "clamp(220px, 24vw, 340px)", padding: 18, borderRadius: 18, background: "rgba(8,10,20,0.92)", border: "3px solid #ffd23f", color: "#f5f7fa", fontFamily: "ui-monospace, Menlo, monospace", textAlign: "center", boxShadow: "0 8px 30px rgba(0,0,0,0.55)" };

  return (
    <div data-testid="tv-overlay" data-status={status} data-code={code} style={card}>
      {paired ? (
        <>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: dot }} />
          <span data-testid="tv-status">📱 {statusText}</span>
          <span style={{ color: "#ffd23f", letterSpacing: "0.18em" }}>{code}</span>
        </>
      ) : (
        <>
          <div style={{ color: "#ffd23f", fontWeight: 900, fontSize: "clamp(16px, 1.6vw, 22px)", letterSpacing: "0.08em" }}>📺 TV MODE</div>
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8, marginTop: 2 }}>Your phone is the controller</div>
          <div style={{ background: "#ffffff", borderRadius: 10, margin: "12px auto 10px", padding: 6, width: "88%", aspectRatio: "1 / 1" }}>
            {qr ? (
              <svg data-testid="tv-qr" data-url={padUrl} viewBox={"0 0 " + qr.size + " " + qr.size} width="100%" height="100%" shapeRendering="crispEdges" role="img" aria-label={"QR code for " + padUrl}>
                <rect width={qr.size} height={qr.size} fill="#ffffff" />
                <path d={qr.d} fill="#000000" />
              </svg>
            ) : <div style={{ color: "#333", paddingTop: "40%", fontWeight: 800 }}>…</div>}
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>or open <b>{window.location.host}/pad</b> and enter</div>
          <div data-testid="tv-code" style={{ fontSize: "clamp(34px, 4vw, 56px)", fontWeight: 900, letterSpacing: "0.22em", color: "#ffd23f", margin: "4px 0 6px", paddingLeft: "0.22em" }}>{code || "····"}</div>
          <div data-testid="tv-status" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 13, fontWeight: 800 }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: dot, display: "inline-block" }} />{statusText}
          </div>
          {soundHint && <div style={{ fontSize: 11, opacity: 0.65, marginTop: 8 }}>🔈 Click the TV screen once to switch sound on</div>}
          {/* OLL-339: phone users who tapped TV Mode by mistake can jump straight to solo phone play */}
          <a
            data-testid="tv-close-phone-mode"
            href="/play"
            onClick={(e) => { e.preventDefault(); window.location.assign("/play"); }}
            style={{ display: "block", marginTop: 12, padding: "12px 10px", borderRadius: 12, background: "#ffd23f", color: "#080a14", fontWeight: 900, fontSize: 16, textDecoration: "none", border: "2px solid #fff", cursor: "pointer", touchAction: "manipulation" }}
          >✕ Close / Phone Mode</a>
        </>
      )}
    </div>
  );
}
