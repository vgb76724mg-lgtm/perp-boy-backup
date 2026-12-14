/* Owner-only "Safe mode (X rules)" (14 Dec). Default OFF.
   When ON, the 15:00 Follow unlock, "Share for an extra life" and the daily "Share to keep riding" lock all become a free CONTINUE,
   with the follow/share ask shown beside it and gating nothing. Saved on this device (localStorage), like the other owner controls. */
export const SAFE_MODE_KEY = "pb_owner_safe_mode_v1";
const listeners = new Set<() => void>();
export function safeModeOn(): boolean { try { return window.localStorage.getItem(SAFE_MODE_KEY) === "1"; } catch { return false; } }
export function setSafeMode(on: boolean): void { try { window.localStorage.setItem(SAFE_MODE_KEY, on ? "1" : "0"); } catch { /* storage unavailable */ } listeners.forEach((f) => f()); }
export function onSafeModeChange(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }

/* Owner on/off switches for the Like, Repost and Brag on X buttons (default ON). OFF hides the element completely, with no empty gap. */
export type PromoKey = "like" | "repost" | "brag";
const PROMO_KEY = "pb_owner_promo_buttons_v1";
function readPromo(): Partial<Record<PromoKey, boolean>> { try { const v = window.localStorage.getItem(PROMO_KEY); return v ? (JSON.parse(v) as Partial<Record<PromoKey, boolean>>) : {}; } catch { return {}; } }
export function promoOn(k: PromoKey): boolean { return readPromo()[k] !== false; }
export function setPromoOn(k: PromoKey, on: boolean): void { try { window.localStorage.setItem(PROMO_KEY, JSON.stringify({ ...readPromo(), [k]: on })); } catch { /* storage unavailable */ } listeners.forEach((f) => f()); }
