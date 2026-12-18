/* OWNER CONFIG (central dial registry, 17 Dec 2026; Gavin: "future proof ... additional adjustability").
   ONE place for every new tunable: loading screen, Paris preload, advert slot, voice safety timing, music / crowd / stinger levels,
   sprite dials and spare blank trip-line slots. Each dial is a plain number (toggles are 0/1) with a default, a range and a group.
   Layers read a value with ownerCfg("id") (a named cue); nothing here imports game, audio or level code, so a layer can be
   added, swapped or removed without touching any other layer. Owner changes come from the PIN-protected Tools dock and are
   saved on THIS device only (localStorage). Players never see this; with no override every dial returns its baked default.
   Adding a dial later = one new line in DIALS (or fill a spare slot) + read it where it is used. No refactor needed. */
export type DialGroup = "loading" | "preload" | "advert" | "voice" | "levels" | "sprites" | "street" | "avenue" | "voiceSlots" | "combo" | "medals" | "hint" | "spare";

/* PER-SPRITE VOICE SLOTS (17 Dec 2026, Gavin t1906u / t1909u): one isolated on/off switch + one max-plays-per-lap dial per character,
   behind the owner PIN. "chars" = the voice director's character keys (Mk 1 + Paris) that belong to the slot. A new character plugs in by
   filling a spare slot's chars (or adding one line here); the director reads ONLY these dials, so no other code changes.
   Defaults never tighten today's pacing (the per-lap no-repeat rule and cooldowns still apply on top). */
export interface VoiceSlot { id: string; label: string; chars: string[]; max: number; spare?: boolean }
export const VOICE_SLOTS: VoiceSlot[] = [
  { id: "bo", label: "Bo (Old Bo / Bo By-then)", chars: ["oldbo", "bo"], max: 12 },
  { id: "karen", label: "Karen", chars: ["karen"], max: 3 },
  { id: "tinfoil", label: "Tinfoil Guy", chars: ["tinfoil"], max: 4 },
  { id: "gav_itch", label: "Gav / Itch", chars: ["gav", "itch"], max: 10 },
  { id: "kim", label: "Kim", chars: ["kim"], max: 3 },
  { id: "prichard", label: "Prichard", chars: ["prichard"], max: 3 },
  { id: "fairy_gip", label: "Fairy dog-turd \"Gip!\" reactions", chars: ["fairy_gip"], max: 4 },
  // Paris street cast (18 Dec 2026, OLL-276): each Paris character gets its own on/off + max-per-lap dial behind the PIN. Defaults stay loose (on, generous max).
  { id: "p_mackerel", label: "Paris: Monsieur Mackerel", chars: ["mackerel"], max: 8 },
  { id: "p_lebiro", label: "Paris: Madame Le Biro", chars: ["lebiro"], max: 8 },
  { id: "p_waiter", label: "Paris: Waiter", chars: ["waiter"], max: 4 },
  { id: "p_peddler", label: "Paris: Peddler", chars: ["peddler"], max: 4 },
  { id: "p_gendarme", label: "Paris: Gendarme", chars: ["gendarme"], max: 4 },
  { id: "p_rabble", label: "Paris: Rabble (heckles)", chars: ["rabble"], max: 6 },
  { id: "p_gilets", label: "Paris: Gilets jaunes", chars: ["gilets"], max: 4 },
  { id: "p_street", label: "Paris: Street / Parisians", chars: ["street"], max: 6 },
  { id: "p_perp", label: "Paris: Perp Boy", chars: ["perp"], max: 6 },
  { id: "p_oldtimer", label: "Paris: Old-timer (\"During the war\")", chars: ["oldtimer"], max: 3 },
  { id: "p_smellfish", label: "Paris: \"Er... smell fish?\" gag", chars: ["smellfish"], max: 3 },
  ...[1, 2, 3, 4].map((n): VoiceSlot => ({ id: "spare" + n, label: "Spare voice slot " + n + " (future sprite)", chars: [], max: 3, spare: true })),
];
const SLOT_OF = new Map<string, string>();
for (const v of VOICE_SLOTS) for (const c of v.chars) SLOT_OF.set(c, v.id);
/** voice slot id for a director character key (undefined = not slotted, no extra gate) */
export function voiceSlotOf(ch: string): string | undefined { return SLOT_OF.get(ch); }
export interface DialDef { id: string; label: string; group: DialGroup; min: number; max: number; step: number; unit: string; def: number; toggle?: boolean; spare?: boolean }

export const DIALS: DialDef[] = [
  // loading screen layer (src/loading)
  { id: "loading.minShowMs", label: "Loading screen: shortest show time", group: "loading", min: 0, max: 6000, step: 100, unit: " ms", def: 1200 },
  { id: "loading.maxWaitMs", label: "Loading screen: give up waiting after", group: "loading", min: 1500, max: 20000, step: 500, unit: " ms", def: 6000 },
  // preload layer
  { id: "preload.on", label: "Preload Paris during Mk 1", group: "preload", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "preload.startAtLevel", label: "Start Paris preload from Mk 1 level", group: "preload", min: 1, max: 5, step: 1, unit: "", def: 1 },
  // advert slot layer (plug-and-play)
  { id: "advert.on", label: "Advert slot on the loading screen", group: "advert", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "advert.holdMs", label: "Advert slot: hold the card at least", group: "advert", min: 0, max: 10000, step: 250, unit: " ms", def: 0 },
  // voice safety timing (director lane)
  { id: "voice.watchdogGraceMs", label: "Voice watchdog grace after a clip's end", group: "voice", min: 500, max: 5000, step: 100, unit: " ms", def: 1500 },
  { id: "voice.staleBlockMs", label: "Waiting newcomer may hold repeat speakers for", group: "voice", min: 0, max: 8000, step: 250, unit: " ms", def: 2500 },
  { id: "voice.boFallbackS", label: "Bo fallback: ask for a Bo line if he has been quiet for", group: "voice", min: 8, max: 90, step: 1, unit: " s", def: 30 },
  // levels (dB offsets on top of the matched mix)
  { id: "levels.crowdDb", label: "Crowd loops (rabble) level", group: "levels", min: -12, max: 6, step: 0.5, unit: " dB", def: 0 },
  { id: "levels.stingerDb", label: "12/21 stinger level", group: "levels", min: -12, max: 6, step: 0.5, unit: " dB", def: 0 },
  { id: "levels.glassDb", label: "Glass-smash SFX level (Levels 3 and 5)", group: "levels", min: -12, max: 6, step: 0.5, unit: " dB", def: 0 },
  { id: "levels.glassOn", label: "Glass-smash SFX on (Levels 3 and 5)", group: "levels", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  // sprite dials (future sprite adjuster plugs in here; defaults = no change)
  { id: "sprites.scale", label: "Street cast sprite scale", group: "sprites", min: 0.5, max: 1.5, step: 0.05, unit: "x", def: 1 },
  { id: "sprites.speed", label: "Street cast walk speed", group: "sprites", min: 0.5, max: 1.5, step: 0.05, unit: "x", def: 1 },
  { id: "sprites.spawn", label: "Street cast spawn rate", group: "sprites", min: 0.5, max: 1.5, step: 0.05, unit: "x", def: 1 },
  { id: "sprites.mk1Swap", label: "Mk 1 caricature sweep (Old Bo By-then + upgraded street characters; off = old pixels)", group: "sprites", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  // street cast layer (src/street): upgraded caricature walkers on a shuffle-bag rotation, Mk 1 L1-5 only, decoration only (no collisions)
  { id: "street.on", label: "Street cast layer on (upgraded walkers, shuffle-bag)", group: "street", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "street.density", label: "Street cast: walkers on screen", group: "street", min: 0, max: 8, step: 1, unit: "", def: 3 },
  { id: "street.laneX", label: "Street walkers lane offset (0 = centre of the grey pavement, + right / - left)", group: "street", min: -80, max: 15, step: 1, unit: "", def: 0 },
  { id: "street.fairyGip", label: "Rah-rah fairy dog-turd footprints + Gip! gag", group: "street", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "street.footprintS", label: "Fairy footprints fade after", group: "street", min: 5, max: 60, step: 1, unit: " s", def: 25 },
  // THE AVENUE cast preset (Gavin t1935u "These sprites are for the Avenue!"): isolated from the regular rotation and from Paris
  { id: "avenue.on", label: "The Avenue cast on (Alice, tiggy lads, Plasterer Gav, Itch, green T4 van)", group: "avenue", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "avenue.level", label: "The Avenue cast shows on Mk 1 level", group: "avenue", min: 1, max: 5, step: 1, unit: "", def: 1 },
  { id: "avenue.only", label: "Avenue preview: Avenue cast only (hide regular walkers there)", group: "avenue", min: 0, max: 1, step: 1, unit: "", def: 0, toggle: true },
  { id: "avenue.driveway", label: "Driveway: green T4 van + Plasterer Gav + Itch", group: "avenue", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "avenue.alice", label: "Busy Alice (garden chair, dustpan walk, dog walk with Itch)", group: "avenue", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "avenue.tiggy", label: "Cheeky lads playing tiggy", group: "avenue", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  // per-sprite voice slots (see VOICE_SLOTS): on/off + max plays per lap
  ...VOICE_SLOTS.flatMap((v): DialDef[] => [
    { id: "vslot." + v.id + ".on", label: v.label + ": voice on", group: "voiceSlots", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true, spare: v.spare },
    { id: "vslot." + v.id + ".max", label: v.label + ": max plays per lap", group: "voiceSlots", min: 0, max: 20, step: 1, unit: "", def: v.max, spare: v.spare },
  ]),
  // PREVIEW POLISH (18 Dec 2026, Gavin t2127u): each upgrade is its own block with its own on/off switch + dials (src/polish/polish.ts)
  { id: "combo.on", label: "Combo streaks & arcade juice: ON/OFF", group: "combo", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "combo.multOn", label: "Streak multiplier on (bonus points for streaks)", group: "combo", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "combo.x2At", label: "x2 multiplier from streak of", group: "combo", min: 2, max: 20, step: 1, unit: " hits", def: 3 },
  { id: "combo.x3At", label: "x3 multiplier from streak of", group: "combo", min: 3, max: 30, step: 1, unit: " hits", def: 5 },
  { id: "combo.x4At", label: "x4 multiplier from streak of", group: "combo", min: 4, max: 40, step: 1, unit: " hits", def: 10 },
  { id: "combo.popsOn", label: "Floating streak pop-ups (\"+bonus x2 STREAK!\")", group: "combo", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "combo.kickOn", label: "Micro screen-kick when the multiplier steps up", group: "combo", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "combo.kick", label: "Screen-kick intensity", group: "combo", min: 0, max: 1, step: 0.05, unit: "", def: 0.35 },
  { id: "combo.missBreaks", label: "A missed throw breaks the streak", group: "combo", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "medals.on", label: "End-of-run medal & beat-your-best chase: ON/OFF", group: "medals", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "medals.chase", label: "Show the NEW BEST / pts-from-your-best chase bar", group: "medals", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "medals.bronze", label: "Bronze medal from score", group: "medals", min: 0, max: 20000, step: 100, unit: " pts", def: 1500 },
  { id: "medals.silver", label: "Silver medal from score", group: "medals", min: 0, max: 30000, step: 100, unit: " pts", def: 3000 },
  { id: "medals.gold", label: "Gold medal from score", group: "medals", min: 0, max: 40000, step: 100, unit: " pts", def: 5000 },
  { id: "medals.acid", label: "Acid medal from score", group: "medals", min: 0, max: 60000, step: 100, unit: " pts", def: 7500 },
  { id: "hint.on", label: "First-time steer/throw hint: ON/OFF", group: "hint", min: 0, max: 1, step: 1, unit: "", def: 1, toggle: true },
  { id: "hint.seconds", label: "First-time hint: show for", group: "hint", min: 0.5, max: 6, step: 0.5, unit: " s", def: 2 },
  { id: "hint.level", label: "First-time hint: shows on level", group: "hint", min: 1, max: 10, step: 1, unit: "", def: 1 },
  // spare blank trip-line slots: unwired, ready to be named and read by a future layer
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: "spare." + n, label: "Spare trip-line " + n + " (not wired)", group: "spare" as DialGroup, min: 0, max: 100, step: 1, unit: "", def: 0, spare: true })),
];

const KEY = "pb_owner_cfg_v1";
const byId = new Map(DIALS.map((d) => [d.id, d]));
let ovr: Record<string, number> = {};
try { const raw = window.localStorage.getItem(KEY); if (raw) ovr = JSON.parse(raw) as Record<string, number>; } catch { /* storage unavailable */ }
const subs = new Set<() => void>();
const clamp = (d: DialDef, v: number): number => Math.min(d.max, Math.max(d.min, v));

/** read a dial (named cue). Unknown ids return the fallback (0 by default), so a reader never crashes. */
export function ownerCfg(id: string, fallback = 0): number {
  const d = byId.get(id); if (!d) return fallback;
  const v = ovr[id];
  return typeof v === "number" && Number.isFinite(v) ? clamp(d, v) : d.def;
}
export function ownerCfgOn(id: string): boolean { return ownerCfg(id) >= 0.5; }
export function ownerCfgCustom(id: string): boolean { return typeof ovr[id] === "number"; }
/** owner sets a dial (null = back to the baked default). Saved on this device only. */
export function setOwnerCfg(id: string, v: number | null): void {
  const d = byId.get(id); if (!d) return;
  if (v === null || !Number.isFinite(v)) delete ovr[id]; else ovr[id] = clamp(d, v);
  try { if (Object.keys(ovr).length) window.localStorage.setItem(KEY, JSON.stringify(ovr)); else window.localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  subs.forEach((f) => { try { f(); } catch { /* ignore */ } });
}
export function resetOwnerCfg(group?: DialGroup): void {
  for (const d of DIALS) if (!group || d.group === group) delete ovr[d.id];
  try { if (Object.keys(ovr).length) window.localStorage.setItem(KEY, JSON.stringify(ovr)); else window.localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  subs.forEach((f) => { try { f(); } catch { /* ignore */ } });
}
export function onOwnerCfgChange(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }
export function exportOwnerCfgJson(): string { return JSON.stringify(ovr, null, 1); }
export const dbGain = (db: number): number => Math.pow(10, db / 20);
