// TV MODE v1 shared bits for the TV screen and the phone pad.
export const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // must match server/tvRelay.mjs (no I/O look-alikes)
export type PadInput = "steer" | "speed" | "throw" | "pause" | "start" | "retry";
export function cleanCode(raw: string): string {
  return raw.toUpperCase().split("").filter((c) => ROOM_ALPHABET.includes(c)).join("").slice(0, 4);
}
export function wsUrl(role: "tv" | "pad", code: string): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return proto + "//" + window.location.host + "/ws/tv?role=" + role + (code ? "&room=" + encodeURIComponent(code) : "");
}
export const tvPath = (): string => window.location.pathname.replace(/\/$/, "");
export const isTvRoute = (): boolean => tvPath() === "/tv";
export const isPadRoute = (): boolean => tvPath() === "/pad" || tvPath() === "/controller";
