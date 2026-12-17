#!/usr/bin/env python3
"""Street cast asset builder (17 Dec 2026). Reads the approved 8-frame walk sheets from /workspace/sprite_makeover_17dec,
downsizes them to game strips (store scale 0.25 for people = ~2.2x the drawn size, so they stay crisp) and writes
public/assets/img/street/<id>.png plus src/street/castManifest.ts. Re-run after any sprite redraw; nothing else changes."""
import json, os
from PIL import Image
SRC = "/workspace/sprite_makeover_17dec"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public/assets/img/street")
os.makedirs(OUT, exist_ok=True)
PEOPLE = 0.25
# id, json, key, frames glob prefix, store scale, role
SPECS = [
  ("dogwalker", "wave1/wave1_walk_frames.json", "s1_dogwalker", "wave1/frames/s1_dogwalker_walk_%02d.png", PEOPLE),
  ("warden", "wave1/wave1_walk_frames.json", "s2_warden", "wave1/frames/s2_warden_walk_%02d.png", PEOPLE),
  ("youtuber1", "wave1/wave1_walk_frames.json", "s3_youtuber", "wave1/frames/s3_youtuber_walk_%02d.png", PEOPLE),
  ("granny", "wave1/wave1_walk_frames.json", "s4_granny", "wave1/frames/s4_granny_walk_%02d.png", PEOPLE),
  ("clown", "wave1/wave1_walk_frames.json", "s5_clown", "wave1/frames/s5_clown_walk_%02d.png", PEOPLE),
  ("guarddog", "wave1/wave1_walk_frames.json", "s6_guarddog", "wave1/frames/s6_guarddog_walk_%02d.png", PEOPLE),
  ("pups", "wave1/wave1_walk_frames.json", "s7_pups", "wave1/frames/s7_pups_walk_%02d.png", PEOPLE),
  ("pups_jr", "wave1/wave1_walk_frames.json", "s7a_pup_jackrussell", "wave1/frames/s7a_pup_jackrussell_walk_%02d.png", PEOPLE),
  ("pups_beagle", "wave1/wave1_walk_frames.json", "s7b_pup_beagle", "wave1/frames/s7b_pup_beagle_walk_%02d.png", PEOPLE),
  ("gav", "wave2/wave2_walk_frames.json", "s8_plasterer", "wave2/frames/s8_plasterer_walk_%02d.png", PEOPLE),
  ("cop", "wave2/wave2_walk_frames.json", "s9_cop", "wave2/frames/s9_cop_walk_%02d.png", PEOPLE),
  ("pubmate", "wave2/wave2_walk_frames.json", "s10_pubmate", "wave2/frames/s10_pubmate_walk_%02d.png", PEOPLE),
  ("goth", "wave2/wave2_walk_frames.json", "s11_goth", "wave2/frames/s11_goth_walk_%02d.png", PEOPLE),
  ("jogger", "wave2/wave2_walk_frames.json", "s12_jogger", "wave2/frames/s12_jogger_walk_%02d.png", PEOPLE),
  ("trolley", "wave2/wave2_walk_frames.json", "s13_trolley", "wave2/frames/s13_trolley_walk_%02d.png", PEOPLE),
  ("youtuber2", "youtubers_bonus/youtubers_bonus_frames.json", "yt2_puffer_gimbal", "youtubers_bonus/frames/yt2_puffer_gimbal_walk_%02d.png", PEOPLE),
  ("youtuber3", "youtubers_bonus/youtubers_bonus_frames.json", "yt3_shades_mic", "youtubers_bonus/frames/yt3_shades_mic_walk_%02d.png", PEOPLE),
  ("fight", "youtubers_bonus/youtubers_bonus_frames.json", "yt4_fight_filming", "youtubers_bonus/frames/yt4_fight_filming_%02d.png", PEOPLE),
  ("pvc_dog", "pvc_and_fairy/pvc_fairy_frames.json", "pvc_dog", "pvc_and_fairy/frames/pvc_dog_walk_%02d.png", PEOPLE),
  ("pvc_cat", "pvc_and_fairy/pvc_fairy_frames.json", "pvc_cat", "pvc_and_fairy/frames/pvc_cat_walk_%02d.png", PEOPLE),
  ("pvc_pig", "pvc_and_fairy/pvc_fairy_frames.json", "pvc_pig", "pvc_and_fairy/frames/pvc_pig_walk_%02d.png", PEOPLE),
  ("fairy", "pvc_and_fairy/pvc_fairy_frames.json", "street_fairy_rahrah_v2", "pvc_and_fairy/frames/street_fairy_rahrah_v2_walk_%02d.png", PEOPLE),
  ("lad_stick", "family_pack_v2/family_pack_v2_frames.json", "lad_stick_v2", "family_pack_v2/frames/lad_stick_v2_%02d.png", PEOPLE),
  ("lad_curly", "family_pack_v2/family_pack_v2_frames.json", "lad_curly_v2", "family_pack_v2/frames/lad_curly_v2_%02d.png", PEOPLE),
  ("lad_fireworks", "family_pack_v2/family_pack_v2_frames.json", "lad_fireworks_v2", "family_pack_v2/frames/lad_fireworks_v2_%02d.png", PEOPLE),
  ("alice_chair", "family_pack_v2/family_pack_v2_frames.json", "alice_chair_v2", "family_pack_v2/frames/alice_chair_v2_%02d.png", PEOPLE),  # Alice v2 bolder ink (t1952u)
  ("alice_wave", "mum/mum_frames.json", "alice_waving_v2", "mum/frames/alice_waving_v2_%02d.png", PEOPLE),
]
man = {}
for sid, jf, key, pat, sc in SPECS:
  meta = json.load(open(os.path.join(SRC, jf)))[key]
  fw, fh = meta["frameW"], meta["frameH"]
  frames = [Image.open(os.path.join(SRC, pat % (i + 1))).convert("RGBA") for i in range(8)]
  assert all(f.size == (fw, fh) for f in frames), (sid, [f.size for f in frames])
  w, h = max(1, round(fw * sc)), max(1, round(fh * sc))
  strip = Image.new("RGBA", (w * 8, h), (0, 0, 0, 0))
  for i, f in enumerate(frames): strip.alpha_composite(f.resize((w, h), Image.LANCZOS), (i * w, 0))
  strip.save(os.path.join(OUT, sid + ".png"), optimize=True)
  man[sid] = dict(fw=w, fh=h, ax=round(meta["anchor"][0] * sc, 2), ay=round(meta["anchor"][1] * sc, 2), adv=round((meta.get("frameAdvancePx") or 10.0) * sc, 3), src=fh)
# Itch (cleaned trot frames, 888x731, ground at 717) - store scale 0.1
ij = json.load(open(os.path.join(SRC, "itch_frames/itch_trot_frames.json")))
frames = [Image.open(os.path.join(SRC, "wave1/itch_frames_clean/itch_trot_%02d.png" % (i + 1))).convert("RGBA") for i in range(8)]
sc = 0.1; fw, fh = frames[0].size; w, h = round(fw * sc), round(fh * sc)
strip = Image.new("RGBA", (w * 8, h), (0, 0, 0, 0))
for i, f in enumerate(frames): strip.alpha_composite(f.resize((w, h), Image.LANCZOS), (i * w, 0))
strip.save(os.path.join(OUT, "itch.png"), optimize=True)
man["itch"] = dict(fw=w, fh=h, ax=round(fw * sc / 2, 2), ay=round(ij["ground_y_in_frame"] * sc, 2), adv=round(ij["stride_src_px"] / ij["duty"] / 8 * sc, 3), src=fh)
# green T4 van (badge-free cut) - single frame
van = Image.open("/workspace/perp_boy_characters/vans/green_t4/green_bw_1_no_badge_sprite.png").convert("RGBA")
bb = van.getbbox(); van = van.crop(bb); sc = 0.3
vw, vh = round(van.size[0] * sc), round(van.size[1] * sc)
van.resize((vw, vh), Image.LANCZOS).save(os.path.join(OUT, "van_green_t4.png"), optimize=True)
man["van"] = dict(fw=vw, fh=vh, ax=vw / 2, ay=vh - 2, adv=0, src=van.size[1], frames=1)
lines = ["/* GENERATED by scripts/street_cast_assets.py - do not hand edit. fw/fh/ax/ay/adv are in STORED strip px (8 frames side by side). */",
         "export interface CastSheet { fw: number; fh: number; ax: number; ay: number; adv: number; src: number; frames?: number }",
         "export const CAST_SHEETS: Record<string, CastSheet> = {"]
for k, v in man.items(): lines.append("  %s: %s," % (json.dumps(k), json.dumps(v)))
lines.append("};")
open(os.path.join(ROOT, "src/street/castManifest.ts"), "w").write("\n".join(lines) + "\n")
print(len(man), "sheets")
