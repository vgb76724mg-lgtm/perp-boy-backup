import type { ShareData } from "./card";
import { fmtScore } from "./card";
/* Rotating share captions (from CAPTIONS.md). Never a follow line. */
export function captionOptions(d: ShareData): string[] {
  const s = fmtScore(d.score);
  if (d.clear) return ["Delivered the lot. Bo to Paris and back 🗞️🚲 " + s + " pts. Beat that 👇"];
  const p = d.papers === 1 ? "1 paper" : d.papers + " papers";
  return [
    (d.level >= 6 ? "I got Bo By-then to Paris" : "I got Bo By-then to Level " + d.level) + " 🗞️🚲 " + s + " pts. Beat that 👇",
    d.level <= 1 ? "Bo By-then turned up in his best suit. I turned up with " + s + " pts 👔🚲 Your move 👇"
      : d.level >= 6 ? "Sacré bleu! " + s + " pts in Paris on PERP BOY 🥖🚲 Your move 👇"
      : "Bo's pants: DOWN 🩲 My score: " + s + ". Your move 👇",
    p + " delivered, Bo's dignity not. " + s + " on PERP BOY 🐸🚲 Beat that 👇",
  ];
}
export function pickCaption(d: ShareData): string { const o = captionOptions(d); return o[Math.floor(Math.random() * o.length)]; }
export function intentUrl(text: string, link: string): string { return "https://x.com/intent/tweet?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(link); }
export function newShareId(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; const r = new Uint8Array(10); crypto.getRandomValues(r);
  return Array.from(r, (x) => abc[x % abc.length]).join("");
}
