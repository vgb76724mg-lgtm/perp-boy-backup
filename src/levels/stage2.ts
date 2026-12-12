import type { StageConfig } from "../game/types";

/** Level 2. Speed 9 cruise and 20% brake are already baked into baseSpeed / minSpeed. */
export const stage2: StageConfig = {
    id: 2, name: "MARKET MORNING", era: "LATE MORNING", teaser: "READY FOR LEVEL 3?",
    lots: ["yellow", "blue", "orange", "haunted", "yellow", "orange", "blue", "haunted", "yellow", "blue", "orange", "haunted"],
    firstLot: 160, startNumber: 64, baseSpeed: 61.2, minSpeed: 49.0, maxSpeed: 108.9, startPapers: 10, lives: 3,
    dogLots: [8], dogSpeed: 84, dogAggro: 155, mowerSpeed: 24, mowerLots: [2], mowerNudge: [0],
    grates: [1150, 1850], bundles: [690, 1330, 1990, 2310], curbBundles: [{ x: 31, y: 1520 }], bricks: [], turds: [], barriers: [],
    oldMen: [{ y: 2120, kind: 3, grump: true }],
    cars: [{ y: 640, kind: "sedan", oncoming: true }, { y: 1400, kind: "beetle", oncoming: false }, { y: 2280, kind: "roadster", oncoming: true }],
    carSpeedOncoming: 82, carSpeedSame: 27,
    hazards: [
      { kind: "plasterer", x: 14, y: 450 },
      { kind: "dogwalker", x: 12, y: 830 },
      { kind: "youtuber", x: 16, y: 1240 },
      { kind: "warden", x: 14, y: 1640 },
      { kind: "plasterer", x: 20, y: 2380 },
      { kind: "karen", x: 10, y: 620 },
      { kind: "karen", x: 12, y: 1450 },
    ],
    mailShift: [{ lot: 5, dx: 0, dy: -18 }], canDY: 70, canX: [-28, -16],
    bgm: "bluegrass", stinger: false, lamps: false,
    sky: ["rgba(150,220,255,0.22)", "rgba(200,235,255,0.07)", "rgba(255,250,230,0.04)"],
    intro: ["NEW: HI-VIS PLASTERER, POSH DOG WALKER,", "TRAFFIC WARDEN + YOUTUBER! (+10% PACE)"],
    palette: {
      lawn: "#1c9a2a", lawnDark: "#127a1c", lawnLight: "#34b640", dirt: "#704020", flowerA: "#ffb02a", flowerB: "#ffffff",
      sidewalk: "#a4a6a2", seam: "#74766f", curb: "#cfd0cc", curbFace: "#5e605c", road: "#2a2c2a", roadSpeck: "#3a3c38", laneLine: "#f4f4f0",
      walk: "#b2b4ae", driveway: "#92948e", tree: "#12661c", treeLight: "#32a83c", trunk: "#6a3c1a", bush: "#106218", bushLight: "#32963a",
    },
  };
