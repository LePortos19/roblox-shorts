"""Voix-off de Maître Brique : TTS local (espeak-ng + voix MBROLA française, aucun réseau). Retourne une piste numpy mono."""
import subprocess, hashlib, os, wave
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

def say(text, speed=1.3):
    """TTS neuronal local (Kokoro, voix FR) + traitement « maître de jeu sadique » : voix très grave (hauteur ET formants),
    sous-octave, saturation, réverb de salle."""
    h = hashlib.md5(f"k5|{text}|{speed}".encode()).hexdigest()[:12]
    raw, out = f"{CACHE}/{h}.raw.wav", f"{CACHE}/{h}.wav"
    if not os.path.exists(out):
        import soundfile as sf
        a, sr = _kokoro().create(text, voice=os.environ.get("KVOICE","bm_george"), speed=speed, lang="fr-fr")
        sf.write(raw, a, sr)
        fc = (f"[0:a]silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,areverse,aresample={SR},rubberband=pitch=0.80:formant=shifted:pitchq=quality,"
              "equalizer=f=160:t=q:w=1:g=3,equalizer=f=3000:t=q:w=1:g=2,highpass=f=70,"
              "acompressor=threshold=-24dB:ratio=3:attack=10:release=120,"
              "aecho=0.9:0.4:55:0.14,loudnorm=I=-14:TP=-1.5,aresample=" + str(SR))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-filter_complex", fc, "-ac", "1", out], check=True)
    with wave.open(out) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
    return a

def schedule(lines, total):
    """lines: [{t, text, nobubble?}] -> [{t, dur, text, audio}] sans chevauchement (décale si besoin), coupe avant la fin."""
    out = []; cur = 0.0
    for ln in sorted(lines, key=lambda l: l["t"]):
        a = say(ln["text"]); dur = len(a) / SR
        t = max(ln["t"], cur + 0.08)
        if t + dur > total - 0.05: continue
        out.append({"t": t, "dur": dur, "text": ln["text"], "audio": a, "nobubble": ln.get("nobubble", False)}); cur = t + dur
    return out
