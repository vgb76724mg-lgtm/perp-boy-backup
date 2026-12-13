/* PARIS PANIC v2: every clip is from our French World Tour toolbox. Voice-bus order is the playback index used by the engine. */
export interface AudioClip { id: string; src: string; label: string; }
const clip = (file: string, id: string, label: string): AudioClip => ({ id, src: "/assets/audio/" + file, label });
export const RIDE_CLIPS: AudioClip[] = [
  clip("music_paris_accordion.mp3", "paris_accordion", "Accordion Bounce (L1 Montmartre Morning)"),
  clip("music_paris_house_funk.mp3", "paris_house_funk", "French House Funk (L2 Champs-Elysees Rush)"),
  clip("music_paris_anthem_rock.mp3", "paris_anthem_rock", "Paris Anthem Rock (L3 Cafe & Rabble Riot)"),
  clip("music_paris_garage_punk.mp3", "paris_garage_punk", "Paris Garage-Punk (L4 Left Bank Midnight Blitz)"),
  clip("music_paris_twilight_synth.mp3", "paris_twilight_synth", "Twilight Synthwave (L5 Arc Finale + Bonus Round)"),
  clip("music_track_1221_v2_vocals.mp3", "musketeer", "Twelve Twenty-One v2 vocals (Paris gameplay)"),
  clip("music_red_right_hand.mp3", "mintbeat", "Red Right Hand (Mk 1) - exact Mk 1 Perp Boy Levels 3 and 5 track"),
  clip("music_bluegrass_banjo_chase.mp3", "bluegrass", "Bluegrass Banjo Chase (Level 2)"),
  clip("music_irish_pogues_punk.mp3", "pogues", "Irish Pogues Punk (Level 4)"),
];
export const NOIR_CLIP = clip("music_track_1221_v2_vocals.mp3", "noir", "Twelve Twenty-One v2 (title / results)");
export const STINGER_CLIP = clip("mackerel_title.mp3", "stinger", "unused in Paris");
/** Gav's takes: Gavin hasn't picked A/B/C yet - change a filename here to swap a take (files live in public/assets/audio/). */
export const GAV_TAKES = {
  kinell: "gav_kinell_A.mp3", alltime: "gav_alltime_A.mp3", oreyt: "gav_oreyt_A.mp3", trump: "gav_trump_A.mp3", tekpiss: "gav_tekpiss_A.mp3",
  roverum: "gav_roverum_terrace.mp3", itch: "itch_shout.mp3",
  whistle: "itch_whistle_placeholder.mp3", // SLOT: replace with Gavin's own recorded whistle when he sends it
};
function GAV_TAKE_CLIPS(): AudioClip[] {
  return [clip(GAV_TAKES.kinell, "gav-kinell", "Gav: Kin'ell!"), clip(GAV_TAKES.alltime, "gav-alltime", "Gav: All'time"), clip(GAV_TAKES.oreyt, "gav-oreyt", "Gav: Agh? O'reyt"),
    clip(GAV_TAKES.trump, "gav-trump", "Gav: Kin' love Trump!"), clip(GAV_TAKES.tekpiss, "gav-tekpiss", "Gav: Tek piss!"), clip(GAV_TAKES.roverum, "gav-roverum", "Gav: Roverum chant"),
    clip(GAV_TAKES.itch, "itch-shout", "Gav: ITCH! (van dog call)"), clip(GAV_TAKES.whistle, "itch-whistle", "Gav whistle slot (placeholder)")];
}
export const GAV_VO = { kinell: 59, alltime: 60, oreyt: 61, trump: 62, tekpiss: 63, roverum: 64, itch: 65, whistle: 66 };
export const VOICE_CLIPS: AudioClip[] = [
  clip("paris_1A.mp3", "paris-1a", "Gilets jaunes A"), clip("paris_1B.mp3", "paris-1b", "Gilets jaunes B"),
  clip("paris_2A.mp3", "paris-2a", "Waiter A"), clip("paris_2B.mp3", "paris-2b", "Waiter B"),
  clip("paris_3A.mp3", "paris-3a", "Gendarme A"), clip("paris_3B.mp3", "paris-3b", "Gendarme B"),
  clip("paris_4A.mp3", "paris-4a", "Peddler A"), clip("paris_4B.mp3", "paris-4b", "Peddler B"),
  clip("lebiro_A1.mp3", "lebiro-a1", "Le Biro A1"), clip("lebiro_A2.mp3", "lebiro-a2", "Le Biro A2"),
  clip("mackerel_A.mp3", "mackerel-a", "Mackerel A"), clip("mackerel_B.mp3", "mackerel-b", "Mackerel B"),
  clip("rabble_01.mp3", "rabble-01", "Rabble 1"), clip("rabble_02.mp3", "rabble-02", "Rabble 2"), clip("rabble_03.mp3", "rabble-03", "Rabble 3"),
  clip("rabble_04.mp3", "rabble-04", "Rabble 4"), clip("rabble_05.mp3", "rabble-05", "Rabble 5"),
  clip("perp_what_the_fluff.mp3", "perp-wtf", "Perp Boy: What the fluff"), clip("perp_ave_some_onions.mp3", "perp-onions", "Perp Boy: Ave some onions"),
  clip("perp_mind_the_glue.mp3", "perp-glue", "Perp Boy: Mind the glue"),
  clip("lebiro_title.mp3", "lebiro-title", "Le Biro title"), clip("mackerel_title.mp3", "mackerel-title", "Mackerel title"),
  // Bo By-then cameo lines (France copies at 75% volume of the original Perp Boy droid_01-06), indexes 22-27
  clip("bo_fr_01.mp3", "bo-fr-01", "Bo By-then 1 (France -25%)"), clip("bo_fr_02.mp3", "bo-fr-02", "Bo By-then 2 (France -25%)"), clip("bo_fr_03.mp3", "bo-fr-03", "Bo By-then 3 (France -25%)"),
  clip("bo_fr_04.mp3", "bo-fr-04", "Bo By-then 4 (France -25%)"), clip("bo_fr_05.mp3", "bo-fr-05", "Bo By-then 5 (France -25%)"), clip("bo_fr_06.mp3", "bo-fr-06", "Bo By-then 6 (France -25%)"),
  // Gavin's gag: ~1 s after Monsieur Mackerel shouts his name, a cheeky British voice asks "Er... smell fish?" (index 28)
  clip("er_smell_fish.mp3", "er-smell-fish", "Er... smell fish? (Mackerel gag)"),
  // CHAOS RAMP (Gavin 13 Dec): Madame Le Biro hassling Monsieur Mackerel, indexes 29-35
  clip("lebiro_B1.mp3", "lebiro-b1", "Le Biro: Mon stylo! Rendez-moi mon stylo!"), clip("lebiro_B2.mp3", "lebiro-b2", "Le Biro: Sacre bleu, quel voyou a bicyclette!"),
  clip("hassle_lb_bins.mp3", "hassle-lb-bins", "Le Biro: Mackerel! Your bins are on fire again!"), clip("hassle_lb_cameras.mp3", "hassle-lb-cameras", "Le Biro: Stop posing for ze cameras, and fix ze street!"),
  clip("hassle_lb_biro.mp3", "hassle-lb-biro", "Le Biro: Sign ze paper! Wiz my giant biro!"),
  clip("hassle_mk_debate.mp3", "hassle-mk-debate", "Mackerel: Zis is not a riot! Zis is a lively debate!"), clip("01_sakri_blur_mackerel.mp3", "hassle-mk-back", "Mackerel: Sacre bleu! Get off my back, Madame!"),
  // Mk 1 Perp Boy exact clips: Leftie FASCIST! pack (36-38, same order as Mk 1: shrill / megaphone / raspy) + Tin Foil Boy (39-40)
  clip("fascist_shrill.mp3", "fascist-shrill", "Leftie FASCIST! shrill (Mk 1)"), clip("fascist_megaphone.mp3", "fascist-megaphone", "Leftie FASCIST! megaphone (Mk 1)"), clip("fascist_raspy.mp3", "fascist-raspy", "Leftie FASCIST! raspy (Mk 1)"),
  clip("tinfoil_told_you.mp3", "tinfoil-told", "Tin Foil Boy: Told you! (Mk 1)"), clip("tinfoil_wake_up_man.mp3", "tinfoil-wake", "Tin Foil Boy: Wake up, man (Mk 1)"),
  // Gavin-approved comedy clips (13 Dec, "put that in with the rest"), indexes 41-44. All ride the same Mk 1-paced fellaQ voice bus.
  clip("02_mange_tout_del.mp3", "trotter-mange", "Perp Boy (Del-style): Mange tout, mange tout!"), clip("03_bonnet_de_douche_del.mp3", "trotter-bonnet", "Perp Boy (Del-style): Bonnet de douche, Mackerel!"),
  clip("04_during_the_war_short.mp3", "war-short", "Old-timer: During the war..."), clip("05_during_the_war_bins.mp3", "war-bins", "Old-timer: During the war, we didn't have flaming wheelie bins!"),
  // Gavin adds (13 Dec 11:58 / 11:59): Madame Le Biro "Vive la France !" (45) + Monty Python French "You silly pig-dog!" (46)
  clip("lebiro_vive_la_france.mp3", "lebiro-vive", "Le Biro: Vive la France !"), clip("french_pig_dog.mp3", "french-pig-dog", "French heckler: You silly pig-dog!"),
  // BBQ RAMPAGE (Gavin 13 Dec 12:0x): 47 Le Biro spit-at-interrupt, 48-50 crowd spits (short / hock / crowd chorus), 51-52 "Mon ami!", 53 "Pardon !", 54 Mackerel "Oh, merde !", 55 Le Biro angry "Mange tout, Mackerel !"
  clip("lebiro_spit_interrupt_v2.mp3", "lebiro-spit-int", "Mackerel cut off: Le Biro Pah! HOCK-PTFF! Vive la France!"),
  clip("01_spit_short_ptff.mp3", "spit-short", "Street: Ptff!"), clip("02_spit_full_hock_ptff.mp3", "spit-hock", "Street: Hock-ptff!"), clip("03_spit_crowd_french.mp3", "spit-crowd", "Patriot crowd: Peuh! Bah! spits"),
  clip("05_mon_ami_del.mp3", "mon-ami-del", "Perp Boy (Del-style): Mon ami!"), clip("06_mon_ami_french.mp3", "mon-ami-fr", "Parisian: Mon ami!"),
  clip("french_pardon.mp3", "pardon", "Parisian: Pardon !"), clip("mackerel_oh_merde.mp3", "mk-merde", "Mackerel: Oh, merde !"),
  clip("lebiro_angry_mange_tout.mp3", "lebiro-mange-tout", "Le Biro (angry): Mange tout, Mackerel !"),
  // Life of Brian beat (Gavin 12:21): 56 rabble chorus "He IS the Messiah!" -> 57 Le Biro "He's NOT!" -> 58 Le Biro "Naughty boy!" (split, Gavin 12:22)
  clip("rabble_he_is_the_messiah.mp3", "rabble-messiah", "Rabble: He IS the Messiah!"), clip("lebiro_hes_not.mp3", "lebiro-hes-not", "Le Biro: He's NOT!"), clip("lebiro_naughty_boy.mp3", "lebiro-naughty", "Le Biro: Naughty boy!"),
  // ROUND 2 (Gavin 13 Dec 21:11), indexes 59-66: Gav's own lines + Roverum chant + van ITCH! shout + whistle slot. PLACEHOLDER takes - swap files in GAV_TAKES.
  ...GAV_TAKE_CLIPS(),
];
export const TROTTER_VO = { mange: 41, bonnet: 42, warShort: 43, warBins: 44 };
/* Mk 1 Perp Boy voice pacing, measured read-only from the live Mk 1 build: one line on the voice bus at a time, 600 ms breather (VOICE_GAP_MS),
   only the newest pending line kept, stale lines dropped after 1.2 s (VOICE_STALE_MS). Mk 1's busiest level (L5) lands ~14 lines in ~42 s = one every ~3 s,
   so Paris adds a 3.0 s start-to-start spacing on top so its denser French street cast never talks more often than Mk 1 at its busiest. */
export const PARIS_VO_SPACING_MS = 3000;
export const HASSLE_LINES = { lbB1: 29, lbB2: 30, lbBins: 31, lbCameras: 32, lbBiro: 33, mkDebate: 34, mkBack: 35 };
export const PARIS_FASCIST0 = 36;
export const PARIS_TF_TOLD = 39;
export const PARIS_TF_WAKE = 40;
export const SMELL_FISH_INDEX = 28;
/** Mackerel lines that shout his name (mackerel_title = 21, mackerel_A = 10) trigger the smell-fish gag */
export const MACKEREL_SHOUT_INDEXES: number[] = [21, 10];
export const SMELL_FISH_DELAY_MS = 1000;
export const SMELL_FISH_COOLDOWN_MS = 14000;
export const BO_VOICE_BASE = 22;
export const TINFOIL_TOLD_INDEX = 39;
export const TINFOIL_WAKE_INDEX = 40;
export const ALL_CLIPS: AudioClip[] = [...RIDE_CLIPS, NOIR_CLIP, STINGER_CLIP, ...VOICE_CLIPS];
