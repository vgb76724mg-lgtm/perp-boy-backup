import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import PerpBoy from "../ui/PerpBoy";
import { claimPass, claimPublicDrop, readSession, reportLevelClear, startPlay, stripPassFromUrl } from "./api";
import { outOfPlaysTweetUrl } from "../share";
import LegalFooter from "../ui/LegalFooter";
import type { GateReason } from "./api";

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

function OutOfPlays({ used, max }: { used: number; max: number }) {
  return (
    <div style={frame}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <div style={{ color: "#ff6b6b", fontWeight: 800, letterSpacing: "0.08em", fontSize: 24, lineHeight: 1.3 }}>OUT OF PLAYS</div>
        <div style={{ color: "#ffd23f", fontWeight: 800, letterSpacing: "0.1em", fontSize: 16, margin: "6px 0 14px" }}>{used} / {max} USED</div>
        <p style={{ color: "#c5cad6", fontSize: 14, lineHeight: 1.5 }}>Your {max}-play preview pass is spent! Hit up the creator on X for a fresh link.</p>
        <a href={outOfPlaysTweetUrl(max)} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 8, minHeight: 48, lineHeight: "48px", padding: "0 20px", borderRadius: 10, background: "#ffd23f", color: "#07090f", fontWeight: 800, textDecoration: "none" }}>SHARE TO X</a>
      </div>
      <LegalFooter />
    </div>
  );
}

export function PreviewApp() {
  const [reason, setReason] = useState<GateReason>("locked");
  const [ready, setReady] = useState(false);
  const [plays, setPlays] = useState<{ used: number; max: number }>({ used: 0, max: 5 });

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
      let session = await readSession();
      if (stop) return;
      const isDrop = window.location.pathname.replace(/\/$/, "") === "/play" || new URLSearchParams(window.location.search).get("drop") === "x";
      if (!token && isDrop && session.role === "none") {
        const drop = await claimPublicDrop();
        if (stop) return;
        if (!drop.ok && drop.reason === "paused") { setReason("paused"); setReady(true); return; }
        if (!drop.ok) { setReason("busy"); setReady(true); return; }
        session = await readSession();
        if (stop) return;
      }
      if (session.role === "owner") setReason("owner");
      else if (session.role === "tester" && (session.expired || session.status === "expired")) setReason(session.outOfPlays ? "outofplays" : "complete");
      else if (session.role === "tester" && session.status === "revoked") setReason("revoked");
      else if (session.role === "tester" && session.status === "active" && session.outOfPlays) setReason("outofplays");
      else if (session.role === "tester" && session.status === "active") setReason("play");
      if (session.role === "tester") setPlays({ used: session.playsUsed ?? 0, max: session.maxPlays ?? 5 });
      else setReason("locked");
      setReady(true);
    })();
    return () => { stop = true; };
  }, []);

  if (!ready) return <GateCard title="PERP BOY" body="Checking your invite…" />;
  if (reason === "paused") return <GateCard title="PUBLIC X DROP PAUSED" body="Public X Drop paused — private invite pass required. Ask the creator on X for your private invite link." />;
  if (reason === "busy") return <GateCard title="PERP BOY IS BUSY" body="Too many plays were claimed from this connection just now. Give it a little while, then tap the link again." />;
  if (reason === "claimed") return <GateCard title="INVITE ALREADY CLAIMED / LOCKED" body="This private preview link is locked to the first phone that opened it. A forwarded link cannot be played." />;
  if (reason === "complete") return <GateCard title="PRIVATE PREVIEW COMPLETE — THANKS FOR TESTING PERP BOY!" body="This pass has finished its 5-level playthrough and will not start again." />;
  if (reason === "expired") return <GateCard title="THIS INVITE HAS EXPIRED" body="The link was not opened in time. Ask for a fresh pass." />;
  if (reason === "revoked") return <GateCard title="INVITE ALREADY CLAIMED / LOCKED" body="This private preview pass was closed by the host." />;
  if (reason === "outofplays") return <OutOfPlays used={plays.max} max={plays.max} />;
  if (reason === "locked") return <GateCard title="PRIVATE PREVIEW" body="This build is invite-only. Open the one-time link you were sent." />;

  return (
    <PerpBoy
      previewPass={reason === "play"}
      plays={reason === "play" ? plays : undefined}
      onPlayStart={reason === "play" ? async () => {
        const result = await startPlay();
        if (result.ok) { setPlays({ used: result.playsUsed ?? plays.used + 1, max: result.maxPlays ?? plays.max }); return true; }
        if (result.reason === "out_of_plays") { setPlays({ used: result.maxPlays ?? plays.max, max: result.maxPlays ?? plays.max }); setReason("outofplays"); }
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
interface DropInfo { enabled: boolean; claimed: number; lastHour: number }
interface PassRow { label?: string | null; id: string; status: string; levelsCompleted: number; createdAt: string; playsUsed: number; maxPlays: number }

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
        <div data-testid="public-drop" style={{ background: "#121826", border: "2px solid " + (drop?.enabled === false ? "#ff6b6b" : "#5cf59a"), borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 800, letterSpacing: "0.06em" }}>PUBLIC X DROP: <span style={{ color: drop?.enabled === false ? "#ff8a8a" : "#5cf59a" }}>{drop ? (drop.enabled ? "ON" : "OFF") : "…"}</span></div>
            <button onClick={() => void toggleDrop()} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: drop?.enabled === false ? "#5cf59a" : "#ff6b6b", color: "#07090f", fontWeight: 800 }}>{drop?.enabled === false ? "TURN ON" : "TURN OFF"}</button>
          </div>
          <div style={{ wordBreak: "break-all", fontSize: 14, color: "#ffd23f" }}>{window.location.origin + "/play"}</div>
          <button onClick={() => void copy(window.location.origin + "/play")} style={{ minHeight: 44, borderRadius: 10, border: "2px solid #ffd23f", background: "transparent", color: "#ffd23f", fontWeight: 800 }}>COPY PUBLIC LINK</button>
          <div style={{ color: "#c5cad6", fontSize: 13 }}>Claimed: {drop?.claimed ?? 0} public passes ({drop?.lastHour ?? 0} in the last hour) · 5 plays each, one per phone</div>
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

function linkForSafe(token: string): string {
  return window.location.origin + "/?pass=" + token;
}

function labelStatus(p: PassRow): string {
  const plays = " · Plays " + p.playsUsed + "/" + p.maxPlays;
  if (p.label) return p.label + " · " + (p.status === "active" ? "Active" : p.status === "revoked" ? "Revoked" : "Done") + plays;
  if (p.status === "unused") return "Unused · " + p.maxPlays + " plays";
  if (p.status === "active") return "Active — Level " + Math.min(5, p.levelsCompleted + 1) + "/5" + plays;
  if (p.status === "expired") return "Expired" + plays;
  return "Revoked";
}
