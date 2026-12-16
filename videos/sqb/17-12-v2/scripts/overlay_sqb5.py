"""Habillage « Sauve Qui Brique ! » v2 (règles Gemini). Lit FRAMES/meta.json écrit par la page 3D.
- Règle 1 : hook <= 5 mots dès t=0, rien ne masque l'action, AUCUN écran d'arrêt, CTA feuilleton dans les 3 dernières secondes.
- Règle 3 : voix-off TTS de Maître Brique (voice.py) + SFX synchronisés (countdown_beep, whoosh, explosion_heavy, shield_block, heartbeat_slowmo, camera_shake...).
- Règle 4 : zones sûres 1080x1920 (x 80-880, y 220-1460), UNE seule bannière à la fois (y 380-480), compteur verrouillé (90, 240).
Usage: python3 overlay_sqb2.py FRAMES SORTIE.mp4 [--still f1 f2 ... [--guide]] ; écrit aussi SORTIE.timeline.json"""
import sys, os, json, math, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
import common as C
import voice as V
from common import W, H

FR, OUT = sys.argv[1], sys.argv[2]
M = json.load(open(f"{FR}/meta.json", encoding="utf-8"))
FPS = M["fps"]; NF = M["nf"]; HOOK = M["hook"]; END = M["end"]; TOTAL = M["total"]; CTA = M["cta"]
SAFE_L, SAFE_R, SAFE_T, SAFE_B = 80, 880, 220, 1460
CX = 540                                         # centre horizontal de l'écran (x = 540)
BAN_Y = 380                                      # bannière unique, centre haut : y = 380
YEL, PINK, CYAN, RED, GREEN, INK = (255, 210, 40), (255, 43, 214), (0, 229, 255), (235, 30, 40), (120, 255, 200), C.INK
ICON = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mascot_icon.png")).convert("RGBA")
STYLE = {  # kind -> (couleur texte, contour)
    "hook": ((255, 255, 255), (200, 20, 120)), "title": (YEL, (120, 30, 160)), "grab": ((255, 255, 255), (200, 30, 150)),
    "dodge": (GREEN, (10, 60, 50)), "chaos": ((255, 240, 120), (30, 90, 200)), "double": ((255, 240, 120), (200, 30, 20)), "duel": (YEL, (160, 20, 20)),
    "out": ((255, 255, 255), (200, 40, 10)), "win": (YEL, (200, 40, 10)), "cta": (CYAN, INK), "champ": ((255, 226, 100), (110, 50, 0))}
voice = V.schedule(M.get("voice", []), TOTAL)

# ---- bannières : UNE seule à la fois, 4 mots max, fusion des éliminations rapprochées ----
NP = M.get("n", 8); HOOK_T = 3.0
def build_banners():
    bs = sorted([b for b in M["banners"] if b["t"] >= HOOK_T], key=lambda b: b["t"])
    bs = [{"t": 0.0, "dur": HOOK_T, "text": f"CHOISIS TON NUMÉRO (1-{NP}) !", "kind": "hook"}] + bs  # hook obligatoire t = 0.0 -> 3.0 s
    merged = []
    for b in bs:  # deux éliminations à < 1,2 s d'écart -> « DOUBLE ÉLIMINATION : #X & #Y ! »
        p = merged[-1] if merged else None
        if p and p["kind"] == "out" and b["kind"] == "out" and b["t"] - p["t"] < 1.2:
            ids = re.findall(r"#\d+", p["text"]) + re.findall(r"#\d+", b["text"])
            if len(ids) >= 2:
                p["text"] = f"DOUBLE ÉLIMINATION : {ids[0]} & {ids[1]} !"; p["kind"] = "double"; p["dur"] = max(p["dur"], b["t"] + b["dur"] - p["t"]); continue
        merged.append(dict(b))
    out = []
    for k, b in enumerate(merged):
        end = b["t"] + b["dur"]
        if k + 1 < len(merged): end = min(end, merged[k + 1]["t"] - 0.04)
        if end - b["t"] >= 0.35: out.append({**b, "end": end})
        if len(re.sub(r"[!?…:&]", " ", b["text"]).split()) > 4 and b["kind"] not in ("hook", "double"):
            print(f"[bannière] AVERTISSEMENT >4 mots: « {b['text']} »", file=sys.stderr)
    return out
BANNERS = build_banners()

def banner(img, t):
    for b in BANNERS:
        if b["t"] <= t < b["end"]:
            k = t - b["t"]; sc = C.ease_out_back(k / 0.22); al = 1 - C.clamp01((t - (b["end"] - 0.18)) / 0.18)
            f0, st = STYLE.get(b.get("kind"), STYLE["grab"])
            size = 84
            d = ImageDraw.Draw(img)
            while size > 30 and d.textlength(b["text"], font=C.F(size)) > 860: size -= 4
            C.text(img, b["text"], CX, BAN_Y, size, fill=f0, stroke=st, sw=max(8, size // 8), maxw=900, scale=sc * (1 + 0.03 * math.sin(t * 18) if b.get("kind") in ("grab", "double") else sc), alpha=al)
            if b.get("kind") == "champ" and sc > 0.1:  # couronne dorée dessinée à gauche de la bannière
                d = ImageDraw.Draw(img); wd = d.textlength(b["text"], font=C.F(size)) * sc / 2; cx0 = CX - wd - 62; cy0 = BAN_Y - 70 * sc
                s_ = 52 * sc; pts = [(cx0 - s_, cy0 + s_ * .9), (cx0 - s_, cy0 - s_ * .1), (cx0 - s_ * .5, cy0 + s_ * .4), (cx0, cy0 - s_ * .5), (cx0 + s_ * .5, cy0 + s_ * .4), (cx0 + s_, cy0 - s_ * .1), (cx0 + s_, cy0 + s_ * .9)]
                d.polygon(pts, fill=(255, 205, 40), outline=(110, 50, 0)); d.rectangle([cx0 - s_, cy0 + s_ * .9, cx0 + s_, cy0 + s_ * 1.15], fill=(255, 170, 20), outline=(110, 50, 0))
                for gx in (-.5, 0, .5): d.ellipse([cx0 + gx * s_ * 1.4 - 6, cy0 + s_ * .5 - 6, cx0 + gx * s_ * 1.4 + 6, cy0 + s_ * .5 + 6], fill=(230, 20, 60))
            return

def crown(d, cx, cy, s_):
    pts = [(cx - s_, cy + s_ * .9), (cx - s_, cy - s_ * .1), (cx - s_ * .5, cy + s_ * .4), (cx, cy - s_ * .5), (cx + s_ * .5, cy + s_ * .4), (cx + s_, cy - s_ * .1), (cx + s_, cy + s_ * .9)]
    d.polygon(pts, fill=(255, 205, 40), outline=(110, 50, 0))

def counter_hud(img, t):
    """Élément 1 : compteur « EN VIE : X/N » en (90, 240) + badge « 👑 #X » (champion en titre) juste dessous."""
    v = None
    for tt, val in M["counter"]:
        if tt <= t: v = val
    if v is None: return
    C.rrect(img, (90, 240, 400, 312), 36, (255, 255, 255))
    ImageDraw.Draw(img).text((245, 276), f"{M.get('counterLabel', 'EN VIE')} : {v}/{NP}", font=C.F(44), fill=INK, anchor="mm")
    ch = M.get("champion", M.get("winner"))
    if ch is not None:
        C.rrect(img, (90, 318, 230, 354), 18, (20, 20, 40), outline=(255, 190, 40), width=3)
        d = ImageDraw.Draw(img); crown(d, 118, 334, 11); d.text((140, 337), f"#{ch}", font=C.F(28), fill=(255, 226, 100), anchor="lm")

def flame(d, cx, cy, s):
    pts = [(cx, cy - s), (cx + .55 * s, cy - .25 * s), (cx + .45 * s, cy + .55 * s), (cx, cy + .95 * s), (cx - .5 * s, cy + .55 * s), (cx - .5 * s, cy - .1 * s), (cx - .2 * s, cy + .05 * s), (cx - .15 * s, cy - .5 * s)]
    d.polygon(pts, fill=(255, 120, 20), outline=(150, 30, 0)); d.polygon([(cx, cy - .2 * s), (cx + .25 * s, cy + .4 * s), (cx, cy + .75 * s), (cx - .25 * s, cy + .4 * s)], fill=(255, 220, 60))

# ---- post-prod : punch-in sur chaque coupe et chaque impact, split chromatique, vignette, étalonnage ----
CUTS = [sh["t0"] for k, sh in enumerate(M["shots"]) if k >= 2]
HITS = [x["t"] for x in M["sfx"] if x["k"] == "bell"]
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32); _r = np.sqrt(((_xx - W / 2) / (W / 2)) ** 2 + ((_yy - H / 2) / (H / 2)) ** 2)
VIG = (1 - 0.22 * np.clip(_r - 0.45, 0, 1) ** 1.6)[..., None].astype(np.float32)
def punch(t):
    z = 0.0
    for c in CUTS:
        d = t - c
        if 0 <= d < 0.22: z = max(z, 0.055 * (1 - d / 0.22) ** 2)
    for h in HITS:
        d = t - h
        if 0 <= d < 0.28: z = max(z, 0.07 * (1 - d / 0.28) ** 2)
    return z
def fx(img, t):
    z = punch(t)
    if z > 0.002:
        k = 1 + z; cw, ch = W / k, H / k; x0, y0 = (W - cw) / 2, (H - ch) / 2
        img = img.resize((W, H), Image.BILINEAR, box=(x0, y0, x0 + cw, y0 + ch))
    a = np.asarray(img, dtype=np.float32)
    if any(0 <= t - h < 0.14 for h in HITS):  # split RVB à l'impact
        sh = int(6 * (1 - min((t - h) for h in HITS if 0 <= t - h < 0.14) / 0.14)) + 1; a = a.copy(); a[:, sh:, 0] = a[:, :-sh, 0]; a[:, :-sh, 2] = a[:, sh:, 2]
    m = a.mean(axis=2, keepdims=True); a = m + (a - m) * 1.10            # saturation +10 %
    a = (a - 128) * 1.06 + 128                                            # contraste +6 %
    a = a * VIG
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def render(fi):
    """Seuls 3 éléments d'interface : compteur+badge champion (haut gauche), bannière unique (y=380), numéros des joueurs (dans la 3D)."""
    t = fi / FPS
    img = fx(Image.open(f"{FR}/{fi:05d}.jpg").convert("RGB"), t)
    banner(img, t)
    counter_hud(img, t)
    for f in M.get("flashes", []): img = C.flash(img, t, f, 0.1, 0.25)
    return img

# ---- audio ----
def synth_extra(A):
    SR = C.SR; rng = A.rng
    def crowd_gasp(at, g=0.35):
        m = int(0.7 * SR); x = rng.normal(0, 1, m); x = np.convolve(x, np.ones(40) / 40, "same") * 4
        env = np.sin(np.linspace(0, np.pi, m)) ** 2; A._add(A.sfx, x * env, at, g)
    def heartbeat(at, until, g=0.55):
        t = at
        while t < until:
            for d in (0, 0.2): A.boom(t + d, g * (1 if d == 0 else 0.7))
            t += 0.8
    def shield_block(at, g=0.6):
        e, tt = C._env(0.7, 5); A._add(A.sfx, sum(np.sin(2 * np.pi * f * tt) for f in (880, 1320, 1760, 2640)) * e / 4, at, g); A.boom(at, 0.4)
    return crowd_gasp, heartbeat, shield_block

def master(path):
    """Master : loudnorm 2 passes -> -14 LUFS, crête vraie -1,2 dB (le Short sort au niveau des autres vidéos du flux)."""
    import subprocess
    r = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "loudnorm=I=-14:TP=-1.2:LRA=9:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    j = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
    f = (f"loudnorm=I=-14:TP=-1.2:LRA=9:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample={C.SR}")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", f, path + ".m.wav"], check=True); os.replace(path + ".m.wav", path)

def build_audio(path):
    A = C.Audio(TOTAL, M.get("seed", 1)); mu = M.get("music", {})
    A.music(bpm=mu.get("bpm", 132), roots=tuple(mu.get("roots", (57, 53, 48, 55))), minor=mu.get("minor", True), gain=0.42, intense_from=mu.get("intense", END - 8))
    crowd_gasp, heartbeat, shield_block = synth_extra(A)
    # la musique baisse sous la voix (ducking)
    duck = np.ones(A.n)
    for ln in voice:
        i0, i1 = int((ln["t"] - 0.1) * C.SR), int((ln["t"] + ln["dur"] + 0.15) * C.SR); duck[max(0, i0):i1] = 0.38
    duck = np.convolve(duck, np.ones(2000) / 2000, "same"); A.a *= duck
    for g0, g1 in M.get('musicGaps', []):  # la musique s'arrête vraiment pendant les « stop »
        i0, i1 = int(g0 * C.SR), int(g1 * C.SR); gate = np.ones(A.n); gate[i0:i1] = 0.0; gate = np.convolve(gate, np.ones(900) / 900, 'same'); A.a *= gate
    for s in M.get("sfx", []):
        k, t, g = s["k"], s["t"], s.get("g")
        if k in ("whoosh", "whoosh_intro", "whoosh_dodge"): A.whoosh(t, g or (0.6 if k != "whoosh" else 0.3))
        elif k == "countdown_beep": A.tick(t, 0.35, 1900 if s.get("hi") else 1250)
        elif k == "explosion_heavy": A.boom(t, 0.55); A.pop(t, 0.35, 180)
        elif k == "camera_shake": A.boom(t, 0.3)
        elif k == "crowd_gasp": crowd_gasp(t)
        elif k == "shield_block": shield_block(t)
        elif k == "shield_pickup": A.ding(t, 0.4)
        elif k == "heartbeat_slowmo": heartbeat(t, s["until"])
        elif k == "tension_loop_start": A.whoosh(t, 0.15)
        elif k == "fanfare": A.fanfare(t); A.ding(t + 0.2)
        elif k == "blip": A.blip(t, s.get("f", 800), 0.05)
        elif k == "pop": A.pop(t, 0.4, s.get("f", 300))
        elif k == "bell": A.ding(t, 0.55); A.tick(t, 0.25, 2400)
        elif k == "fall": A.whoosh(t + 0.05, 0.4); A.pop(t + 0.1, 0.3, 700)
    A.a *= 0.9
    vb = np.zeros(A.n)
    for ln in voice: A._add(vb, ln["audio"] * 1.7, ln["t"], 1.0)  # voix : devant tout
    vd = np.ones(A.n)
    for ln in voice: vd[max(0, int((ln["t"] - 0.05) * C.SR)):int((ln["t"] + ln["dur"] + 0.1) * C.SR)] = 0.55   # les SFX s'effacent sous la voix
    vd = np.convolve(vd, np.ones(1500) / 1500, "same"); A.sfx *= vd; A.sfx += vb
    A.save(path); master(path)

CAM_NAME = {"hook": "hook_wide_reveal", "vic": "victim_tight_zoom", "grp": "tight_zoom_on_survivors", "jump": "extremis_jump_slowmo", "front": "front_low_facing_runners", "duel": "duel_orbit_slowmo", "wide": "wide_arena", "follow": "follow_danger", "close": "close_up_reaction", "orbit": "duel_orbit_slowmo", "win": "close_up_reaction", "champ": "champion_intro_close_up", "coin": "coin_close_up", "drop": "follow_danger", "slice": "follow_danger", "top": "top_down_double_blast", "pov": "first_person_pov", "low": "low_angle_follow", "back": "behind_players_wide", "wallcam": "wall_mounted_pov", "side": "side_profile_slowmo", "fall": "chase_flying_player", "chase": "chase_flying_player", "sneak": "over_the_shoulder_sneak", "vpov": "victim_pov_roll", "rim": "rim_low_toward_camera", "under": "underside_looking_up", "rep": "instant_replay_red_highlight", "orbitg": "duel_orbit_slowmo", "chase": "chase_flying_player", "machine": "slot_machine_reels_close_up", "wave": "low_rim_laser_wave", "boulder": "boulder_chase", "giant": "low_angle_giants", "reveal": "crane_up_tower_reveal", "pull": "brick_pull_close_up", "lip": "low_rim_victim_toward_camera", "hang": "hanging_from_ledge_view", "tall": "tall_tower_wide"}
def build_timeline(path):
    tl = []
    for s in M["shots"]:
        a, b = s["t0"], s["t1"]
        vo = " ".join(l["text"] for l in voice if a <= l["t"] < b)
        bn = next((x for x in BANNERS if a - 0.05 <= x["t"] < b), None)
        sf = sorted({x["k"] for x in M["sfx"] if a <= x["t"] < b and x["k"] != "blip"})
        cam = CAM_NAME.get(s["cam"], s["cam"]) + ("_push_in" if s["cam"] == "wide" and s.get("push") else "")
        tl.append({"t_start": round(a, 2), "t_end": round(b, 2), "phase": s["phase"], "camera": cam, "slow_mo": round(s.get("slow", 1.0), 2),
                   "voiceover": vo, "banner_text": bn["text"] if bn else "", "banner_pos": {"x": 540, "y": 380}, "sfx": sf})
    doc = {"episode_metadata": {"title": M["title"], "duration_sec": round(TOTAL, 1), "player_count": M["n"], "returning_champion": f"#{M.get('champion', M['winner'])}", "winner": f"#{M['winner']}"},
           "timeline": tl}
    json.dump(doc, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

if __name__ == "__main__":
    if "--still" in sys.argv:
        for fi in [int(a) for a in sys.argv[sys.argv.index("--still") + 1:] if a.isdigit()]:
            im = render(fi)
            if "--guide" in sys.argv:
                ImageDraw.Draw(im).rectangle([SAFE_L, SAFE_T, SAFE_R, SAFE_B], outline=(255, 0, 0), width=6)
                ImageDraw.Draw(im).rectangle([SAFE_L, 380, SAFE_R, 480], outline=(0, 255, 0), width=4)
            im.save(f"{FR}/ov_{fi}.png")
        sys.exit()
    nfr = min(NF, len([f for f in os.listdir(FR) if f.endswith(".jpg")]))
    wav = f"{FR}/audio.wav"; build_audio(wav); build_timeline(OUT.replace(".mp4", ".timeline.json"))
    C.encode((render(i) for i in range(nfr)), wav, OUT)
    print("ok", TOTAL)
