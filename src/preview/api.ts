export type GateReason = "locked" | "claimed" | "expired" | "complete" | "revoked" | "play" | "owner" | "outofplays" | "paused" | "busy";

export interface SessionState {
  role: "none" | "owner" | "tester";
  status?: string;
  levelsCompleted?: number;
  expired?: boolean;
  playsUsed?: number;
  maxPlays?: number;
  outOfPlays?: boolean;
  unlimited?: boolean;
  publicDrop?: boolean;
  xHandle?: string;
  xPinnedPostUrl?: string;
  nextResetAt?: string;
  secondsUsed?: number;
  freeSeconds?: number;
  followed?: boolean;
  everUnlocked?: boolean;
  unlockUntil?: string;
}

export interface TickResult {
  ok: boolean;
  secondsUsed?: number;
  freeSeconds?: number;
  outOfTime?: boolean;
  unlimited?: boolean;
  nextResetAt?: string;
}

/** Reports seconds of real, active gameplay to the server's free-time meter. Never throws. */
export async function sendTick(seconds: number): Promise<TickResult> {
  try {
    const res = await fetch("/api/pass/tick", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ seconds }),
    });
    return await res.json() as TickResult;
  } catch {
    return { ok: false };
  }
}

export interface PlayResult {
  ok: boolean;
  reason?: string;
  playsUsed?: number;
  maxPlays?: number;
  playsRemaining?: number | null;
  unlimited?: boolean;
  publicDrop?: boolean;
  xHandle?: string;
  xPinnedPostUrl?: string;
  nextResetAt?: string;
  secondsUsed?: number;
  freeSeconds?: number;
}

/** Asks the server for one of the pass's plays. The server is the only place the count lives, so a refresh or retry can never get a free run. */
export async function startPlay(): Promise<PlayResult> {
  try {
    const res = await fetch("/api/pass/play", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    return await res.json() as PlayResult;
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function readSession(): Promise<SessionState> {
  try {
    const res = await fetch("/api/session", { credentials: "include" });
    if (!res.ok) return { role: "none" };
    return await res.json() as SessionState;
  } catch {
    return { role: "none" };
  }
}

export async function claimPass(token: string): Promise<{ ok: boolean; reason?: string; playsUsed?: number; maxPlays?: number }> {
  try {
    const res = await fetch("/api/pass/claim", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    return await res.json() as { ok: boolean; reason?: string; playsUsed?: number; maxPlays?: number };
  } catch {
    return { ok: false, reason: "locked" };
  }
}

export async function unlockFollow(): Promise<{ ok: boolean; unlimited?: boolean; reason?: string }> {
  try {
    const res = await fetch("/api/public-drop/unlock-follow", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    return await res.json() as { ok: boolean; unlimited?: boolean; reason?: string };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function claimPublicDrop(): Promise<{ ok: boolean; reason?: string; playsUsed?: number; maxPlays?: number }> {
  try {
    const res = await fetch("/api/public-drop/claim", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    return await res.json() as { ok: boolean; reason?: string; playsUsed?: number; maxPlays?: number };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export function stripPassFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("pass")) return;
  url.searchParams.delete("pass");
  const next = url.pathname + (url.search ? url.search : "") + url.hash;
  window.history.replaceState({}, "", next);
}

export async function reportLevelClear(level: number): Promise<{ expired?: boolean }> {
  try {
    const res = await fetch("/api/pass/progress", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ level }),
    });
    return await res.json() as { expired?: boolean };
  } catch {
    return {};
  }
}
