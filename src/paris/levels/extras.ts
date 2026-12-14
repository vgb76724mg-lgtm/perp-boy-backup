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

/* r3: THIN THE RABBLE ROUND THE GREEN VAN. Within VAN_ZONE world-y of the van, a street EXTRA kind that appears more than once keeps ONE copy
   (the one nearest the van); the rest are dropped. No kind is ever removed from the level (every variety still spawns elsewhere), main cast and
   obstacles that are not extras are untouched. Dogs are separate (pavementPup.ts) and are not touched. */
export const VAN_Y_L: Record<number, number> = { 1: 1180, 2: 1560, 3: 860, 4: 1240, 5: 1180 }; /* mirrors VAN_Y in game/engine.ts */
export const VAN_ZONE = 150;
const VAN_THIN_KINDS = new Set<string>(["cone", "tracksuit", "pubmate", "bin", "goth", "skater", "trolley", "cop"]);
export function thinNearVan<T extends { kind: string; y: number }>(lvl: number, list: T[]): T[] {
  const vy = VAN_Y_L[lvl];
  if (vy === undefined) return list;
  const drop = new Set<T>();
  for (const kind of VAN_THIN_KINDS) {
    const of = list.filter((h: T) => h.kind === kind && Math.abs(h.y - vy) <= VAN_ZONE).sort((a: T, b: T) => Math.abs(a.y - vy) - Math.abs(b.y - vy));
    for (let i = 1; i < of.length; i++) drop.add(of[i]);
  }
  return list.filter((h: T) => !drop.has(h));
}
