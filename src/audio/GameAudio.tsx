/* Native audio element. src is always a /audio/*.mp3 path from the catalog. */

export function GameAudio({ src, label }: { src: string; label: string }) {
  const v = /music_|stinger_/.test(src) ? src : src + "?v=sm1"; // cache-bust the re-mastered voice clips (server caches audio for 1 h)
  return <audio src={v} preload="auto" aria-label={label} />;
}
