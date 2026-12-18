import { useState, useEffect, useRef, useCallback } from "react";
import type { PointerEvent, CSSProperties } from "react";
import { theme } from "./theme";
import { TIP_JAR_URL } from "../config";
import { shareTweetUrl, followShareTweetUrl } from "../share";
import { loadStats, recordFinish, recordPlay } from "../stats";
import type { PlayStats } from "../stats";
import { GameAudio } from "../audio/GameAudio";
import { WebAudioLoopDeck, getDecodedBuffer, getDecodedSync, parisAudioUrl } from "../audio/webAudioDeck";
import { markerOverlayOn, startMarkerLoop } from "../../triggers/markers";
import { drawMarkerOverlay } from "../../triggers/overlay";
import { proj as markerProj } from "../game/engine";
import { AHEAD as MARKER_AHEAD } from "../game/types";
import { VoiceDirector, parisTrig as dirTrig } from "../../audio/director";
import { voiceGainMul, musicDuckGain, sfxDipGain } from "../../audio/voiceTune";
import VoiceChatterSetting from "../../audio/VoiceChatterSetting";
import { CrowdLoopsLayer } from "../../audio/crowdLoops";
import { ownerCfg } from "../../tune/ownerConfig";
import { loopsGain } from "../../audio/loopsLevel";
import { polishTick, polishDraw } from "../../polish/polish";
import OwnerVoiceTuning from "../../audio/OwnerVoiceTuning";
import { RIDE_CLIPS, VOICE_CLIPS, NOIR_CLIP, STINGER_CLIP, TINFOIL_TOLD_INDEX, TINFOIL_WAKE_INDEX, SMELL_FISH_INDEX, MACKEREL_SHOUT_INDEXES, SMELL_FISH_DELAY_MS, SMELL_FISH_COOLDOWN_MS, PARIS_VO_SPACING_MS } from "../audio/catalog";
/** Public build: the title is a clean arcade start (L1 -> L5 -> Bonus -> Victory). ?dev=1 brings back the quick-test level buttons + Bonus test. */
const DEV = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("dev") === "1";
/** ?riot=1 one-tap tester: the first tap anywhere launches straight into L5 FRENCH RIOT SEASON (regular /play stays the clean public game) */
const RIOT = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("riot") === "1";
const UNLOCK_KEY = "perpboy_paris_unlocked";
function loadUnlocked(): number { try { const n = Math.floor(Number(window.localStorage.getItem(UNLOCK_KEY))); return Number.isFinite(n) && n >= 1 ? Math.min(5, n) : 1; } catch { return 1; } }
function saveUnlocked(n: number): void { try { window.localStorage.setItem(UNLOCK_KEY, String(Math.min(5, Math.max(1, Math.floor(n))))); } catch { /* storage unavailable */ } }
import LegalFooter from "./LegalFooter";
import { SponsorCard } from "../../traffic/Doors";
import DailyPerpEnd from "../../shareC/DailyPerpEnd";
import InstallTip, { installTipEligible, inXBrowser } from "../../traffic/InstallTip";
import { isStandalone } from "../../traffic/traffic";
import { DIFFS, DIFF_ORDER, MUSIC_TRACKS, loadSettings, saveSettings, setDiffTune, trackFor, levelKey, levelTitle } from "../game/settings";
import type { Difficulty, GameSettings } from "../game/settings";
import {
  BGM_FULL_LEVEL,
  BGM_GAIN,
  BGM_LEVEL_RAMP_S,
  BGM_PLAY_LEVEL,
  BGM_SWITCH_S,
  BoardView,
  CTRL_RATIO,
  CTRL_SPEED,
  DEFAULT_INITIALS,
  DEFAULT_PREFS,
  DOCK_M,
  DUCK_IN_S,
  DUCK_OUT_S,
  Game,
  H,
  HAIRY_FULL_VOL,
  HAIRY_HALF_VOL,
  HoldKey,
  Input,
  MIX_DUCK,
  MIX_MASTER,
  MIX_MUSIC,
  MIX_SFX_DIP,
  MIX_VOICE,
  MIX_OUT_TRIM,
  STINGER_GAIN,
  SYNTH_FADER,
  MUSIC_STEP,
  Phase,
  Prefs,
  RIDE_KEYS,
  STAGES, resetParis, pruneFella, PARIS, voiceStarted, voiceEnded, preloadParis, warmParisSprites, boVolFor, boApproachNext, boMayInterrupt, boVisibleNow,
  ScoreEntry,
  SoundName,
  TitleUi,
  VOICE_GAP_MS,
  VOICE_HP_HZ,
  VOICE_RATE,
  VOICE_STALE_MS,
  VOICE_TRIM,
  W,
  attract,
  axisFrom,
  beginVoiceRun,
  box,
  buildSprites,
  clamp,
  cleanInitials,
  cycleChar,
  drawLine,
  ellipse,
  hairyFullVolUsedSinceAd,
  l5BgmFactor,
  line,
  loadBest,
  loadInitials,
  loadPrefs,
  loadScores,
  musicStep,
  newGame,
  newRun,
  retuneRun,
  noteVoicePlayed,
  playSound,
  render,
  resetAdBreakHairyFlag,
  saveBest,
  saveInitials,
  savePrefs,
  saveScores,
  sfxOutMap,
  takeFor,
  takeShout,
  txt,
  update,
  updateFx,
  upsertScore,
  setPbVictory,
} from "../game/engine";
import LikePostEnd from "../../LikePostEnd";
import BragOnX, { myBoardRank, mySavedBoard } from "../../BragOnX";
import { FillerLayer } from "../../audio/filler";

function BmxBars(props: { tilt: number; px: number }) {
  const deg = props.tilt * 16;
  const stripes: number[] = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <svg width={props.px} height={props.px * 0.8} viewBox="0 0 140 112" style={{ display: "block", pointerEvents: "none" }}>
      <defs>
        <linearGradient id="pbChrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#c9d1dc" />
          <stop offset="0.55" stopColor="#7d8796" />
          <stop offset="1" stopColor="#e9eef4" />
        </linearGradient>
        <linearGradient id="pbStem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8b95a3" />
          <stop offset="0.5" stopColor="#f4f7fa" />
          <stop offset="1" stopColor="#7a8492" />
        </linearGradient>
        <linearGradient id="pbGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe58a" />
          <stop offset="0.5" stopColor="#e0a21c" />
          <stop offset="1" stopColor="#a86c06" />
        </linearGradient>
        <linearGradient id="pbGrip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9dff9a" />
          <stop offset="0.5" stopColor="#3ee07a" />
          <stop offset="1" stopColor="#1a9a48" />
        </linearGradient>
      </defs>
      <line x1="70" y1="4" x2="70" y2="40" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1" />
      <rect x="62" y="64" width="16" height="44" rx="3" fill="url(#pbStem)" stroke="#3a4250" strokeWidth="1" />
      <g transform={"rotate(" + deg.toFixed(2) + " 70 62)"}>
        <path d="M14 30 L30 30 Q36 30 38 40 L44 58 Q46 64 52 64 L88 64 Q94 64 96 58 L102 40 Q104 30 110 30 L126 30" fill="none" stroke="#2a313c" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 30 L30 30 Q36 30 38 40 L44 58 Q46 64 52 64 L88 64 Q94 64 96 58 L102 40 Q104 30 110 30 L126 30" fill="none" stroke="url(#pbChrome)" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 28.5 L30 28.5 Q35 28.5 37 38" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
        <line x1="34" y1="42" x2="106" y2="42" stroke="#2a313c" strokeWidth="6" strokeLinecap="round" />
        <line x1="34" y1="42" x2="106" y2="42" stroke="url(#pbChrome)" strokeWidth="4" strokeLinecap="round" />
        <rect x="44" y="35" width="52" height="14" rx="6" fill="#ffd23f" stroke="#5a3a00" strokeWidth="1" />
        {stripes.map((i: number) => <rect key={i} x={47 + i * 6} y={35.5} width={3} height={13} fill="#e8202a" />)}
        <rect x="44" y="35" width="52" height="4" rx="2" fill="#ffffff" fillOpacity="0.35" />
        <rect x="58" y="56" width="24" height="16" rx="3" fill="url(#pbGold)" stroke="#6a4400" strokeWidth="1" />
        <circle cx="62.5" cy="60" r="1.8" fill="#5a3a00" />
        <circle cx="77.5" cy="60" r="1.8" fill="#5a3a00" />
        <circle cx="62.5" cy="68" r="1.8" fill="#5a3a00" />
        <circle cx="77.5" cy="68" r="1.8" fill="#5a3a00" />
        <path d="M30 33 Q34 42 44 46" fill="none" stroke="#dfe5ec" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M110 33 Q106 42 96 46" fill="none" stroke="#dfe5ec" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="27" y="29" width="6" height="7" rx="1.5" fill="#9aa3b0" />
        <rect x="107" y="29" width="6" height="7" rx="1.5" fill="#9aa3b0" />
        <rect x="3" y="24" width="24" height="12" rx="4" fill="url(#pbGrip)" stroke="#0c4a22" strokeWidth="1" />
        <rect x="113" y="24" width="24" height="12" rx="4" fill="url(#pbGrip)" stroke="#0c4a22" strokeWidth="1" />
        <rect x="24" y="21" width="3.5" height="18" rx="1.5" fill="#2bc060" stroke="#0c4a22" strokeWidth="0.8" />
        <rect x="112.5" y="21" width="3.5" height="18" rx="1.5" fill="#2bc060" stroke="#0c4a22" strokeWidth="0.8" />
        {[0, 1, 2, 3, 4].map((i: number) => (
          <g key={i}>
            <line x1={6 + i * 4} y1="25" x2={6 + i * 4} y2="35" stroke="#0c4a22" strokeOpacity="0.55" strokeWidth="1" />
            <line x1={118 + i * 4} y1="25" x2={118 + i * 4} y2="35" stroke="#0c4a22" strokeOpacity="0.55" strokeWidth="1" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function RolledPaper(props: { px: number }) {
  return (
    <svg width={props.px} height={props.px} viewBox="0 0 100 100" style={{ display: "block", pointerEvents: "none" }}>
      <g transform="rotate(-24 50 50)">
        <ellipse cx="52" cy="66" rx="36" ry="7" fill="#000000" fillOpacity="0.35" />
        <rect x="14" y="36" width="68" height="28" rx="6" fill="#f3efe2" stroke="#2a2a2a" strokeWidth="2" />
        <rect x="14" y="36" width="68" height="9" rx="4" fill="#ff5a1f" />
        <rect x="14" y="42" width="68" height="3" fill="#e8401a" />
        <line x1="20" y1="50" x2="66" y2="50" stroke="#9a9a9a" strokeWidth="1.6" />
        <line x1="20" y1="55" x2="70" y2="55" stroke="#9a9a9a" strokeWidth="1.6" />
        <line x1="20" y1="60" x2="62" y2="60" stroke="#9a9a9a" strokeWidth="1.6" />
        <rect x="42" y="33" width="8" height="34" rx="1.5" fill="#c4141c" stroke="#5a0a0e" strokeWidth="1" />
        <ellipse cx="82" cy="50" rx="7" ry="14" fill="#e6e1d2" stroke="#2a2a2a" strokeWidth="2" />
        <ellipse cx="82" cy="50" rx="4.2" ry="9" fill="none" stroke="#8a8a8a" strokeWidth="1.4" />
        <ellipse cx="82" cy="50" rx="1.8" ry="4" fill="#6a6a6a" />
        <path d="M82 36 Q86 38 87 44" fill="none" stroke="#ff5a1f" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

const DIFF_COLOR: Record<Difficulty, string> = { 1: "#4fc3ff", 2: "#3ee07a", 3: "#ffd23f", 4: "#ff8a3d", 5: "#ff4d6d" };
const diffName = (d: Difficulty): string => d + " " + DIFFS[d].label;
/* ================= Component ================= */

/* r4b: compact draggable Settings. Panel position {x,y} = top-left px, null = centred; remembered in localStorage. */
type PanelPos = { x: number; y: number };
const PANEL_POS_KEY = "pb_settings_pos_v1";
function clampPanelPos(p: PanelPos, w: number, h: number): PanelPos {
  const vw = window.innerWidth, vh = window.innerHeight;
  return { x: Math.max(0, Math.min(vw - w, p.x)), y: Math.max(0, Math.min(vh - h, p.y)) };
}
function readPanelPos(): PanelPos | null {
  try { const v = JSON.parse(window.localStorage.getItem(PANEL_POS_KEY) || "null"); if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v; } catch { /* ignore */ }
  return null;
}
/* hide the canvas "PAUSED / TAP TO RESUME" overlay while Settings is open (the game stays paused; closing Settings resumes as before) */
let HIDE_PAUSE_UI = false;
let pausePatchDone = false;
function installPauseHide(): void {
  if (pausePatchDone || typeof CanvasRenderingContext2D === "undefined") return;
  pausePatchDone = true;
  const P = CanvasRenderingContext2D.prototype;
  const ft = P.fillText, fr = P.fillRect;
  P.fillText = function (this: CanvasRenderingContext2D, s: string, x: number, y: number, mw?: number): void {
    if (HIDE_PAUSE_UI && (s === "PAUSED" || s === "TAP TO RESUME" || s === "PRESS P OR TAP RESUME")) return;
    if (mw === undefined) ft.call(this, s, x, y); else ft.call(this, s, x, y, mw);
  } as typeof P.fillText;
  P.fillRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    if (HIDE_PAUSE_UI && x === 0 && y === 0 && w === this.canvas.width && h === this.canvas.height && String(this.fillStyle).replace(/\s/g, "") === "rgba(8,4,30,0.72)") return;
    fr.call(this, x, y, w, h);
  };
}

/* r4d: tiny reusable first-time hint. A ~2 s flash (quick fade in/out), once per phone per hint id (localStorage), tap to dismiss, never repeated. */
type FlashHint = { id: string; text: string; spot: "gap" | "edge" | "settings" };
const FLASH_KEY = (id: string): string => "pb_flash_" + id + "_v1";
function flashSeen(id: string): boolean { try { return window.localStorage.getItem(FLASH_KEY(id)) === "1"; } catch { return false; } }
function markFlashSeen(id: string): void { try { window.localStorage.setItem(FLASH_KEY(id), "1"); } catch { /* ignore */ } }
function isXInApp(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("xtip") === "1") return true;
    const standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return false;
    return /Twitter/i.test(navigator.userAgent || "");
  } catch { return false; }
}
const XTIP: FlashHint = { id: "x_swipe", text: "\ud83d\udc47 Swipe the X bar down for full screen", spot: "gap" };
const EDGE_HINT: FlashHint = { id: "edge_raise", text: "\u2195 Slide the right edge to raise controls", spot: "edge" };
const DRAG_HINT: FlashHint = { id: "settings_drag", text: "\u270b Drag the bar to move Settings", spot: "settings" };
function flashStyle(spot: FlashHint["spot"], top: number | null): CSSProperties {
  const base: CSSProperties = { position: "fixed", zIndex: 65, padding: "5px 11px", borderRadius: 999, background: "rgba(8,10,20,0.9)", border: "1.5px solid #ffd23f", color: "#ffd23f", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", boxShadow: "0 2px 10px rgba(0,0,0,0.45)", animation: "pbFlash2s 2s ease-in-out forwards", cursor: "pointer", touchAction: "manipulation" };
  if (spot === "gap") return { ...base, left: "50%", transform: "translateX(-50%)", top: top ?? -200 };
  if (spot === "edge") return { ...base, right: 18, top: "46%" };
  return { ...base, left: "50%", transform: "translateX(-50%)", top: top ?? -200 };
}
const FLASH_CSS = "@keyframes pbFlash2s{0%{opacity:0}15%{opacity:1}75%{opacity:1}100%{opacity:0}}";

export default function PerpBoy({ previewPass = false, onLevelClear, onPlayStart, plays, follow, publicDrop, freeTime, onActiveTick, intro, startIdx, onExitWorld1 }: { freeTime?: { used: number; total: number }; onActiveTick?: (seconds: number) => Promise<void>; intro?: boolean; startIdx?: number; onExitWorld1?: () => void; publicDrop?: boolean; previewPass?: boolean; onLevelClear?: (level: number) => void; onPlayStart?: () => Promise<boolean>; plays?: { used: number; max: number; unlimited?: boolean }; follow?: { handle: string; pinnedPostUrl: string } } = {}) {
  const onPlayStartRef = useRef(onPlayStart);
  onPlayStartRef.current = onPlayStart;
  const playPendingRef = useRef(false);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onLevelClearRef = useRef(onLevelClear);
  onLevelClearRef.current = onLevelClear;
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game>(newRun(STAGES[0]));
  const fillerRef = useRef<FillerLayer | null>(null); // third sound layer (own lane)
  const inputRef = useRef<Input>({ left: false, right: false, up: false, down: false, throwReq: false, axis: 0, steerMul: CTRL_SPEED });
  const phaseRef = useRef<Phase>("start");
  const soundRef = useRef<boolean>(true);
  const musicRef = useRef<boolean>(true);
  const audioRef = useRef<AudioContext | null>(null);
  const musicBusRef = useRef<GainNode | null>(null);
  const rideRootRef = useRef<HTMLDivElement | null>(null);
  const rideRef = useRef<Record<string, { el: HTMLAudioElement; g: GainNode; an: AnalyserNode; ok: boolean }>>({}); // per-level gameplay tracks
  const synthGainRef = useRef<GainNode | null>(null);   // Level 1 built-in 80s synth groove fader
  const stageIdxRef = useRef<number>(0);
  const endAtRef = useRef<number>(0);          // when the last Game Over / Level Clear screen appeared (700 ms Space/Enter debounce)
  const restartArmRef = useRef<number>(0);     // first Restart tap during a run arms a 2.5 s "TAP AGAIN TO RESTART" window
  const stingerPrimedRef = useRef<boolean>(false);
  const noirRootRef = useRef<HTMLDivElement | null>(null);
  const noirElRef = useRef<HTMLAudioElement | null>(null); // Dark Noir Bell: title / stage clear / game over / Top 5
  const noirGainRef = useRef<GainNode | null>(null);   // Dark Noir track fader
  const noirOkRef = useRef<boolean>(false);
  const bgmRunRef = useRef<boolean>(false);   // the scheduler has started the music (so the iOS unlock touch must not pause it)
  const duckRef = useRef<GainNode | null>(null);
  const voiceRootRef = useRef<HTMLDivElement | null>(null);
  const stingerRootRef = useRef<HTMLDivElement | null>(null);
  const stingerElRef = useRef<HTMLAudioElement | null>(null);
  const stingerAtRef = useRef<number>(2280);
  const stingerPlayedRef = useRef<boolean>(false);
  const stingerActiveRef = useRef<boolean>(false);
  const voiceUnlockedRef = useRef<HTMLAudioElement[]>([]);
  const webDeckRef = useRef<WebAudioLoopDeck>(new WebAudioLoopDeck());
  const voiceCurRef = useRef<HTMLAudioElement | null>(null);
  const voiceCurSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const voiceCurDurRef = useRef<number>(0);
  const voiceTokenRef = useRef<number>(0);
  const voiceCycleRef = useRef<number>(0);
  const voicePlanRef = useRef<number[]>([]);
  const voiceBagRef = useRef<number[]>([]);
  const voiceRunNoRef = useRef<number>(0);
  const voiceLastHairyRef = useRef<number>(0);
  const voicePlanVolRef = useRef<number[]>([]);
  const voiceGainRef = useRef<GainNode | null>(null);
  const stingerGainRef = useRef<GainNode | null>(null);
  const voiceSrcRef = useRef<Map<HTMLAudioElement, MediaElementAudioSourceNode>>(new Map());
  const voicePendingRef = useRef<{ idx: number; t: number; vol: number }[]>([]);
  const directorRef = useRef<VoiceDirector>(null as unknown as VoiceDirector);
  if (!directorRef.current) directorRef.current = new VoiceDirector("paris", VOICE_CLIPS.map((c) => c.src.split("/").pop() || ""));
  const dirGameRef = useRef<unknown>(null);
  const voiceHpRef = useRef<BiquadFilterNode | null>(null);
  const sfxDipRef = useRef<GainNode | null>(null);
  const voiceLastClipRef = useRef<number>(-1);
  const voiceActiveRef = useRef<boolean>(false);
  // LANE 2 = the second voice output, reserved for the rare comic overlap (see OVERLAP in audio/director.ts). Same rules: plays to its natural end, never cut.
  const voice2ActiveRef = useRef<boolean>(false);
  const voice2CurRef = useRef<HTMLAudioElement | null>(null);
  const voice2CurSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const voice2TokenRef = useRef<number>(0);
  const voice2GainRef = useRef<GainNode | null>(null);
  const voice2HpRef = useRef<BiquadFilterNode | null>(null);
  const voiceEndRef = useRef<number>(0);
  const highRef = useRef<number>(0);
  const [phase, setPhaseState] = useState<Phase>("start");
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [high, setHigh] = useState<number>(0);
  const [stats, setStats] = useState<PlayStats>(() => loadStats());
  const [initials, setInitials] = useState<string>(DEFAULT_INITIALS);
  const [sel, setSel] = useState<number>(RIOT ? 4 : 0);
  const voiceStartRef = useRef<number>(-1e9);
  const shoutSinceRef = useRef<number>(0);
  const [showBoard, setShowBoard] = useState<boolean>(false);
  const [restartArmed, setRestartArmed] = useState<boolean>(false);
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [bonusOpen, setBonusOpen] = useState<boolean>(false);
  const [victory, setVictoryState] = useState<boolean>(false);
  const victoryRef = useRef<boolean>(false);
  const setVictory = useCallback((v: boolean): void => { victoryRef.current = v; setPbVictory(v); setVictoryState(v); }, []);
  const [unlocked, setUnlocked] = useState<number>(() => (DEV ? 5 : loadUnlocked()));
  const smellFishDueRef = useRef<number>(0);
  const smellFishLastRef = useRef<number>(-1e9);
  // Settings: difficulty (applies on the next run) + Music / SFX toggles + per-level music map, all saved in localStorage
  const [settings, setSettingsState] = useState<GameSettings>(() => loadSettings());
  const settingsRef = useRef<GameSettings>(settings);
  const sfxRef = useRef<boolean>(settings.sfx);
  const musicPrefRef = useRef<boolean>(settings.music);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  /* r4b: compact, draggable Settings panel */
  const [panelPos, setPanelPos] = useState<PanelPos | null>(() => (typeof window === "undefined" ? null : readPanelPos()));
  const panelRef = useRef<HTMLDivElement | null>(null);
  const panelDrag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const plumbRef2 = useRef<number | null>(null);
  useEffect(() => { installPauseHide(); HIDE_PAUSE_UI = settingsOpen; return () => { HIDE_PAUSE_UI = false; }; }, [settingsOpen]);
  const settingsOpenRef = useRef<boolean>(false);
  const settingsPausedRef = useRef<boolean>(false);
  const [runDiff, setRunDiff] = useState<Difficulty>(settings.diff);
  const runDiffRef = useRef<Difficulty>(settings.diff);
  const [builtDiff, setBuiltDiff] = useState<Difficulty>(settings.diff); // difficulty the current level layout (hazard density) was built at
  const updSettings = useCallback((upd: (s: GameSettings) => GameSettings): void => {
    const n = upd(settingsRef.current);
    settingsRef.current = n; sfxRef.current = n.sfx; musicPrefRef.current = n.music;
    saveSettings(n); setSettingsState(n);
  }, []);
  useEffect(() => { settingsOpenRef.current = settingsOpen; }, [settingsOpen]);
  useEffect(() => { (window as unknown as { __pbSettings?: () => GameSettings }).__pbSettings = () => settingsRef.current; }, []);
  const titleUiRef = useRef<TitleUi>({ sel: 0, board: false });
  const [scoreEntries, setScoreEntries] = useState<ScoreEntry[]>([]);
  const [savedRun, setSavedRun] = useState<number>(-1);
  const boardViewRef = useRef<BoardView>({ initials: DEFAULT_INITIALS, entries: [], savedRun: -1 });
  useEffect(() => { titleUiRef.current = { sel, board: showBoard }; if (phaseRef.current === "start") { stageIdxRef.current = sel; gameRef.current = newRun(STAGES[sel]); setStageIdx(sel); } }, [sel, showBoard]);
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [tilt, setTilt] = useState<number>(0);
  // Ported from the Mk 1 layout-D fix (perp_boy_mk1_layout_fix 6774d71): "Raise controls" 0-18 mm (about 3.78 CSS px per mm), saved per device in localStorage
  const [raiseMm, setRaiseMm] = useState<number>(0);
  useEffect(() => { try { const v = Number(window.localStorage.getItem("pb_raise_mm_v1")); if (Number.isFinite(v)) setRaiseMm(Math.max(0, Math.min(18, v))); } catch { /* storage unavailable */ } }, []);
  const changeRaise = useCallback((v: number): void => { const c = Math.max(0, Math.min(18, v)); setRaiseMm(c); try { window.localStorage.setItem("pb_raise_mm_v1", String(c)); } catch { /* storage unavailable */ } }, []);
  const raisePx = Math.round(raiseMm * 3.78);
  // Plumb-line strip: invisible 14px touch strip on the right edge. A vertical drag (after 8px) adjusts the raise 0-18 mm; drag up = raise more.
  const dockRowRef = useRef<HTMLDivElement | null>(null);
  /* Get the app install tip: auto once per phone (never in the installed app); in X's in-app browser it waits until the ride starts and the flash hints finish. */
  const [getAppOn, setGetAppOn] = useState<boolean>(false);
  const getAppAuto = useRef<boolean>(false);
  const openGetApp = useCallback((): void => { setGetAppOn(true); }, []);
  /* r4d first-time flash hints */
  const [flashHint, setFlashHint] = useState<FlashHint | null>(null);
  const flashQueue = useRef<FlashHint[]>([]);
  const flashBusy = useRef<boolean>(false);
  const flashTimer = useRef<number>(0);
  const [flashTop, setFlashTop] = useState<number | null>(null);
  const flashNext = useCallback((): void => {
    window.clearTimeout(flashTimer.current);
    const n = flashQueue.current.shift() || null;
    flashBusy.current = !!n;
    setFlashHint(n);
    if (n) flashTimer.current = window.setTimeout(() => flashNext(), 2050);
  }, []);
  const askFlash = useCallback((h: FlashHint): void => {
    if (flashSeen(h.id) || flashQueue.current.some((q) => q.id === h.id)) return;
    markFlashSeen(h.id);
    flashQueue.current.push(h);
    if (!flashBusy.current) flashNext();
  }, [flashNext]);
  const dismissFlash = useCallback((): void => { flashNext(); }, [flashNext]);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);
  useEffect(() => {
    if (!flashHint || flashHint.spot === "edge") { setFlashTop(null); return; }
    const place = (): void => {
      const H2 = 28;
      if (flashHint.spot === "settings") { const pr = panelRef.current ? panelRef.current.getBoundingClientRect() : null; setFlashTop(pr ? pr.top + 28 : null); return; }
      const cv = canvasRef.current && canvasRef.current.parentElement ? canvasRef.current.parentElement.getBoundingClientRect() : null;
      const dk = dockRowRef.current ? dockRowRef.current.getBoundingClientRect() : null;
      if (!cv || !dk) return;
      if (dk.top - cv.bottom >= H2 + 6) setFlashTop(cv.bottom + (dk.top - cv.bottom - H2) / 2);
      else setFlashTop(Math.min(dk.bottom + 8, window.innerHeight - 36 - H2));
    };
    place();
    const t = window.setTimeout(place, 120);
    window.addEventListener("resize", place);
    return () => { window.clearTimeout(t); window.removeEventListener("resize", place); };
  }, [flashHint, raiseMm, panelPos]);
  useEffect(() => { if (phase === "playing" && isXInApp()) askFlash(XTIP); }, [phase, askFlash]);
  useEffect(() => { if (phase === "playing") askFlash(EDGE_HINT); }, [phase, askFlash]);
  useEffect(() => { if (settingsOpen) askFlash(DRAG_HINT); }, [settingsOpen, askFlash]);
  const [stripH, setStripH] = useState<number>(200);
  const [plumbOn, setPlumbOn] = useState<boolean>(false);
  const plumbRef = useRef<{ id: number; y0: number; x0: number; mm0: number; engaged: boolean } | null>(null);
  // Discovery hint: on the start screen of the first 2 sessions (page loads, counted in localStorage) pulse the strip + label for ~4s
  const [hintOn, setHintOn] = useState<boolean>(false);
  const [tipsOn, setTipsOn] = useState<boolean>(false);
  const hintTimer = useRef<number>(0);
  const startHint = useCallback((): void => {
    try {
      const n = Number(window.localStorage.getItem("pb_plumb_hint_v1") ?? "0") || 0;
      if (n < 2) { window.localStorage.setItem("pb_plumb_hint_v1", String(n + 1)); setHintOn(true); window.clearTimeout(hintTimer.current); hintTimer.current = window.setTimeout(() => setHintOn(false), 4200); }
    } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    try {
      if (window.localStorage.getItem("pb_tips_seen_v1") === "1") startHint(); else setTipsOn(true);
    } catch { /* storage unavailable */ }
    return () => window.clearTimeout(hintTimer.current);
  }, [startHint]);
  const closeTips = useCallback((): void => {
    setTipsOn(false);
    let first = false;
    try { first = window.localStorage.getItem("pb_tips_seen_v1") !== "1"; window.localStorage.setItem("pb_tips_seen_v1", "1"); } catch { /* storage unavailable */ }
    if (first) startHint();
  }, [startHint]);
  const hintShow = hintOn && phase === "start" && !plumbOn;
  useEffect(() => {
    const m = (): void => { const el = dockRowRef.current; if (el) setStripH(Math.max(60, Math.round(el.getBoundingClientRect().top - 4 - 72))); };
    m(); const t = window.setTimeout(m, 300);
    window.addEventListener("resize", m);
    return () => { window.clearTimeout(t); window.removeEventListener("resize", m); };
  }, [raisePx]);
  const [onionAmmo, setOnionAmmo] = useState<boolean>(false);
  const onionAmmoRef = useRef<boolean>(false);
  const [fit, setFit] = useState<{ w: number; h: number }>({ w: W, h: H });

  const setPhase = useCallback((p: Phase): void => { phaseRef.current = p; setPhaseState(p); }, []);
  // 10-LEVEL MERGE: the SAME public-drop free-play meter as Mk 1 (one shared timer across Levels 1-10, reported to the same pass)
  const onActiveTickRef = useRef(onActiveTick); onActiveTickRef.current = onActiveTick;
  const timed = Boolean(freeTime && onActiveTick);
  const pendingSecsRef = useRef(0);
  const [pendingSecs, setPendingSecs] = useState(0);
  const flushTime = useCallback((): void => { const n = pendingSecsRef.current; if (n <= 0 || !onActiveTickRef.current) return; pendingSecsRef.current = 0; void onActiveTickRef.current(n); }, []);
  useEffect(() => {
    if (!timed) return;
    const t = window.setInterval(() => { if (phaseRef.current !== "playing" || document.hidden) return; pendingSecsRef.current += 1; setPendingSecs(pendingSecsRef.current); if (pendingSecsRef.current >= 5) flushTime(); }, 1000);
    return () => window.clearInterval(t);
  }, [timed, flushTime]);
  useEffect(() => { if (timed && phase !== "playing") flushTime(); }, [phase, timed, flushTime]);
  useEffect(() => { if (freeTime) { pendingSecsRef.current = 0; setPendingSecs(0); } }, [freeTime?.used]);
  const [introOn, setIntroOn] = useState<boolean>(Boolean(intro));
  useEffect(() => {
    if (getAppAuto.current || !installTipEligible()) return;
    if (!(true)) return;
    if (inXBrowser()) {
      if (phase !== "playing") return;
      const t = window.setInterval(() => {
        if (document.querySelector('[data-testid^="flash-"]')) return;
        window.clearInterval(t);
        if (!getAppAuto.current && installTipEligible()) { getAppAuto.current = true; setGetAppOn(true); }
      }, 300);
      const d = window.setTimeout(() => { /* let the flashes start first */ }, 0);
      return () => { window.clearInterval(t); window.clearTimeout(d); };
    }
    if (introOn) { getAppAuto.current = true; setGetAppOn(true); }
    return undefined;
  }, [phase, flashHint, introOn]);
  useEffect(() => () => { flushTime(); try { void audioRef.current?.close(); } catch { /* ignore */ } }, [flushTime]);
  const setPrefs = useCallback((upd: (p: Prefs) => Prefs): void => {
    setPrefsState((prev: Prefs) => {
      const next = upd(prev);
      savePrefs(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const p = loadPrefs();
    setPrefsState(p);
    const b = loadBest();
    highRef.current = b;
    setHigh(b);
    setInitials(loadInitials());
    setScoreEntries(loadScores());
  }, []);
  useEffect(() => {
    boardViewRef.current = { initials, entries: scoreEntries, savedRun };
  }, [initials, scoreEntries, savedRun]);
  useEffect(() => {
    // each new end screen starts unsaved, so the current run shows live under the dials' initials
    if (phase === "clear" || phase === "over") setSavedRun(-1);
  }, [phase]);
  const bumpInitial = useCallback((slot: number, dir: number): void => {
    setInitials((prev: string) => {
      const base = cleanInitials(prev);
      const next = base.slice(0, slot) + cycleChar(base[slot], dir) + base.slice(slot + 1);
      saveInitials(next);
      return next;
    });
  }, []);
  const confirmInitials = useCallback((): void => {
    const g = gameRef.current;
    const run = Math.max(0, Math.floor(g ? g.score : 0));
    const nm = cleanInitials(initials);
    setScoreEntries((prev: ScoreEntry[]) => { const next = upsertScore(prev, nm, run); saveScores(next); return next; });
    saveInitials(nm);
    setSavedRun(run);
  }, [initials]);

  /* LAUNCH FIX: only the active level's music track is preload="auto"; every other ride track stays preload="none" until its level / Settings pick needs it. */
  const warmRide = useCallback((key: string): void => {
    try {
      const clip = RIDE_CLIPS.find((c) => c.id === key);
      if (clip) {
        const url = parisAudioUrl(clip.src);
        webDeckRef.current.register(key, url);
        if (audioRef.current) void webDeckRef.current.preload(audioRef.current, key, url);
      }
    } catch { /* warm-up is best effort */ }
  }, []);
  // title-screen mount: decode every Paris cast sprite (incl. Bo By-then + 2x CAST_CV canvases) BEFORE the player taps Play
  useEffect(() => {
    void warmParisSprites();
    try { warmRide(trackFor(settingsRef.current.levelMusic, STAGES[stageIdxRef.current])); } catch { /* best effort */ }
  }, [warmRide]);
  const unlock = useCallback((): void => {
    try {
      if (!audioRef.current) {
        const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctor = w.AudioContext || w.webkitAudioContext;
        if (Ctor) {
          const ac = new Ctor();
          const bus = ac.createGain();
          bus.gain.setValueAtTime(0.0001, ac.currentTime);
          // shared master limiter: music, SFX and voice all end up here, so stacked sounds never clip
          const lim = ac.createDynamicsCompressor();
          lim.threshold.setValueAtTime(-3, ac.currentTime);
          lim.knee.setValueAtTime(6, ac.currentTime);
          lim.ratio.setValueAtTime(12, ac.currentTime);
          lim.attack.setValueAtTime(0.003, ac.currentTime);
          lim.release.setValueAtTime(0.12, ac.currentTime);
          const outTrim = ac.createGain(); outTrim.gain.setValueAtTime(MIX_OUT_TRIM, ac.currentTime); lim.connect(outTrim); outTrim.connect(ac.destination);
          // third sound layer: own lane into the same limiter; reads state only, never touches voices / stinger / SFX
          try { fillerRef.current = new FillerLayer(ac, lim, { level: () => stageIdxRef.current + 6, playing: () => phaseRef.current === "playing", soundOn: () => soundRef.current, voiceOn: () => voiceActiveRef.current || voice2ActiveRef.current, stingerOn: () => stingerActiveRef.current, requestSpare: (ch: string, clip: number) => { directorRef.current.request({ ch, clip, trig: "filler", now: performance.now() }); } }); } catch { /* filler unavailable */ }
          try { new CrowdLoopsLayer(ac, lim, { level: () => stageIdxRef.current + 6, playing: () => phaseRef.current === "playing", soundOn: () => soundRef.current, voiceOn: () => voiceActiveRef.current || voice2ActiveRef.current }, true); } catch { /* crowd loops unavailable */ }
          const duck = ac.createGain();
          duck.gain.setValueAtTime(1, ac.currentTime);
          duck.connect(lim);
          bus.connect(duck);
          duckRef.current = duck;
          const sfxDip = ac.createGain();
          sfxDip.gain.setValueAtTime(1, ac.currentTime);
          sfxDip.connect(lim);
          sfxDipRef.current = sfxDip;
          sfxOutMap.set(ac, sfxDip);
          const vg = ac.createGain();
          vg.gain.setValueAtTime(MIX_VOICE, ac.currentTime);
          vg.connect(lim);
          voiceGainRef.current = vg;
          // 12/21 stinger deck (its own "turntable"): separate gain so a voice can duck the stinger without touching the voices
          const stingerDeck = ac.createGain();
          stingerDeck.gain.setValueAtTime(STINGER_GAIN, ac.currentTime);
          stingerDeck.connect(lim);
          stingerGainRef.current = stingerDeck;
          const hp = ac.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.setValueAtTime(VOICE_HP_HZ, ac.currentTime);
          hp.connect(vg);
          voiceHpRef.current = hp;
          // second voice output (comic overlaps only): own high-pass + gain into the same limiter, identical mix values
          const vg2 = ac.createGain();
          vg2.gain.setValueAtTime(MIX_VOICE, ac.currentTime);
          vg2.connect(lim);
          voice2GainRef.current = vg2;
          const hp2 = ac.createBiquadFilter();
          hp2.type = "highpass";
          hp2.frequency.setValueAtTime(VOICE_HP_HZ, ac.currentTime);
          hp2.connect(vg2);
          voice2HpRef.current = hp2;
          audioRef.current = ac;
          musicBusRef.current = bus;
          // Level 1 synth groove fader (built-in Web Audio, 100% ours)
          const sg = ac.createGain(); sg.gain.setValueAtTime(0, ac.currentTime); sg.connect(bus); synthGainRef.current = sg;
          // per-level gameplay MP3s (musketeer = L3/L5 original Mint beat, bluegrass = L2, pogues = L4): each has its own fader into the SAME music bus -> duck -> limiter
          try {
            const rroot = rideRootRef.current;
            const rels = rroot ? (Array.from(rroot.querySelectorAll("audio")) as HTMLAudioElement[]) : [];
            rels.forEach((rel: HTMLAudioElement, i: number) => {
              const key = RIDE_CLIPS[i] ? RIDE_CLIPS[i].id : "";
              if (!key) return;
              try {
                const rsrc = ac.createMediaElementSource(rel);
                const rg = ac.createGain(); rg.gain.setValueAtTime(0, ac.currentTime);
                rsrc.connect(rg); rg.connect(bus);
                const an = ac.createAnalyser(); an.fftSize = 256; rg.connect(an);
                rel.loop = true;
                rideRef.current[key] = { el: rel, g: rg, an, ok: true };
                webDeckRef.current.register(key, parisAudioUrl(RIDE_CLIPS[i].src));
              } catch { /* this track unavailable: the level falls back to the synth groove */ }
            });
          } catch { /* ride tracks unavailable */ }
          // Dual-track music: Dark Noir Bell instrumental for the title / results / Top 5 screens. Each track has its own fader into the SAME
          // music bus -> duckRef -> master limiter, so voice ducking (MIX_DUCK) still applies to whichever track is playing.
          try {
            const nroot = noirRootRef.current;
            const nel = nroot ? (nroot.querySelector("audio") as HTMLAudioElement | null) : null;
            if (nel) {
              const nsrc = ac.createMediaElementSource(nel);
              const ng = ac.createGain();
              ng.gain.setValueAtTime(0, ac.currentTime); // silent until the scheduler fades it in
              nsrc.connect(ng); ng.connect(bus);
              nel.loop = true;
              noirElRef.current = nel;
              noirGainRef.current = ng;
              noirOkRef.current = true;
              webDeckRef.current.register("menu", parisAudioUrl(NOIR_CLIP.src));
            }
          } catch { noirOkRef.current = false; }
        }
      }
      const ac = audioRef.current;
      if (ac) {
        if (ac.state === "suspended" || (ac.state as string) === "interrupted") void ac.resume(); // "interrupted" = iOS Safari after a call / Siri / lock screen
        // Warm-decode the active level's track + menu track from RAM cache into Web Audio AudioBuffers (zero HTML5 <audio> unlock storm!)
        const activeKey = trackFor(settingsRef.current.levelMusic, gameRef.current.stage);
        if (activeKey && activeKey !== "synth" && activeKey !== "mute") void webDeckRef.current.preload(ac, activeKey);
        if (phaseRef.current !== "playing") void webDeckRef.current.preload(ac, "menu");
      }
    } catch {
      audioRef.current = null;
    }
    // iPhone/Safari: prime the 12/21 stinger element inside the first real tap too, so it can fire on its own near the finish
    try {
      const sroot = stingerRootRef.current;
      const sel0 = sroot ? (sroot.querySelector("audio") as HTMLAudioElement | null) : null;
      if (sel0 && !stingerPrimedRef.current && !stingerActiveRef.current) {
        stingerPrimedRef.current = true;
        sel0.preload = "auto";
        sel0.muted = true;
        const sp = sel0.play();
        const sdone = (): void => { if (!stingerActiveRef.current) { try { sel0.pause(); sel0.currentTime = 0; } catch { /* element gone */ } sel0.muted = false; } };
        if (sp && typeof sp.then === "function") sp.then(sdone, sdone); else sdone();
      }
    } catch { /* stinger unlock unavailable */ }
  }, []);
  const duckTo = useCallback((v: number, secs: number): void => {
    const ac = audioRef.current;
    if (!ac) return;
    try {
      const now = ac.currentTime;
      // music ducks to v; arcade SFX dip to MIX_SFX_DIP whenever the music is ducked, and recover together
      const targets: { n: GainNode | null; v: number }[] = [{ n: duckRef.current, v }, { n: sfxDipRef.current, v: v < 1 ? sfxDipGain() : 1 }];
      for (const x of targets) {
        if (!x.n) continue;
        x.n.gain.cancelScheduledValues(now);
        x.n.gain.setValueAtTime(x.n.gain.value, now);
        x.n.gain.linearRampToValueAtTime(x.v, now + secs);
      }
    } catch { /* audio unavailable */ }
  }, []);
  // hard = true: the player left the screen / muted (the only times a line may be silenced). hard = false (level end, restart, next level): the queue is cleared,
  // the 12/21 stinger stops, but a line that is already playing is NEVER cut: it plays to its natural end.
  // stinger deck follows the voices: ducked ~-9 dB (musicDuckDb) while any voice plays, back to full when the voices end. Never paused or cut by a voice.
  // the stinger eases under a voice / back up (0.22 s in, 0.45 s out) so its spoken tail never sounds chopped; it is only ever ducked, never paused or cut
  const STINGER_DUCK_IN_S = 0.22, STINGER_DUCK_OUT_S = 0.45;
  const duckStinger = useCallback((under: boolean): void => {
    const ac = audioRef.current; const stingerDeck = stingerGainRef.current;
    if (!ac || !stingerDeck || !stingerActiveRef.current) return;
    try { const now = ac.currentTime; stingerDeck.gain.cancelScheduledValues(now); stingerDeck.gain.setValueAtTime(stingerDeck.gain.value, now); stingerDeck.gain.linearRampToValueAtTime(STINGER_GAIN * (under ? musicDuckGain() : 1), now + (under ? STINGER_DUCK_IN_S : STINGER_DUCK_OUT_S)); } catch { /* audio unavailable */ }
  }, []);
  const stopVoice = useCallback((hard: boolean = true): void => {
    if (!hard) {
      voicePendingRef.current = [];
      directorRef.current.clear();
      smellFishDueRef.current = 0;
      if (stingerActiveRef.current || stingerElRef.current) {
        stingerActiveRef.current = false;
        const se0 = stingerElRef.current;
        if (se0) { try { se0.pause(); se0.currentTime = 0; } catch { /* element gone */ } }
        if (!voiceCurRef.current) voiceActiveRef.current = false;
      }
      return;
    }
    voiceTokenRef.current += 1;
    voice2TokenRef.current += 1;
    voice2ActiveRef.current = false;
    directorRef.current.overlapEnded(performance.now());
    const src2 = voice2CurSrcRef.current; voice2CurSrcRef.current = null;
    if (src2) { try { src2.onended = null; src2.stop(); src2.disconnect(); } catch { /* stopped */ } }
    const el2 = voice2CurRef.current; voice2CurRef.current = null;
    if (el2) { try { el2.pause(); el2.currentTime = 0; } catch { /* element gone */ } }
    voicePendingRef.current = [];
    smellFishDueRef.current = 0;
    voiceActiveRef.current = false;
    const src1 = voiceCurSrcRef.current; voiceCurSrcRef.current = null;
    voiceCurDurRef.current = 0;
    if (src1) { try { src1.onended = null; src1.stop(); src1.disconnect(); } catch { /* stopped */ } }
    const el = voiceCurRef.current;
    voiceCurRef.current = null;
    if (el) { try { el.pause(); el.currentTime = 0; } catch { /* element gone */ } }
    // the 12/21 stinger stops too (Game Over, Level Clear, Restart, Mute)
    if (stingerActiveRef.current || stingerElRef.current) {
      stingerActiveRef.current = false;
      const se = stingerElRef.current;
      if (se) { try { se.pause(); se.currentTime = 0; } catch { /* element gone */ } }
    }
    duckTo(1, 0.25);
  }, [duckTo]);
  const playVoice = useCallback((idx: number, rate: number = 1, vol: number = 1, lane2: boolean = false): boolean => {
    const A = lane2 ? voice2ActiveRef : voiceActiveRef, C = lane2 ? voice2CurRef : voiceCurRef, S = lane2 ? voice2CurSrcRef : voiceCurSrcRef, T = lane2 ? voice2TokenRef : voiceTokenRef;
    const clip = VOICE_CLIPS[idx];
    if (!clip || !(soundRef.current && sfxRef.current) || (lane2 ? (voice2ActiveRef.current || !voiceActiveRef.current) : (voiceActiveRef.current || voice2ActiveRef.current))) return false;
    const token = T.current + 1;
    T.current = token;
    const finish = (): void => {
      if (T.current !== token || !A.current) return;
      C.current = null;
      const s = S.current; S.current = null;
      if (s) { try { s.onended = null; s.disconnect(); } catch { /* done */ } }
      if (!lane2) voiceCurDurRef.current = 0;
      A.current = false;
      voiceEndRef.current = performance.now();
      if (lane2) directorRef.current.overlapEnded(performance.now()); else directorRef.current.ended(performance.now());
      if (!voiceActiveRef.current && !voice2ActiveRef.current) { duckTo(1, DUCK_OUT_S); duckStinger(false); }
      if (PARIS && gameRef.current) voiceEnded(gameRef.current, idx);
      // Mackerel gag: ~1.0 s after Monsieur Mackerel shouts his name, "Er... smell fish?" (once per shout, cooldown so it never spams)
      if (MACKEREL_SHOUT_INDEXES.includes(idx) && phaseRef.current === "playing" && performance.now() - smellFishLastRef.current > SMELL_FISH_COOLDOWN_MS) smellFishDueRef.current = performance.now() + SMELL_FISH_DELAY_MS;
    };
    const ac = audioRef.current;
    const vg = lane2 ? voice2GainRef.current : voiceGainRef.current;
    const hp = lane2 ? voice2HpRef.current : voiceHpRef.current;
    // Primary path: Web Audio AudioBufferSourceNode (zero iOS CoreMedia unlock storm, instant RAM decode, natural pitch+rate)
    if (ac && (hp || vg)) {
      try {
        A.current = true;
        if (vg) vg.gain.setValueAtTime(MIX_VOICE * voiceGainMul() * (VOICE_TRIM[idx] || 1) * vol, ac.currentTime);
        voiceLastClipRef.current = idx;
        if (PARIS && gameRef.current) voiceStarted(gameRef.current, idx);
        noteVoicePlayed(idx, vol);
        voiceStartRef.current = performance.now();
        duckTo(musicDuckGain(), DUCK_IN_S);
        duckStinger(true);
        const startBuf = (buf: AudioBuffer): void => {
          if (T.current !== token || !A.current) return;
          try {
            const src = ac.createBufferSource();
            src.buffer = buf;
            src.playbackRate.value = rate;
            src.connect((hp || vg) as AudioNode);
            src.onended = finish;
            S.current = src;
            if (!lane2) voiceCurDurRef.current = buf.duration;
            src.start(0);
            window.setTimeout(finish, (buf.duration / rate) * 1000 + ownerCfg("voice.watchdogGraceMs", 1500));
          } catch { finish(); }
        };
        const url = parisAudioUrl(clip.src);
        const cached = getDecodedSync(ac, url);
        if (cached) {
          startBuf(cached);
        } else {
          void getDecodedBuffer(ac, url).then((buf) => {
            if (T.current !== token || !A.current) return;
            if (buf) startBuf(buf); else finish();
          });
          window.setTimeout(() => { if (T.current === token && A.current && !S.current) finish(); }, 4500);
        }
        return true;
      } catch {
        finish();
        return false;
      }
    }
    // Fallback path when AudioContext is unavailable
    const root = voiceRootRef.current;
    const els = root ? root.querySelectorAll("audio") : null;
    const el = els && els.length > idx ? (els[idx] as HTMLAudioElement) : null;
    if (!el) return false;
    try {
      C.current = el;
      A.current = true;
      el.muted = false;
      el.volume = 1;
      voiceLastClipRef.current = idx;
      if (!voiceUnlockedRef.current.includes(el)) voiceUnlockedRef.current.push(el);
      if (PARIS && gameRef.current) voiceStarted(gameRef.current, idx);
      el.currentTime = 0;
      const pe = el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
      pe.preservesPitch = false; pe.webkitPreservesPitch = false; pe.mozPreservesPitch = false;
      el.playbackRate = rate;
      el.onended = finish;
      noteVoicePlayed(idx, vol);
      voiceStartRef.current = performance.now();
      duckTo(musicDuckGain(), DUCK_IN_S);
      duckStinger(true);
      const pr = el.play();
      if (pr && typeof pr.catch === "function") pr.catch(finish);
      window.setTimeout(finish, ((isFinite(el.duration) && el.duration > 0 ? el.duration : 9) / rate) * 1000 + ownerCfg("voice.watchdogGraceMs", 1500));
      return true;
    } catch {
      finish();
      return false;
    }
  }, [duckTo]);
  const planRunVoices = useCallback((): void => {
    // per-run ad-break bookkeeping only; the statements themselves come from the persistent 6-statement shuffle bag (drawLine) at each old-guy trigger
    beginVoiceRun();
    voiceRunNoRef.current += 1;
    voiceCycleRef.current = 0;
    voicePlanRef.current = [];
    voicePlanVolRef.current = [];
    voiceBagRef.current = [];
    voiceLastHairyRef.current = voiceRunNoRef.current;
  }, []);
  const onManEnter = useCallback((n: number): void => {
    // each old guy seen takes the NEXT statement from the 6-statement bag; Hairy Legs (statement 0) plays at full volume once per ad-break cycle and at half volume otherwise;
    // the first old guy of a run pulls Hairy Legs forward when the full-volume signature line is still unused. Only the newest pending line is kept.
    const line = drawLine(n <= 1 && !hairyFullVolUsedSinceAd);
    const idx = takeFor(line);
    const vol = line === 0 ? (hairyFullVolUsedSinceAd ? HAIRY_HALF_VOL : HAIRY_FULL_VOL) : 1;
    voicePendingRef.current = [{ idx, t: performance.now(), vol }];
  }, []);
  const pumpVoice = useCallback((): void => {
    if (voicePendingRef.current.length === 0 || voiceActiveRef.current) return;
    const now = performance.now();
    // drop stale lines (older than 1.2 s) and keep only the newest one
    const fresh = voicePendingRef.current.filter((p: { idx: number; t: number; vol: number }): boolean => now - p.t <= VOICE_STALE_MS);
    voicePendingRef.current = fresh.length > 0 ? [fresh[fresh.length - 1]] : [];
    if (voicePendingRef.current.length === 0) return;
    if (now - voiceEndRef.current < VOICE_GAP_MS) return; // short breather between lines
    const next = voicePendingRef.current.shift();
    if (next) playVoice(next.idx, VOICE_RATE, next.vol);
  }, [playVoice]);
  const sfx = useCallback((n: SoundName): void => {
    const ac = audioRef.current;
    if (!(soundRef.current && sfxRef.current) || !ac) return;
    try { playSound(ac, n); } catch { /* audio unavailable */ }
  }, []);
  // hidden trigger markers: sfx / loop hooks (voice markers go through the director queue)
  useEffect(() => {
    directorRef.current.fx = (m) => {
      if (m.kind === "sfx" && m.sfx) sfx(m.sfx as SoundName);
      else if (m.kind === "loop") startMarkerLoop(m, () => voiceActiveRef.current || voice2ActiveRef.current, () => musicDuckGain(), () => soundRef.current);
    };
    return () => { directorRef.current.fx = null; };
  }, [sfx]);
  const resetInput = useCallback((): void => {
    const i = inputRef.current;
    i.left = false; i.right = false; i.up = false; i.down = false; i.throwReq = false; i.axis = 0;
    setTilt(0);
  }, []);
  const blurActive = (): void => {
    const el = document.activeElement as HTMLElement | null;
    if (el && typeof el.blur === "function") el.blur();
  };
  const startGameNow = useCallback((idx?: number, continued?: boolean): void => {
    if (!continued) extraUsedRef.current = false; // TRAFFIC: one "share for an extra life" per game
    const li = clamp(Math.floor(typeof idx === "number" ? idx : stageIdxRef.current), 0, STAGES.length - 1);
    stageIdxRef.current = li; setStageIdx(li); setSel(li);
    warmRide(trackFor(settingsRef.current.levelMusic, STAGES[li]));
    setVictory(false);
    restartArmRef.current = 0; setRestartArmed(false); setShowBoard(false);
    unlock();
    resetInput();
    stopVoice(false);
    voiceCycleRef.current = 0;
    voicePendingRef.current = [];
    voiceEndRef.current = 0;
    planRunVoices();
    resetParis();
    setDiffTune(settingsRef.current.diff); setRunDiff(settingsRef.current.diff); runDiffRef.current = settingsRef.current.diff; setBuiltDiff(settingsRef.current.diff);
    const carry = continued ? gameRef.current.score : 0; // moving on to the next level keeps the run score
    gameRef.current = newRun(STAGES[li]);
    gameRef.current.score = carry;
    stingerAtRef.current = STAGES[li].stinger ? 2180 + Math.random() * 200 : 1e9;
    stingerPlayedRef.current = false;
    stingerActiveRef.current = false;
    const stEl = stingerElRef.current;
    if (stEl) { try { stEl.pause(); stEl.currentTime = 0; } catch { /* element gone */ } }
    setSavedRun(-1);
    setPhase("playing");
    if (!continued) setStats(recordPlay());
    sfx("start");
  }, [unlock, resetInput, setPhase, sfx, stopVoice, planRunVoices, warmRide]);
  // Preview passes: every fresh run (start, retry, play again, restart) spends one server-counted play. Moving on to the next level after a clear is the same run, so it is free.
  const startGame = useCallback((idx?: number, continued?: boolean): void => {
    const gate = onPlayStartRef.current;
    if (!gate || continued) { startGameNow(idx, continued); return; }
    if (playPendingRef.current) return;
    playPendingRef.current = true;
    unlock(); // keep the audio unlock inside the tap that started the run
    void gate().then((allowed) => { playPendingRef.current = false; if (allowed) startGameNow(idx, continued); }, () => { playPendingRef.current = false; });
  }, [startGameNow, unlock]);
  // ?riot=1: the very first tap / key anywhere launches straight into L5 FRENCH RIOT SEASON (one tap from the link to the riot)
  useEffect(() => {
    if (!RIOT) return;
    let done = false;
    const go = (): void => { if (done || phaseRef.current !== "start") return; done = true; unlock(); window.setTimeout(() => { if (phaseRef.current === "start") startGame(4); }, 60); };
    window.addEventListener("pointerdown", go, true); window.addEventListener("keydown", go, true);
    return () => { window.removeEventListener("pointerdown", go, true); window.removeEventListener("keydown", go, true); };
  }, [startGame, unlock]);
  // Safe Restart: during an active run the first R / Restart tap only arms "TAP AGAIN TO RESTART" for 2.5 s
  const requestRestart = useCallback((): void => {
    const ph = phaseRef.current;
    if (ph === "playing" || ph === "paused") {
      const now = performance.now();
      if (restartArmRef.current > 0 && now - restartArmRef.current < 2500) { startGame(stageIdxRef.current); return; }
      restartArmRef.current = now; setRestartArmed(true);
      window.setTimeout(() => { if (restartArmRef.current > 0 && performance.now() - restartArmRef.current >= 2490) { restartArmRef.current = 0; setRestartArmed(false); } }, 2510);
      return;
    }
    if (ph === "clear" || ph === "over") { if (performance.now() - endAtRef.current < 700) return; }
    startGame(ph === "start" ? titleUiRef.current.sel : stageIdxRef.current);
  }, [startGame]);
  // end screens: Level Clear -> next level (Level 5 -> title), Game Over -> same level again (700 ms debounce so the scoreboard is never skipped)
  // TRAFFIC TOOLBOX: "share for an extra life" (once per game) + sponsor card between levels (L3 onward only)
  const extraUsedRef = useRef<boolean>(false);
  const sponsorSeenRef = useRef<Set<number>>(new Set());
  const sponsorOnRef = useRef<boolean>(false);
  const [sponsorOn, setSponsorOn] = useState<boolean>(false);
  const continueRun = useCallback((): void => {
    if (phaseRef.current !== "over" || extraUsedRef.current) return;
    extraUsedRef.current = true;
    const g = gameRef.current;
    g.lives = 1; g.crashT = 0; g.invuln = 2.6; g.speed = 0;
    resetInput(); setSavedRun(-1); setPhase("playing");
  }, [resetInput, setPhase]);
  const advance = useCallback((): void => {
    const ph = phaseRef.current;
    if (sponsorOnRef.current) return;
    if (ph === "clear" && !victoryRef.current && stageIdxRef.current < STAGES.length - 1 && !sponsorSeenRef.current.has(stageIdxRef.current)) {
      if (performance.now() - endAtRef.current < 700) return;
      sponsorSeenRef.current.add(stageIdxRef.current); sponsorOnRef.current = true; setSponsorOn(true); return;
    }
    if (ph === "clear" || ph === "over") {
      if (performance.now() - endAtRef.current < 700) return;
      if (ph === "clear") {
        if (victoryRef.current) startGame(0);
        else if (stageIdxRef.current < STAGES.length - 1) startGame(stageIdxRef.current + 1, true);
        else { stopVoice(); setBonusOpen(true); }
      } else startGame(stageIdxRef.current);
      return;
    }
    if (ph === "start") startGame(titleUiRef.current.sel);
  }, [startGame, stopVoice, setPhase]);
  const goMenu = useCallback((): void => {
    if (phaseRef.current !== "clear" && phaseRef.current !== "over") return;
    stopVoice(false); resetInput();
    setDiffTune(settingsRef.current.diff); setRunDiff(settingsRef.current.diff); runDiffRef.current = settingsRef.current.diff; setBuiltDiff(settingsRef.current.diff);
    const back = victoryRef.current || !DEV ? 0 : stageIdxRef.current;
    setVictory(false);
    stageIdxRef.current = back; setStageIdx(back);
    gameRef.current = newRun(STAGES[back]); setSel(back); setPhase("start");
  }, [stopVoice, resetInput, setPhase]);
  const togglePause = useCallback((): void => {
    if (phaseRef.current === "playing") { resetInput(); setPhase("paused"); }
    else if (phaseRef.current === "paused") setPhase("playing");
  }, [resetInput, setPhase]);
  const toggleSound = useCallback((): void => {
    unlock();
    soundRef.current = !soundRef.current;
    setSoundOn(soundRef.current);
    if (!soundRef.current) stopVoice();
  }, [unlock, stopVoice]);
  const openSettings = useCallback((): void => {
    unlock();
    if (phaseRef.current === "playing") { resetInput(); setPhase("paused"); settingsPausedRef.current = true; } else settingsPausedRef.current = false;
    settingsOpenRef.current = true; setSettingsOpen(true);
  }, [unlock, resetInput, setPhase]);
  const closeSettings = useCallback((): void => {
    settingsOpenRef.current = false; setSettingsOpen(false);
    if (settingsPausedRef.current && phaseRef.current === "paused") setPhase("playing");
    settingsPausedRef.current = false;
  }, [setPhase]);
  const pickDiff = useCallback((d: Difficulty): void => {
    updSettings((s: GameSettings) => ({ ...s, diff: d }));
    const ph = phaseRef.current;
    if (ph === "start") { setDiffTune(d); setRunDiff(d); runDiffRef.current = d; setBuiltDiff(d); gameRef.current = newRun(STAGES[stageIdxRef.current]); return; }
    // mid-run (playing / paused behind Settings): apply to the LIVE run right now and update the header badge
    const prev = DIFFS[runDiffRef.current];
    if (ph === "playing" || ph === "paused") retuneRun(gameRef.current, STAGES[stageIdxRef.current], prev, DIFFS[d]);
    setDiffTune(d); setRunDiff(d); runDiffRef.current = d;
  }, [updSettings]);
  // Quick-test level jump (L1-L5): on the title it just selects the level; anywhere else it restarts straight into that level
  const jumpLevel = useCallback((i: number): void => {
    const li = clamp(Math.floor(i), 0, STAGES.length - 1);
    unlock();
    if (phaseRef.current === "start") { setSel(li); return; }
    settingsOpenRef.current = false; setSettingsOpen(false); settingsPausedRef.current = false;
    startGame(li);
  }, [unlock, startGame]);
  const applyRestart = useCallback((): void => {
    settingsOpenRef.current = false; setSettingsOpen(false); settingsPausedRef.current = false;
    startGame(stageIdxRef.current);
  }, [startGame]);
  const requestThrow = useCallback((): void => {
    unlock();
    if (phaseRef.current === "playing") inputRef.current.throwReq = true;
  }, [unlock]);

  // X-playable ad / sponsor intermission hook: call window.__pepiboyAdBreakReset() when an ad break ends so the next run gets its one full-volume Hairy Legs
  useEffect(() => {
    const w = window as unknown as { __pepiboyAdBreakReset?: () => void };
    w.__pepiboyAdBreakReset = resetAdBreakHairyFlag;
    return () => { if (w.__pepiboyAdBreakReset === resetAdBreakHairyFlag) delete w.__pepiboyAdBreakReset; };
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent): void => {
      const d = e.data as { pbBonus?: number } | null;
      if (!d || typeof d.pbBonus !== "number") return;
      const g = gameRef.current;
      g.score += Math.max(0, Math.floor(d.pbBonus));
      if (stageIdxRef.current >= STAGES.length - 1 && phaseRef.current === "clear") { setVictory(true); setSavedRun(-1); setStats(recordFinish(g.score, STAGES.length, true)); }
      if (g.score > highRef.current) { highRef.current = g.score; g.newHigh = true; setHigh(g.score); saveBest(g.score); }
      window.setTimeout(() => setBonusOpen(false), 2400);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);
  useEffect(() => { musicRef.current = !bonusOpen; if (bonusOpen) stopVoice(); }, [bonusOpen, stopVoice]);
  // headless verification hook (read-only peek at the run; harmless for players)
  useEffect(() => { (window as unknown as { __pbGame?: () => Game }).__pbGame = () => gameRef.current; (window as unknown as { __pbBoVis?: () => unknown }).__pbBoVis = () => boVisibleNow(); }, []);
  // Fit the 384x480 street into the space left between the top bar and the thumb dock.
  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const measure = (): void => {
      const r = el.getBoundingClientRect();
      const s = Math.max(0.3, Math.min(r.width / W, r.height / H));
      setFit({ w: Math.floor(W * s), h: Math.floor(H * s) });
    };
    measure();
    const RO = (window as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
    let ro: ResizeObserver | null = null;
    if (RO) { ro = new RO(() => measure()); ro.observe(el); }
    window.addEventListener("resize", measure);
    return () => { if (ro) ro.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  // ONE music manager: Dark Noir Bell on title / menus / Top 10 / end screens; per-level gameplay track while riding (L1 synth groove, L2 bluegrass,
  // L3 + L5 12/21 CB instrumental, L4 pogues punk). Switch = outgoing fades to silence and pauses FIRST, then the incoming fades in (no overlap).
  useEffect(() => {
    let running = false;
    let lastTry = 0;
    let level = -1;
    let mode = "";
    let fadeT0 = 0;
    let inAt = 0;
    let pendingIn = false;
    let synthOn = false; let step = 0; let next = 0;
    let pauseHeld = false; let pauseSynthWas = false; let pauseEl: HTMLAudioElement | null = null; let pauseWebMode = "";
    let playSince = 0; let heard = false;
    let l5Game: Game | null = null; // the Level 5 run the musketeer track is currently following (a new run = restart / retry)
    const l5Factor = (): number => { const g5 = gameRef.current; return g5.stage.id === 5 ? l5BgmFactor(g5.py, g5.length) : 1; };
    const fadeTo = (gn: GainNode | null, v: number, secs: number, acx: AudioContext): void => {
      if (!gn) return;
      const now = acx.currentTime;
      gn.gain.cancelScheduledValues(now);
      gn.gain.setValueAtTime(gn.gain.value, now);
      if (secs <= 0) gn.gain.setValueAtTime(v, now); else gn.gain.linearRampToValueAtTime(v, now + secs);
    };
    const ensurePlaying = (el: HTMLAudioElement | null): void => {
      if (!el) return;
      try { el.loop = true; const pr = el.play(); if (pr && typeof pr.catch === "function") pr.catch(() => { /* retried next tick */ }); } catch { /* retried next tick */ }
    };
    const MODES: string[] = ["menu", "synth", "mute", ...RIDE_CLIPS.map((c) => c.id)];
    const gainOf = (m: string): GainNode | null => m === "menu" ? (noirOkRef.current ? noirGainRef.current : null) : m === "synth" ? synthGainRef.current : (rideRef.current[m] ? rideRef.current[m].g : null);
    const elOf = (m: string): HTMLAudioElement | null => m === "menu" ? (noirOkRef.current ? noirElRef.current : null) : m === "synth" ? null : (rideRef.current[m] ? rideRef.current[m].el : null);
    const id = window.setInterval(() => {
      const ac = audioRef.current;
      const bus = musicBusRef.current;
      if (!ac || !bus) return;
      const want = soundRef.current && musicRef.current && musicPrefRef.current && ac.state === "running";
      if (want && !running) {
        running = true; mode = "";
        bgmRunRef.current = true;
        bus.gain.cancelScheduledValues(ac.currentTime);
        bus.gain.setValueAtTime(0.0001, ac.currentTime);
        level = -1;
        lastTry = performance.now();
      } else if (!want && running) {
        running = false; synthOn = false;
        bgmRunRef.current = false;
        webDeckRef.current.pauseAll(ac);
        for (const m of MODES) { const el = elOf(m); if (el) { try { el.pause(); } catch { /* element gone */ } } }
        bus.gain.cancelScheduledValues(ac.currentTime);
        bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), ac.currentTime);
        bus.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.15);
      }
      const deck = webDeckRef.current;
      try {
        (window as unknown as { __pbParisAudioState?: () => unknown }).__pbParisAudioState = () => {
          const b = deck.bounds(mode);
          const webOn = deck.isPlaying(mode);
          const curEl = elOf(mode);
          return {
            mode,
            running,
            pauseHeld,
            engine: webOn || deck.hasBuffer(ac, mode) ? "webaudio" : "html5",
            playing: webOn || Boolean(curEl && !curEl.paused),
            offset: Number((webOn || deck.hasBuffer(ac, mode) ? deck.currentOffset(ac, mode) : (curEl ? curEl.currentTime : 0)).toFixed(3)),
            loopStart: Number(b.loopStart.toFixed(3)),
            loopEnd: Number(b.loopEnd.toFixed(3)),
          };
        };
      } catch { /* debug hook best effort */ }
      if (!running) { pauseHeld = false; pauseEl = null; pauseWebMode = ""; pauseSynthWas = false; return; }
      const ph = phaseRef.current;
      // PAUSE / TAB-HIDE (18 Dec 2026, OLL-276): same hold as Mk 1 (OLL-273). Tab-hide already pauses the Paris run (visibilitychange -> togglePause),
      // so while paused the Paris music holds: synth groove stops scheduling, the Web Audio loop deck (and any fallback MP3) pauses in place,
      // the bus fades down, and on resume it carries on from the exact same offset. Settings open mid-run still auditions the level's chosen track.
      const audition = ph === "paused" && settingsOpenRef.current;
      if (ph === "paused" && !audition) {
        if (!pauseHeld) {
          pauseHeld = true;
          pauseSynthWas = synthOn; synthOn = false;
          pauseWebMode = mode !== "synth" && mode !== "mute" && deck.isPlaying(mode) ? mode : "";
          deck.pauseAll(ac);
          pauseEl = !pauseWebMode && mode !== "synth" && mode !== "mute" ? elOf(mode) : null;
          // mid-switch the outgoing track may still be audible: hold every Paris music element that is playing
          for (const m of MODES) { const el = elOf(m); if (el && !el.paused) { if (!pauseWebMode && (!pauseEl || pauseEl.paused)) pauseEl = el; try { el.pause(); } catch { /* element gone */ } } }
          bus.gain.cancelScheduledValues(ac.currentTime);
          bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), ac.currentTime);
          bus.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.12);
        }
        return;
      }
      if (pauseHeld) {
        pauseHeld = false;
        if (audition) {
          // Settings opened while paused: let the normal flow pick / start the audition track
          if (pauseWebMode && gainOf(pauseWebMode)) deck.play(ac, pauseWebMode, gainOf(pauseWebMode) as AudioNode, false);
          else if (pauseEl && pauseEl.paused) ensurePlaying(pauseEl);
          level = -1;
        } else if (ph === "playing") {
          if (pauseSynthWas && mode === "synth") { synthOn = true; next = ac.currentTime + 0.05; }
          if (pauseWebMode && (pauseWebMode === mode || mode === "") && gainOf(pauseWebMode)) {
            deck.play(ac, pauseWebMode, gainOf(pauseWebMode) as AudioNode, false); // resume Web Audio loop at exact saved offset!
          } else if (pauseEl && pauseEl.paused && (pauseEl === elOf(mode) || mode === "")) {
            ensurePlaying(pauseEl); // fallback HTML5 resume in place
          }
          level = -1; // re-apply the ride bus level
        }
        pauseEl = null; pauseWebMode = ""; pauseSynthWas = false;
      }
      const isRide = ph === "playing" || ph === "paused";
      const nowMs = performance.now();
      const wantLevel = isRide ? BGM_PLAY_LEVEL : BGM_FULL_LEVEL;
      if (wantLevel !== level) {
        level = wantLevel;
        const now = ac.currentTime;
        bus.gain.cancelScheduledValues(now);
        if (bus.gain.value <= 0.0002) { bus.gain.setValueAtTime(0.0001, now); bus.gain.exponentialRampToValueAtTime(0.16 * MIX_MUSIC * MIX_MASTER * level, now + 1.2); }
        else { bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now); bus.gain.linearRampToValueAtTime(0.16 * MIX_MUSIC * MIX_MASTER * level, now + BGM_LEVEL_RAMP_S); }
      }
      let wantMode = "menu";
      if (isRide || settingsOpenRef.current) { // Settings open = audition the level's chosen track
        const k = trackFor(settingsRef.current.levelMusic, gameRef.current.stage);
        const tr = rideRef.current[k];
        wantMode = k === "mute" ? "mute" : k !== "synth" && tr && tr.ok ? k : "synth";
      }
      const OUT_S = BGM_SWITCH_S * 0.45;
      if (wantMode !== mode) {
        const first = mode === "";
        mode = wantMode; fadeT0 = nowMs; pendingIn = true; inAt = first ? nowMs : nowMs + OUT_S * 1000 + 30;
        for (const m of MODES) if (m !== mode) fadeTo(gainOf(m), 0, first ? 0 : OUT_S, ac);
        fadeTo(gainOf(mode), 0, 0, ac);
        if (mode !== "synth") synthOn = false;
        playSince = 0; heard = false;
        lastTry = nowMs;
        l5Game = gameRef.current;
      }
      const inEl = elOf(mode), inG = gainOf(mode);
      const isTrackMode = mode !== "" && mode !== "synth" && mode !== "mute";
      if (isTrackMode && !deck.hasBuffer(ac, mode)) void deck.preload(ac, mode);
      if (pendingIn && nowMs >= inAt) {
        pendingIn = false;
        for (const m of MODES) { if (m === mode) continue; deck.pause(ac, m); const el = elOf(m); if (el && !el.paused) { try { el.pause(); } catch { /* element gone */ } } fadeTo(gainOf(m), 0, 0, ac); }
        if (isTrackMode && inG && deck.hasBuffer(ac, mode)) {
          if (inEl && !inEl.paused) { try { inEl.pause(); } catch { /* element gone */ } }
          deck.play(ac, mode, inG, mode !== "menu");
        } else if (inEl) {
          if (mode !== "menu" && mode !== "synth") { try { inEl.currentTime = 0; } catch { /* element gone */ } }
          if (inEl.paused && !deck.hasBuffer(ac, mode) && nowMs - fadeT0 > 600) ensurePlaying(inEl);
        }
        if (mode === "synth") { synthOn = true; step = 0; next = ac.currentTime + 0.05; }
        fadeTo(inG, mode === "synth" ? SYNTH_FADER * loopsGain("bluegrass", false) : (mode === "musketeer" ? BGM_GAIN * l5Factor() : BGM_GAIN) * (mode === "menu" || mode === "intro" ? 1 : loopsGain(mode, true)), mode === "menu" && fadeT0 === inAt ? 0.6 : BGM_SWITCH_S - OUT_S, ac);
      }
      // Once Web Audio decode finishes (typically ~15ms from RAM cache), start/hand off seamlessly to the Web Audio loop deck
      if (!pendingIn && isTrackMode && inG) {
        if (deck.hasBuffer(ac, mode)) {
          if (inEl && !inEl.paused) { try { inEl.pause(); } catch { /* element gone */ } }
          if (!deck.isPlaying(mode)) deck.play(ac, mode, inG, mode !== "menu" && deck.currentOffset(ac, mode) <= 0.001);
        } else if (inEl && inEl.paused && nowMs - lastTry > 450 && nowMs - fadeT0 > 600) {
          lastTry = nowMs;
          if (inEl.preload !== "auto") inEl.preload = "auto";
          ensurePlaying(inEl);
        }
      }
      // Level 5 (Chaos Street) only: the 12/21 instrumental fader follows the ride progress (whisper -> agreed volume). Levels 1-4 never enter this branch.
      if (mode === "musketeer" && !pendingIn && isRide && inG && gameRef.current.stage.id === 5 && nowMs >= inAt + 300) {
        const g5 = gameRef.current;
        if (g5 !== l5Game) { // Level 5 restarted / retried while the track kept running: start the track again from the top, quietly
          l5Game = g5;
          if (deck.hasBuffer(ac, "musketeer")) deck.play(ac, "musketeer", inG, true);
          else if (inEl) { try { inEl.currentTime = 0; } catch { /* element gone */ } }
        }
        const goal = BGM_GAIN * l5BgmFactor(g5.py, g5.length) * loopsGain("musketeer", true);
        const cur = inG.gain.value;
        if (Math.abs(goal - cur) > 0.0004) {
          const nowT = ac.currentTime;
          inG.gain.cancelScheduledValues(nowT);
          inG.gain.setValueAtTime(cur, nowT);
          inG.gain.linearRampToValueAtTime(goal, nowT + (Math.abs(goal - cur) > 0.2 ? 0.3 : 0.06));
        }
      }
      // safety: everything except the active track is paused + silent once the switch has finished
      if (!pendingIn && nowMs - fadeT0 >= BGM_SWITCH_S * 1000 + 60) {
        for (const m of MODES) {
          if (m === mode) continue;
          deck.pause(ac, m);
          const el = elOf(m), gn = gainOf(m);
          if (el && !el.paused) { try { el.pause(); } catch { /* element gone */ } }
          if (gn && gn.gain.value !== 0) fadeTo(gn, 0, 0, ac);
        }
      }
      if (synthOn && synthGainRef.current) {
        if (next < ac.currentTime - 0.25) next = ac.currentTime + 0.02;
        while (next < ac.currentTime + 0.14) {
          try { musicStep(ac, synthGainRef.current, step, next); } catch { /* audio unavailable */ }
          step = (step + 1) % 64;
          next += MUSIC_STEP;
        }
      }
      // silence check on level tracks: fall back to the synth groove if genuinely silent
      const tr = rideRef.current[mode];
      if (tr && !pendingIn) {
        const activeNow = deck.isPlaying(mode) || (!tr.el.paused && !tr.el.ended && tr.el.readyState >= 3);
        if (activeNow) {
          if (playSince === 0) playSince = nowMs;
          if (!heard && nowMs - playSince > 1500) {
            const buf = new Uint8Array(tr.an.fftSize);
            tr.an.getByteTimeDomainData(buf);
            let mx = 0;
            for (let i = 0; i < buf.length; i++) mx = Math.max(mx, Math.abs(buf[i] - 128));
            if (mx > 0) heard = true;
            else if (nowMs - playSince > 5000) { tr.ok = false; deck.pause(ac, mode); try { tr.el.pause(); } catch { /* element gone */ } }
          }
        } else playSince = 0;
      }
    }, 25);
    return () => { window.clearInterval(id); webDeckRef.current.dispose(); };
  }, []);

  // title music: the very first tap / key anywhere unlocks audio so Dark Noir Bell plays on the title screen (the first tap is not consumed by START)
  useEffect(() => {
    const first = (): void => { unlock(); };
    window.addEventListener("pointerdown", first, true);
    window.addEventListener("touchend", first, true);
    window.addEventListener("keydown", first, true);
    return () => { window.removeEventListener("pointerdown", first, true); window.removeEventListener("touchend", first, true); window.removeEventListener("keydown", first, true); };
  }, [unlock]);

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    const spr = buildSprites();
    let raf = 0;
    let last = performance.now();
    const frame = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      const ph = phaseRef.current;
      if (ph === "playing") {
        const ev = update(g, inputRef.current, dt, sfx);
        if (g.voiceQ.length > 0) { const vq = g.voiceQ; g.voiceQ = []; for (const n of vq) onManEnter(n); }
        // VOICE DIRECTOR: every engine queue only REQUESTS a line; the director alone decides who speaks (gap, cooldowns, bags, priority, bait budget)
        {
          const D = directorRef.current; const tn = performance.now();
          if (dirGameRef.current !== g) { dirGameRef.current = g; D.level((g.stage.lvl ?? 1) + 5, g.length); }
          const canSay = !!(soundRef.current && sfxRef.current);
          for (const pv of voicePendingRef.current) D.request({ clip: pv.idx, vol: pv.vol, trig: "proximity", now: tn, forced: true });
          voicePendingRef.current = [];
          if (g.shoutQ.length > 0) takeShout(g, false, true, (clip: number, vol: number) => { D.request({ clip, vol, trig: "proximity", now: tn }); return true; }); // Karen take comes from the director bag (no repeats)
          while (g.foilQ.length > 0) { const cue = g.foilQ.shift(); D.request({ clip: cue === "told" ? TINFOIL_TOLD_INDEX : TINFOIL_WAKE_INDEX, trig: "proximity", now: tn, forced: true }); }
          if (g.fellaQ.length > 0) { const fq = g.fellaQ; g.fellaQ = []; for (const mi of fq) D.request({ clip: mi, vol: PARIS ? boVolFor(mi) : 1, trig: dirTrig(mi), now: tn }); }
          if (smellFishDueRef.current > 0 && tn >= smellFishDueRef.current) { smellFishDueRef.current = 0; smellFishLastRef.current = tn; D.request({ clip: SMELL_FISH_INDEX, trig: "chain", now: tn, forced: true }); (window as unknown as { __pbSmellFishAt?: number }).__pbSmellFishAt = tn; }
          D.scan(g as unknown as Parameters<typeof D.scan>[0], tn);
          if (!canSay) D.clear();
          else {
            // comic overlap (rare, armed per line): a heckler / boss barges in over the line that is playing, on the second voice output; both play to the end
            if (voiceActiveRef.current && !voice2ActiveRef.current && !stingerActiveRef.current) {
              const ov = D.pickOverlap(tn);
              if (ov && playVoice(ov.clip, ov.ch === "oldbo" ? VOICE_RATE : 1, ov.vol, true)) D.overlapStarted(ov, tn);
            }
            const nx = D.next(tn, g.py, voiceActiveRef.current || voice2ActiveRef.current);
            if (nx) { if (playVoice(nx.clip, nx.ch === "oldbo" ? VOICE_RATE : 1, nx.vol)) { D.started_(nx, tn, g.py); const ce = voiceCurRef.current; const dur = voiceCurDurRef.current || (ce && isFinite(ce.duration) && ce.duration > 0 ? ce.duration : 0); D.planOverlap(nx, tn, dur > 0 ? dur / (nx.ch === "oldbo" ? VOICE_RATE : 1) : 0); } else if (PARIS) { voiceStarted(g, nx.clip); voiceEnded(g, nx.clip); } }
          }
        }
        if (g.stage.stinger && !stingerPlayedRef.current && g.py >= stingerAtRef.current && g.py < g.length) { // own deck: fires on schedule even while a voice plays
          const sroot = stingerRootRef.current;
          const sel = sroot ? (sroot.querySelector("audio") as HTMLAudioElement | null) : null;
          if (sel && (soundRef.current && sfxRef.current)) {
            stingerPlayedRef.current = true;
            stingerElRef.current = sel;
            try {
              const ac = audioRef.current;
              const stingerDeck = stingerGainRef.current;
              if (ac && stingerDeck && !voiceSrcRef.current.has(sel)) {
                try { voiceSrcRef.current.set(sel, ac.createMediaElementSource(sel)); } catch { /* already routed */ }
              }
              const srcNode = voiceSrcRef.current.get(sel);
              if (srcNode && stingerDeck) { try { srcNode.disconnect(); srcNode.connect(stingerDeck); } catch { /* default output */ } }
              const voiceNow = voiceActiveRef.current || voice2ActiveRef.current;
              if (ac && stingerDeck) stingerDeck.gain.setValueAtTime(STINGER_GAIN * (voiceNow ? musicDuckGain() : 1), ac.currentTime);
              sel.muted = false;
              sel.currentTime = 0;
              stingerActiveRef.current = true; // own deck: the stinger is NOT a voice and never blocks one
              duckTo(musicDuckGain(), DUCK_IN_S);
              const done = (): void => {
                if (!stingerActiveRef.current) return;
                stingerActiveRef.current = false;
                if (!voiceActiveRef.current && !voice2ActiveRef.current) duckTo(1, DUCK_OUT_S);
              };
              sel.onended = done;
              const pr = sel.play();
              if (pr && typeof pr.catch === "function") pr.catch(done);
              window.setTimeout(done, ((isFinite(sel.duration) && sel.duration > 0 ? sel.duration : 3) * 1000) + 800);
            } catch { stingerPlayedRef.current = true; }
          } // muted: the stinger is NOT consumed (it can still fire if sound comes back on before the finish)
        }
        if (ev) {
          setStats(recordFinish(g.score, (g.stage.lvl || g.stage.id) + 5, ev === "clear" && (g.stage.lvl || g.stage.id) === STAGES.length));
          if (ev === "clear" && onLevelClearRef.current) onLevelClearRef.current((g.stage.lvl || 1) + 5);
          if (ev === "clear") { const nu = Math.min(STAGES.length, stageIdxRef.current + 2); if (nu > loadUnlocked()) saveUnlocked(nu); setUnlocked((u: number) => Math.max(u, nu)); }
          if (g.score > highRef.current) { highRef.current = g.score; g.newHigh = true; setHigh(g.score); saveBest(g.score); }
          resetInput();
          endAtRef.current = performance.now();
          restartArmRef.current = 0; setRestartArmed(false);
          setPhase(ev);
        }
        if (ev) stopVoice(false);
        polishTick(g, "playing", ev, dt, "paris"); // PREVIEW POLISH layer (combo / medals / hint), owner dials
      } else if (ph === "start") {
        attract(g, dt);
      } else if (ph !== "paused") {
        g.time += dt;
        updateFx(g, dt);
      }
      render(ctx, g, phaseRef.current, spr, highRef.current, now / 1000, boardViewRef.current, titleUiRef.current);
      polishDraw(ctx, g, phaseRef.current, now / 1000, "paris"); // PREVIEW POLISH layer overlay
      if (markerOverlayOn() && phaseRef.current !== "start") drawMarkerOverlay(ctx, g, directorRef.current, markerProj, MARKER_AHEAD, W, H); // owner-only marker view (Owner PIN or ?dev=1)
      { const oa = g.onions > 0 && phaseRef.current === "playing"; if (oa !== onionAmmoRef.current) { onionAmmoRef.current = oa; setOnionAmmo(oa); } }
      const pph = phaseRef.current;
      if ((pph === "playing" || pph === "paused") && restartArmRef.current > 0 && now - restartArmRef.current < 2500) {
        ctx.fillStyle = "rgba(120,10,20,0.82)"; ctx.fillRect(0, 150, W, 40);
        txt(ctx, "TAP AGAIN TO RESTART", W / 2, 162, "#ffffff", 16, "center", "#400000");
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [sfx, setPhase, resetInput, onManEnter, pumpVoice, stopVoice]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      const i = inputRef.current;
      const ph = phaseRef.current;
      if (k === " " || k.indexOf("arrow") === 0) e.preventDefault();
      unlock();
      if (k === "arrowleft" || k === "a") i.left = true;
      else if (k === "arrowright" || k === "d") i.right = true;
      else if (k === "arrowup" || k === "w") i.up = true;
      else if (k === "arrowdown" || k === "s") i.down = true;
      else if (k === " " || k === "enter") {
        if (e.repeat) return;
        if (ph === "playing") i.throwReq = true;
        else if (ph === "paused") togglePause();
        else advance();
      } // FINAL MINT: no 1-5 level-jump keys on the title (frens play straight through from Level 1)
      else if (k === "p") togglePause();
      else if (k === "r") { if (!e.repeat) requestRestart(); }
      else if (k === "m") toggleSound();
    };
    const onUp = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      const i = inputRef.current;
      if (k === " ") e.preventDefault();
      if (k === "arrowleft" || k === "a") i.left = false;
      else if (k === "arrowright" || k === "d") i.right = false;
      else if (k === "arrowup" || k === "w") i.up = false;
      else if (k === "arrowdown" || k === "s") i.down = false;
    };
    const onBlur = (): void => resetInput();
    const onVis = (): void => { if (document.hidden && phaseRef.current === "playing") togglePause(); };
    const onHide = (): void => { if (phaseRef.current === "playing") togglePause(); }; // iOS Safari pagehide (app switch / lock) -> same pause hold
    window.addEventListener("pagehide", onHide);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [unlock, advance, requestRestart, togglePause, toggleSound, resetInput]);

  const hold = (key: HoldKey) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>): void => { e.preventDefault(); e.stopPropagation(); unlock(); inputRef.current[key] = true; },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>): void => { e.stopPropagation(); inputRef.current[key] = false; },
    onPointerLeave: (): void => { inputRef.current[key] = false; },
    onPointerCancel: (): void => { inputRef.current[key] = false; },
    onTouchStart: (e: { stopPropagation: () => void }): void => { e.stopPropagation(); },
    onTouchEnd: (e: { stopPropagation: () => void }): void => { e.stopPropagation(); },
    onMouseDown: (e: { stopPropagation: () => void }): void => { e.stopPropagation(); },
    onMouseUp: (e: { stopPropagation: () => void }): void => { e.stopPropagation(); },
    onClick: (e: { preventDefault: () => void; stopPropagation: () => void }): void => { e.preventDefault(); e.stopPropagation(); },
  });

  // Steering surface: BARS = direct horizontal thumb position; 1+4 = arrow tap zones + centre rocker.
  const steerAt = (e: PointerEvent<HTMLDivElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    let a = 0;
    if (prefs.mode === "bars") {
      a = axisFrom(x - r.width / 2, r.width / 2, CTRL_RATIO);
    } else {
      const zone = r.width * 0.27;
      if (x < zone) a = -1;
      else if (x > r.width - zone) a = 1;
      else a = axisFrom(x - r.width / 2, r.width / 2 - zone, CTRL_RATIO);
    }
    inputRef.current.axis = a;
    setTilt(a);
  };
  const steerEnd = (): void => { inputRef.current.axis = 0; setTilt(0); };
  const steerProps = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>): void => {
      e.preventDefault(); unlock();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* capture unavailable */ }
      steerAt(e);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>): void => { if (e.buttons !== 0 || e.pointerType === "touch") steerAt(e); },
    onPointerUp: steerEnd,
    onPointerCancel: steerEnd,
    onLostPointerCapture: steerEnd,
  };



  const lh = prefs.lh;
  const dock = DOCK_M;
  const noSelect: CSSProperties = { touchAction: "none", userSelect: "none", WebkitUserSelect: "none" };
  const small: CSSProperties = {
    ...noSelect,
    background: theme.fill.secondary,
    color: theme.text.primary,
    border: "1px solid " + theme.border.default,
    borderRadius: theme.radius.md,
    fontFamily: theme.font.family,
    fontSize: 12,
    fontWeight: 700,
    padding: "0 12px",
    minHeight: 44,
    minWidth: 44,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
  const pill = (color: string): CSSProperties => ({
    ...noSelect,
    position: "absolute",
    bottom: 8,
    background: "rgba(8,10,18,0.62)",
    color: color,
    border: "1.5px solid " + color,
    borderRadius: 8,
    fontFamily: theme.font.family,
    fontWeight: 700,
    fontSize: 12,
    letterSpacing: "0.04em",
    padding: "6px 12px",
    cursor: "pointer",
    lineHeight: 1,
  });
  // Option 2: bold red / green translucent corner arcade tabs for ▼ BRAKE / ▲ FAST (overlay on the street only — deck height unchanged).
  const arcadeTab = (kind: "brake" | "fast"): CSSProperties => ({
    ...pill(kind === "brake" ? "#ff6b6b" : "#5cf59a"),
    bottom: 9,
    fontWeight: 900,
    fontSize: 16,
    letterSpacing: "0.06em",
    padding: "11px 18px",
    border: "2.5px solid " + (kind === "brake" ? "#ff6b6b" : "#5cf59a"),
    borderRadius: 10,
    ...(kind === "brake"
      ? { background: "rgba(120,14,20,0.72)", color: "#ffd9d9", boxShadow: "0 0 14px rgba(255,70,70,0.75), inset 0 0 10px rgba(255,70,70,0.35)", textShadow: "0 0 6px rgba(255,90,90,0.9)" }
      : { background: "rgba(10,90,40,0.72)", color: "#d9ffe8", boxShadow: "0 0 14px rgba(62,224,122,0.75), inset 0 0 10px rgba(62,224,122,0.35)", textShadow: "0 0 6px rgba(80,240,140,0.9)" }),
  });
  const dockBtn = (on: boolean): CSSProperties => ({
    ...noSelect,
    background: on ? "rgba(255,210,63,0.12)" : "#1b212c",
    color: on ? "#ffd23f" : "#e8ecf2",
    border: "1px solid " + (on ? "#ffd23f" : "#3a4452"),
    borderRadius: 10,
    fontFamily: theme.font.family,
    fontSize: 11,
    fontWeight: 600,
    padding: "6px 0",
    width: 52,
    cursor: "pointer",
    lineHeight: 1.25,
  });
  const overlayLabel = phase === "start" ? (showBoard ? "" : RIOT && stageIdx === 4 ? "🔥 START FRENCH RIOT SEASON" : "▶ START L" + (stageIdx + 6)) : phase === "clear" && victory ? "🏆 PLAY AGAIN ▶" : phase === "paused" ? "RESUME" : phase === "over" ? "PLAY AGAIN" : phase === "clear" ? (stageIdx < STAGES.length - 1 ? "NEXT: LEVEL " + (stageIdx + 7) + " ▶" : "🎢 BONUS ROUND ▶") : "";
  const onScoreboard = phase === "over" || phase === "clear" || (phase === "start" && showBoard);
  const clearedAll = phase === "clear" && stageIdx >= STAGES.length - 1 ? true : phase === "start" && stats.clearedAll;
  const shareScore = phase === "over" || phase === "clear" ? Math.floor(gameRef.current.score) : stats.lastScore;
  const shareLevel = phase === "over" || phase === "clear" ? (gameRef.current.stage.lvl || gameRef.current.stage.id) : stats.lastLevel;
  const tweetUrl = shareTweetUrl(shareScore, shareLevel, clearedAll);
  const linkBtn: CSSProperties = {
    ...noSelect,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
    padding: "0 12px",
    borderRadius: 10,
    border: "2px solid #ffd23f",
    background: "rgba(10,16,32,0.92)",
    color: "#ffd23f",
    fontFamily: theme.font.family,
    fontWeight: 800,
    fontSize: 11,
    letterSpacing: "0.04em",
    textDecoration: "none",
    textAlign: "center",
  };
  const overlayTop = phase === "clear" || phase === "over" ? "76.5%" : "72%";
  const puckShift = tilt * (dock * 0.18);

  const steeringDock = (
    <div
      {...steerProps}
      style={{
        ...noSelect,
        width: prefs.mode === "bars" ? dock : undefined,
        maxWidth: prefs.mode === "bars" ? dock : dock * 1.5,
        minWidth: dock,
        height: dock,
        flex: prefs.mode === "bars" ? "0 0 auto" : "1 1 0",
        boxSizing: "border-box",
        borderRadius: 14,
        border: "2px solid #3ee07a",
        background: "#0c1210",
        boxShadow: "inset 0 0 18px rgba(62,224,122,0.12)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        cursor: "grab",
        overflow: "hidden",
      }}
    >
      {prefs.mode === "bars" ? (
        <>
          <BmxBars tilt={tilt} px={dock * 0.92} />
          <div style={{ color: "#c8d0dc", fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", marginTop: 2, fontFamily: theme.font.family }}>BMX BARS</div>
        </>
      ) : (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 6px", boxSizing: "border-box" }}>
          <div style={{ width: "25%", height: "74%", borderRadius: "14px 4px 4px 14px", background: tilt < -0.5 ? "#1f6a3c" : "#14301f", border: "1.5px solid #3ee07a", display: "flex", alignItems: "center", justifyContent: "center", color: "#3ee07a", fontSize: dock * 0.2 }}>◀</div>
          <div style={{ flex: 1, height: "60%", margin: "0 5px", borderRadius: 10, background: "#101814", border: "1px solid #2a5a3a", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: dock * 0.34, height: dock * 0.34, borderRadius: "50%", border: "3px solid #3ee07a", background: "radial-gradient(circle at 35% 35%, #2a3a30, #0c1210)", transform: "translateX(" + puckShift.toFixed(1) + "px)" }} />
            <div style={{ position: "absolute", bottom: 3, color: "#c8d0dc", fontSize: 9, fontWeight: 700, fontFamily: theme.font.family }}>1+4</div>
          </div>
          <div style={{ width: "25%", height: "74%", borderRadius: "4px 14px 14px 4px", background: tilt > 0.5 ? "#1f6a3c" : "#14301f", border: "1.5px solid #3ee07a", display: "flex", alignItems: "center", justifyContent: "center", color: "#3ee07a", fontSize: dock * 0.2 }}>▶</div>
        </div>
      )}
    </div>
  );
  const throwBtn = (
    <button
      aria-label={onionAmmo ? "Throw onion" : "Throw paper"}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>): void => { e.preventDefault(); requestThrow(); }}
      style={{
        ...noSelect,
        width: dock,
        height: dock,
        flex: "0 0 auto",
        borderRadius: "50%",
        border: "4px solid #ffcc1a",
        background: "radial-gradient(circle at 40% 35%, #2c3442, #161b24)",
        boxShadow: "0 0 0 2px #1a1206, 0 4px 14px rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 0,
        cursor: "pointer",
      }}
    >
      {onionAmmo ? (
        <svg width={dock * 0.7} height={dock * 0.7} viewBox="-12 -14 24 26" aria-hidden="true">
          <path d="M0 -13 Q-4 -15 -3 -17" stroke="#d8c08a" strokeWidth="1.2" fill="none" />
          <rect x="-1" y="-12" width="2" height="6" fill="#5ab04a" /><rect x="1" y="-11" width="1.8" height="4" fill="#5ab04a" />
          <path d="M-2.5 -6 L2.5 -6 L0 -9.5 Z" fill="#5a3210" />
          <ellipse cx="0" cy="1" rx="8" ry="7.4" fill="#5a3210" />
          <ellipse cx="0" cy="1" rx="6.6" ry="6.1" fill="#c8862a" />
          <ellipse cx="-2" cy="-0.5" rx="2.6" ry="3.8" fill="#e8b050" transform="rotate(-15 -2 -0.5)" />
          <path d="M0 -5.5 Q3.6 1 0 7" stroke="#8a5418" strokeWidth="0.9" fill="none" />
        </svg>
      ) : <RolledPaper px={dock * 0.78} />}
    </button>
  );
  const midCol = (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
      <button style={dockBtn(false)} onClick={() => { setPrefs((p: Prefs) => ({ ...p, mode: p.mode === "bars" ? "pad" : "bars" })); blurActive(); }}>
        {prefs.mode === "bars" ? "BARS" : "1+4"}<br /><span style={{ opacity: 0.65 }}>{prefs.mode === "bars" ? "1+4" : "BARS"}</span>
      </button>
      <button style={dockBtn(lh)} onClick={() => { setPrefs((p: Prefs) => ({ ...p, lh: !p.lh })); blurActive(); }}>
        ⇄ LH<br /><span style={{ opacity: 0.8 }}>{lh ? "ON" : "OFF"}</span>
      </button>
    </div>
  );

  return (
    <div className="pb-root-stable" style={{ background: theme.bg.base, color: theme.text.primary, fontFamily: theme.font.family, padding: "8px 8px 10px", paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 40px)", boxSizing: "border-box", display: "flex", justifyContent: "center", overflow: "hidden" }}>
      <div style={{ width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div ref={rideRootRef} aria-hidden="true" style={{ position: "fixed", left: 0, bottom: 0, width: 2, height: 2, overflow: "hidden", opacity: 0, pointerEvents: "none" }}>{RIDE_CLIPS.map((c) => <GameAudio key={c.src} src={c.src} label={c.label} preload="none" />)}</div>
        <div ref={noirRootRef} aria-hidden="true" style={{ position: "fixed", left: 0, bottom: 0, width: 2, height: 2, overflow: "hidden", opacity: 0, pointerEvents: "none" }}><GameAudio src={NOIR_CLIP.src} label={NOIR_CLIP.label} preload="none" /></div>
        <div ref={stingerRootRef} aria-hidden="true" style={{ position: "fixed", left: 0, bottom: 0, width: 2, height: 2, overflow: "hidden", opacity: 0, pointerEvents: "none" }}><GameAudio src={STINGER_CLIP.src} label={STINGER_CLIP.label} preload="none" /></div>
        <div ref={voiceRootRef} aria-hidden="true" style={{ position: "fixed", left: 0, bottom: 0, width: 2, height: 2, overflow: "hidden", opacity: 0, pointerEvents: "none" }}>{VOICE_CLIPS.map((c) => <GameAudio key={c.src} src={c.src} label={c.label} preload="none" />)}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginBottom: 6, flex: "0 0 auto" }}>
          <div style={{ fontWeight: 800, fontSize: 12, letterSpacing: "0.04em", lineHeight: 1.15, color: "#c78cff", maxWidth: 170 }}>
            PERP BOY · PARIS PANIC<div data-testid="hdr-level" style={{ color: "#ffd23f", fontSize: 10, fontWeight: 800, letterSpacing: "0.04em" }}>{STAGES[stageIdx] ? levelTitle(STAGES[stageIdx]) : ""}</div>
            {previewPass && <div style={{ color: "#ffd23f", fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", marginTop: 2 }}>{publicDrop ? "PUBLIC ARCADE PASS" : "PRIVATE PREVIEW PASS"}</div>}
            {previewPass && plays && plays.unlimited && <div data-testid="play-badge" style={{ display: "inline-block", background: "#ffd166", color: "#0b0907", borderRadius: 999, padding: "2px 8px", fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", marginTop: 2, boxShadow: "0 0 8px rgba(255,183,3,0.6)" }}>VIP FOLLOWER · UNLIMITED</div>}
            {previewPass && plays && !plays.unlimited && freeTime && (() => { const used = freeTime.used + pendingSecs; if (used < 720) return <div data-testid="play-badge" style={{ color: "#5cf59a", fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", marginTop: 2 }}>FREE PLAY</div>; const left = Math.max(0, freeTime.total - used); return <div data-testid="time-badge" style={{ color: "#ffb703", fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", marginTop: 2 }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} FREE</div>; })()}
            {previewPass && plays && !plays.unlimited && !freeTime && <div data-testid="play-badge" style={{ color: plays.used >= plays.max ? "#ff6b6b" : "#5cf59a", fontSize: 9, fontWeight: 800, letterSpacing: "0.08em", marginTop: 2 }}>{plays.used <= 0 ? plays.max + " PLAYS ON THIS PASS" : plays.used >= plays.max ? "LAST PLAY " + plays.used + "/" + plays.max : "PLAY " + plays.used + "/" + plays.max}</div>}
            <div style={{ color: theme.text.secondary, fontSize: 10, fontWeight: 500, letterSpacing: 0 }}>Best {high.toLocaleString("en-US")} <span data-testid="diff-badge" style={{ display: "inline-block", marginLeft: 4, padding: "1px 6px", borderRadius: 999, fontSize: 8.5, fontWeight: 800, letterSpacing: "0.08em", color: "#0a0d14", background: DIFF_COLOR[phase === "start" ? settings.diff : runDiff] }}>{diffName(phase === "start" ? settings.diff : runDiff)}</span></div>
            <div style={{ color: "#8d93a3", fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", marginTop: 2 }}>PLAYS {stats.plays.toLocaleString("en-US")} · CLEARS {stats.clears.toLocaleString("en-US")}</div>
          </div>
          <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
            {(phase === "clear" || phase === "over") && <button style={small} onClick={() => { goMenu(); blurActive(); }}>Menu</button>}
            <button aria-label="Tips" data-testid="tips-btn" style={{ ...small, padding: "0 8px", minWidth: 32 }} onClick={() => { if (phaseRef.current === "playing") togglePause(); setTipsOn(true); blurActive(); }}>?</button>
            <button data-testid="settings-btn" aria-label="Settings" style={{ ...small, minWidth: 0, padding: "0 10px", color: "#c78cff", border: "1px solid #c78cff" }} onClick={() => { openSettings(); blurActive(); }}>⚙</button>
            <button style={small} onClick={() => { toggleSound(); blurActive(); }}>{soundOn ? "Sound" : "Muted"}</button>
            <button style={{ ...small, ...(restartArmed ? { background: "#7a0a14", color: "#ffffff", border: "1px solid #ff6b6b" } : {}) }} onClick={() => { requestRestart(); blurActive(); }}>{restartArmed ? "Tap again" : "Restart"}</button>
          </div>
        </div>

        <div ref={stageBoxRef} style={{ flex: "1 1 auto", minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "relative", width: fit.w, height: fit.h, border: "1px solid " + theme.border.default, borderRadius: theme.radius.md, overflow: "hidden", lineHeight: 0 }}>
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              style={{ ...noSelect, width: "100%", height: "100%", display: "block", imageRendering: "pixelated" }}
            />
            {phase === "playing" && (
              <>
                <button {...hold("down")} style={{ ...arcadeTab("brake"), ...(lh ? { right: 8 } : { left: 8 }) }}>▼ BRAKE</button>
                <button {...hold("up")} style={{ ...arcadeTab("fast"), ...(lh ? { left: 8 } : { right: 8 }) }}>▲ FAST</button>
              </>
            )}
            {(phase === "clear" || phase === "over") && (() => {
              const stop = (e: { stopPropagation: () => void; preventDefault: () => void }): void => { e.stopPropagation(); e.preventDefault(); };
              const pct = (v: number, total: number): string => ((v / total) * 100).toFixed(3) + "%";
              const dialW = 54; const dialH = 76; const gap = 9; const okW = 58; const okH = 46;
              const totalW = dialW * 3 + okW + gap * 3;
              const x0 = (W - totalW) / 2;
              const y0 = 268;
              const chars = cleanInitials(initials).split("");
              const saved = savedRun >= 0;
              return (
                <div
                  onPointerDown={stop}
                  onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); }}
                  style={{ ...noSelect, position: "absolute", left: pct(x0, W), top: pct(y0, H), width: pct(totalW, W), height: pct(dialH, H), display: "flex", alignItems: "flex-start", gap: pct(gap, totalW), lineHeight: 1, touchAction: "manipulation" }}
                >
                  {[0, 1, 2].map((slot: number) => (
                    <div key={slot} style={{ width: pct(dialW, totalW), height: "100%", boxSizing: "border-box", borderRadius: 9, background: "rgba(10,16,32,0.92)", border: "2px solid #ffd23f", boxShadow: "0 0 10px rgba(255,210,63,0.55), inset 0 0 8px rgba(255,210,63,0.12)", display: "flex", flexDirection: "column", alignItems: "stretch", overflow: "hidden" }}>
                      <button aria-label={"Next letter " + (slot + 1)} onPointerDown={stop} onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); bumpInitial(slot, 1); }}
                        style={{ ...noSelect, flex: "1 1 0", border: "none", background: "transparent", color: "#ffe27a", fontSize: 13, padding: 0, cursor: "pointer", textShadow: "0 0 6px rgba(255,210,63,0.8)" }}>▲</button>
                      <div style={{ flex: "1.3 1 0", display: "flex", alignItems: "center", justifyContent: "center", color: "#ffffff", fontFamily: theme.pixel, fontSize: 20, textShadow: "2px 2px 0 #000, 0 0 8px rgba(255,255,255,0.5)" }}>{chars[slot]}</div>
                      <button aria-label={"Previous letter " + (slot + 1)} onPointerDown={stop} onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); bumpInitial(slot, -1); }}
                        style={{ ...noSelect, flex: "1 1 0", border: "none", background: "transparent", color: "#ffe27a", fontSize: 13, padding: 0, cursor: "pointer", textShadow: "0 0 6px rgba(255,210,63,0.8)" }}>▼</button>
                    </div>
                  ))}
                  <button aria-label="Save initials" onPointerDown={stop} onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); confirmInitials(); }}
                    style={{ ...noSelect, width: pct(okW, totalW), height: pct(okH, dialH), marginTop: pct((dialH - okH) / 2, dialH), boxSizing: "border-box", borderRadius: 9, background: saved ? "#b8ffd2" : "#3ee07a", color: "#05230f", border: "2px solid #b8ffd2", boxShadow: "0 0 10px rgba(62,224,122,0.6)", fontFamily: theme.font.family, fontWeight: 800, fontSize: saved ? 11 : 17, padding: 0, cursor: "pointer" }}>
                    {saved ? "SAVED!" : "OK"}
                  </button>

                </div>
              );
            })()}
            {phase === "start" && !showBoard && DEV && (
              <div data-testid="title-levels" style={{ position: "absolute", left: 0, right: 0, top: "57.5%", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, lineHeight: 1.1 }}>
                <div style={{ display: "flex", gap: 6 }}>
                  {STAGES.map((s, i) => {
                    const on = i === stageIdx;
                    return (
                      <button key={s.key} data-testid={"title-lvl-" + (i + 1)} onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); jumpLevel(i); blurActive(); }}
                        style={{ ...noSelect, minWidth: 44, minHeight: 36, borderRadius: 999, cursor: "pointer", border: "2px solid " + (on ? "#ffd23f" : "#4a5263"), background: on ? "rgba(255,210,63,0.22)" : "rgba(10,16,32,0.9)", color: on ? "#ffd23f" : "#c8d0dc", fontFamily: theme.font.family, fontWeight: 900, fontSize: 13, boxShadow: on ? "0 0 10px rgba(255,210,63,0.5)" : "none" }}>L{i + 1}</button>
                    );
                  })}
                </div>
                <div data-testid="title-lvl-name" style={{ fontFamily: theme.font.family, fontWeight: 800, fontSize: 10, letterSpacing: "0.08em", color: "#ffd23f", textShadow: "0 1px 2px #000" }}>{STAGES[stageIdx] ? levelTitle(STAGES[stageIdx]) : ""}</div>
              </div>
            )}
            {/* FINAL MINT: the 1-5 level-picker buttons are removed from the title so frens always start at Level 1 */}
            {phase === "start" && (
              <div style={{ position: "absolute", left: 0, right: 0, top: showBoard ? "58.5%" : "86%", display: "flex", justifyContent: "center", lineHeight: 1.2 }}>
                <button onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); setShowBoard(!showBoard); blurActive(); }}
                  style={{ ...noSelect, minHeight: 44, background: "rgba(10,16,32,0.9)", color: "#ffd23f", border: "2px solid #ffd23f", borderRadius: 10, fontFamily: theme.font.family, fontWeight: 800, fontSize: 12, padding: "0 11px", cursor: "pointer" }}>
                  {showBoard ? "◀ BACK" : "🏆 TOP 10"}
                </button>
                {!showBoard && onExitWorld1 && <button data-testid="world1-btn" onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); stopVoice(); onExitWorld1(); }}
                  style={{ ...noSelect, minHeight: 44, marginLeft: 6, background: "rgba(10,16,32,0.9)", color: "#5cf59a", border: "2px solid #5cf59a", borderRadius: 10, fontFamily: theme.font.family, fontWeight: 800, fontSize: 12, padding: "0 11px", cursor: "pointer" }}>◀ LEVELS 1-5</button>}
                {!showBoard && DEV && <button data-testid="bonus-test" onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); unlock(); stopVoice(); setBonusOpen(true); blurActive(); }}
                  style={{ ...noSelect, minHeight: 44, marginLeft: 6, background: "rgba(10,16,32,0.9)", color: "#ff7ad8", border: "2px solid #ff7ad8", borderRadius: 10, fontFamily: theme.font.family, fontWeight: 800, fontSize: 12, padding: "0 11px", cursor: "pointer" }}>
                  🎢 BONUS
                </button>}
                {!showBoard && <button data-testid="title-settings" onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); openSettings(); blurActive(); }}
                  style={{ ...noSelect, minHeight: 44, marginLeft: 6, background: "rgba(10,16,32,0.9)", color: DIFF_COLOR[settings.diff], border: "2px solid #c78cff", borderRadius: 10, fontFamily: theme.font.family, fontWeight: 800, fontSize: 12, padding: "0 11px", cursor: "pointer", lineHeight: 1.05 }}>
                  ⚙ SETTINGS<br /><span style={{ fontSize: 9, letterSpacing: "0.08em" }}>{diffName(settings.diff)}</span>
                </button>}
              </div>
            )}
            {phase === "start" && showBoard && (
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 8, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
                <BragOnX rank={mySavedBoard(scoreEntries, initials).rank} score={mySavedBoard(scoreEntries, initials).score} pinnedPostUrl={follow?.pinnedPostUrl} font={theme.font.family} compact />
              </div>
            )}
            {phase === "clear" && !victory && (
              <div style={{ position: "absolute", left: 0, right: 0, top: "calc(" + overlayTop + " + 58px)", display: "flex", justifyContent: "center", padding: "0 6px", boxSizing: "border-box", pointerEvents: "none" }}>
                <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "center", maxWidth: "100%", pointerEvents: "none" }}><LikePostEnd key={phase} screen={phase === "clear" ? "clear" : "over"} pinnedPostUrl={follow?.pinnedPostUrl} font={theme.font.family} /><BragOnX rank={myBoardRank(scoreEntries, initials, Math.floor(gameRef.current.score), savedRun)} score={Math.floor(gameRef.current.score)} pinnedPostUrl={follow?.pinnedPostUrl} font={theme.font.family} /></div>
              </div>
            )}
            {overlayLabel !== "" && !(settingsOpen && phase === "paused") && (
              <div style={{ position: "absolute", left: 0, right: 0, top: overlayTop, display: "flex", justifyContent: "center", lineHeight: 1.2 }}>
                <button
                  style={{ ...noSelect, background: "#f5f7fa", color: "#111418", border: "none", borderRadius: 12, fontFamily: theme.font.family, fontWeight: 800, fontSize: 18, letterSpacing: "0.06em", padding: "12px 0", width: "62%", cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.4)" }}
                  onClick={() => { if (phase === "paused") togglePause(); else advance(); blurActive(); }}
                >
                  {overlayLabel}
                </button>
              </div>
            )}
          </div>
        </div>

        {false && onScoreboard && previewPass && follow && plays?.unlimited && (
          <div style={{ flex: "0 0 auto", display: "flex", justifyContent: "center", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
            <a data-testid="share-score-game" href={followShareTweetUrl("", "", Math.max(shareScore, high))} target="_blank" rel="noopener noreferrer" style={linkBtn}>SHARE SCORE ON X</a>
          </div>
        )}
        {onScoreboard && !previewPass && (
          <div style={{ flex: "0 0 auto", display: "flex", justifyContent: "center", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
            <a href={tweetUrl} target="_blank" rel="noopener noreferrer" style={linkBtn}>SHARE SCORE ON X</a>
            {TIP_JAR_URL !== "" && <a href={TIP_JAR_URL} target="_blank" rel="noopener noreferrer" style={linkBtn}>BUY PERP BOY A PINT 🍺</a>}
          </div>
        )}
        <div ref={dockRowRef} style={{ ...noSelect, flex: "0 0 auto", marginTop: 4, marginBottom: raisePx, display: "flex", flexDirection: lh ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          {steeringDock}
          {midCol}
          {throwBtn}
        </div>
      </div>
      {bonusOpen && (
        <div data-testid="bonus-overlay" style={{ position: "fixed", inset: 0, zIndex: 50, background: "#0b0620" }}>
          <iframe title="Paris Panic Bonus Round" src="/bonus.html?bonus=1" allow="autoplay" style={{ width: "100%", height: "100%", border: "none", display: "block" }} />
          <button data-testid="bonus-close" aria-label="Close Bonus Round" onClick={() => setBonusOpen(false)} style={{ ...noSelect, position: "absolute", top: "calc(env(safe-area-inset-top, 0px) + 128px)", left: 10, background: "rgba(10,6,24,0.72)", color: "#ffd040", border: "1.5px solid rgba(255,208,64,0.8)", borderRadius: 999, fontFamily: theme.font.family, fontWeight: 800, fontSize: 10, padding: "5px 10px", cursor: "pointer" }}>✕ BACK</button>
        </div>
      )}
      {settingsOpen && (() => {
        const inRun = phase === "playing" || phase === "paused";
        const changed = inRun && settings.diff !== builtDiff;
        const st = STAGES[stageIdx];
        const curTrack = trackFor(settings.levelMusic, st);
        const sec: CSSProperties = { color: "#8d93a3", fontSize: 10, fontWeight: 800, letterSpacing: "0.14em", margin: "14px 0 6px" };
        const row: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", borderRadius: 10, background: "rgba(255,255,255,0.04)", border: "1px solid #232b3d", marginBottom: 6 };
        const tog = (on: boolean, id: string, fn: () => void) => (
          <button data-testid={id} onClick={fn} style={{ ...noSelect, minWidth: 62, minHeight: 32, borderRadius: 999, border: "2px solid " + (on ? "#3ee07a" : "#4a5263"), background: on ? "rgba(62,224,122,0.18)" : "#141824", color: on ? "#3ee07a" : "#8d93a3", fontFamily: theme.font.family, fontWeight: 800, fontSize: 12, cursor: "pointer" }}>{on ? "ON" : "OFF"}</button>
        );
        return (
          <div data-testid="settings-modal" onPointerDown={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); }}
            style={{ position: "fixed", inset: 0, zIndex: 70, background: "rgba(3,5,12,0)", display: "block", padding: 0, boxSizing: "border-box", pointerEvents: "none" }}>
            <div ref={panelRef} data-testid="settings-panel-compact" style={{ position: "absolute", pointerEvents: "auto", ...(panelPos ? { left: panelPos.x, top: panelPos.y } : { left: "50%", top: "50%", transform: "translate(-50%, -50%)" }), width: "74vw", maxWidth: 330, height: "72dvh", display: "flex", flexDirection: "column", overflow: "hidden", boxSizing: "border-box", padding: "0 8px 8px", borderRadius: 14, background: "rgba(11,15,28,0.86)", backdropFilter: "blur(1px)", border: "2px solid #c78cff", boxShadow: "0 0 24px rgba(199,140,255,0.35), inset 0 0 18px rgba(199,140,255,0.08)", fontFamily: theme.font.family, color: "#f5f7fa" }}>
              <div data-testid="settings-drag-handle" aria-label="Drag settings" onPointerDown={(e: PointerEvent<HTMLDivElement>): void => { e.preventDefault(); e.stopPropagation(); const el = panelRef.current; if (!el) return; const r = el.getBoundingClientRect(); panelDrag.current = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } }}
                onPointerMove={(e: PointerEvent<HTMLDivElement>): void => { const d = panelDrag.current; const el = panelRef.current; if (!d || d.id !== e.pointerId || !el) return; e.preventDefault(); const r = el.getBoundingClientRect(); setPanelPos(clampPanelPos({ x: e.clientX - d.dx, y: e.clientY - d.dy }, r.width, r.height)); }}
                onPointerUp={(e: PointerEvent<HTMLDivElement>): void => { if (!panelDrag.current || panelDrag.current.id !== e.pointerId) return; panelDrag.current = null; const el = panelRef.current; if (el) { const r = el.getBoundingClientRect(); const c = clampPanelPos({ x: r.left, y: r.top }, r.width, r.height); setPanelPos(c); try { window.localStorage.setItem(PANEL_POS_KEY, JSON.stringify(c)); } catch { /* ignore */ } } }}
                onPointerCancel={(): void => { panelDrag.current = null; }}
                style={{ ...noSelect, flex: "0 0 auto", height: 22, margin: "0 -8px 4px", borderRadius: "12px 12px 0 0", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "grab", touchAction: "none", background: "rgba(199,140,255,0.22)", color: "#e6d4ff", fontSize: 10, fontWeight: 800, letterSpacing: "0.12em" }}>⠿ DRAG TO MOVE ⠿</div>
              <div style={{ flex: "1 1 auto", minHeight: 0, display: "flex", gap: 6 }}>
              <div data-testid="plumb-slider" role="slider" aria-label="Raise controls" aria-valuemin={0} aria-valuemax={18} aria-valuenow={raiseMm}
                onPointerDown={(e: PointerEvent<HTMLDivElement>): void => { e.preventDefault(); e.stopPropagation(); plumbRef2.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } const r = e.currentTarget.getBoundingClientRect(); const top = r.top + 16, hgt = r.height - 32; changeRaise(Math.round((1 - (e.clientY - top) / hgt) * 18 * 2) / 2); }}
                onPointerMove={(e: PointerEvent<HTMLDivElement>): void => { if (plumbRef2.current !== e.pointerId) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); const top = r.top + 16, hgt = r.height - 32; changeRaise(Math.round((1 - (e.clientY - top) / hgt) * 18 * 2) / 2); }}
                onPointerUp={(e: PointerEvent<HTMLDivElement>): void => { if (plumbRef2.current === e.pointerId) plumbRef2.current = null; }}
                onPointerCancel={(): void => { plumbRef2.current = null; }}
                style={{ ...noSelect, flex: "0 0 46px", position: "relative", touchAction: "none", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid #2a3245", cursor: "ns-resize" }}>
                <div style={{ position: "absolute", top: 2, left: 0, right: 0, textAlign: "center", fontSize: 9, fontWeight: 900, color: "#8d93a3" }}>18</div>
                <div style={{ position: "absolute", bottom: 2, left: 0, right: 0, textAlign: "center", fontSize: 9, fontWeight: 900, color: "#8d93a3" }}>0</div>
                <div style={{ position: "absolute", top: 16, bottom: 16, left: "50%", width: 4, marginLeft: -2, borderRadius: 2, background: "#2f3a52" }} />
                <div style={{ position: "absolute", bottom: 16, left: "50%", width: 4, marginLeft: -2, borderRadius: 2, height: "calc((100% - 32px) * " + (raiseMm / 18) + ")", background: "#3ee07a" }} />
                <div data-testid="plumb-knob" style={{ position: "absolute", left: "50%", marginLeft: -17, width: 34, height: 22, marginBottom: 0, borderRadius: 6, background: "#ffd23f", border: "2px solid #111", color: "#111", fontSize: 9, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", bottom: "calc(16px + (100% - 32px) * " + (raiseMm / 18) + " - 11px)" }}>{raiseMm.toFixed(1)}</div>
              </div>
              <div style={{ flex: "1 1 auto", minWidth: 0, overflowY: "auto", paddingRight: 2 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontFamily: "Bungee, " + theme.font.family, fontSize: 20, color: "#c78cff", textShadow: "0 0 10px rgba(199,140,255,0.6)" }}>⚙ SETTINGS</div>
                  <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.12em", color: "#8d93a3" }}>PARIS PANIC · {levelTitle(st)}{inRun ? " · PAUSED" : ""}</div>
                </div>
                <button data-testid="settings-close" aria-label="Close settings" onClick={closeSettings} style={{ ...noSelect, width: 36, height: 36, borderRadius: 999, border: "1.5px solid #4a5263", background: "#141824", color: "#f5f7fa", fontSize: 16, cursor: "pointer" }}>✕</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6, padding: "5px 8px", borderRadius: 8, background: "rgba(255,255,255,0.05)", fontSize: 11, fontWeight: 800 }}><span>↕ RAISE CONTROLS <span data-testid="raise-readout" style={{ color: "#ffd23f" }}>{raiseMm.toFixed(1)} mm</span></span><button style={{ ...small, minHeight: 26, fontSize: 10 }} onClick={() => { changeRaise(0); blurActive(); }}>Reset</button></div>


              <div style={sec}>{DEV ? "QUICK TEST · JUMP TO LEVEL" : "LEVEL SELECT · UNLOCKED LEVELS"}</div>
              <div style={{ display: "flex", gap: 6 }}>
                {STAGES.map((s, i) => {
                  const on = i === stageIdx;
                  return (
                    <button key={s.key} data-testid={"set-lvl-" + (i + 1)} disabled={i + 1 > unlocked} onClick={() => { if (i + 1 <= unlocked) jumpLevel(i); }}
                      style={{ ...noSelect, opacity: i + 1 > unlocked ? 0.38 : 1, flex: 1, minHeight: 38, borderRadius: 999, cursor: i + 1 > unlocked ? "not-allowed" : "pointer", border: "2px solid " + (on ? "#ffd23f" : "#2a3245"), background: on ? "rgba(255,210,63,0.18)" : "rgba(255,255,255,0.03)", color: on ? "#ffd23f" : "#c8d0dc", fontFamily: theme.font.family, fontWeight: 900, fontSize: 13 }}>{i + 1 > unlocked ? "🔒" : "L" + (i + 1)}</button>
                  );
                })}
              </div>
              <div data-testid="set-lvl-name" style={{ fontSize: 11, fontWeight: 800, color: "#ffd23f", marginTop: 5, letterSpacing: "0.05em" }}>{levelTitle(st)} · {st.era}</div>
              <div style={{ fontSize: 10, color: "#8d93a3" }}>{unlocked < STAGES.length && !DEV ? "Clear a level to unlock the next one. " : ""}{phase === "start" ? "Selected for your next START." : "Tap a level to restart straight into it."}</div>

              <div style={sec}>VOICE CHATTER</div>
              <VoiceChatterSetting accent="#c78cff" />
              <OwnerVoiceTuning level={stageIdx + 6} accent="#c78cff" />
              <div style={sec}>DIFFICULTY · 1 EASIEST → 5 HARDEST</div>
              <div style={{ display: "flex", gap: 5 }}>
                {DIFF_ORDER.map((d: Difficulty) => {
                  const t = DIFFS[d]; const on = settings.diff === d; const col = DIFF_COLOR[d];
                  return (
                    <button key={d} data-testid={"diff-" + d} aria-pressed={on} aria-label={"Difficulty " + d + " " + t.label} onClick={() => pickDiff(d)}
                      style={{ ...noSelect, touchAction: "manipulation", flex: "1 1 0", minWidth: 0, minHeight: 56, padding: "4px 0 3px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, borderRadius: 12, cursor: "pointer", border: "2px solid " + (on ? col : "#2a3245"), background: on ? col : "rgba(255,255,255,0.03)", boxShadow: on ? "0 0 14px " + col + "99" : "none", color: on ? "#0a0d14" : col, fontFamily: theme.font.family }}>
                      <span style={{ fontFamily: "Bungee, " + theme.font.family, fontSize: 22, lineHeight: 1 }}>{d}</span>
                      <span style={{ fontSize: 8.5, fontWeight: 900, letterSpacing: "0.04em", lineHeight: 1.1, color: on ? "#0a0d14" : "#c8d0dc" }}>{t.label}</span>
                    </button>
                  );
                })}
              </div>
              <div data-testid="diff-desc" style={{ marginTop: 7, padding: "6px 9px", borderRadius: 10, border: "1.5px solid " + DIFF_COLOR[settings.diff], background: "rgba(255,255,255,0.04)", lineHeight: 1.25 }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: DIFF_COLOR[settings.diff] }}>{settings.diff} · {DIFFS[settings.diff].label} <span style={{ color: "#f5f7fa", fontWeight: 700 }}>— {DIFFS[settings.diff].sub}</span></div>
                <div style={{ fontSize: 10, color: "#a8afbf" }}>{DIFFS[settings.diff].tag}</div>
              </div>
              <div style={{ fontSize: 10, color: "#8d93a3", marginTop: 4 }}>{inRun ? (changed ? "Live now: speed, lives, chasers & assist. Tap APPLY & RESTART for full hazard density." : "Applied to your run right now.") : "Starts on your next run."}</div>

              <div style={sec}>SOUND &amp; MUSIC</div>
              <div style={row}><span style={{ fontSize: 13, fontWeight: 700 }}>Master Sound</span>{tog(soundOn, "tog-sound", () => { toggleSound(); })}</div>
              <div style={row}><span style={{ fontSize: 13, fontWeight: 700 }}>Music</span>{tog(settings.music, "tog-music", () => { unlock(); updSettings((s: GameSettings) => ({ ...s, music: !s.music })); })}</div>
              <div style={row}><span style={{ fontSize: 13, fontWeight: 700 }}>SFX &amp; Voices</span>{tog(settings.sfx, "tog-sfx", () => { updSettings((s: GameSettings) => ({ ...s, sfx: !s.sfx })); if (sfxRef.current === false) stopVoice(); })}</div>
              <div style={{ ...sec, margin: "10px 0 6px", color: "#ffd23f" }}>LEVEL MUSIC · <span data-testid="music-level">{levelTitle(st)}</span></div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                {[...MUSIC_TRACKS.filter((t) => t.paris), ...MUSIC_TRACKS.filter((t) => !t.paris)].map((t) => {
                  const on = curTrack === t.id;
                  return (
                    <button key={t.id} data-testid={"track-" + t.id} onClick={() => { unlock(); warmRide(t.id); updSettings((s: GameSettings) => ({ ...s, levelMusic: { ...s.levelMusic, [levelKey(st)]: t.id } })); }}
                      style={{ ...noSelect, minHeight: 40, padding: "4px 4px", borderRadius: 10, cursor: "pointer", border: "2px solid " + (on ? "#ffd23f" : t.paris ? "#3a4a8a" : "#2a3245"), background: on ? "rgba(255,210,63,0.16)" : t.paris ? "rgba(70,100,220,0.10)" : "rgba(255,255,255,0.03)", color: on ? "#ffd23f" : "#c8d0dc", fontFamily: theme.font.family, fontWeight: 800, fontSize: 10.5, lineHeight: 1.15 }}>
                      {t.id === "mute" ? "🔇 " : t.paris ? "🇫🇷 " : "♪ "}{t.label}
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: 10, color: "#8d93a3", marginTop: 5 }}>Saved per level · previewing while this menu is open{settings.music ? "" : " (Music is OFF)"}</div>

              <div style={sec}>CONTROLS</div>
              <div style={row}><span style={{ fontSize: 13, fontWeight: 700 }}>Left-Hand Layout</span>{tog(lh, "tog-lh", () => { setPrefs((p: Prefs) => ({ ...p, lh: !p.lh })); })}</div>
              <div style={row}><span style={{ fontSize: 13, fontWeight: 700 }}>Steering</span>
                <button data-testid="tog-steer" onClick={() => setPrefs((p: Prefs) => ({ ...p, mode: p.mode === "bars" ? "pad" : "bars" }))} style={{ ...noSelect, minWidth: 62, minHeight: 32, borderRadius: 999, border: "2px solid #3ee07a", background: "rgba(62,224,122,0.12)", color: "#3ee07a", fontFamily: theme.font.family, fontWeight: 800, fontSize: 12, cursor: "pointer", padding: "0 10px" }}>{prefs.mode === "bars" ? "BMX BARS" : "1+4 PAD"}</button>
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {changed && <button data-testid="apply-restart" onClick={applyRestart} style={{ ...noSelect, flex: 1.3, minHeight: 46, borderRadius: 12, border: "none", background: DIFF_COLOR[settings.diff], color: "#0a0d14", fontFamily: theme.font.family, fontWeight: 900, fontSize: 14, letterSpacing: "0.04em", cursor: "pointer" }}>APPLY &amp; RESTART</button>}
                <button data-testid="settings-done" onClick={closeSettings} style={{ ...noSelect, flex: 1, minHeight: 46, borderRadius: 12, border: changed ? "2px solid #f5f7fa" : "none", background: changed ? "transparent" : "#f5f7fa", color: changed ? "#f5f7fa" : "#111418", fontFamily: theme.font.family, fontWeight: 900, fontSize: 14, letterSpacing: "0.04em", cursor: "pointer" }}>{inRun ? "RESUME" : "DONE"}</button>
              </div>
              </div>
              </div>
            </div>
          </div>
        );
      })()}
      {(
        <div
          data-testid="plumb-strip"
          onPointerDown={(e: PointerEvent<HTMLDivElement>): void => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ } plumbRef.current = { id: e.pointerId, y0: e.clientY, x0: e.clientX, mm0: raiseMm, engaged: false }; }}
          onPointerMove={(e: PointerEvent<HTMLDivElement>): void => {
            const d = plumbRef.current; if (!d || d.id !== e.pointerId) return; e.preventDefault();
            const dy = d.y0 - e.clientY; const dx = e.clientX - d.x0;
            if (!d.engaged) { if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx)) return; d.engaged = true; d.y0 = e.clientY; d.mm0 = raiseMm; setPlumbOn(true); return; }
            changeRaise(Math.round((d.mm0 + (d.y0 - e.clientY) * 0.0625) * 2) / 2);
          }}
          onPointerUp={(e: PointerEvent<HTMLDivElement>): void => { e.preventDefault(); plumbRef.current = null; setPlumbOn(false); }}
          onPointerCancel={(): void => { plumbRef.current = null; setPlumbOn(false); }}
          style={{ position: "fixed", right: 0, top: 72, width: 14, height: stripH, zIndex: 40, touchAction: "none", userSelect: "none", WebkitUserSelect: "none", background: "transparent" }}
        >
          <div aria-hidden="true" data-testid="plumb-line" className={hintShow ? "pb-plumb-pulse" : undefined} style={{ position: "absolute", right: 6, top: 0, bottom: 0, width: 2, borderRadius: 1, background: hintShow ? "rgba(255,210,63,0.9)" : "rgba(255,255,255,0.45)", opacity: plumbOn ? 1 : 0, transition: plumbOn ? "opacity 0.1s" : "opacity 0.6s ease 0.5s", pointerEvents: "none" }} />
          <div data-testid="plumb-readout" aria-hidden="true" style={{ position: "absolute", right: 14, top: "42%", background: "rgba(10,16,32,0.85)", color: "#ffd23f", border: "1px solid #ffd23f", borderRadius: 8, padding: "3px 8px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", opacity: plumbOn ? 1 : 0, transition: plumbOn ? "opacity 0.1s" : "opacity 0.6s ease 0.5s", pointerEvents: "none" }}>Raise {raiseMm.toFixed(1)} mm</div>
        </div>
      )}
      {tipsOn && (phase !== "playing" && phase !== "paused") && (
        <div data-testid="tips-overlay" onClick={() => closeTips()} style={{ position: "fixed", left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, background: "rgba(3,5,10,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12, boxSizing: "border-box" }}>
          <div data-testid="tips-card" style={{ width: "min(94vw, 360px)", boxSizing: "border-box", background: "rgba(10,16,32,0.97)", border: "2px solid #ffd23f", borderRadius: 14, padding: "12px 14px 14px", fontFamily: theme.font.family, fontSize: 12, boxShadow: "0 8px 28px rgba(0,0,0,0.7)" }}>
            <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: "0.08em", color: "#ffd23f", marginBottom: 8, textAlign: "center" }}>PARIS PANIC CONTROLS</div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>⇄ LH</div><div style={{ flex: 1, color: "#e8ecf4" }}>Left-handed mode. Swaps the controls to the other side.</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>BARS / 1+4</div><div style={{ flex: 1, color: "#e8ecf4" }}>Steer with the BMX bars, or switch to the 1+4 pad.</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>Sound</div><div style={{ flex: 1, color: "#e8ecf4" }}>Sound on or off (shows Muted).</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>Restart</div><div style={{ flex: 1, color: "#e8ecf4" }}>Tap twice to restart the level.</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>▼ BRAKE</div><div style={{ flex: 1, color: "#e8ecf4" }}>Hold to slow down.</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>▲ FAST</div><div style={{ flex: 1, color: "#e8ecf4" }}>Hold to speed up.</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>Throw</div><div style={{ flex: 1, color: "#e8ecf4" }}>Big yellow button: throw the paper.</div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 5, lineHeight: 1.25 }}><div style={{ flex: "0 0 92px", fontWeight: 800, color: "#ffd23f" }}>Slide to raise</div><div style={{ flex: 1, color: "#e8ecf4" }}>Drag up or down on the right edge to raise the controls 0-18 mm. Also in ⚙ Settings.</div></div>
            <button data-testid="tips-close" onClick={(e: { stopPropagation: () => void }): void => { e.stopPropagation(); closeTips(); }} style={{ ...small, width: "100%", marginTop: 6, minHeight: 42, background: "#3ee07a", color: "#05230f", border: "none", fontSize: 14, letterSpacing: "0.06em" }}>GOT IT</button>
            <div style={{ textAlign: "center", fontSize: 10, opacity: 0.6, marginTop: 6 }}>Tap anywhere to close. The ? button brings this back.</div>
          </div>
        </div>
      )}
      {introOn && (
        <div data-testid="paris-intro" style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(3,5,10,0.9)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12, boxSizing: "border-box", fontFamily: theme.font.family }}>
          <div style={{ width: "min(92vw, 360px)", background: "linear-gradient(180deg, #102a5c 0%, #0a1020 100%)", border: "3px solid #ffd23f", borderRadius: 16, padding: "16px 14px", textAlign: "center", color: "#f5f7fa", boxShadow: "0 10px 30px rgba(0,0,0,0.7)" }}>
            <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", margin: "0 auto 10px", width: 120 }}><div style={{ flex: 1, background: "#1f4fbf" }} /><div style={{ flex: 1, background: "#ffffff" }} /><div style={{ flex: 1, background: "#e8202a" }} /></div>
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.14em", color: "#5cf59a" }}>WORLD 2 UNLOCKED</div>
            <div style={{ marginTop: 6, fontSize: 30, fontWeight: 800, lineHeight: 1.05, color: "#ffd23f", textShadow: "2px 2px 0 #000" }}>LEVEL {(startIdx ?? 0) + 6}</div>
            <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.12em", color: "#ffffff", textShadow: "2px 2px 0 #000" }}>PARIS!</div>
            <div style={{ marginTop: 6, fontSize: 12, fontWeight: 700, color: "#c8d0dc" }}>{STAGES[startIdx ?? 0] ? STAGES[startIdx ?? 0].name : ""}</div>
            <button data-testid="paris-go" onClick={(): void => { setIntroOn(false); blurActive(); startGame(startIdx ?? 0, true); }} style={{ ...noSelect, marginTop: 14, width: "100%", minHeight: 48, borderRadius: 12, border: "none", background: "linear-gradient(180deg, #22c55e, #16a34a)", color: "#031a0a", fontFamily: theme.font.family, fontWeight: 800, fontSize: 17, letterSpacing: "0.06em", cursor: "pointer" }}>ALLEZ! RIDE ▶</button>
          </div>
        </div>
      )}
      {(phase === "over" || (phase === "clear" && victory)) && (
        <DailyPerpEnd score={Math.floor(gameRef.current.score)} level={(gameRef.current.stage.lvl ?? 1) + 5} papers={gameRef.current.deliveries} total={gameRef.current.subs}
          clear={phase === "clear"} place="Paris" followHandle={follow?.handle} onPlayAgain={() => { advance(); blurActive(); }} onScoreboard={() => blurActive()} onExtraLife={phase === "over" && !extraUsedRef.current ? continueRun : undefined} pinnedPostUrl={follow?.pinnedPostUrl} bragRank={myBoardRank(scoreEntries, initials, Math.floor(gameRef.current.score), savedRun)} font={theme.font.family} />
      )}
      {sponsorOn && <SponsorCard seconds={5} onDone={() => { sponsorOnRef.current = false; setSponsorOn(false); advance(); blurActive(); }} />}
      {flashHint && (true) && (
        <>
          <style>{FLASH_CSS}</style>
          <div data-testid={"flash-" + flashHint.id} onPointerDown={(e: PointerEvent<HTMLDivElement>): void => { e.stopPropagation(); dismissFlash(); }} style={flashHint.spot === "settings" ? { ...flashStyle(flashHint.spot, flashTop), zIndex: 90 } : flashStyle(flashHint.spot, flashTop)}>{flashHint.text}</div>
        </>
      )}
      {getAppOn && !isStandalone() && <InstallTip onClose={() => setGetAppOn(false)} />}
      {introOn && !isStandalone() && !getAppOn && <button data-testid="get-app-btn" onClick={openGetApp} style={{ position: "fixed", right: 10, top: "calc(env(safe-area-inset-top, 0px) + 8px)", zIndex: 85,  ...noSelect, minHeight: 30, padding: "0 10px", borderRadius: 999, border: "1.5px solid #ffd166", background: "rgba(20,16,10,0.85)", color: "#ffd166", fontFamily: theme.font.family, fontWeight: 800, fontSize: 11, cursor: "pointer" }}>📲 Get the app</button>}
      <LegalFooter />
    </div>
  );
}
