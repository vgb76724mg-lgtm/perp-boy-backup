/* Every shipped clip. Drop a new file in public/audio/ and append it here.
   Voice-bus order is the playback index: do not reorder clips 0–14
   (12 old-guy lines, then the 3 Karen "FASCIST!" takes). Tinfoil Boy is 15 and 16. */

export interface AudioClip { id: string; src: string; label: string; }

const clip = (file: string, id: string, label: string): AudioClip => ({ id, src: "/audio/" + file, label });

/* Gameplay tracks, same order as RIDE_KEYS: wasp, bluegrass, pogues, punk.
   17 Dec 2026: Level 3 = "Race of the Wasp" (OwlishMedia, CC0 1.0), Level 5 = "Fast Cheerful punk rock lo-fi" (annandistance, CC0 1.0).
   Both trimmed to a seamless loop and matched to -15.2 LUFS like the other beds (loops level layer then applies its x0.8). */
export const RIDE_CLIPS: AudioClip[] = [
  clip("music_l3_race_of_the_wasp.mp3", "wasp", "Level 3 Race of the Wasp (CC0)"),
  clip("music_bluegrass_banjo_chase.mp3", "bluegrass", "Level 2 Bluegrass Banjo Chase"),
  clip("music_irish_pogues_punk.mp3", "pogues", "Level 4 Irish Pogues Punk"),
  clip("music_l5_fast_cheerful_punk.mp3", "punk", "Level 5 Fast Cheerful Punk Rock (CC0)"),
];

export const NOIR_CLIP = clip("music_dark_noir_bell.mp3", "noir", "Original Mint instrumental for title, menus, results and leaderboard");
export const STINGER_CLIP = clip("stinger_1221.mp3", "stinger-1221", "Levels 3 and 5 original Mint stinger");

export const VOICE_CLIPS: AudioClip[] = [
  clip("droid_01.mp3", "droid-01", "Old guy voice 1"),
  clip("droid_02.mp3", "droid-02", "Old guy voice 2"),
  clip("droid_03.mp3", "droid-03", "Old guy voice 3"),
  clip("droid_04.mp3", "droid-04", "Old guy voice 4"),
  clip("droid_05.mp3", "droid-05", "Old guy voice 5"),
  clip("droid_06.mp3", "droid-06", "Old guy voice 6"),
  clip("half_01.mp3", "half-01", "Old guy voice 1, second take"),
  clip("half_02.mp3", "half-02", "Old guy voice 2, second take"),
  clip("half_03.mp3", "half-03", "Old guy voice 3, second take"),
  clip("half_04.mp3", "half-04", "Old guy voice 4, second take"),
  clip("half_05.mp3", "half-05", "Old guy voice 5, second take"),
  clip("half_06.mp3", "half-06", "Old guy voice 6, second take"),
  clip("sfx_karen_fascist_shrill.mp3", "karen-shrill", "Karen FASCIST, shrill"),
  clip("sfx_karen_fascist_megaphone.mp3", "karen-megaphone", "Karen FASCIST, megaphone"),
  clip("sfx_karen_fascist_raspy.mp3", "karen-raspy", "Karen FASCIST, raspy"),
  clip("sfx_tinfoil_told_you.mp3", "tinfoil-told", "Tinfoil Boy: Told you!"),
  clip("sfx_tinfoil_wake_up_man.mp3", "tinfoil-wake", "Tinfoil Boy: Wake up, man"),
  clip("itch_shout.mp3", "itch-shout", "Gav: Itch! (dog trigger)"), // 17 Dec 2026, Gavin t1983u: appended at the end so clips 0-16 keep their index
];
export const ITCH_SHOUT_INDEX = VOICE_CLIPS.findIndex((c) => c.id === "itch-shout");

export const TINFOIL_TOLD_INDEX = VOICE_CLIPS.findIndex((c) => c.id === "tinfoil-told");
export const TINFOIL_WAKE_INDEX = VOICE_CLIPS.findIndex((c) => c.id === "tinfoil-wake");

export const ALL_CLIPS: AudioClip[] = [...RIDE_CLIPS, NOIR_CLIP, STINGER_CLIP, ...VOICE_CLIPS];
