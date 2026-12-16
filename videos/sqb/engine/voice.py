"""Voix-off de Maître Brique : TTS local (espeak-ng + voix MBROLA française, aucun réseau). Retourne une piste numpy mono."""
import subprocess, hashlib, os, wave, re, sys
import numpy as np

SR = 44100
CACHE = os.environ.get("VOICE_CACHE", "/tmp/voice_cache"); os.makedirs(CACHE, exist_ok=True)

_K = None
def _kokoro():
    global _K
    if _K is None:
        from kokoro_onnx import Kokoro
        d = os.environ.get("KOKORO_DIR", "/home/user/w/kk"); _K = Kokoro(f"{d}/kokoro-v1.0.onnx", f"{d}/voices-v1.0.bin")
    return _K

_U = ["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf","vingt"]
def _n(n):
    n = int(n); return _U[n] if n <= 20 else str(n)

def spoken(text):
    """Chiffres et symboles en toutes lettres : « #8 » -> « numéro huit », « 1-8 » -> « un à huit », « & » -> « et »."""
    t = re.sub(r"#?(\d+)\s*[-–]\s*#?(\d+)", lambda m: f"{_n(m.group(1))} à {_n(m.group(2))}", text)
    t = re.sub(r"#\s*(\d+)", lambda m: "numéro " + _n(m.group(1)), t)
    t = re.sub(r"\d+", lambda m: _n(m.group(0)), t)
    return t.replace("&", " et ").replace("/", " sur ")

def say(text, speed=1.3):
    """TTS neuronal local (Kokoro, voix FR) + traitement « maître de jeu sadique » : voix très grave (hauteur ET formants),
    sous-octave, saturation, réverb de salle."""
    text = spoken(text); VOICE = os.environ.get("KVOICE", "ff_siwis")  # voix neurale FRANÇAISE native (jamais une voix anglaise lisant du français)
    h = hashlib.md5(f"k6|{VOICE}|{text}|{speed}".encode()).hexdigest()[:12]
    raw, out = f"{CACHE}/{h}.raw.wav", f"{CACHE}/{h}.wav"
    if not os.path.exists(out):
        import soundfile as sf
        a, sr = _kokoro().create(text, voice=VOICE, speed=speed, lang="fr-fr")
        sf.write(raw, a, sr)
        fc = (f"[0:a]silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,areverse,aresample={SR},rubberband=pitch=" + os.environ.get("VPITCH", "0.88") + ":formant=shifted:pitchq=quality,"
              "equalizer=f=160:t=q:w=1:g=3,equalizer=f=3000:t=q:w=1:g=2,highpass=f=70,"
              "acompressor=threshold=-24dB:ratio=3:attack=10:release=120,"
              "aecho=0.9:0.4:55:0.14,loudnorm=I=-14:TP=-1.5,aresample=" + str(SR))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-filter_complex", fc, "-ac", "1", out], check=True)
    with wave.open(out) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    return a

MAXDUR = 1.8   # durée maximale d'une réplique (s)
LEAD = 0.2     # la réplique démarre à t_start - 0.2 s

def say_fit(text, maxdur=MAXDUR):
    """Réplique <= maxdur : si trop longue, on ré-synthétise plus vite (jusqu'à x2.0), sinon on coupe (fondu) et on le signale."""
    sp = 1.3; a = say(text, sp)
    while len(a) / SR > maxdur and sp < 2.0:
        sp = min(2.0, sp * max(1.08, len(a) / SR / maxdur)); a = say(text, sp)
    if len(a) / SR > maxdur:
        print(f"[voix] AVERTISSEMENT: « {text} » dure {len(a)/SR:.2f}s > {maxdur}s même à x{sp:.1f}: coupée", file=sys.stderr)
        a = a[:int(maxdur * SR)].copy(); n = int(0.08 * SR); a[-n:] *= np.linspace(1, 0, n)
    return a

def schedule(lines, total):
    """lines: [{t, text, nobubble?}] -> [{t, dur, text, audio}] : départ à t - 0.2 s, durée <= 1,8 s, sans chevauchement."""
    out = []; cur = 0.0
    for ln in sorted(lines, key=lambda l: l["t"]):
        a = say_fit(ln["text"]); dur = len(a) / SR
        want = max(0.0, ln["t"] - LEAD); t = max(want, cur + 0.05)
        if t - want > 0.15: print(f"[voix] AVERTISSEMENT: « {ln['text']} » décalée de {t-want:.2f}s (réplique précédente trop proche)", file=sys.stderr)
        if t + dur > total - 0.05: continue
        out.append({"t": t, "dur": dur, "text": ln["text"], "audio": a, "nobubble": True}); cur = t + dur
    return out
