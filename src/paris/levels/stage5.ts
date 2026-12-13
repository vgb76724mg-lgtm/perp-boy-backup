import type { StageConfig } from "../game/types";

/** Level 5. Speed 9 cruise and 20% brake are already baked into baseSpeed / minSpeed. */
export const stage5: StageConfig = {
    id: 5, name: "CHAOS STREET", era: "DUSK FINALE", teaser: "LEVEL 6+ COMING SOON",
    lots: ["blue", "yellow", "orange", "haunted", "blue", "orange", "haunted", "yellow", "blue", "haunted", "orange", "yellow"],
    firstLot: 160, startNumber: 221, baseSpeed: 55.8, minSpeed: 44.6, maxSpeed: 99.0, startPapers: 10, lives: 3,
    dogLots: [], dogSpeed: 88, dogAggro: 165, mowerSpeed: 25, mowerLots: [],
    grates: [1450, 2210], bundles: [620, 1330, 1965, 2340], curbBundles: [{ x: 32, y: 1150 }], bricks: [],
    // Six old fellas, in street order. Level 5 plays droid_01..06 once each as you meet them.
    // Gaps keep them off the Karens (560/1400/1620/1840/2005), Tinfoil Boy (980 and 2110), the umbrella wall (1110) and the gate.
    oldMen: [
      { y: 250, kind: 0 },
      { y: 460, kind: 3 },
      { y: 680, kind: 1, grump: true },
      { y: 1170, kind: 0 },
      { y: 1480, kind: 1 },
      { y: 1730, kind: 2, crazy: true },
    ], turds: [], barriers: [],
    // stray y2720 beetle (past the finish line) removed
    cars: [{ y: 520, kind: "sedan", oncoming: true }, { y: 1180, kind: "roadster", oncoming: false }],
    carSpeedOncoming: 86, carSpeedSame: 28,
    hazards: [
      { kind: "bin", x: 10, y: 330 },
      { kind: "karen", x: 8, y: 560 },
      { kind: "guard", x: -34, y: 790 },
      { kind: "dopeyPink", x: 6, y: 900 },
      { kind: "dopeyGreen", x: 2, y: 912 },
      { kind: "cones", x: 48, y: 1540 },
      { kind: "scooter", x: 58, y: 1700 },
      { kind: "hydrant", x: 31, y: 1900 },
      { kind: "skater", x: 50, y: 2040 },
      { kind: "cop", x: 16, y: 2150 },
      { kind: "trolley", x: -4, y: 2282 },
      { kind: "antifaWall", x: 15, y: 1110 },
      { kind: "karen", x: 10, y: 1400 },
      { kind: "karen", x: 12, y: 1620 },
      { kind: "karen", x: 10, y: 1840 },
      { kind: "karen", x: 8, y: 2005 },
    ],
    mailShift: [{ lot: 2, dx: 0, dy: -22 }, { lot: 7, dx: 0, dy: 20 }, { lot: 10, dx: 7, dy: 5 }], canDY: 66, canX: [-30, -18],
    bgm: "musketeer", stinger: true, lamps: true,
    sky: ["rgba(150,70,210,0.34)", "rgba(90,50,170,0.16)", "rgba(30,24,90,0.14)"],
    intro: ["ALL 12 MAYHEM HAZARDS + UMBRELLA WALL!", "PAPER THE BROLLY FOR +150 BONUS!"],
    palette: {
      lawn: "#1f4a3c", lawnDark: "#163a2c", lawnLight: "#2f6a50", dirt: "#4a2c34", flowerA: "#ff5ad8", flowerB: "#ffd870",
      sidewalk: "#7a7498", seam: "#4e4868", curb: "#9a94b8", curbFace: "#3a3452", road: "#1c1a2c", roadSpeck: "#2c2844", laneLine: "#ffe08a",
      walk: "#847ea6", driveway: "#625c80", tree: "#123a30", treeLight: "#2e6a50", trunk: "#4a2c22", bush: "#143a2c", bushLight: "#2e6a48",
    },
  };
