import { PLAY_URL } from "./config";

export function shareTweetUrl(score: number, level: number, clearedAll: boolean): string {
  const pts = Math.max(0, Math.floor(score)).toLocaleString("en-US");
  const text = clearedAll
    ? "Just cleared all 5 levels of PERP BOY with " + pts + " pts and hit the White Rabbit gate! 🐸🚲📰 Can you beat it? " + PLAY_URL
    : "Just scored " + pts + " pts reaching Level " + level + " on PERP BOY! 🐸🚲📰 Dodged the Karens & Pavement Pups — beat my score: " + PLAY_URL;
  return "https://x.com/intent/tweet?text=" + encodeURIComponent(text);
}
