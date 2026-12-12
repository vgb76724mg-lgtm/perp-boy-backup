import type { StageConfig } from "../game/types";

/** Level 4. Speed 9 cruise and 20% brake are already baked into baseSpeed / minSpeed. */
export const stage4: StageConfig = {
    id: 4, name: "PUB RUN", era: "EARLY TWILIGHT", teaser: "READY FOR LEVEL 5?",
    lots: ["blue", "orange", "yellow", "haunted", "orange", "blue", "yellow", "haunted", "orange", "yellow", "blue", "haunted"],
    firstLot: 160, startNumber: 301, baseSpeed: 63.9, minSpeed: 51.1, maxSpeed: 111.6, startPapers: 10, lives: 3,
    dogLots: [], dogSpeed: 88, dogAggro: 160, mowerSpeed: 25, mowerLots: [], grates: [1600, 2240],
    bundles: [640, 1240, 1900, 2330], curbBundles: [{ x: 31, y: 1010 }], bricks: [], turds: [], barriers: [],
    oldMen: [{ y: 1960, kind: 1 }],
    cars: [{ y: 560, kind: "roadster", oncoming: true }, { y: 1300, kind: "beetle", oncoming: false }, { y: 2080, kind: "sedan", oncoming: true }],
    carSpeedOncoming: 88, carSpeedSame: 30,
    hazards: [
      { kind: "pubmate", x: 14, y: 420 },
      { kind: "tracksuit", x: 34, y: 790 },
      { kind: "granny", x: 12, y: 1120 },
      { kind: "goth", x: 20, y: 1420 },
      { kind: "tinfoil", x: 12, y: 1760 },
      { kind: "pubmate", x: 18, y: 2160 },
      { kind: "antifaMega", x: 4, y: 1290 },
      { kind: "antifaSign", x: 14, y: 1560 },
      { kind: "karen", x: 11, y: 510 },
      { kind: "karen", x: 9, y: 950 },
      { kind: "karen", x: 10, y: 1680 },
      { kind: "karen", x: 12, y: 2050 },
    ],
    mailShift: [{ lot: 3, dx: 0, dy: 16 }, { lot: 8, dx: 6, dy: -10 }], canDY: 70, canX: [-28, -16],
    bgm: "pogues", stinger: false, lamps: true,
    sky: ["rgba(255,120,60,0.32)", "rgba(190,80,170,0.18)", "rgba(70,40,140,0.16)"],
    intro: ["NEW: PUBS + CHIPPIES, PUB MATE, GRANNY,", "GOTH, TINFOIL GUY + 2 ANTIFA PROTESTERS!"],
    palette: {
      lawn: "#2a5a2a", lawnDark: "#1e4620", lawnLight: "#3e7a38", dirt: "#5a3424", flowerA: "#ff8a4a", flowerB: "#ffd870",
      sidewalk: "#8e8494", seam: "#5e5468", curb: "#b0a4b4", curbFace: "#4a4054", road: "#23202a", roadSpeck: "#332e3c", laneLine: "#ffe0a0",
      walk: "#988ea0", driveway: "#766c80", tree: "#1a4a26", treeLight: "#3a7a40", trunk: "#4a2c22", bush: "#1a4a24", bushLight: "#3a7a3e",
    },
  };
