"""Habillage « Sauve Qui Brique ! » v2 (règles Gemini). Lit FRAMES/meta.json écrit par la page 3D.
- Règle 1 : hook <= 5 mots dès t=0, rien ne masque l'action, AUCUN écran d'arrêt, CTA feuilleton dans les 3 dernières secondes.
- Règle 3 : voix-off TTS de Maître Brique (voice.py) + SFX synchronisés (countdown_beep, whoosh, explosion_heavy, shield_block, heartbeat_slowmo, camera_shake...).
- Règle 4 : zones sûres 1080x1920 (x 80-880, y 220-1460), UNE seule bannière à la fois (y 380-480), compteur verrouillé (90, 240).
Usage: python3 overlay_sqb2.py FRAMES SORTIE.mp4 [--still f1 f2 ... [--guide]] ; écrit aussi SORTIE.timeline.json"""
import sys, os, json, math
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
CX = (SAFE_L + SAFE_R) // 2                      # 480 : centre de la zone sûre
BAN_Y = 430                                      # bannière unique : y 380-480
YEL, PINK, CYAN, RED, GREEN, INK = (255, 210, 40), (255, 43, 214), (0, 229, 255), (235, 30, 40), (120, 255, 200), C.INK
ICON = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mascot_icon.png")).convert("RGBA")
STYLE = {  # kind -> (couleur texte, contour)
    "hook": ((255, 255, 255), (200, 20, 120)), "title": (YEL, (120, 30, 160)), "grab": ((255, 255, 255), (200, 30, 150)),
    "dodge": (GREEN, (10, 60, 50)), "chaos": ((255, 240, 120), (30, 90, 200)), "double": ((255, 240, 120), (200, 30, 20)), "duel": (YEL, (160, 20, 20)),
    "out": ((255, 255, 255), (200, 40, 10)), "win": (YEL, (200, 40, 10)), "cta": (CYAN, INK), "champ": ((255, 226, 100), (110, 50, 0))}
voice = V.schedule(M.get("voice", []), TOTAL)

# ---- bannières : une seule active à la fois (la suivante coupe la précédente) ----
def build_banners():
    bs = sorted(M["banners"], key=lambda b: b["t"]); out = []
    for k, b in enumerate(bs):
        end = b["t"] + b["dur"]
        if k + 1 < len(bs): end = min(end, bs[k + 1]["t"] - 0.04)
        if end - b["t"] >= 0.35: out.append({**b, "end": end})
    return out
BANNERS = build_banners()

def banner(img, t):
    for b in BANNERS:
        if b["t"] <= t < b["end"]:
            k = t - b["t"]; sc = C.ease_out_back(k / 0.22); al = 1 - C.clamp01((t - (b["end"] - 0.18)) / 0.18)
            f0, st = STYLE.get(b.get("kind"), STYLE["grab"])
            size = 92
            d = ImageDraw.Draw(img)
            while size > 30 and d.textlength(b["text"], font=C.F(size)) > 760: size -= 4
            C.text(img, b["text"], CX, BAN_Y, size, fill=f0, stroke=st, sw=max(8, size // 8), maxw=800, scale=sc * (1 + 0.03 * math.sin(t * 18) if b.get("kind") in ("grab", "double") else sc), alpha=al)
            if b.get("kind") == "champ" and sc > 0.1:  # couronne dorée dessinée à gauche de la bannière
                d = ImageDraw.Draw(img); wd = d.textlength(b["text"], font=C.F(size)) * sc / 2; cx0 = CX - wd - 62; cy0 = BAN_Y - 70 * sc
                s_ = 52 * sc; pts = [(cx0 - s_, cy0 + s_ * .9), (cx0 - s_, cy0 - s_ * .1), (cx0 - s_ * .5, cy0 + s_ * .4), (cx0, cy0 - s_ * .5), (cx0 + s_ * .5, cy0 + s_ * .4), (cx0 + s_, cy0 - s_ * .1), (cx0 + s_, cy0 + s_ * .9)]
                d.polygon(pts, fill=(255, 205, 40), outline=(110, 50, 0)); d.rectangle([cx0 - s_, cy0 + s_ * .9, cx0 + s_, cy0 + s_ * 1.15], fill=(255, 170, 20), outline=(110, 50, 0))
                for gx in (-.5, 0, .5): d.ellipse([cx0 + gx * s_ * 1.4 - 6, cy0 + s_ * .5 - 6, cx0 + gx * s_ * 1.4 + 6, cy0 + s_ * .5 + 6], fill=(230, 20, 60))
            return

def counter_hud(img, t):
    v = None
    for tt, val in M["counter"]:
        if tt <= t: v = val
    if v is None: return
    C.rrect(img, (90, 240, 400, 312), 36, (255, 255, 255))
    ImageDraw.Draw(img).text((245, 276), f"{M.get('counterLabel', 'EN VIE')} : {v}", font=C.F(44), fill=INK, anchor="mm")

def flame(d, cx, cy, s):
    pts = [(cx, cy - s), (cx + .55 * s, cy - .25 * s), (cx + .45 * s, cy + .55 * s), (cx, cy + .95 * s), (cx - .5 * s, cy + .55 * s), (cx - .5 * s, cy - .1 * s), (cx - .2 * s, cy + .05 * s), (cx - .15 * s, cy - .5 * s)]
    d.polygon(pts, fill=(255, 120, 20), outline=(150, 30, 0)); d.polygon([(cx, cy - .2 * s), (cx + .25 * s, cy + .4 * s), (cx, cy + .75 * s), (cx - .25 * s, cy + .4 * s)], fill=(255, 220, 60))

def streak_hud(img, t):
    cur = None
    for tt, n, who in M.get("streak", []):
        if tt <= t: cur = (tt, n, who)
    if cur is None: return
    tt, n, who = cur; k = 1 + 0.12 * math.sin(min(1, (t - tt) / 0.5) * math.pi) if tt > 0.1 else 1
    txt = f"SÉRIE DE VICTOIRES : {n}  (LE #{who})" if n > 0 else f"SÉRIE BRISÉE !  (LE #{who})"; d = ImageDraw.Draw(img); f = C.F(30); w = d.textlength(txt, font=f) + 110
    C.rrect(img, (90, 326, 90 + w * k, 326 + 56 * k), int(28 * k), (20, 20, 40), outline=(255, 190, 40), width=4)
    d = ImageDraw.Draw(img); flame(d, 90 + 36, 326 + 30, 24 * k)
    d.text((90 + 66, 326 + 29 * k), txt, font=f, fill=(255, 226, 100), anchor="lm")

def cta_pill(img, t):
    k0 = TOTAL - 6.0
    if t < k0: return
    sc = C.ease_out_back((t - k0) / 0.35)
    if sc <= 0.02: return
    w, h = 800 * sc, 118 * sc; cy = 1390
    C.rrect(img, (CX - w / 2, cy - h / 2, CX + w / 2, cy + h / 2), int(34 * sc), (255, 255, 255))
    C.text(img, "LES 8 PROCHAINS ABONNÉS AURONT", CX, cy - 24 * sc, 34, fill=INK, stroke=(255, 255, 255), sw=1, scale=sc, maxw=740)
    C.text(img, "UN JOUEUR À LEUR NOM !", CX, cy + 24 * sc, 34, fill=(200, 30, 60), stroke=(255, 255, 255), sw=1, scale=sc, maxw=740)

def sub_pill(img, t):
    if t < HOOK - 0.4 or t >= TOTAL - 6.0: return
    sc = C.ease_out_back((t - HOOK + 0.4) / 0.35)
    if sc <= 0.02: return
    w, h = 880 * sc, 64 * sc; cy = 1400
    C.rrect(img, (CX - w / 2, cy - h / 2, CX + w / 2, cy + h / 2), int(32 * sc), (255, 255, 255), alpha=0.92)
    d = ImageDraw.Draw(img); C.rrect(img, (CX - w / 2 + 10 * sc, cy - h / 2 + 9 * sc, CX - w / 2 + 92 * sc, cy + h / 2 - 9 * sc), int(14 * sc), RED)
    d = ImageDraw.Draw(img); d.polygon([(CX - w / 2 + 42 * sc, cy - 12 * sc), (CX - w / 2 + 42 * sc, cy + 12 * sc), (CX - w / 2 + 64 * sc, cy)], fill=(255, 255, 255))
    C.text(img, "8 PROCHAINS ABONNÉS = 8 JOUEURS À LEUR NOM", CX + 44 * sc, cy + 2, 26, fill=INK, stroke=(255, 255, 255), sw=1, scale=sc, maxw=740)

def heart(d, cx, cy, s, col):
    r = s * 0.3
    d.ellipse([cx - 2 * r, cy - 1.6 * r, cx, cy + 0.4 * r], fill=col); d.ellipse([cx, cy - 1.6 * r, cx + 2 * r, cy + 0.4 * r], fill=col)
    d.polygon([(cx - 1.95 * r, cy - 0.3 * r), (cx + 1.95 * r, cy - 0.3 * r), (cx, cy + 1.9 * r)], fill=col)

def likes_pill(img, t, k0, cy=1400):
    sc = C.ease_out_back((t - k0) / 0.35)
    if sc <= 0.02: return
    w, h = 760 * sc, 84 * sc
    C.rrect(img, (CX - w / 2, cy - h / 2, CX + w / 2, cy + h / 2), int(42 * sc), (255, 255, 255))
    d = ImageDraw.Draw(img); heart(d, CX - w / 2 + 54 * sc, cy, 58 * sc * (1 + 0.12 * abs(math.sin(t * 6))), RED)
    C.text(img, "1000 LIKES = VERSION 50 JOUEURS", CX + 30, cy, 34, fill=INK, stroke=(255, 255, 255), sw=1, scale=sc, maxw=640)

def bubble(img, t, ln):
    k = t - ln["t"]; dur = ln["dur"] + 0.25
    if not (-0.0 <= k < dur): return
    sc = C.ease_out_back(k / 0.22); al = 1 - C.clamp01((k - dur + 0.2) / 0.2); cy = 590
    ic = ImageDraw  # noqa
    icon = ICON.resize((max(2, int(130 * sc)),) * 2, Image.LANCZOS)
    if al < 1: icon.putalpha(icon.split()[3].point(lambda v: int(v * al)))
    img.paste(icon, (int(SAFE_L + 75 - icon.width / 2), int(cy - icon.height / 2 + 4 * math.sin(t * 12))), icon)
    x0, x1 = SAFE_L + 165, SAFE_R
    if sc > 0.05:
        C.rrect(img, (x0, cy - 58 * sc, x0 + (x1 - x0) * sc, cy + 58 * sc), int(30 * sc), (255, 255, 255), alpha=al)
        d = ImageDraw.Draw(img); d.polygon([(x0 + 4, cy - 12 * sc), (x0 - 24 * sc, cy + 6 * sc), (x0 + 4, cy + 20 * sc)], fill=(255, 255, 255))
        C.text(img, ln["text"].upper(), (x0 + x0 + (x1 - x0) * sc) / 2, cy + 6, 38, fill=INK, stroke=(255, 255, 255), sw=1, scale=sc, maxw=(x1 - x0) - 40, alpha=al)
        C.text(img, "MAÎTRE BRIQUE", x0 + 120 * sc, cy - 74 * sc, 26, fill=(80, 255, 140), stroke=INK, sw=5, scale=sc, alpha=al)

def render(fi):
    t = fi / FPS
    img = Image.open(f"{FR}/{fi:05d}.jpg").convert("RGB")
    in_cta = t >= TOTAL - CTA
    banner(img, t)
    counter_hud(img, t)
    streak_hud(img, t)
    cta_pill(img, t)
    sub_pill(img, t)
    if t >= HOOK and not in_cta:
        C.text(img, "SAUVE QUI BRIQUE !", 660, 262, 30, fill=YEL, stroke=INK, sw=6, alpha=0.9)
    if not in_cta:
        for ln in voice:
            if not ln["nobubble"]: bubble(img, t, ln)
    if in_cta:  # appel feuilleton : uniquement dans les 3 dernières secondes, après la victoire
        k = t - (TOTAL - CTA)
        s = C.ease_out_back((k - 0.15) / 0.3) * (1 + 0.04 * math.sin(t * 14))
        if s > 0.02:
            C.rrect(img, (CX - 270 * s, 1170 - 58 * s, CX + 270 * s, 1170 + 58 * s), int(38 * s), RED, outline=(255, 255, 255), width=6)
            C.text(img, "S'ABONNER", CX, 1170, 60, fill=(255, 255, 255), stroke=(120, 0, 0), sw=4, scale=s, maxw=480)
        C.text(img, "Commente le prochain mini-jeu !", CX, 1290, 46, fill=YEL, stroke=INK, sw=8, maxw=780, scale=C.ease_out_back((k - 0.5) / 0.3))
        likes_pill(img, t, TOTAL - CTA + 0.9)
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
    for ln in voice: A._add(A.sfx, ln["audio"] * 1.6, ln["t"], 1.0)  # voix : plus forte que le reste
    A.save(path)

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
                   "voiceover": vo, "banner_text": bn["text"] if bn else "", "banner_pos": {"x": CX, "y": BAN_Y}, "sfx": sf})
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
