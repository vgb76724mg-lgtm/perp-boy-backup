/* Native audio element. src is always a /audio/*.mp3 path from the catalog.
   LAUNCH FIX: preload is chosen per group (voices "auto" = small clips buffered while the title screen is idle; music "none" until warmed for the active level). */

export function GameAudio({ src, label, preload = "auto" }: { src: string; label: string; preload?: "auto" | "metadata" | "none" }) {
  const v = /music_(musketeer|red_right)/.test(src) ? src : src + "?v=ft1"; // cache-bust the re-mastered Paris voices + level-matched tunes
  return <audio src={v} preload={preload} aria-label={label} />;
}
