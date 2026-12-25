import { useState } from "react";
import type { CSSProperties } from "react";
import { likeIntentUrl, likeTweetId } from "./share";
import { promoOn } from "./safeMode";

/* Small, non-blocking "LIKE THE POST" and "REPOST" on the level-complete and game-over screens (Gavin, 14 Dec).
   - The full buttons show at most once per session on a level-complete screen (the first clear) and once on the game-over screen; otherwise only small icons.
   - Once tapped, that button is hidden from then on (localStorage).
   - They never give a reward, extra life or unlock, gate nothing, and are always skippable. Not on share cards, previews or landing pages. */
const seenKey = (screen: "clear" | "over"): string => "pb_like_post_full_" + screen + "_v1";
const tappedKey = (kind: "like" | "repost"): string => "pb_" + kind + "_post_tapped_v1";
function lsGet(store: "local" | "session", k: string): string | null { try { return (store === "local" ? window.localStorage : window.sessionStorage).getItem(k); } catch { return null; } }
function lsSet(store: "local" | "session", k: string, v: string): void { try { (store === "local" ? window.localStorage : window.sessionStorage).setItem(k, v); } catch { /* storage unavailable */ } }

export function repostIntentUrl(id: string): string { return "https://x.com/intent/retweet?tweet_id=" + encodeURIComponent(id); }

export default function LikePostEnd({ screen, pinnedPostUrl, font }: { screen: "clear" | "over"; pinnedPostUrl?: string; font: string }) {
  const [gone, setGone] = useState<{ like: boolean; repost: boolean }>(() => ({ like: lsGet("local", tappedKey("like")) === "1", repost: lsGet("local", tappedKey("repost")) === "1" }));
  const [full] = useState<boolean>(() => {
    if (lsGet("session", seenKey(screen)) === "1") return false;
    lsSet("session", seenKey(screen), "1");
    return true;
  });
  const showLike = !gone.like && promoOn("like"), showRepost = !gone.repost && promoOn("repost");
  if (!showLike && !showRepost) return null;
  const id = likeTweetId(pinnedPostUrl).id;
  const tap = (kind: "like" | "repost") => (e: { stopPropagation: () => void }): void => {
    e.stopPropagation(); lsSet("local", tappedKey(kind), "1"); window.setTimeout(() => setGone((g) => ({ ...g, [kind]: true })), 400);
  };
  const base: CSSProperties = { pointerEvents: "auto", display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", fontFamily: font, fontWeight: 800, touchAction: "manipulation" };
  const fullStyle: CSSProperties = { ...base, gap: 4, minHeight: 34, padding: "0 8px", borderRadius: 17, border: "2px solid #ff5c8a", background: "rgba(58,10,32,0.88)", color: "#ffd6e4", fontSize: 12, letterSpacing: "0.04em", whiteSpace: "nowrap" };
  const iconStyle: CSSProperties = { ...base, width: 34, height: 34, borderRadius: 17, border: "1px solid rgba(255,92,138,0.7)", background: "rgba(58,10,32,0.6)", color: "#ffd6e4", fontSize: 15, opacity: 0.85 };
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", pointerEvents: "none" }}>
      {showLike && (
        <a data-testid="like-post-end" data-screen={screen} data-mode={full ? "full" : "icon"} href={likeIntentUrl(id)} target="_blank" rel="noopener noreferrer" onClick={tap("like")} aria-label="Like the post on X" style={full ? fullStyle : iconStyle}>
          {full ? <><span style={{ fontSize: 14 }}>❤️</span> LIKE THE POST</> : <span>❤️</span>}
        </a>
      )}
      {showRepost && (
        <a data-testid="repost-post-end" data-screen={screen} data-mode={full ? "full" : "icon"} href={repostIntentUrl(id)} target="_blank" rel="noopener noreferrer" onClick={tap("repost")} aria-label="Repost the post on X"
          style={full ? { ...fullStyle, borderColor: "#4ade80", background: "rgba(6,40,20,0.88)", color: "#d6ffe4" } : { ...iconStyle, borderColor: "rgba(74,222,128,0.7)", background: "rgba(6,40,20,0.6)" }}>
          {full ? <><span style={{ fontSize: 14 }}>🔁</span> REPOST</> : <span>🔁</span>}
        </a>
      )}
    </div>
  );
}
