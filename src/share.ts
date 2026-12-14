import { PINNED_TWEET_ID, PLAY_URL, TWEET_ID_PLACEHOLDER } from "./config";

export function outOfPlaysTweetUrl(maxPlays: number): string {
  const text = "Burned all " + maxPlays + " plays on my PERP BOY preview pass 🐸🚲📰 Get your own link: " + PLAY_URL;
  return "https://x.com/intent/tweet?text=" + encodeURIComponent(text);
}

export function followUrl(handle: string): string {
  return "https://x.com/intent/follow?screen_name=" + encodeURIComponent(handle);
}

/** Share-score tweet for the Follow-unlock flow: tags the creator and links to their pinned post (or the public play link). */
export function followShareTweetUrl(handle: string, pinnedPostUrl: string, best: number): string {
  const link = pinnedPostUrl || "https://perp-boy-backup.onrender.com/play";
  const pts = Math.max(0, Math.floor(best));
  const score = pts > 0 ? "I scored " + pts.toLocaleString("en-US") + " pts on PERP BOY" : "Playing PERP BOY";
  void handle; // the follow ask lives in-game only, never in share captions
  const text = score + " 🐸🚲📰 Can you beat it? " + link;
  return "https://x.com/intent/tweet?text=" + encodeURIComponent(text);
}

export function shareTweetUrl(score: number, level: number, clearedAll: boolean): string {
  const pts = Math.max(0, Math.floor(score)).toLocaleString("en-US");
  const text = clearedAll
    ? "Just cleared all 5 levels of PERP BOY with " + pts + " pts and hit the White Rabbit gate! 🐸🚲📰 Can you beat it? " + PLAY_URL
    : "Just scored " + pts + " pts reaching Level " + level + " on PERP BOY! 🐸🚲📰 Dodged the Karens & Pavement Pups — beat my score: " + PLAY_URL;
  return "https://x.com/intent/tweet?text=" + encodeURIComponent(text);
}

/** the numeric post ID: config value first, else the digits in the pinned post URL set in /host, else the clear placeholder */
export function likeTweetId(pinnedPostUrl?: string): { id: string; placeholder: boolean } {
  if (/^[0-9]{5,25}$/.test(PINNED_TWEET_ID)) return { id: PINNED_TWEET_ID, placeholder: false };
  const m = /status\/([0-9]{5,25})/.exec(pinnedPostUrl || "");
  return m ? { id: m[1], placeholder: false } : { id: TWEET_ID_PLACEHOLDER, placeholder: true };
}
export function likeIntentUrl(id: string): string { return "https://x.com/intent/like?tweet_id=" + encodeURIComponent(id); }
