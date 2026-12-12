export type GateReason = "locked" | "claimed" | "expired" | "complete" | "revoked" | "play" | "owner";

export interface SessionState {
  role: "none" | "owner" | "tester";
  status?: string;
  levelsCompleted?: number;
  expired?: boolean;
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

export async function claimPass(token: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const res = await fetch("/api/pass/claim", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    return await res.json() as { ok: boolean; reason?: string };
  } catch {
    return { ok: false, reason: "locked" };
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
