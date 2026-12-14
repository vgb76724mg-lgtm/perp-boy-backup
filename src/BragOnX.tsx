import type { CSSProperties } from "react";
import { likeTweetId } from "./share";
import { promoOn } from "./safeMode";
import { buildBoard } from "./game/engine";
import type { ScoreEntry } from "./game/engine";

/* "BRAG ON X" (Gavin, 14 Dec): when the player places on the leaderboard, an optional button opens an X reply to the pinned post,
   prefilled with their rank and score plus the play link (src=xreply). The player presses Post themselves. No reward, never says Follow. */
export function myBoardRank(entries: ScoreEntry[], initials: string, runScore: number, savedRun: number): number {
  const rows = buildBoard(entries, initials, runScore, savedRun);
  const i = rows.findIndex((r) => r.me);
  return i < 0 ? 0 : i + 1;
}
export function mySavedBoard(entries: ScoreEntry[], initials: string): { rank: number; score: number } {
  const mine = entries.find((e) => e.name === initials);
  if (!mine) return { rank: 0, score: 0 };
  const i = buildBoard(entries, initials, -1, 0).findIndex((r) => r.me);
  return i < 0 ? { rank: 0, score: 0 } : { rank: i + 1, score: mine.score };
}
export function bragUrl(rank: number, score: number, pinnedPostUrl?: string): string {
  const link = (typeof window !== "undefined" ? window.location.origin : "") + "/play?src=xreply";
  const text = "I'm #" + rank + " on Perp Boy with " + Math.max(0, Math.floor(score)).toLocaleString("en-US") + " 🐸 beat that 👉 " + link;
  return "https://x.com/intent/tweet?in_reply_to=" + encodeURIComponent(likeTweetId(pinnedPostUrl).id) + "&text=" + encodeURIComponent(text);
}
export default function BragOnX({ rank, score, pinnedPostUrl, font, compact }: { rank: number; score: number; pinnedPostUrl?: string; font: string; compact?: boolean }) {
  if (rank < 1 || !promoOn("brag")) return null;
  const st: CSSProperties = { pointerEvents: "auto", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, minHeight: compact ? 28 : 34, padding: compact ? "0 8px" : "0 9px", borderRadius: 17, border: "2px solid #ffd23f", background: "rgba(20,16,10,0.9)", color: "#ffd23f", fontFamily: font, fontWeight: 800, fontSize: compact ? 11 : 12, letterSpacing: "0.04em", textDecoration: "none", whiteSpace: "nowrap", touchAction: "manipulation" };
  return <a data-testid="brag-on-x" data-rank={rank} href={bragUrl(rank, score, pinnedPostUrl)} target="_blank" rel="noopener noreferrer" onClick={(e: { stopPropagation: () => void }) => e.stopPropagation()} style={st}><span>💬</span> BRAG ON X</a>;
}
