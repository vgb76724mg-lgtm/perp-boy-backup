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
export type SoundName = "whistle" | "splash" | "throw" | "thwack" | "thud" | "bonk" | "ding" | "smash" | "pickup" | "crash" | "bark" | "honk" | "empty" | "start" | "fanfare" | "gameover" | "plop";
export type HoldKey = "left" | "right" | "up" | "down";
export type Pt = [number, number];
export type RideKey = "synth" | "musketeer" | "bluegrass" | "pogues" | "wasp" | "punk";

export const RIDE_KEYS: RideKey[] = ["wasp", "bluegrass", "pogues", "punk"]; // same order as RIDE_CLIPS (wasp = L3, punk = L5; 17 Dec CC0 beds)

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
}
