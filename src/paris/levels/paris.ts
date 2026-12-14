import type { StageConfig, HzSpawn, OldManSpawn, CarSpawn, StagePalette } from "../game/types";
import { thinHz, thin } from "../game/settings";
import { applyExtraKeep, thinNearVan } from "./extras";

/* PARIS PANIC v2: five escalating French levels (L1-L5) on the real Levels 1-5 engine.
   Base pace = Level 5 (55.8 / 44.6 / 99.0). Each level scales that by its pace factor; difficulty (EASY / HARD / DIFFICULT) then scales on top. */
const B = { base: 55.8, min: 44.6, max: 99.0 };
const pace = (f: number): { baseSpeed: number; minSpeed: number; maxSpeed: number } => ({ baseSpeed: +(B.base * f).toFixed(2), minSpeed: +(B.min * f).toFixed(2), maxSpeed: +(B.max * f).toFixed(2) });
const hz = (kind: HzSpawn["kind"], x: number, y: number): HzSpawn => ({ kind, x, y });
const man = (y: number, kind: number, extra: Partial<OldManSpawn> = {}): OldManSpawn => ({ y, kind, ...extra });
const car = (y: number, kind: CarSpawn["kind"], oncoming: boolean): CarSpawn => ({ y, kind, oncoming });
const pal = (o: Partial<StagePalette>, b: StagePalette): StagePalette => ({ ...b, ...o });

const PAL_DAY: StagePalette = {
  lawn: "#b9ab8e", lawnDark: "#a3967a", lawnLight: "#cbbd9f", dirt: "#6a5a3c", flowerA: "#e8202a", flowerB: "#ffffff",
  sidewalk: "#c8bfae", seam: "#8f8676", curb: "#ddd6c8", curbFace: "#7a7264", road: "#5a5048", roadSpeck: "#7a6e62", laneLine: "#f4f0e0",
  walk: "#d4cab4", driveway: "#a89c86", tree: "#2f6a2c", treeLight: "#5a9a3e", trunk: "#8a7a5a", bush: "#2e6a30", bushLight: "#4e8e40",
};

const LOTS_A: StageConfig["lots"] = ["blue", "orange", "haunted", "yellow", "blue", "orange", "haunted", "yellow", "blue", "orange", "haunted", "yellow"];
const LOTS_B: StageConfig["lots"] = ["orange", "yellow", "blue", "haunted", "orange", "blue", "yellow", "haunted", "orange", "yellow", "blue", "haunted"];
const LOTS_C: StageConfig["lots"] = ["yellow", "blue", "orange", "haunted", "blue", "yellow", "haunted", "orange", "yellow", "blue", "haunted", "orange"];
const LOTS_D: StageConfig["lots"] = ["blue", "haunted", "orange", "yellow", "haunted", "blue", "orange", "yellow", "haunted", "blue", "yellow", "orange"];

/** L1: MONTMARTRE MORNING. Calmest intro: ~72% pace, 9 obstacles, 1 chaser, 1 dog, 1 car, 1 dog mess, generous throw hit-box. */
export const parisL1: StageConfig = {
  id: 61, lvl: 1, key: "paris_l1", paris: true, name: "MONTMARTRE MORNING", short: "MONTMARTRE", era: "BRIGHT MORNING", teaser: "NEXT: L2 CHAMPS-ELYSEES RUSH",
  lots: LOTS_A, firstLot: 160, startNumber: 75, ...pace(0.90), startPapers: 10, lives: 3,
  dogLots: [5], dogSpeed: 74, dogAggro: 140, mowerSpeed: 22, mowerLots: [],
  grates: [620, 1560], bundles: [600, 1120, 1700, 2150], onionY: [], curbBundles: [{ x: 30, y: 1450 }],
  bricks: [], barriers: [], turds: [{ x: 24, y: 1920 }],
  oldMen: [man(1250, 2)],
  cars: [car(1500, "sedan", true)], carSpeedOncoming: 70, carSpeedSame: 24,
  hazards: [hz("tinfoil", 22, 600), hz("bin", 8, 480), hz("pubmate", 10, 720), hz("cop", 16, 980), hz("cone", 46, 1130), hz("drum", 4, 1380), hz("trolley", -4, 1560), hz("bin", 8, 1830), hz("cop", 40, 2040), hz("pubmate", 18, 2280)],
  mailShift: [], canDY: 74, canX: [],
  hassle: 1, duoY: [1050], fireDeco: [{ x: 138, y: 700, heat: 0 }, { x: 138, y: 1900, heat: 0 }],
  bgm: "paris_accordion", stinger: false, lamps: false, assist: 1.2,
  eiffelY: [1500], arc: false, finish: "ARRIVEE · MONTMARTRE", stone: ["#f7edd0", "#e2d2a8"], night: 0, neon: false,
  sky: ["rgba(255,236,170,0.20)", "rgba(190,225,255,0.07)", "rgba(255,255,255,0)"],
  intro: ["CALM MORNING: OFFICER GOOD MOANING,", "SNOOTY WAITERS + ONION PEDDLERS"],
  palette: pal({ lawn: "#cfc29f", lawnDark: "#b8aa86", lawnLight: "#dfd3b2", road: "#6a6258", roadSpeck: "#877d70", sidewalk: "#d6cdb8", walk: "#e0d7c0", flowerA: "#ff6a7a" }, PAL_DAY),
};

/** L2: CHAMPS-ELYSEES RUSH. ~80% pace, 12 obstacles, 2 chasers, 1 dog, 2 cars, 1 dog mess. String-onion stalls, Rainbow Crew rollerbladers, mime. */
export const parisL2: StageConfig = {
  id: 62, lvl: 2, key: "paris_l2", paris: true, name: "CHAMPS-ELYSEES RUSH", short: "CHAMPS-ELYSEES", era: "CRISP AFTERNOON", teaser: "NEXT: L3 CAFE & RABBLE RIOT",
  lots: LOTS_B, firstLot: 160, startNumber: 96, ...pace(0.92), startPapers: 10, lives: 3,
  dogLots: [3], dogSpeed: 76, dogAggro: 145, mowerSpeed: 22, mowerLots: [],
  grates: [560, 1380, 2040], bundles: [560, 1010, 1800, 2200], onionY: [], curbBundles: [{ x: 31, y: 1260 }],
  bricks: [], barriers: [], turds: [{ x: 22, y: 2000 }],
  oldMen: [man(720, 2), man(1640, 2, { grump: true })],
  cars: [car(900, "sedan", true), car(1800, "beetle", false)], carSpeedOncoming: 72, carSpeedSame: 24,
  hazards: [hz("tinfoil", 20, 1840), hz("antifaSign", 18, 1030), hz("bin", 8, 430), hz("skater", 60, 620), hz("tracksuit", 70, 820), hz("cone", 74, 860), hz("tracksuit", 50, 900), hz("goth", 20, 1130), hz("drum", 4, 1330), hz("pubmate", 10, 1500), hz("tracksuit", 92, 1700), hz("cop", 16, 1950), hz("cone", 46, 2100), hz("skater", 58, 2300)],
  mailShift: [], canDY: 74, canX: [],
  hassle: 2, duoY: [1350], fireDeco: [{ x: 138, y: 520, heat: 1 }, { x: 138, y: 1150, heat: 1 }, { x: 138, y: 1760, heat: 1 }, { x: 138, y: 2250, heat: 0 }],
  bgm: "paris_house_funk", stinger: false, lamps: false, assist: 1.1,
  eiffelY: [900, 1900], arc: false, finish: "ARRIVEE · CHAMPS-ELYSEES", stone: ["#f0ebdc", "#d6cfbb"], night: 0, neon: false,
  sky: ["rgba(120,190,255,0.24)", "rgba(190,225,255,0.08)", "rgba(255,255,255,0.02)"],
  intro: ["BUSIER BOULEVARD: MORE PAPERS + MORE PERPS,", "RAINBOW CREW ROLLERBLADERS + A MIME!"],
  palette: pal({ lawn: "#b3b4a8", lawnDark: "#9c9d92", lawnLight: "#c6c7ba", road: "#4d4e52", roadSpeck: "#6a6c72", sidewalk: "#c4c2b8", walk: "#d0cec2", laneLine: "#ffffff", tree: "#2a7a34", treeLight: "#56b04a", flowerA: "#2a6aff" }, PAL_DAY),
};

/** L3: CAFE & RABBLE RIOT. Golden-hour sunset, ~88% pace, 15 obstacles, 3 chasers, 1 dog, 2 cars, 2 dog mess. Madame Le Biro, Monsieur Mackerel, Life of Brian rabble. */
export const parisL3: StageConfig = {
  id: 63, lvl: 3, key: "paris_l3", paris: true, name: "CAFE & RABBLE RIOT", short: "CAFE RIOT", era: "GOLDEN HOUR", teaser: "NEXT: L4 LEFT BANK MIDNIGHT BLITZ",
  lots: LOTS_C, firstLot: 160, startNumber: 118, ...pace(0.95), startPapers: 10, lives: 3,
  dogLots: [2], dogSpeed: 78, dogAggro: 148, mowerSpeed: 22, mowerLots: [],
  grates: [500, 1250, 1930], bundles: [620, 1090, 1660, 2250], onionY: [1660, 2250], curbBundles: [{ x: 30, y: 1500 }],
  bricks: [], barriers: [], turds: [{ x: 28, y: 1120 }, { x: 26, y: 2090 }],
  oldMen: [man(250, 0), man(1400, 3), man(2120, 1)],
  cars: [car(700, "roadster", true), car(1500, "beetle", false)], carSpeedOncoming: 74, carSpeedSame: 25,
  hazards: [hz("wheelie", 44, 1100), hz("wheelie", 96, 1680), hz("wheelie", 70, 2100), hz("tinfoil", 22, 1080), hz("antifaMega", 12, 1660), hz("bin", 8, 360), hz("pubmate", 10, 540), hz("antifaWall", 15, 740), hz("cone", 46, 880), hz("cone", 74, 930), hz("drum", 4, 960), hz("goth", 20, 1240), hz("skater", 60, 1300), hz("tracksuit", 70, 1420), hz("cop", 16, 1560), hz("antifaWall", 15, 1780), hz("bin", 8, 1900), hz("pubmate", 10, 2000), hz("trolley", -4, 2200), hz("cone", 50, 2330)],
  mailShift: [], canDY: 74, canX: [],
  hassle: 3, fireDeco: [{ x: 138, y: 800, heat: 2 }, { x: 138, y: 1500, heat: 1 }, { x: 138, y: 2050, heat: 2 }],
  bgm: "paris_anthem_rock", stinger: false, lamps: false, assist: 1.0,
  eiffelY: [1150], arc: false, finish: "ARRIVEE · CAFE RIOT", stone: ["#f4d29a", "#d9a866"], night: 0, neon: false,
  sky: ["rgba(255,150,40,0.36)", "rgba(255,170,70,0.20)", "rgba(255,120,60,0.16)"],
  intro: ["GOLDEN HOUR: MADAME LE BIRO, MR MACKEREL", "+ THE LIFE OF BRIAN RABBLE!"],
  palette: pal({ lawn: "#c9a56a", lawnDark: "#b08c52", lawnLight: "#dbb87c", road: "#5e4a3a", roadSpeck: "#82664c", sidewalk: "#d6b27c", walk: "#e2c08a", curb: "#ead2a2", laneLine: "#ffe2a0", flowerA: "#ff7a2a", tree: "#4a7a2a", treeLight: "#8aa83a" }, PAL_DAY),
};

/** L4: LEFT BANK MIDNIGHT BLITZ. Wet-neon night, ~94% pace, 18 obstacles, 3 chasers, 2 dogs, 3 cars, 2 dog mess. */
export const parisL4: StageConfig = {
  id: 64, lvl: 4, key: "paris_l4", paris: true, name: "LEFT BANK MIDNIGHT BLITZ", short: "LEFT BANK", era: "WET NEON NIGHT", teaser: "NEXT: L5 ARC DE TRIOMPHE FINALE",
  lots: LOTS_D, firstLot: 160, startNumber: 207, ...pace(0.97), startPapers: 10, lives: 3,
  dogLots: [3, 8], dogSpeed: 80, dogAggro: 150, mowerSpeed: 22, mowerLots: [],
  grates: [540, 1330, 2080], bundles: [520, 1180, 1700, 2230], onionY: [1700], curbBundles: [{ x: 30, y: 950 }],
  bricks: [], barriers: [], turds: [{ x: 28, y: 930 }, { x: 26, y: 2100 }],
  oldMen: [man(330, 0), man(1370, 1, { grump: true }), man(2050, 3)],
  cars: [car(560, "roadster", true), car(1120, "beetle", false), car(1930, "sedan", true)], carSpeedOncoming: 78, carSpeedSame: 26,
  hazards: [hz("wheelie", 44, 540), hz("wheelie", 100, 1350), hz("wheelie", 60, 1700), hz("wheelie", 90, 2230), hz("tinfoil", 22, 1360), hz("antifaMega", 12, 930), hz("antifaSign", 20, 2090), hz("bin", 8, 440), hz("pubmate", 10, 600), hz("skater", 60, 660), hz("cone", 46, 720), hz("cone", 74, 770), hz("goth", 20, 850), hz("trolley", -4, 1010), hz("tracksuit", 70, 1110), hz("tracksuit", 50, 1170), hz("drum", 4, 1260), hz("cop", 54, 1505), hz("plasterer", 70, 1520), hz("antifaWall", 15, 1610), hz("bin", 8, 1810), hz("pubmate", 10, 1900), hz("cop", 40, 2020), hz("skater", 58, 2150), hz("cone", 50, 2300)],
  mailShift: [], canDY: 74, canX: [],
  hassle: 4, petrolY: [640, 1560], fireDeco: [{ x: 138, y: 480, heat: 2 }, { x: 138, y: 1050, heat: 2 }, { x: 138, y: 1600, heat: 2 }, { x: 138, y: 2150, heat: 2 }],
  bgm: "paris_garage_punk", stinger: false, lamps: true, assist: 1.0,
  eiffelY: [700, 1700], arc: false, finish: "ARRIVEE · RIVE GAUCHE", stone: ["#8d88b0", "#6c678f"], night: 0.42, neon: true,
  sky: ["rgba(30,34,140,0.50)", "rgba(60,36,150,0.34)", "rgba(20,14,80,0.30)"],
  intro: ["WET NEON NIGHT: 3 CHASERS, 2 DOGS,", "3 CARS + A WHOLE LOT OF CHAOS!"],
  palette: pal({ lawn: "#4a4868", lawnDark: "#3a3858", lawnLight: "#5c5a80", dirt: "#3a2e48", road: "#1e1c30", roadSpeck: "#35325a", sidewalk: "#6a6690", seam: "#48446a", walk: "#7a76a0", curb: "#8e8ab4", curbFace: "#3a3652", laneLine: "#ff9ae8", driveway: "#56527a", tree: "#1c4a3c", treeLight: "#2e7a62", bush: "#1a4438", bushLight: "#2e7a5e", flowerA: "#ff4ad8", flowerB: "#5ff0ff" }, PAL_DAY),
};

/** L5: ARC DE TRIOMPHE FINALE. Full pace, 20 obstacles, 4 chasers, 2 dogs, 3 cars, 3 dog mess, whole French cast, Eiffel + Arc, then the Chase-Cam Bonus Round. */
export const parisL5: StageConfig = {
  id: 65, lvl: 5, key: "paris_l5", paris: true, name: "ARC DE TRIOMPHE FINALE", short: "ARC FINALE", era: "FRENCH RIOT SEASON", teaser: "BONUS ROUND: CHASE CAM!",
  lots: LOTS_A, firstLot: 160, startNumber: 75, baseSpeed: 55.8, minSpeed: 44.6, maxSpeed: 99.0, startPapers: 10, lives: 3,
  dogLots: [4, 9], dogSpeed: 80, dogAggro: 150, mowerSpeed: 22, mowerLots: [],
  grates: [560, 1560], bundles: [600, 1250, 1700, 2100], onionY: [1250, 1700, 2100], curbBundles: [{ x: 30, y: 1450 }],
  bricks: [], barriers: [],
  turds: [{ x: 20, y: 900 }, { x: 8, y: 1610 }, { x: 24, y: 2250 }],
  oldMen: [man(300, 0), man(830, 1), man(1530, 2), man(2060, 3, { crazy: true })],
  cars: [car(870, "sedan", true), car(1560, "beetle", false), car(2200, "roadster", true)], carSpeedOncoming: 75, carSpeedSame: 25,
  hazards: [
    hz("wheelie", 40, 560), hz("wheelie", 100, 560), hz("wheelie", 60, 1260), hz("wheelie", 44, 1550), hz("wheelie", 104, 1550), hz("wheelie", 70, 2060), hz("wheelie", 40, 2240), hz("wheelie", 96, 2240), hz("antifaWall", 15, 900), hz("antifaSign", 20, 520), hz("tinfoil", 24, 700), hz("tinfoil", 22, 2210), hz("antifaMega", 12, 1480), hz("antifaSign", 18, 1855),
    
    hz("bin", 8, 430), hz("cop", 54, 2165), hz("drum", 4, 760), hz("skater", 60, 1000),
    hz("cone", 46, 960), hz("cone", 74, 1010), hz("cone", 50, 1060),
    hz("antifaWall", 15, 1180), hz("trolley", -4, 1330), hz("goth", 20, 1410),
    hz("tracksuit", 70, 1650), hz("tracksuit", 50, 1730), hz("tracksuit", 92, 1810),
    hz("cone", 60, 1690), hz("cone", 84, 1770),
    hz("pubmate", 10, 1910), hz("drum", 4, 1990), hz("plasterer", 70, 2150), hz("antifaWall", 15, 2310), hz("cop", 40, 2420),
  ],
  mailShift: [], canDY: 74, canX: [],
  hassle: 5, duoY: [380], petrolY: [1180], bbqY: [620, 1460, 2280], fireDeco: [{ x: 138, y: 300, heat: 2 }, { x: 138, y: 650, heat: 2 }, { x: 138, y: 1000, heat: 2 }, { x: 138, y: 1350, heat: 2 }, { x: 138, y: 1700, heat: 2 }, { x: 138, y: 2050, heat: 2 }, { x: 138, y: 2400, heat: 2 }],
  bgm: "paris_twilight_synth", stinger: false, lamps: true, assist: 1.0,
  eiffelY: [760, 1560, 2830], arc: true, finish: "", stone: ["#efe2c0", "#d6c59c"], night: 0.10, neon: false,
  sky: ["rgba(255,120,170,0.26)", "rgba(150,90,200,0.14)", "rgba(40,30,90,0.14)"],
  intro: ["FRENCH RIOT SEASON: BURNING BINS, THE RABBLE,", "MACKEREL VS LE BIRO + TIN FOIL BOY!"],
  palette: PAL_DAY,
};

/* FLOW RETUNE (Gavin 14 Dec 2026 14:05: "Paris doesn't flow like Mk 1 / too many Macrons / people ratio").
   Paris L6-L10 now ride the Mk 1 way: it STARTS at Mk 1 Level 5 pace (55.8 cruise) a notch lighter on obstacles and ramps gently (+2% pace per level,
   +2-3 obstacles per level, never past Mk 1 L5's 41); obstacles come as short beats (pairs / triples in different lanes, then open road) instead of an even
   stream; objects (cones, bins, drums, roadworks, wheelie bins) are roughly half the street so people do not dominate; no character kind dominates
   (per-kind cap); Monsieur Mackerel appears once a level (L6/L7/L10 his one spot is also the Le Biro duo); old men are spaced >= 190 apart.
   Everything is deterministic. Difficulty tiers (CHILL / EASY / NORMAL / HARD / CHAOS) still scale on top of this. */
interface Tune { pace: number; hz: number; men: number; cars: number; dogs: number[]; cap: number; }
const TUNE: Record<number, Tune> = {
  1: { pace: 1.00, hz: 23, men: 4, cars: 2, dogs: [5], cap: 2 },
  2: { pace: 1.02, hz: 24, men: 4, cars: 2, dogs: [3], cap: 2 },
  3: { pace: 1.04, hz: 26, men: 5, cars: 2, dogs: [2], cap: 2 },
  4: { pace: 1.06, hz: 28, men: 5, cars: 3, dogs: [3, 8], cap: 3 },
  5: { pace: 1.08, hz: 30, men: 6, cars: 3, dogs: [4, 9], cap: 3 },
};
type HK = HzSpawn["kind"];
const OBJ_KINDS: Set<HK> = new Set<HK>(["cone", "bin", "drum", "works", "wheelie", "hydrant"]);
/** filler recipe: object, object, person, object, person ... so objects stay about half the street */
const FILL_OBJ: HK[] = ["cone", "bin", "drum", "works", "cone", "bin", "works", "drum"];
const FILL_PPL: HK[] = ["skater", "goth", "tracksuit", "pubmate", "cop", "trolley", "skater", "tracksuit"];
const LANES = [10, 22, 46, 60, 74, 88, 100];
function dist(a: number, b: number): number { return Math.abs(a - b); }
/** pick a beat spot: next to an existing obstacle (pair / triple), different lane, open road on both sides of the beat */
function beatSpot(pts: Array<[number, number]>, lo: number, hi: number, k: number): [number, number] | null {
  let best: [number, number] | null = null, bs = 1e9;
  const anchors = pts.filter((p: [number, number]) => p[1] > lo && p[1] < hi);
  for (let ai = 0; ai < anchors.length; ai++) {
    const a = anchors[(ai + k) % anchors.length];
    for (const dy of [44, -44, 56, -56, 68, -68]) {
      const y = a[1] + dy; if (y < lo || y > hi) continue;
      for (let li = 0; li < LANES.length; li++) {
        const x = LANES[(li + k * 3) % LANES.length];
        if (dist(x, a[0]) < 30) continue;
        let ok = true, near = 0;
        for (const b of pts) { const dyy = dist(b[1], y); if (dyy < 30 && dist(b[0], x) < 36) { ok = false; break; } if (dyy < 24) { ok = false; break; } if (dyy < 100) near++; }
        if (!ok) continue;
        const score = (near === 1 ? 0 : near === 2 ? 4 : near === 0 ? 7 : 12) + li * 0.01;
        if (score < bs) { bs = score; best = [x, y]; }
      }
    }
  }
  return best;
}
function retune(st: StageConfig): StageConfig {
  const L = st.lvl || 1, T = TUNE[L];
  let hzs: HzSpawn[] = st.hazards.slice();
  if (hzs.length > T.hz) hzs = thinHz(hzs, T.hz / hzs.length);
  // per-kind cap on PEOPLE so no single character dominates (set pieces antifaWall / tinfoil keep their one or two)
  const byKind: Record<string, HzSpawn[]> = {};
  for (const h of hzs) (byKind[h.kind] = byKind[h.kind] || []).push(h);
  const drop = new Set<HzSpawn>();
  for (const k of Object.keys(byKind)) {
    const list = byKind[k].slice().sort((a: HzSpawn, b: HzSpawn) => a.y - b.y);
    const cap = OBJ_KINDS.has(k as HK) ? (k === "wheelie" ? 3 : 4) : T.cap;
    if (list.length > cap) for (let i = 0; i < list.length; i++) { if (Math.floor((i + 1) * cap / list.length) === Math.floor(i * cap / list.length)) drop.add(list[i]); }
  }
  hzs = hzs.filter((h: HzSpawn) => !drop.has(h));
  // old men: spaced >= 190 apart, Mackerel (kind 0) exactly once at the level's Mackerel spot, no kind more than twice
  const duo = (st.duoY && st.duoY[0]) || 0;
  const mackY = duo || [1050, 1350, 1100, 1250, 1400][L - 1];
  const kinds = [3, 2, 1, 2, 3, 1];
  const men: OldManSpawn[] = [man(mackY, 0)];
  const want: number[] = [];
  for (let i = 0; i < T.men - 1; i++) want.push(Math.round(330 + i * (1950 / Math.max(1, T.men - 2))));
  want.forEach((sy: number, i: number) => {
    let by = -1, bd = 1e9;
    for (let y = 300; y <= 2300; y += 10) {
      if (men.some((m: OldManSpawn) => dist(m.y, y) < 190) || hzs.some((h: HzSpawn) => dist(h.y, y) < 36)) continue;
      if (dist(y, sy) < bd) { bd = dist(y, sy); by = y; }
    }
    if (by < 0) return;
    men.push(man(by, kinds[(i + L) % kinds.length], i === want.length - 1 && L === 5 ? { crazy: true } : i === 1 && L >= 2 ? { grump: true } : {}));
  });
  men.sort((a: OldManSpawn, b: OldManSpawn) => a.y - b.y);
  // fill with beats up to the level's obstacle count
  const pts = (): Array<[number, number]> => [...hzs.map((h: HzSpawn): [number, number] => [h.x, h.y]), ...men.map((m: OldManSpawn): [number, number] => [14, m.y]), ...st.cars.map((c: CarSpawn): [number, number] => [c.oncoming ? 60 : 104, c.y])];
  let k = L * 2, nObj = hzs.filter((h: HzSpawn) => OBJ_KINDS.has(h.kind)).length, guard = 0;
  while (hzs.length < T.hz && guard++ < 60) {
    const wantObj = nObj * 2 < hzs.length + 1;
    let kind: HK;
    if (wantObj) kind = FILL_OBJ[k % FILL_OBJ.length]; else {
      kind = FILL_PPL[k % FILL_PPL.length];
      for (let q = 0; q < FILL_PPL.length && hzs.filter((h: HzSpawn) => h.kind === kind).length >= T.cap; q++) kind = FILL_PPL[(k + q + 1) % FILL_PPL.length];
    }
    const spot = beatSpot(pts(), 300, 2380, k);
    k++;
    if (!spot) break;
    let x = spot[0]; if (OBJ_KINDS.has(kind) && kind !== "cone" && kind !== "works") x = x < 30 ? 8 : x; // bins / drums keep to the kerbs
    if (kind === "bin" || kind === "drum") x = x > 55 ? 4 : x;
    hzs.push(hz(kind, x, spot[1]));
    if (OBJ_KINDS.has(kind)) nObj++;
  }
  hzs = thinNearVan(L, applyExtraKeep(L, hzs)); /* after the filler, so the per-type caps in extras.ts are final */
  hzs.sort((a: HzSpawn, b: HzSpawn) => a.y - b.y);
  let cars = st.cars.slice();
  const ck: Array<CarSpawn["kind"]> = ["sedan", "beetle", "roadster"];
  while (cars.length < T.cars) { const y = spread([...cars.map((c: CarSpawn) => c.y), ...men.map((m: OldManSpawn) => m.y)], 400, 2300, 100); if (y === null) break; cars.push(car(y, ck[cars.length % 3], cars.length % 2 === 0)); }
  if (cars.length > T.cars) cars = cars.slice(0, T.cars);
  return { ...st, ...pace(T.pace), dogSpeed: Math.round(80 * T.pace), hazards: hzs, oldMen: men, cars, dogLots: T.dogs };
}
function spread(taken: number[], lo: number, hi: number, minGap: number): number | null {
  let best = -1, bd = -1;
  for (let y = lo; y <= hi; y += 10) { let d = 1e9; for (const t of taken) d = Math.min(d, Math.abs(t - y)); if (d > bd) { bd = d; best = y; } }
  return bd >= minGap ? best : null;
}
export const PARIS_LEVELS: StageConfig[] = [parisL1, parisL2, parisL3, parisL4, parisL5].map(retune);
