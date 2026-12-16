"""Génère le JSON de test (30 s) de l'Épisode 7 « Le Ressort Géant » avec l'interface épurée et valide les règles.
Usage: python3 -I gen_episode7_json.py ../episode7/ep7-ressort-geant.timeline.json"""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import voice as V
OUT = sys.argv[1]; N, CH, TOTAL, HOOK = 8, 1, 30.0, 3.0
# (t, phase, caméra, bannière, durée bannière, kind, réplique affichée, sfx, vivants après)
EV = [
 (0.0, "HOOK_WIDE", "hook_wide_reveal", f"CHOISIS TON NUMÉRO (1-{N}) !", 3.0, "hook", "Choisis ton numéro 1-8 !", ["whoosh_intro", "countdown_beep"], 8),
 (3.0, "HOOK_CHAMPION", "champion_intro_close_up", "#1 REMET SON TITRE !", 1.6, "champ", "Le #1 remet son titre !", ["countdown_beep"], 8),
 (5.0, "SPRING_WAKE", "low_angle_giants", "LE RESSORT SE RÉVEILLE !", 1.2, "chaos", "Le ressort se réveille !", ["camera_shake", "whoosh"], 8),
 (6.8, "ELIM", "chase_flying_player", "#5 CATAPULTÉ AU CIEL !", 1.4, "out", "Le #5 s'envole !", ["bell", "fall"], 7),
 (10.0, "ELIM", "victim_tight_zoom", "#3 ÉCRASÉ EN ACCORDÉON !", 1.4, "out", "Le #3 est aplati !", ["bell", "pop"], 6),
 (13.2, "ELIM", "tight_zoom_on_survivors", "#7 REBONDIT TROP HAUT !", 1.4, "out", "Le #7 rebondit trop !", ["bell", "fall"], 5),
 (16.4, "ELIM", "close_up_reaction", "#2 RESTE COLLÉ !", 1.4, "out", "Le #2 reste collé !", ["bell", "pop"], 4),
 (19.6, "ELIM", "low_angle_follow", "#6 TOURNE EN TOUPIE !", 1.4, "out", "Le #6 tourne, tourne !", ["bell", "whoosh_dodge"], 3),
 (22.8, "ELIM", "over_the_shoulder_sneak", "#8 AVALÉ… GLOUP !", 1.3, "out", "Le #8 est avalé !", ["bell", "fall"], 2),
 (24.8, "DUEL_ORBIT", "duel_orbit_slowmo", "DUEL : #1 CONTRE #4 !", 1.8, "duel", "Plus que deux !", ["heartbeat_slowmo", "countdown_beep"], 2),
 (27.0, "ELIM", "extremis_jump_slowmo", "#4 REBOND RATÉ !", 1.3, "out", "Le #4 rate le rebond !", ["bell", "explosion_heavy"], 1),
 (28.6, "WIN", "close_up_reaction", "LE #1 GAGNE !", 1.1, "win", "Le #1 gagne !", ["fanfare"], 1),
]
tl = []; prev_end = 0.0; errs = []
for k, (t, ph, cam, ban, bd, kind, vo, sfx, alive) in enumerate(EV):
    t_end = EV[k + 1][0] if k + 1 < len(EV) else TOTAL
    tts = V.spoken(vo); a = V.say_fit(vo); dur = len(a) / V.SR
    vs = max(0.0, round(t - V.LEAD, 2)); ve = round(vs + dur, 2)
    if dur > V.MAXDUR + 1e-6: errs.append(f"voix trop longue: {vo}")
    if vs < prev_end: errs.append(f"voix chevauche: {vo} ({vs} < {prev_end})")
    if ve > t_end + 0.05 and k + 1 < len(EV): errs.append(f"voix déborde sur l'événement suivant: {vo} ({ve} > {t_end})")
    prev_end = ve
    nw = len(re.sub(r"[!?…:&()]", " ", ban).split())
    if kind not in ("hook", "duel") and nw > 4: errs.append(f"bannière >4 mots: {ban}")
    if re.search(r"\d", tts): errs.append(f"chiffre non converti dans voiceover_tts: {tts}")
    if bd > t_end - t + 1e-6: errs.append(f"bannière déborde: {ban}")
    tl.append({"t_start": t, "t_end": round(t_end, 2), "phase": ph, "camera": cam, "slow_mo": 0.5 if ph in ("DUEL_ORBIT",) or "extremis" in cam else 1.0,
               "voiceover_tts": tts, "voice_start": vs, "voice_end": ve, "voice_duration": round(dur, 2),
               "banner": {"text": ban, "kind": kind, "x": 540, "y": 380, "t_start": t, "t_end": round(t + bd, 2)},
               "hud": {"alive": f"EN VIE : {alive}/{N}", "champion_badge": f"👑 #{CH}", "x": 90, "y": 240},
               "sfx": sfx})
doc = {"episode_metadata": {"episode": 7, "title": "LE RESSORT GÉANT", "duration_sec": TOTAL, "player_count": N, "returning_champion": f"#{CH}", "winner": f"#{CH}",
                            "format": "9:16 1080x1920", "tts": {"engine": "Kokoro-82M (voix neurale française native)", "voice": "ff_siwis", "lang": "fr-fr"}},
       "ui_rules": {"allowed_elements": ["compteur EN VIE (90,240) + badge couronne #X dessous", "bannière unique centrale haute (540,380) <= 4 mots",
                                         "numéro #1..#8 au-dessus de chaque joueur (police épaisse, contour noir) pendant toute la vidéo"],
                    "removed": ["bandeau 8 PROCHAINS ABONNÉS", "étiquette TON PSEUDO ?", "logo SAUVE QUI BRIQUE !", "bulle MAÎTRE BRIQUE", "CTA S'ABONNER / likes bas d'écran"],
                    "bottom_free_below_y": 1000},
       "timeline": tl}
json.dump(doc, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("ERREURS:" if errs else "validation OK", *errs, sep="\n")
for e in tl: print(e["t_start"], e["voice_start"], e["voice_duration"], "|", e["voiceover_tts"], "|", e["banner"]["text"])
sys.exit(1 if errs else 0)
