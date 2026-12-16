"""Outils communs aux mini-jeux: textes, formes, persos blocky, audio synthétisé, encodage."""
import math, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30
FONT = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
INK = (20, 20, 40)
_fc = {}
def F(s):
    s = max(8, int(s))
    if s not in _fc: _fc[s] = ImageFont.truetype(FONT, s)
    return _fc[s]

def ease_out_back(t, s=1.7):
    t = max(0.0, min(1.0, t)) - 1
    return t * t * ((s + 1) * t + s) + 1
def ease_out(t):
    t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3
def clamp01(t): return max(0.0, min(1.0, t))
def shade(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)

def gradient(top, bot):
    g = np.zeros((H, W, 3), np.uint8)
    for y in range(H): g[y] = (np.array(top) + (np.array(bot) - np.array(top)) * (y / H)).astype(np.uint8)
    return Image.fromarray(g)

def wrap(text, font, maxw, d):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if d.textlength(t, font=font) <= maxw: cur = t
        else:
            if cur: lines.append(cur)
            cur = w_
    lines.append(cur); return lines

def text(img, s, cx, cy, size, fill=(255, 255, 255), stroke=(0, 0, 0), sw=10, maxw=940, scale=1.0, alpha=1.0, rot=0):
    if alpha <= 0.01 or scale <= 0.02: return
    fsz = max(8, int(size * scale)); f = F(fsz)
    d = ImageDraw.Draw(img)
    lines = wrap(s, f, maxw * scale, d)
    lh = int(fsz * 1.12); swp = max(1, int(sw * scale))
    bw = int(max(d.textlength(l, font=f) for l in lines) + swp * 4 + 20)
    bh = lh * len(lines) + swp * 4 + 20
    layer = Image.new("RGBA", (bw, bh), (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
    for i, l in enumerate(lines):
        ld.text((bw / 2, swp * 2 + 10 + i * lh + lh / 2), l, font=f, fill=fill + (255,), anchor="mm",
                stroke_width=swp, stroke_fill=stroke + (255,))
    if rot: layer = layer.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 1: layer.putalpha(layer.split()[3].point(lambda v: int(v * alpha)))
    img.paste(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)), layer)

def rrect(img, box, r, fill, outline=INK, width=6, alpha=1.0, shadow=True):
    x0, y0, x1, y1 = [int(v) for v in box]
    if x1 - x0 < 2 or y1 - y0 < 2: return
    layer = Image.new("RGBA", (x1 - x0 + 20, y1 - y0 + 20), (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
    a = int(255 * alpha)
    if shadow: ld.rounded_rectangle([10, 18, layer.width - 10, layer.height - 2], r, fill=(0, 0, 0, int(a * 0.45)))
    ld.rounded_rectangle([10, 10, layer.width - 10, layer.height - 10], r, fill=fill + (a,),
                         outline=(outline + (a,)) if outline else None, width=width)
    img.paste(layer, (x0 - 10, y0 - 10), layer)

def blocky_head(d, cx, cy, s, color, ang=0.0, face=True, label=None):
    """Tête cube générique (création originale): carré arrondi + yeux + sourire, tourné de ang radians."""
    c, si = math.cos(ang), math.sin(ang)
    def R(x, y): return (cx + x * c - y * si, cy + x * si + y * c)
    h = s / 2
    pts = [R(-h, -h), R(h, -h), R(h, h), R(-h, h)]
    d.polygon(pts, fill=color, outline=INK, width=max(2, int(s * 0.08)))
    hi = [R(-h * 0.8, -h * 0.8), R(h * 0.8, -h * 0.8), R(h * 0.8, -h * 0.55), R(-h * 0.8, -h * 0.55)]
    d.polygon(hi, fill=shade(color, 1.25))
    if face:
        for ex in (-0.3, 0.3):
            e = [R(ex * s - s * 0.06, -s * 0.15), R(ex * s + s * 0.06, -s * 0.15), R(ex * s + s * 0.06, s * 0.05), R(ex * s - s * 0.06, s * 0.05)]
            d.polygon(e, fill=INK)
        m = [R(-s * 0.22, s * 0.18), R(s * 0.22, s * 0.18), R(s * 0.12, s * 0.3), R(-s * 0.12, s * 0.3)]
        d.polygon(m, fill=INK)

# ---------------- audio ----------------
SR = 44100
def mf(m): return 440 * 2 ** ((m - 69) / 12)
def _env(dur, dec):
    tt = np.arange(int(dur * SR)) / SR; return np.exp(-tt * dec), tt

class Audio:
    def __init__(self, total, seed=1):
        self.n = int(total * SR); self.a = np.zeros(self.n); self.sfx = np.zeros(self.n)
        self.total = total; self.rng = np.random.default_rng(seed)
    def _add(self, buf, sig, at, gain):
        i = int(at * SR); j = min(self.n, i + len(sig))
        if 0 <= i < self.n: buf[i:j] += sig[: j - i] * gain
    def music(self, bpm=128, roots=(57, 53, 48, 55), minor=True, gain=0.5, intense_from=None):
        beat = 60 / bpm; rng = self.rng; a = self.a
        e, tt = _env(0.35, 9); kick = np.sin(2 * np.pi * (50 + 90 * np.exp(-tt * 30)) * tt) * e
        e2, _ = _env(0.06, 60); hat = np.diff(np.concatenate([[0], rng.normal(0, 1, len(e2)) * e2]))
        e3, _ = _env(0.2, 18); snare = rng.normal(0, 1, len(e3)) * e3 * 0.6
        b = 0
        while b * beat < self.total - 0.3:
            at = b * beat; hot = intense_from is not None and at >= intense_from
            self._add(a, kick, at, 0.9); self._add(a, hat, at + beat / 2, 0.25)
            if hot: self._add(a, hat, at + beat / 4, 0.15); self._add(a, hat, at + 3 * beat / 4, 0.15)
            if b % 2 == 1: self._add(a, snare, at, 0.5)
            r = roots[(b // 8) % len(roots)]
            eb, tb = _env(beat * 0.9, 4); f = mf(r - 24)
            self._add(a, (np.sign(np.sin(2 * np.pi * f * tb)) * 0.3 + np.sin(2 * np.pi * f * tb)) * eb, at, 0.35)
            third = 3 if minor else 4
            for k in range(2 if not hot else 4):
                notes = [r, r + third, r + 7, r + 12]
                m = notes[(b * 4 + k) % 4] + 12
                ep, tp = _env(0.22, 14); fp = mf(m)
                self._add(a, (np.sin(2 * np.pi * fp * tp) + 0.4 * np.sin(4 * np.pi * fp * tp)) * ep,
                          at + k * beat / (2 if not hot else 4), 0.12)
            b += 1
        self.a *= gain
    # --- sfx ---
    def whoosh(self, at, g=0.5):
        m = int(0.35 * SR); x = self.rng.normal(0, 1, m)
        self._add(self.sfx, np.convolve(x, np.ones(8) / 8, "same") * np.sin(np.linspace(0, np.pi, m)), at, g)
    def tick(self, at, g=0.5, f=1500):
        e, tt = _env(0.08, 50); self._add(self.sfx, np.sin(2 * np.pi * f * tt) * e, at, g)
    def pop(self, at, g=0.4, f0=300):
        e, tt = _env(0.12, 30); self._add(self.sfx, np.sin(2 * np.pi * (f0 + 600 * tt / 0.12) * tt) * e, at, g)
    def blip(self, at, f=800, g=0.15):
        e, tt = _env(0.06, 70); self._add(self.sfx, np.sign(np.sin(2 * np.pi * f * tt)) * e, at, g)
    def ding(self, at, g=0.6):
        e, tt = _env(1.0, 4)
        self._add(self.sfx, sum(np.sin(2 * np.pi * mf(m) * tt) for m in (76, 80, 83, 88)) * e / 3, at, g)
    def boom(self, at, g=0.7):
        e, tt = _env(0.6, 7); x = self.rng.normal(0, 1, len(e))
        lp = np.convolve(x, np.ones(30) / 30, "same") * 3
        self._add(self.sfx, (lp + np.sin(2 * np.pi * (40 + 60 * np.exp(-tt * 10)) * tt)) * e, at, g)
    def fanfare(self, at, g=0.6):
        for k, m in enumerate((72, 76, 79, 84)):
            e, tt = _env(0.5 if k < 3 else 1.2, 3); fp = mf(m)
            self._add(self.sfx, (np.sign(np.sin(2 * np.pi * fp * tt)) * 0.3 + np.sin(2 * np.pi * fp * tt)) * e, at + k * 0.12, g * 0.5)
    def save(self, path):
        a = self.a + self.sfx
        fo = int(0.12 * SR); a[-fo:] *= np.linspace(1, 0, fo)
        a = a / max(1e-9, np.max(np.abs(a))) * 0.89
        pcm = (a * 32767).astype(np.int16)
        with wave.open(path, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(np.stack([pcm, pcm], 1).tobytes())

def encode(frames_iter, wav, out):
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "20",
                          "-pix_fmt", "yuv420p", "-vf", "setsar=1", "-aspect", "9:16", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out],
                         stdin=subprocess.PIPE)
    for im in frames_iter: p.stdin.write(im.convert("RGB").tobytes())
    p.stdin.close(); p.wait()

def flash(img, t, at, dur=0.12, k=0.5):
    if 0 <= t - at < dur:
        return Image.blend(img, Image.new("RGB", img.size, (255, 255, 255)), k * (1 - (t - at) / dur))
    return img

def hook_banner(img, t, title, sub, until, title_col=(255, 210, 40)):
    """Accroche animée en haut de l'écran pendant les premières secondes."""
    if t > until: return
    fade = 1 - clamp01((t - (until - 0.4)) / 0.4)
    text(img, title, W / 2, 380, 104, fill=title_col, sw=14, scale=ease_out_back(t / 0.4), alpha=fade, rot=-3, maxw=880)
    text(img, sub, W / 2, 590, 66, sw=10, scale=ease_out_back((t - 0.5) / 0.4) * (1 + 0.04 * math.sin(t * 9)), alpha=fade, maxw=860)

# ---------------- style "univers blocky" (création originale, aucun asset officiel) ----------------
SKINS = [(245, 205, 48), (234, 184, 146), (204, 142, 105), (124, 92, 70), (255, 220, 180)]
def avatar(d, cx, cy, s, shirt, pants, skin=(245, 205, 48), ang=0.0, hat=None, arms_up=0.0, legs_phase=0.0):
    """Avatar blocky plein pied, s = hauteur totale. (cx,cy) = centre du corps. ang en radians."""
    c, si = math.cos(ang), math.sin(ang)
    def R(x, y): return (cx + x * c - y * si, cy + x * si + y * c)
    def box(x0, y0, x1, y1, col, ow=None):
        d.polygon([R(x0, y0), R(x1, y0), R(x1, y1), R(x0, y1)], fill=col, outline=INK, width=ow or max(2, int(s * 0.025)))
    u = s / 5.0  # unité: tête=1u, torse=2u, jambes=2u
    # jambes
    lp = math.sin(legs_phase) * u * 0.25
    box(-u, u * 0.5 + lp, -0.02 * u, u * 2.5 + lp, pants)
    box(0.02 * u, u * 0.5 - lp, u, u * 2.5 - lp, pants)
    # bras
    au = arms_up * u * 1.6
    box(-2 * u, -1.5 * u - au, -u, 0.5 * u - au, skin)
    box(u, -1.5 * u - au, 2 * u, 0.5 * u - au, skin)
    # torse
    box(-u, -1.5 * u, u, 0.5 * u, shirt)
    # tête
    box(-0.62 * u, -2.75 * u, 0.62 * u, -1.5 * u, skin)
    for ex in (-0.25, 0.25):
        box(ex * u - 0.07 * u, -2.35 * u, ex * u + 0.07 * u, -2.08 * u, INK, 1)
    d.line([R(-0.25 * u, -1.88 * u), R(-0.1 * u, -1.78 * u), R(0.1 * u, -1.78 * u), R(0.25 * u, -1.88 * u)], fill=INK, width=max(2, int(s * 0.02)))
    if hat:
        box(-0.7 * u, -3.0 * u, 0.7 * u, -2.6 * u, hat)

def studs(d, x0, y0, x1, y1, col, step=36):
    """Petits plots ronds sur une surface (look brique)."""
    hc = shade(col, 1.18); sc = shade(col, 0.8)
    r = step * 0.28
    y = y0 + step / 2
    while y < y1:
        x = x0 + step / 2
        while x < x1:
            d.ellipse([x - r, y - r * 0.8 + 2, x + r, y + r * 0.8 + 2], fill=sc)
            d.ellipse([x - r, y - r * 0.8, x + r, y + r * 0.8], fill=hc)
            x += step
        y += step

def part(d, x0, y0, x1, y1, col, stud=True, step=36):
    """Brique/plateforme: dessus clair, bord sombre, plots."""
    d.rectangle([x0, y0, x1, y1], fill=col, outline=INK, width=4)
    d.rectangle([x0 + 4, y1 - max(6, (y1 - y0) * 0.22), x1 - 4, y1 - 4], fill=shade(col, 0.72))
    if stud and (y1 - y0) > step * 0.6: studs(d, x0 + 4, y0 + 4, x1 - 4, y1 - max(6, (y1 - y0) * 0.22), col, step)

def sky():
    img = gradient((90, 170, 255), (190, 230, 255)); d = ImageDraw.Draw(img)
    rng = np.random.default_rng(3)
    for _ in range(9):  # nuages blocky
        x, y, s = rng.uniform(0, W), rng.uniform(0, H * 0.9), rng.uniform(60, 120)
        for k in range(3):
            d.rectangle([x + k * s * 0.7, y - (s * 0.3 if k == 1 else 0), x + k * s * 0.7 + s, y + s * 0.6], fill=(255, 255, 255))
    return img
