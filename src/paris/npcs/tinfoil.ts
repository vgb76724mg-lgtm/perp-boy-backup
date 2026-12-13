/* Tinfoil Sign Guy placements and which approved line he speaks.
   "Told you!" — Level 1, Level 3, and the Level 5 pass just before the 12/21 stinger.
   "Wake up, man..." — Level 2, Level 4 (the guy already on that street), and early/mid Level 5.
   Level 4 keeps its original tinfoil; the others are added here so a new level can register both. */

import type { HzSpawn, StageConfig } from "../game/types";

export type FoilCue = "told" | "wake";

export function tinfoilCue(stageId: number, y: number): FoilCue | null {
  if (stageId === 1 || stageId === 3) return "told";
  if (stageId === 2 || stageId === 4) return "wake";
  if (stageId === 5) return y >= 2000 ? "told" : "wake";
  return null;
}

/** Extra sign guys. Level 4 already has one in the stage data. */
export function extraTinfoil(stageId: number): HzSpawn[] {
  if (stageId === 1) return [{ kind: "tinfoil", x: 22, y: 640 }];
  if (stageId === 2) return [{ kind: "tinfoil", x: 20, y: 1880 }];
  if (stageId === 3) return [{ kind: "tinfoil", x: 22, y: 1280 }];
  if (stageId === 5) return [
    { kind: "tinfoil", x: 24, y: 980 },
    { kind: "tinfoil", x: 22, y: 2110 },
  ];
  return [];
}

export function withTinfoil(st: StageConfig): StageConfig {
  const extra = extraTinfoil(st.id);
  if (extra.length === 0) return st;
  return { ...st, hazards: [...st.hazards, ...extra] };
}
