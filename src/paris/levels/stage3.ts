import type { StageConfig } from "../game/types";

/** Level 3. Speed 9 cruise and 20% brake are already baked into baseSpeed / minSpeed. */
export const stage3: StageConfig = {
    id: 3, name: "BRICK LANE", era: "SUNSET", teaser: "READY FOR LEVEL 4?",
    lots: ["orange", "blue", "haunted", "yellow", "orange", "haunted", "blue", "yellow", "haunted", "orange", "blue", "yellow"],
    firstLot: 160, startNumber: 112, baseSpeed: 55.8, minSpeed: 44.6, maxSpeed: 99.0, startPapers: 10, lives: 3,
    dogLots: [1, 5], dogSpeed: 88, dogAggro: 165, mowerSpeed: 25, mowerLots: [1, 4, 10], mowerNudge: [0, 0, 60],
    grates: [1330, 1760, 1960], bundles: [700, 1440, 1880, 2240], curbBundles: [{ x: 30, y: 1180 }],
    bricks: [{ x: 12, y: 860 }, { x: 18, y: 2100 }],
    oldMen: [{ y: 620, kind: 0, grump: true }, { y: 1650, kind: 2, crazy: true }],
    turds: [{ x: 27, y: 770 }, { x: 28, y: 1385 }], barriers: [{ x: 14, y: 2320 }],
    // squeeze fix: the oncoming sedan (was y2057, met the rider at y~1790 right on top of the Crazy Old Fella + grate 1760) now meets the rider at ~y2200, well clear of him; stray y2640 roadster removed
    cars: [{ y: 420, kind: "roadster", oncoming: true }, { y: 1100, kind: "beetle", oncoming: false }, { y: 2470, kind: "sedan", oncoming: true }],
    carSpeedOncoming: 86, carSpeedSame: 28,
    hazards: [
      { kind: "karen", x: 11, y: 470 },
      { kind: "karen", x: 12, y: 1050 },
      { kind: "karen", x: 10, y: 1560 },
    ],
    mailShift: [], canDY: 74, canX: [-28, -16],
    bgm: "musketeer", stinger: true, lamps: false,
    sky: ["rgba(255,104,40,0.28)", "rgba(255,150,60,0.11)", "rgba(255,176,84,0.07)"],
    intro: ["BRICKS, DOG POOP, ROADWORKS,", "DOGS, MOWERS + 2 OLD GUYS!"],
    palette: {
      lawn: "#2a8a1c", lawnDark: "#1e6a14", lawnLight: "#4aa62c", dirt: "#7a4420", flowerA: "#ff7a5a", flowerB: "#ffe8c0",
      sidewalk: "#aaa196", seam: "#7a7068", curb: "#cfc6b8", curbFace: "#6a5e56", road: "#2a2624", roadSpeck: "#3a3430", laneLine: "#f0e2c0",
      walk: "#b2a99e", driveway: "#968d83", tree: "#1a5a18", treeLight: "#4a9a30", trunk: "#6a3c1a", bush: "#1a5a14", bushLight: "#4a8e2a",
    },
  };
