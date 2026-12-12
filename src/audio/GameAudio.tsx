/* Native audio element. src is always a /audio/*.mp3 path from the catalog. */

export function GameAudio({ src, label }: { src: string; label: string }) {
  return <audio src={src} preload="auto" aria-label={label} />;
}
