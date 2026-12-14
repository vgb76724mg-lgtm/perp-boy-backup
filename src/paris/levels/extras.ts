/* ONE CONFIG LIST for how many street EXTRAS (non-main-cast crowd) each Paris level keeps.
   Keys are the Paris level 1..5 (= game levels L6..L10). Values are the MAX number of that hazard kind kept on that level;
   a kind that is not listed keeps whatever the level design + retune() gave it. 0 removes the type from the level.
   Kind -> character:  trolley = BAKER (chef + baguette) | goth = MIME ARTIST | pubmate = WAITER (croissants)
                       cop = GENDARME | skater = BLADER | tracksuit = JOGGER | antifaWall = RABBLER
   Re-weight here after grading the extras, nothing else needs to change. */
export const EXTRA_KEEP: Record<number, Record<string, number>> = {
  4: { trolley: 1, goth: 0, pubmate: 1 },   /* L9: baker x1 (was 1), mime x0 (was 1), waiter x1 (was 2) */
  5: { trolley: 0, goth: 1, pubmate: 1 },   /* L10: baker x0 (was 1), mime x1 (was 1), waiter x1 (was 1) */
};
export function applyExtraKeep<T extends { kind: string; y: number }>(lvl: number, list: T[]): T[] {
  const cfg = EXTRA_KEEP[lvl];
  if (!cfg) return list;
  const out = new Set<T>(list);
  for (const kind of Object.keys(cfg)) {
    const of = list.filter((h: T) => h.kind === kind).sort((a: T, b: T) => a.y - b.y);
    const cap = cfg[kind];
    if (of.length <= cap) continue;
    /* keep an evenly spread subset, so the kept ones are not all bunched at one end */
    const kept = new Set<T>();
    for (let i = 0; i < cap; i++) kept.add(of[Math.min(of.length - 1, Math.floor((i + 0.5) * of.length / cap))]);
    for (const h of of) if (!kept.has(h)) out.delete(h);
  }
  return list.filter((h: T) => out.has(h));
}
