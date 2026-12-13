import type { StageConfig } from "../game/types";

/** Level 1. Speed 9 cruise and 20% brake are already baked into baseSpeed / minSpeed. */
export const stage1: StageConfig = {
    id: 1, name: "EASY STREET", era: "MORNING", teaser: "READY FOR LEVEL 2?",
    lots: ["orange", "blue", "haunted", "yellow", "orange", "haunted", "blue", "yellow", "haunted", "orange", "blue", "yellow"],
    firstLot: 160, startNumber: 112, baseSpeed: 55.8, minSpeed: 44.6, maxSpeed: 99.0, startPapers: 10, lives: 3,
    dogLots: [2, 8], dogSpeed: 78, dogAggro: 150, mowerSpeed: 22, mowerLots: [1, 4, 10], mowerNudge: [0, 0, 60],
    grates: [520, 1290, 1930], bundles: [700, 1480, 1880, 2240], curbBundles: [{ x: 30, y: 1180 }], bricks: [], turds: [], barriers: [],
    oldMen: [{ y: 1300, kind: 0 }, { y: 1650, kind: 1 }, { y: 2100, kind: 2 }, { y: 2400, kind: 3 }],
    cars: [{ y: 820, kind: "roadster", oncoming: true }, { y: 1300, kind: "beetle", oncoming: false }, { y: 1720, kind: "sedan", oncoming: true }, { y: 2380, kind: "roadster", oncoming: true }],
    carSpeedOncoming: 75, carSpeedSame: 25,
    hazards: [
      { kind: "karen", x: 12, y: 1010 },
    ],
    mailShift: [], canDY: 74, canX: [-28, -16],
    bgm: "synth", stinger: false, lamps: false,
    sky: ["rgba(110,180,255,0.20)", "rgba(160,210,255,0.06)", "rgba(255,255,255,0)"],
    intro: ["WARM-UP: DOGS, MOWERS, CARS, GRATES", "+ 4 OLD GUYS FROM HALFWAY!"],
    palette: {
      lawn: "#128a1e", lawnDark: "#0b6a14", lawnLight: "#22a62e", dirt: "#6a3a1e", flowerA: "#ff5ad2", flowerB: "#ffffff",
      sidewalk: "#9a9d9a", seam: "#6e716e", curb: "#c4c6c4", curbFace: "#5c5e5c", road: "#262926", roadSpeck: "#343834", laneLine: "#e8e8e8",
      walk: "#a8aba8", driveway: "#8a8d8a", tree: "#0e5e18", treeLight: "#2a9a34", trunk: "#6a3c1a", bush: "#0c5a16", bushLight: "#2a8e30",
    },
  };
