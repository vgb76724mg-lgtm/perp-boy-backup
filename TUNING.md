# Perp Boy voice tuning (our side)

Local only. Nothing here is deployed or pushed. Config is baked into the build at build time.

## Files
- Config: `repo/src/audio/voice_tuning.json`
- One-command tuner: `/workspace/perp_boy_integrate_v6/tune.sh`
- Previous configs: `tuning_history/`

## Change the tuning for everyone
```
./tune.sh show
./tune.sh L5=12 L8=9
./tune.sh overlapChance=0.1 voiceGainDb=1 musicDuckDb=-9 sfxDipDb=-6
./tune.sh exported_from_owner_sliders.json
./tune.sh L5=12 --dry          # validate + clamp only, writes nothing
./tune.sh L5=12 --no-check     # skip the before/after playtest measurement
```
The tuner validates and clamps, saves the old config to `tuning_history/`, builds and measures before, writes the config, rebuilds and measures after, then prints lines per minute before -> after. Then commit locally. Do not push without Gavin's OK.

## Keys and limits
| key | meaning | range |
|---|---|---|
| gaps.L1..L10 | minimum start-to-start gap between voice lines, seconds. 0 = the director's own gaps (4.0 s, boss lines 2.8 s) | 0..30 |
| overlapChance | chance a rare comic overlap is armed for a line | 0..0.125 (about 1 in 8 max) |
| overlapMinLinesBetween | lines that must pass between two comic overlaps | 7..30 |
| voiceGainDb | voice level | -6..+6 |
| musicDuckDb | how far the music drops under a voice; also how far the 12/21 stinger drops under a voice | -20..0 |
| sfxDipDb | how far sound effects dip under a voice | -12..0 |
| chatter.quiet / normal / busy | player "Voice chatter" gap multipliers | 0.3..3 |

Current baked values: L1 0, L2 0, L3 0, L4 8, L5 11, L6-L10 8; overlap 0.125, min 7 lines between; voice 0 dB; music duck -9 dB; SFX dip -6 dB; chatter 1.6 / 1 / 0.65.

Invalid text falls back to the default. Out-of-range numbers are clamped to the limit.

## Player setting
Settings > "Voice chatter": Quiet / Normal / Busy. Saved on the player's device (`pb_voice_chatter_v1`). It multiplies the gaps only. It never cuts a line.

## Hidden owner sliders (this device only)
In the game's Settings, unlock with the existing Owner PIN. Sliders: gap for the current level or all levels, overlap chance, voice gain, music duck, SFX dip. Saved only in that browser (`pb_owner_voice_tune_v1`) and only overrides the baked config on that device. "Reset to default" clears it. "Export" gives short JSON that `./tune.sh <file>` accepts, so a try on one phone can be locked in for everyone. No server endpoint was added.

## 12/21 stinger: its own deck (Gavin, 14 Dec: "if we had two turntables, can't we play both separately?")
- The stinger plays on its own gain ("deck"), separate from the voices.
- It fires on schedule near the finish of Mk 1 L3 and L5, even if a voice line is playing. It no longer waits for quiet.
- Voice lines may start while the stinger is playing.
- While any voice plays, the stinger is ducked by musicDuckDb (default -9 dB, gain 0.345 -> 0.1224) and comes back up when the voices end.
- Neither ever cuts the other; both play in full.
- The stinger does not count as a voice, so the max-2-voices rule and the rare comic overlap are unchanged.
- Level end, Game Over, Restart and Mute still stop the stinger, as before.

## Hard voice rules (never changed by tuning)
Every voice line plays in full: never shortened, trimmed, faded or cut. Normally one voice at a time over the crowd bed. Only a rare deliberate comic overlap (about 1 in 8, never back-to-back, max 2 voices), and both lines play in full. Sound effects never cut voices.

## Hidden trigger markers (Gavin, 14 Dec: "Perp triggers the sprites' voice lines as he progresses")
Invisible markers sit under the level visuals, one data file per level: `src/triggers/data/L1.json … L10.json` (L1–5 = Mk 1, L6–10 = Paris). Players never see them.
- **pass**: bound to a sprite kind (Karen, Tinfoil, waiter, peddler, gendarme, …). When Perp rides past that sprite the sprite speaks (once per pass, per level run). This replaces the old hidden near-miss trigger.
- **point**: a fixed spot (e.g. the Paris level-start boss call).
- **sfx**: plays one SFX name from the SFX pool (never cuts a voice). **loop**: fades a sound loop in, holds, fades out ("crowd swell"), always ducked under any voice. Ships off (one example each: `L1-example-sfx`, `L6-example-swell`).
- **engine**: reference only (grey in the overlay). The engine already fires these on sprite position (Karen's approach shout, Tinfoil cue, old fellas, the 12/21 stinger).
- Fields: `y` (street position), `x`, `lead` (fire this many px early), `reach` (how close sideways Perp must be), `enabled`, `ch` + `clip` (voice), `extra` (counts against the level's `lpmCap`).
- Rules never bypassed: every line goes through the voice queue and plays in full; per-level gaps and cooldowns still apply; rare comic overlap (about 1 in 8, max 2 voices, never back to back); `lpmCap` per level (lines started in the last 60 s) stops markers raising the rate; the stinger deck and ducking are untouched.
- Owner view: Settings > Owner PIN > "Show trigger markers" draws coloured dots + labels over the game (green pass, cyan point, orange sfx, violet loop, grey engine, red = off, hollow ring = already fired). Also works on `?dev=1`. Pick a marker to move it along the street (dy), fire it earlier (lead) or switch it off. Nudges are saved on that phone only.
- To lock nudges in for everyone: owner panel > "Export markers", then `node tune_markers.mjs export.json` (add `--dry` to preview, `--list` to list all markers), then rebuild.

## Like the post button
The unlock screen has "❤️ LIKE THE POST" under the Follow button. It opens `https://x.com/intent/like?tweet_id=ID`. The ID comes from one place: `PINNED_TWEET_ID` in `src/config.ts` (or, if empty, the digits in the pinned post URL set in /host). Until one is set it uses `PINNED_TWEET_ID_PLACEHOLDER`. It cannot auto-like or verify, so nothing is gated on it. It is not on share cards, previews or the landing page.
