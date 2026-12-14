/* Shared world constants and stage types.
   New levels import StageConfig from here and are registered in src/levels/. */

export const W = 384;
export const H = 480;
export const AX = 168;
export const AY = 470;
export const DX = 0.58;
export const DY = -0.82;
export const AHEAD = 100;
export const LOT = 190;
export const HX0 = -215;
export const HX1 = -80;
export const HY0 = 50;
export const HY1 = 132;
export const MAIL_X = -11;
export const MAIL_Y = 8;
export const MAT_X0 = -130;
export const MAT_X1 = -108;
export const MAT_Y0 = 16;
export const MAT_Y1 = 28;
export const PX_MIN = -44;
export const PX_MAX = 124;
export const ROAD_X0 = 34;
export const GRAV = 240;
export const HAUNT_WIN_Y: number[] = [66, 91, 116];

export type Phase = "start" | "playing" | "paused" | "clear" | "over";
export type HouseKind = "orange" | "blue" | "yellow" | "haunted";
export type CarKind = "roadster" | "sedan" | "beetle";
export type SoundName = "whistle" | "splash" | "throw" | "thwack" | "thud" | "bonk" | "ding" | "smash" | "pickup" | "crash" | "bark" | "honk" | "empty" | "start" | "fanfare" | "gameover" | "plop" | "fart";
export type HoldKey = "left" | "right" | "up" | "down";
export type Pt = [number, number];
export type RideKey = "synth" | "musketeer" | "bluegrass" | "pogues" | "paris_accordion" | "paris_house_funk" | "paris_anthem_rock" | "paris_garage_punk" | "paris_twilight_synth";

export const RIDE_KEYS: RideKey[] = ["musketeer", "bluegrass", "pogues"];

export type HzKind = "bin" | "cones" | "guard" | "drum" | "clown" | "hydrant" | "scooter" | "cop" | "karen" | "trolley" | "skater" | "dopeyPink" | "dopeyGreen"
  | "plasterer" | "dogwalker" | "warden" | "youtuber" | "pubmate" | "tracksuit" | "granny" | "goth" | "tinfoil"
  | "antifaSign" | "antifaMega" | "antifaWall"
  | "wheelie" | "cone" | "works";

export interface StagePalette {
  lawn: string; lawnDark: string; lawnLight: string; dirt: string; flowerA: string; flowerB: string;
  sidewalk: string; seam: string; curb: string; curbFace: string; road: string; roadSpeck: string; laneLine: string;
  walk: string; driveway: string; tree: string; treeLight: string; trunk: string; bush: string; bushLight: string;
}
export interface CarSpawn { y: number; kind: CarKind; oncoming: boolean; }
export interface Spot2 { x: number; y: number; }
export interface OldManSpawn { y: number; kind: number; crazy?: boolean; grump?: boolean; }
export interface HzSpawn { kind: HzKind; x: number; y: number; }
export interface MailShift { lot: number; dx: number; dy: number; }
export interface StageConfig {
  id: number; name: string; era: string; teaser: string;
  lots: HouseKind[]; firstLot: number; startNumber: number;
  baseSpeed: number; minSpeed: number; maxSpeed: number; startPapers: number; lives: number;
  dogLots: number[]; dogSpeed: number; dogAggro: number; mowerSpeed: number; bricks: Spot2[]; turds: Spot2[]; barriers: Spot2[]; mowerLots: number[]; mowerNudge?: number[]; grates: number[]; bundles: number[]; curbBundles: Spot2[]; oldMen: OldManSpawn[];
  cars: CarSpawn[]; carSpeedOncoming: number; carSpeedSame: number; palette: StagePalette;
  hazards: HzSpawn[]; mailShift: MailShift[]; canDY: number; canX: number[];
  bgm: RideKey; stinger: boolean; sky: [string, string, string]; lamps: boolean; intro: [string, string];
  /* PARIS PANIC v2 extras (all optional so the legacy Levels 1-5 configs still type-check) */
  lvl?: number; key?: string; paris?: boolean; short?: string;
  onionY?: number[];      // y of the string-onion stalls (refill onions instead of papers)
  assist?: number;        // per-level throw hit-box multiplier on top of difficulty (L1 most generous)
  eiffelY?: number[]; arc?: boolean; finish?: string;
  stone?: [string, string]; night?: number; neon?: boolean;
  hassle?: number;        // 1-5: how hard Madame Le Biro is on Monsieur Mackerel's back (L1 kerb heckle -> L5 right on his heels)
  duoY?: number[];
  petrolY?: number[];     // L4-L5: cartoon lobbed petrol bottle -> kerbside bin fire (scenery, no collision)
  bbqY?: number[];        // L5: Yellow-Vest burning-car sausage BBQ (scenery, no collision)        // L1/L2: scenery Le Biro + Mackerel pair (no collision)
  fireDeco?: { x: number; y: number; heat: number }[]; // scenery bins on the far kerb: 0 smoking, 1 sparking, 2 blazing
}
