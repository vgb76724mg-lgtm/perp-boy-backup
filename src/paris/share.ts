import { PLAY_URL } from "./config";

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
    ? "VICTOIRE! Beat all 5 French levels + the Chase-Cam Bonus of PERP BOY: PARIS PANIC with " + pts + " pts 🇫🇷🚲📰🧅 Can you beat it? " + PLAY_URL + "/play"
    : "Just scored " + pts + " pts reaching Level " + level + " of PERP BOY: PARIS PANIC 🇫🇷🚲📰 Dodged ze mimes & rollerbladers — beat my score: " + PLAY_URL + "/play";
  return "https://x.com/intent/tweet?text=" + encodeURIComponent(text);
}
