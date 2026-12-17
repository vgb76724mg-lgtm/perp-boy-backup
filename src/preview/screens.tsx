import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import PerpBoy from "./world";
import { claimPass, claimPublicDrop, readSession, reportLevelClear, sendTick, startPlay, stripPassFromUrl, unlockFollow } from "./api";
import { outOfPlaysTweetUrl, followUrl, followShareTweetUrl, likeIntentUrl, likeTweetId } from "../share";
import { loadBest } from "../game/engine";
import LegalFooter from "../ui/LegalFooter";
import type { GateReason } from "./api";
import type { ReactNode } from "react";
import { adoptFromUrl, fromX } from "../traffic/traffic";
import { NotOnXDoor, ShareLock } from "../traffic/Doors";
import { safeModeOn, promoOn } from "../safeMode";

const frame: CSSProperties = {
  minHeight: "100dvh",
  background: "#07090f",
  color: "#f4f6fa",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
  fontFamily: "ui-monospace, 'Cascadia Mono', Menlo, Consolas, monospace",
};

function GateCard({ title, body }: { title: string; body: string }) {
  return (
    <div style={frame}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <div style={{ color: "#ffd23f", fontWeight: 800, letterSpacing: "0.08em", fontSize: 22, lineHeight: 1.35 }}>{title}</div>
        <p style={{ color: "#c5cad6", fontSize: 14, lineHeight: 1.5 }}>{body}</p>
      </div>
      <LegalFooter />
    </div>
  );
}

/** "23H 59M" until the next free-play refill (never negative). */
function resetIn(nextResetAt: string, now: number): string {
  const ms = Math.max(0, new Date(nextResetAt).getTime() - now);
  const mins = Math.ceil(ms / 60000);
  return Math.floor(mins / 60) + "H " + String(mins % 60).padStart(2, "0") + "M";
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, [active]);
  return now;
}

function OutOfPlays({ used, max, nextResetAt, publicDrop }: { used: number; max: number; nextResetAt?: string; publicDrop?: boolean }) {
  const now = useNow(Boolean(nextResetAt));
  const showReset = Boolean(publicDrop && nextResetAt);
  return (
    <div style={frame}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <div style={{ color: "#ff6b6b", fontWeight: 800, letterSpacing: "0.08em", fontSize: 24, lineHeight: 1.3 }}>OUT OF PLAYS</div>
        <div style={{ color: "#ffd23f", fontWeight: 800, letterSpacing: "0.1em", fontSize: 16, margin: "6px 0 14px" }}>{used} / {max} USED</div>
        <p style={{ color: "#c5cad6", fontSize: 14, lineHeight: 1.5 }}>Your {max}-play preview pass is spent! Hit up the creator on X for a fresh link.</p>
        <a href={outOfPlaysTweetUrl(max)} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 8, minHeight: 48, lineHeight: "48px", padding: "0 20px", borderRadius: 10, background: "#ffd23f", color: "#07090f", fontWeight: 800, textDecoration: "none" }}>SHARE TO X</a>
        {showReset && <div data-testid="reset-note" style={{ color: "#8d93a3", fontSize: 12, letterSpacing: "0.06em", marginTop: 14 }}>{max} FRESH FREE PLAYS IN {resetIn(nextResetAt as string, now)}</div>}
      </div>
      <LegalFooter />
    </div>
  );
}

const GOLD = "#ffd166";
const GOLD_DEEP = "#ffb703";

/** FOLLOW · PLAY FREE!! Noir Gold arcade marquee shown to public-drop players who spent their free plays. */
function FollowOverlay({ handle, freeMinutes, nextResetAt, onUnlocked, extra, xFirst = true, pinnedPostUrl }: { pinnedPostUrl?: string; handle: string; freeMinutes: number; nextResetAt?: string; onUnlocked: () => void; extra?: ReactNode; xFirst?: boolean }) {
  const now = useNow(Boolean(nextResetAt));
  const [state, setState] = useState<"idle" | "verifying" | "done">("idle");
  const [fallback, setFallback] = useState(false);
  const [error, setError] = useState("");
  const clicked = useRef(false);
  const away = useRef(false);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    const res = await unlockFollow();
    busy.current = false;
    if (res.ok && res.unlimited) {
      setState("done");
      window.setTimeout(onUnlocked, 1800);
    } else {
      setState("verifying");
      setError("Could not unlock just now. Tap the green button again.");
    }
  }, [onUnlocked]);

  useEffect(() => {
    const away_ = () => { if (clicked.current) away.current = true; };
    const back = () => {
      if (!clicked.current || !away.current || document.visibilityState === "hidden") return;
      away.current = false;
      void unlock();
    };
    const vis = () => { if (document.visibilityState === "hidden") away_(); else back(); };
    window.addEventListener("blur", away_);
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("focus", back);
    return () => { window.removeEventListener("blur", away_); window.removeEventListener("focus", back); document.removeEventListener("visibilitychange", vis); };
  }, [unlock]);

  function onFollowClick() {
    clicked.current = true;
    setState((s) => (s === "idle" ? "verifying" : s));
    window.setTimeout(() => setFallback(true), 2500);
  }

  const [beat, setBeat] = useState<"a" | "b">("a");
  useEffect(() => {
    const timer = window.setInterval(() => setBeat((b) => (b === "a" ? "b" : "a")), 900);
    return () => window.clearInterval(timer);
  }, []);
  const wrap: CSSProperties = { ...frame, background: "#0b0907", position: "fixed", inset: 0, zIndex: 50, padding: 16, boxSizing: "border-box" };
  const card: CSSProperties = { width: "min(380px, 100%)", boxSizing: "border-box", textAlign: "center", background: "#14100a", border: "3px solid " + GOLD, borderRadius: 18, padding: "22px 16px", display: "flex", flexDirection: "column", gap: 12 };
  const bigBtn: CSSProperties = { display: "block", minHeight: 56, lineHeight: 1.25, padding: "10px 12px", borderRadius: 12, border: "none", background: "linear-gradient(180deg, " + GOLD + ", " + GOLD_DEEP + ")", color: "#0b0907", fontWeight: 900, fontSize: 15, letterSpacing: "0.05em", textDecoration: "none", boxSizing: "border-box", cursor: "pointer", fontFamily: "inherit" };
  const greenBtn: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", gap: 10, height: 72, padding: "0 12px", borderRadius: 14, fontWeight: 900, fontSize: 22, letterSpacing: "0.05em", textDecoration: "none", boxSizing: "border-box", cursor: "pointer", fontFamily: "inherit", color: "#031a0a", border: "3px solid #bbf7d0", transition: "background 0.45s ease, box-shadow 0.45s ease, color 0.45s ease" };

  return (
    <div style={wrap} data-testid="follow-overlay">
      <div className="follow-marquee" style={card}>
        {state === "done" ? (
          <>
            <div data-testid="vip-unlocked" style={{ color: GOLD, fontWeight: 900, fontSize: 24, lineHeight: 1.25, letterSpacing: "0.05em" }}>🎉 FOLLOWER UNLOCKED — 24 HOURS FREE PLAY!</div>
            <div style={{ color: "#e9d8a6", fontSize: 13 }}>Dropping you back in. Play as much as you like today!</div>
          </>
        ) : (
          <>
            {!xFirst && state === "idle" && extra}
            {!xFirst && state === "idle" && <div style={{ color: "#8a8068", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", borderTop: "1px solid #3a3020", paddingTop: 10 }}>OR, ON X:</div>}
            <div className="follow-flash" data-testid="follow-headline" style={{ fontWeight: 900, fontSize: 24, lineHeight: 1.15, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>FOLLOW · PLAY FREE!!</div>
            <div data-testid="follow-subtext" style={{ color: "#e9d8a6", fontSize: 13, lineHeight: 1.5, fontWeight: 700 }}>{freeMinutes} MIN FREE PLAY COMPLETE — FOLLOW / LIKE 👍 @{handle} ON X TO UNLOCK 24 HOURS OF FREE PLAY!</div>
            {safeModeOn() && state === "idle" && (
              <button data-testid="safe-continue" onClick={() => void unlock()} className="follow-green-a" style={greenBtn}>▶ CONTINUE FREE</button>
            )}
            {state === "idle" ? (
              <a data-testid="follow-button" data-beat={beat} href={followUrl(handle)} target="_blank" rel="noopener" onClick={onFollowClick} className={beat === "a" ? "follow-green-a" : "follow-green-b"} style={greenBtn}><span style={{ fontSize: "1.1em" }}>➡️</span><span style={{ whiteSpace: "nowrap" }}>{beat === "a" ? "FOLLOW TO PLAY" : "PLAY FREE!!"}</span><span style={{ fontSize: "1.1em" }}>⬅️</span></a>
            ) : (
              <>
                <div data-testid="follow-verifying" style={{ color: GOLD, fontWeight: 800, fontSize: 14 }}>VERIFYING YOUR FOLLOW… COME BACK TO THIS TAB</div>
                {fallback && <button data-testid="follow-fallback" onClick={() => void unlock()} className="follow-green-a" style={greenBtn}>I FOLLOWED — UNLOCK 24 HOURS NOW!</button>}
              </>
            )}
            {state === "idle" && promoOn("like") && (() => { const lk = likeTweetId(pinnedPostUrl); return (
              <a data-testid="like-button" data-placeholder={lk.placeholder ? "true" : "false"} href={likeIntentUrl(lk.id)} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52, padding: "0 12px", borderRadius: 14, fontWeight: 900, fontSize: 17, letterSpacing: "0.05em", textDecoration: "none", boxSizing: "border-box", color: "#ffd6e4", background: "linear-gradient(180deg, #5a1230, #3a0a20)", border: "2px solid #ff5c8a", fontFamily: "inherit" }}><span style={{ fontSize: "1.2em" }}>❤️</span><span style={{ whiteSpace: "nowrap" }}>LIKE THE POST</span></a>
            ); })()}
            {error && <div style={{ color: "#ff8a8a", fontSize: 12 }}>{error}</div>}
            {xFirst && state === "idle" && extra}
            {nextResetAt && <div data-testid="reset-note" style={{ color: "#8a8068", fontSize: 10, letterSpacing: "0.04em", marginTop: 2, whiteSpace: "nowrap" }}>OR COME BACK IN {resetIn(nextResetAt, now)} FOR {freeMinutes} FRESH FREE MINUTES</div>}
          </>
        )}
      </div>
      <LegalFooter />
    </div>
  );
}

export function PreviewApp() {
  const [reason, setReason] = useState<GateReason>("locked");
  const [ready, setReady] = useState(false);
  const [plays, setPlays] = useState<{ used: number; max: number; unlimited?: boolean }>({ used: 0, max: 5 });
  const [freeTime, setFreeTime] = useState<{ used: number; total: number }>({ used: 0, total: 900 });
  const [follow, setFollow] = useState<{ handle: string; pinnedPostUrl: string; publicDrop: boolean }>({ handle: "", pinnedPostUrl: "", publicDrop: false });
  const [nextResetAt, setNextResetAt] = useState<string | undefined>(undefined);
  const [everUnlocked, setEverUnlocked] = useState(false);

  useEffect(() => {
    let stop = false;
    const token = new URLSearchParams(window.location.search).get("pass");
    if (token) stripPassFromUrl();
    (async () => {
      if (token) {
        const claimed = await claimPass(token);
        if (stop) return;
        if (!claimed.ok) {
          if (claimed.reason === "complete") setReason("complete");
          else if (claimed.reason === "expired") setReason("expired");
          else if (claimed.reason === "revoked") setReason("revoked");
          else if (claimed.reason === "out_of_plays") { setPlays({ used: claimed.playsUsed ?? 5, max: claimed.maxPlays ?? 5 }); setReason("outofplays"); }
          else setReason("claimed");
          setReady(true);
          return;
        }
      }
      await adoptFromUrl(); // ?claim= from the installed app / a texted link: same pass, same timer
      if (stop) return;
      let session = await readSession();
      if (stop) return;
      const isDrop = window.location.pathname.replace(/\/$/, "") === "/play" || window.location.pathname.replace(/\/$/, "") === "/tv" || new URLSearchParams(window.location.search).get("drop") === "x";
      if (!token && isDrop && session.role === "none") {
        const drop = await claimPublicDrop();
        if (stop) return;
        if (!drop.ok && drop.reason === "paused") { setReason("paused"); setReady(true); return; }
        if (!drop.ok && (drop.reason === "network" || !navigator.onLine)) { setReason("offline" as GateReason); setReady(true); return; }
        if (!drop.ok) { setReason("busy"); setReady(true); return; }
        session = await readSession();
        if (stop) return;
      }
      if (session.role === "owner") setReason("owner");
      else if (session.role === "tester" && (session.expired || session.status === "expired")) setReason(session.outOfPlays ? "outofplays" : "complete");
      else if (session.role === "tester" && session.status === "revoked") setReason("revoked");
      else if (session.role === "tester" && session.status === "active" && session.outOfPlays) setReason("outofplays");
      else if (session.role === "tester" && session.status === "active") setReason("play");
      if (session.role === "tester") {
        setPlays({ used: session.playsUsed ?? 0, max: session.maxPlays ?? 5, unlimited: session.unlimited === true });
        setFreeTime({ used: session.secondsUsed ?? 0, total: session.freeSeconds ?? 900 });
        setFollow({ handle: session.xHandle ?? "", pinnedPostUrl: session.xPinnedPostUrl ?? "", publicDrop: session.publicDrop === true });
        setNextResetAt(session.nextResetAt);
        setEverUnlocked(session.everUnlocked === true);
      } else if (session.role !== "owner") setReason("locked"); // owner (PIN login) keeps reason "owner" so the owner can play and use the hidden tuning sliders
      setReady(true);
    })();
    return () => { stop = true; };
  }, []);

  if (!ready) return <GateCard title="PERP BOY" body="Checking your invite…" />;
  if (reason === "paused") return <GateCard title="PUBLIC X DROP PAUSED" body="Public X Drop paused — private invite pass required. Ask the creator on X for your private invite link." />;
  if ((reason as string) === "offline") return <GateCard title="NO SIGNAL, PERP BOY" body="PERP BOY needs a connection to start a ride. Reconnect, then pull down or tap refresh." />;
  if (reason === "busy") return <GateCard title="PERP BOY IS BUSY" body="Too many plays were claimed from this connection just now. Give it a little while, then tap the link again." />;
  if (reason === "claimed") return <GateCard title="INVITE ALREADY CLAIMED / LOCKED" body="This private preview link is locked to the first phone that opened it. A forwarded link cannot be played." />;
  if (reason === "complete") return <GateCard title="PRIVATE PREVIEW COMPLETE — THANKS FOR TESTING PERP BOY!" body="This pass has finished its 10-level playthrough and will not start again." />;
  if (reason === "expired") return <GateCard title="THIS INVITE HAS EXPIRED" body="The link was not opened in time. Ask for a fresh pass." />;
  if (reason === "revoked") return <GateCard title="INVITE ALREADY CLAIMED / LOCKED" body="This private preview pass was closed by the host." />;
  const unlocked24 = (): void => { setPlays((p) => ({ ...p, unlimited: true })); setEverUnlocked(true); setReason("play"); };
  // TRAFFIC TOOLBOX share lock: first unlock = Follow (X arrivals first) or share/sponsor (everyone); every later 24h = ONE share.
  if (reason === "outofplays" && follow.publicDrop && everUnlocked) {
    return <ShareLock best={loadBest()} freeMinutes={Math.round(freeTime.total / 60)} onUnlocked={unlocked24} />;
  }
  if (reason === "outofplays" && follow.publicDrop && follow.handle !== "") {
    const x = fromX();
    return <FollowOverlay handle={follow.handle} freeMinutes={Math.round(freeTime.total / 60)} nextResetAt={nextResetAt} onUnlocked={unlocked24} xFirst={x} extra={<NotOnXDoor prominent={!x} onUnlocked={unlocked24} />} pinnedPostUrl={follow.pinnedPostUrl} />;
  }
  if (reason === "outofplays") return <OutOfPlays used={plays.max} max={plays.max} nextResetAt={nextResetAt} publicDrop={follow.publicDrop} />;
  if (reason === "locked") return <GateCard title="PRIVATE PREVIEW" body="This build is invite-only. Open the one-time link you were sent." />;

  return (
    <PerpBoy
      previewPass={reason === "play"}
      publicDrop={follow.publicDrop}
      plays={reason === "play" ? plays : undefined}
      freeTime={reason === "play" && follow.publicDrop && !plays.unlimited ? freeTime : undefined}
      onActiveTick={reason === "play" && follow.publicDrop && !plays.unlimited ? async (seconds) => {
        const t = await sendTick(seconds);
        if (t.secondsUsed !== undefined) setFreeTime({ used: t.secondsUsed, total: t.freeSeconds ?? freeTime.total });
        if (t.outOfTime) {
          setNextResetAt(t.nextResetAt);
          setReason("outofplays");
        }
      } : undefined}
      follow={reason === "play" && follow.publicDrop && follow.handle !== "" ? { handle: follow.handle, pinnedPostUrl: follow.pinnedPostUrl } : undefined}
      onPlayStart={reason === "play" ? async () => {
        const result = await startPlay();
        if (result.ok) {
          setPlays({ used: result.playsUsed ?? plays.used + 1, max: result.maxPlays ?? plays.max, unlimited: result.unlimited === true });
          if (result.secondsUsed !== undefined) setFreeTime({ used: result.secondsUsed, total: result.freeSeconds ?? freeTime.total });
          return true;
        }
        if (result.reason === "out_of_plays") {
          setPlays({ used: result.maxPlays ?? plays.max, max: result.maxPlays ?? plays.max, unlimited: false });
          if (result.freeSeconds !== undefined) setFreeTime({ used: result.secondsUsed ?? result.freeSeconds, total: result.freeSeconds });
          setFollow({ handle: result.xHandle ?? "", pinnedPostUrl: result.xPinnedPostUrl ?? "", publicDrop: result.publicDrop === true });
          setNextResetAt(result.nextResetAt);
          setReason("outofplays");
        }
        else if (result.reason === "revoked") setReason("revoked");
        else if (result.reason === "complete") setReason("complete");
        return false;
      } : undefined}
      onLevelClear={reason === "play" ? async (level) => {
        const result = await reportLevelClear(level);
        if (result.expired) setReason("complete");
      } : undefined}
    />
  );
}

interface MadePass { id: string; token: string }
interface DropInfo { freeMinutes?: number; enabled: boolean; claimed: number; lastHour: number; unlockedUnlimited?: number; xHandle?: string; xHandleSource?: string; xPinnedPostUrl?: string; freePlays?: number }
interface PassRow { unlockedUnlimited?: boolean; label?: string | null; id: string; status: string; levelsCompleted: number; createdAt: string; playsUsed: number; maxPlays: number }

function linkFor(token: string): string {
  return window.location.origin + "/?pass=" + token;
}

function whatsApp(token: string): string {
  return "PERP BOY private preview (5 levels, 5 plays, this phone only):\n" + linkFor(token);
}

export function HostApp() {
  const [pin, setPin] = useState("");
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState("");
  const [passes, setPasses] = useState<PassRow[]>([]);
  const [fresh, setFresh] = useState<MadePass[]>([]);
  const [note, setNote] = useState("");
  const [drop, setDrop] = useState<DropInfo | null>(null);

  async function loadDrop() {
    const res = await fetch("/api/host/public-drop", { credentials: "include" });
    if (res.ok) setDrop(await res.json() as DropInfo);
  }

  const [handleDraft, setHandleDraft] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState<string | null>(null);

  async function saveFollow(patch: Record<string, unknown>) {
    const res = await fetch("/api/host/follow-settings", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) { setDrop(await res.json() as DropInfo); setHandleDraft(null); setPinDraft(null); setNote("Saved."); }
    else setNote("Could not save that — check the handle (letters, numbers, underscore) or the x.com post link.");
  }

  async function toggleDrop() {
    const res = await fetch("/api/host/public-drop", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: !(drop?.enabled ?? true) }),
    });
    if (res.ok) setDrop(await res.json() as DropInfo);
  }

  async function load() {
    const res = await fetch("/api/host/passes", { credentials: "include" });
    if (res.status === 401) { setAuthed(false); return; }
    const data = await res.json() as { passes: PassRow[] };
    setPasses(data.passes || []);
    setAuthed(true);
    void loadDrop();
  }

  useEffect(() => {
    void (async () => {
      const session = await fetch("/api/session", { credentials: "include" }).then((r) => r.json()).catch(() => ({ role: "none" }));
      if (session.role === "owner") await load();
    })();
  }, []);

  async function login(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/host/login", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) { setError("That PIN did not open the host panel."); return; }
    setPin("");
    await load();
  }

  async function mint(count: number) {
    const res = await fetch("/api/host/passes", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ count }),
    });
    if (!res.ok) return;
    const data = await res.json() as { passes: MadePass[] };
    setFresh(data.passes || []);
    setNote("Fresh links are shown once. Copy them into WhatsApp now.");
    await load();
  }

  async function revoke(id: string) {
    await fetch("/api/host/revoke", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await load();
  }

  async function revokeAll() {
    await fetch("/api/host/revoke-all", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: "{}" });
    setFresh([]);
    await load();
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setNote("Copied."); }
    catch { setNote("Copy was blocked. Select the link and copy it by hand."); }
  }

  if (!authed) {
    return (
      <div style={frame}>
        <form onSubmit={login} style={{ width: "min(420px, 100%)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ color: "#ffd23f", fontWeight: 800, letterSpacing: "0.08em" }}>PERP BOY HOST</div>
          <input value={pin} onChange={(e) => setPin(e.target.value)} type="password" autoComplete="current-password" placeholder="Owner PIN" style={{ minHeight: 48, borderRadius: 10, border: "2px solid #ffd23f", background: "#10141c", color: "#fff", padding: "0 12px", fontSize: 16 }} />
          <button type="submit" style={{ minHeight: 48, borderRadius: 10, border: "none", background: "#ffd23f", fontWeight: 800 }}>OPEN HOST PANEL</button>
          {error && <div style={{ color: "#ff8a8a" }}>{error}</div>}
        </form>
      </div>
    );
  }

  return (
    <div style={{ ...frame, alignItems: "stretch", justifyContent: "flex-start" }}>
      <div style={{ width: "min(720px, 100%)", margin: "0 auto", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ color: "#ffd23f", fontWeight: 800, letterSpacing: "0.06em" }}>PERP BOY HOST</div>
        <StatsPanel />
        <TvSlotPanel />
        <div data-testid="public-drop" style={{ background: "#121826", border: "2px solid " + (drop?.enabled === false ? "#ff6b6b" : "#5cf59a"), borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 800, letterSpacing: "0.06em" }}>PUBLIC X DROP: <span style={{ color: drop?.enabled === false ? "#ff8a8a" : "#5cf59a" }}>{drop ? (drop.enabled ? "ON" : "OFF") : "…"}</span></div>
            <button onClick={() => void toggleDrop()} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: drop?.enabled === false ? "#5cf59a" : "#ff6b6b", color: "#07090f", fontWeight: 800 }}>{drop?.enabled === false ? "TURN ON" : "TURN OFF"}</button>
          </div>
          <div style={{ wordBreak: "break-all", fontSize: 14, color: "#ffd23f" }}>{window.location.origin + "/play"}</div>
          <button onClick={() => void copy(window.location.origin + "/play")} style={{ minHeight: 44, borderRadius: 10, border: "2px solid #ffd23f", background: "transparent", color: "#ffd23f", fontWeight: 800 }}>COPY PUBLIC LINK</button>
          <div style={{ color: "#c5cad6", fontSize: 13 }}>Claimed: {drop?.claimed ?? 0} public passes ({drop?.lastHour ?? 0} in the last hour) · {drop?.freeMinutes ?? 15} min free play each, one per phone</div>
          <div data-testid="follow-unlocked-count" style={{ color: "#ffd166", fontWeight: 800, fontSize: 14 }}>FOLLOW UNLOCKS: {drop?.unlockedUnlimited ?? 0} players unlocked Unlimited via Follow</div>
          <div data-testid="follow-settings" style={{ borderTop: "1px solid #2a3144", paddingTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: 12, color: "#c5cad6" }}>X HANDLE {drop?.xHandleSource === "env" ? "(currently from X_HANDLE env)" : drop?.xHandle ? "" : "(not set — Out of Plays wall stays until set)"}
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <input data-testid="x-handle-input" value={handleDraft ?? (drop?.xHandleSource === "host" ? "@" + drop.xHandle : "")} onChange={(e) => setHandleDraft(e.target.value)} placeholder="@yourhandle" autoCapitalize="none" style={{ flex: 1, minWidth: 0, minHeight: 44, borderRadius: 10, border: "2px solid #ffd166", background: "#10141c", color: "#fff", padding: "0 10px", fontSize: 16 }} />
                <button data-testid="x-handle-save" onClick={() => void saveFollow({ xHandle: handleDraft ?? "" })} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: "#ffd166", color: "#0b0907", fontWeight: 800 }}>SAVE</button>
              </div>
            </label>
            <label style={{ fontSize: 12, color: "#c5cad6" }}>PINNED X POST URL (optional)
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <input data-testid="x-pinned-input" value={pinDraft ?? drop?.xPinnedPostUrl ?? ""} onChange={(e) => setPinDraft(e.target.value)} placeholder="https://x.com/you/status/…" autoCapitalize="none" style={{ flex: 1, minWidth: 0, minHeight: 44, borderRadius: 10, border: "2px solid #ffd166", background: "#10141c", color: "#fff", padding: "0 10px", fontSize: 16 }} />
                <button data-testid="x-pinned-save" onClick={() => void saveFollow({ xPinnedPostUrl: pinDraft ?? "" })} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: "#ffd166", color: "#0b0907", fontWeight: 800 }}>SAVE</button>
              </div>
            </label>
            <div style={{ fontSize: 12, color: "#c5cad6" }}>FREE PLAY TIME BEFORE FOLLOW (active playing time, resets every 24h)
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                {[15, 30].map((n) => (
                  <button key={n} data-testid={"free-minutes-" + n} onClick={() => void saveFollow({ freeMinutes: n })} style={{ flex: 1, minHeight: 44, borderRadius: 10, border: "2px solid #ffd166", background: (drop?.freeMinutes ?? 15) === n ? "#ffd166" : "transparent", color: (drop?.freeMinutes ?? 15) === n ? "#0b0907" : "#ffd166", fontWeight: 800 }}>{n} MIN FREE</button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[1, 5, 10].map((n) => (
            <button key={n} onClick={() => void mint(n)} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "2px solid #ffd23f", background: "#10141c", color: "#ffd23f", fontWeight: 800 }}>MAKE {n}</button>
          ))}
          <button onClick={() => { window.location.href = "/"; }} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "2px solid #5cf59a", background: "#102016", color: "#d9ffe8", fontWeight: 800 }}>Play as Owner (Unlimited)</button>
          <button onClick={() => void revokeAll()} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "2px solid #ff6b6b", background: "#2a1014", color: "#ffd0d0", fontWeight: 800 }}>Revoke All Passes</button>
        </div>
        {note && <div style={{ color: "#c5cad6" }}>{note}</div>}
        {fresh.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button onClick={() => void copy(fresh.map((p) => whatsApp(p.token)).join("\n\n"))} style={{ minHeight: 44, borderRadius: 10, border: "none", background: "#ffd23f", fontWeight: 800 }}>Copy All</button>
            {fresh.map((p) => (
              <div key={p.id} style={{ background: "#121826", borderRadius: 10, padding: 10 }}>
                <div style={{ wordBreak: "break-all", fontSize: 12 }}>{linkForSafe(p.token)}</div>
                <button onClick={() => void copy(whatsApp(p.token))} style={{ marginTop: 8, minHeight: 40, borderRadius: 8, border: "1px solid #ffd23f", background: "transparent", color: "#ffd23f" }}>Copy Link</button>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {passes.map((p) => (
            <div key={p.id} style={{ background: "#121826", borderRadius: 10, padding: 10, display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 800 }}>{labelStatus(p)}</div>
                <div style={{ color: "#9aa3b2", fontSize: 12 }}>{new Date(p.createdAt).toLocaleString()}</div>
              </div>
              {(p.status === "unused" || p.status === "active") && (
                <button onClick={() => void revoke(p.id)} style={{ minHeight: 40, borderRadius: 8, border: "1px solid #ff6b6b", background: "transparent", color: "#ffb4b4" }}>Revoke</button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Owner-only PLAY ON TV link slot: paste the TV link and switch it on; off + empty by default. Shown on /app and the install pop-up only when on with a URL. */
function TvSlotPanel() {
  const [slot, setSlot] = useState<{ url: string; enabled: boolean } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const load = async (): Promise<void> => {
    const res = await fetch("/api/host/link-slots", { credentials: "include" });
    if (res.ok) { const j = await res.json() as { tv: { url: string; enabled: boolean } }; setSlot(j.tv); }
  };
  useEffect(() => { void load(); }, []);
  const save = async (patch: { url?: string; enabled?: boolean }): Promise<void> => {
    const res = await fetch("/api/host/link-slots", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
    if (res.ok) { const j = await res.json() as { tv: { url: string; enabled: boolean } }; setSlot(j.tv); setDraft(null); setMsg("Saved."); }
    else setMsg("Could not save: use a full https:// link or a path like /tv.");
  };
  const url = draft ?? slot?.url ?? "";
  return (
    <div data-testid="tv-slot-panel" style={{ background: "#121826", border: "2px solid " + (slot?.enabled ? "#5cf59a" : "#2a3144"), borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 800, letterSpacing: "0.06em" }}>📺 PLAY ON TV BUTTON: <span style={{ color: slot?.enabled ? "#5cf59a" : "#9aa3b2" }}>{slot ? (slot.enabled ? "ON" : "OFF") : "…"}</span></div>
        <button data-testid="tv-slot-toggle" onClick={() => void save({ url, enabled: !(slot?.enabled ?? false) })} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: slot?.enabled ? "#ff6b6b" : "#5cf59a", color: "#0b0907", fontWeight: 800 }}>{slot?.enabled ? "SWITCH OFF" : "SWITCH ON"}</button>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input data-testid="tv-slot-url" value={url} onChange={(e) => setDraft(e.target.value)} placeholder="/tv or https://…" autoCapitalize="none" style={{ flex: 1, minWidth: 0, minHeight: 44, borderRadius: 10, border: "1px solid #2a3144", background: "#0b0f17", color: "#f4f6fa", padding: "0 10px" }} />
        <button data-testid="tv-slot-save" onClick={() => void save({ url })} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: "#ffd166", color: "#0b0907", fontWeight: 800 }}>SAVE</button>
      </div>
      <div style={{ color: "#9aa3b2", fontSize: 12 }}>Hidden until switched on with a link. Shows on the /app page and the in-game install pop-up. {msg}</div>
    </div>
  );
}

interface HostStats {
  generatedAtLondon: string; pageViews: number; uniqueVisitors: number; gameStarts: number; uniquePlayers: number;
  levelsCleared: number; fullClears: number; hitFreeTimeWall: number; followUnlocks: number; totalPlayMinutes: number; botViews: number;
  last24h: { pageViews: number; gameStarts: number }; last7d: { pageViews: number; gameStarts: number };
  viewToStartPercent: number | null; lastPlayedAtLondon: string | null; countingSinceLondon: string | null; testEventsExcluded: number;
  levelsClearedByLevel: Record<string, number>;
  recentPlays: { atLondon: string; device: string; player: string }[];
  recentActivity: { atLondon: string; kind: string; device: string; level: number | null; player: string }[];
  legacy: { devicesThatClaimedAPass: number; followUnlocks: number; levelsClearedAllTime: number; firstClaimAtLondon: string | null };
}

/** Private player counter. Lives only on /host (owner PIN); nothing from it is ever shown on the public game or thumbnail. */
function StatsPanel() {
  const [s, setS] = useState<HostStats | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/stats", { credentials: "include" });
      if (!res.ok) { setErr("Stats unavailable"); return; }
      setS(await res.json() as HostStats);
      setErr("");
    } catch { setErr("Stats unavailable"); }
  }, []);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 30000); return () => window.clearInterval(t); }, [load]);
  const tile = (label: string, value: string | number) => (
    <div style={{ background: "#10141c", borderRadius: 10, padding: "8px 10px", minWidth: 0 }}>
      <div style={{ color: "#8d93a3", fontSize: 10, fontWeight: 800, letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ color: "#fff", fontSize: 22, fontWeight: 800 }}>{value}</div>
    </div>
  );
  return (
    <div data-testid="player-stats" style={{ background: "#121826", border: "2px solid #5ab0ff", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 800, letterSpacing: "0.06em", color: "#9fd0ff" }}>PLAYER COUNTER (real humans only)</div>
        <button onClick={() => void load()} style={{ minHeight: 36, padding: "0 12px", borderRadius: 8, border: "1px solid #5ab0ff", background: "transparent", color: "#9fd0ff", fontWeight: 800 }}>REFRESH</button>
      </div>
      {err && <div style={{ color: "#ff8a8a", fontSize: 13 }}>{err}</div>}
      {s && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {tile("PAGE VIEWS", s.pageViews)}
            {tile("GAME STARTS", s.gameStarts)}
            {tile("UNIQUE PLAYERS", s.uniquePlayers)}
            {tile("LEVELS CLEARED", s.levelsCleared)}
            {tile("HIT 15-MIN WALL", s.hitFreeTimeWall)}
            {tile("FOLLOW UNLOCKS", s.followUnlocks)}
          </div>
          <div style={{ color: "#c5cad6", fontSize: 13, lineHeight: 1.5 }}>
            <div>Last played: <b>{s.lastPlayedAtLondon ?? "nobody yet"}</b></div>
            <div>Last 24h: {s.last24h.pageViews} views · {s.last24h.gameStarts} starts &nbsp;|&nbsp; 7 days: {s.last7d.pageViews} views · {s.last7d.gameStarts} starts</div>
            <div>Unique visitors: {s.uniqueVisitors} · Total play time: {s.totalPlayMinutes} min · Full clears: {s.fullClears} · Bots/crawlers ignored: {s.botViews}</div>
            <div>Counting since: {s.countingSinceLondon ?? "—"} · Earlier history: {s.legacy.devicesThatClaimedAPass} phones claimed a pass{s.legacy.firstClaimAtLondon ? " since " + s.legacy.firstClaimAtLondon : ""} ({s.legacy.followUnlocks} followed)</div>
          </div>
          <div style={{ color: "#9fd0ff", fontSize: 11, fontWeight: 800, letterSpacing: "0.06em" }}>LAST {s.recentPlays.length} PLAYS (UK time)</div>
          <div data-testid="recent-plays" style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto" }}>
            {s.recentPlays.length === 0 && <div style={{ color: "#8d93a3", fontSize: 12 }}>No real plays logged yet.</div>}
            {s.recentPlays.map((r, i) => (
              <div key={i} style={{ background: "#10141c", borderRadius: 8, padding: "6px 8px", fontSize: 12, color: "#e6e9f0" }}>{r.atLondon} · {r.device === "mobile" ? "📱 mobile" : "💻 desktop"} · player {r.player} · started playing</div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function linkForSafe(token: string): string {
  return window.location.origin + "/?pass=" + token;
}

function labelStatus(p: PassRow): string {
  const plays = p.unlockedUnlimited ? " · VIP Unlimited · Plays " + p.playsUsed : " · Plays " + p.playsUsed + "/" + p.maxPlays;
  if (p.label) return p.label + " · " + (p.status === "active" ? "Active" : p.status === "revoked" ? "Revoked" : "Done") + plays;
  if (p.status === "unused") return "Unused · " + p.maxPlays + " plays";
  if (p.status === "active") return "Active — Level " + Math.min(5, p.levelsCompleted + 1) + "/5" + plays;
  if (p.status === "expired") return "Expired" + plays;
  return "Revoked";
}
