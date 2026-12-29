# Zeichnet fuer Marmor, Holz, Stein, Stoff und Glanz je 64 eigenstaendige Felder in ein Bild (durchsichtig, liegt ueber der Feldfarbe).
# Aufruf: python3 dev/felder.py [marmor holz stein stoff glanz]. Jedes Feld ist C Punkte gross und hat G Punkte Rand, damit am Feldrand nichts vom Nachbarn durchscheint.
import sys, numpy as np
from PIL import Image
C, G = 120, 4; P = C + 2 * G
Y, X = np.mgrid[0:P, 0:P] / P
class Feld:
    def __init__(s, seed): s.r = np.random.default_rng(seed)
    def noise(s, x, y):
        g = s.r.uniform(0, 2 * np.pi, (64, 64)); x, y = x + 20, y + 20; i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j
        d = lambda a, b: np.cos(g[(j + b) % 64, (i + a) % 64]) * (u - a) + np.sin(g[(j + b) % 64, (i + a) % 64]) * (v - b)
        t = lambda q: q * q * q * (q * (q * 6 - 15) + 10); a, b = t(u), t(v)
        return (d(0, 0) * (1 - a) + d(1, 0) * a) * (1 - b) + (d(0, 1) * (1 - a) + d(1, 1) * a) * b
    def fbm(s, x, y, o): return sum(s.noise(x * 2 ** k, y * 2 ** k) / 2 ** k for k in range(o))
def marmor(f):
    w = f.r.uniform(0, np.pi); c, n = np.cos(w), np.sin(w); a, b = X * c - Y * n, X * n + Y * c
    x, y = a + .3 * f.fbm(X * 1.6, Y * 1.6, 5), b + .3 * f.fbm(X * 1.6, Y * 1.6, 5)
    def ader(k, breit):
        q = f.fbm(x * k * 1.5, y * k * .7, 3); gy, gx = np.gradient(q); d = np.abs(q) / (np.hypot(gx, gy) + 2e-3)
        z = breit * (.5 + np.clip(f.fbm(X * 2, Y * 2, 2) + .5, 0, 1)); m = np.clip(f.fbm(X * 1.5, Y * 1.5, 2) * 2 + .6, 0, 1)
        return (np.exp(-(d / z) ** 1.3) * .8 + np.exp(-d / (z * 6)) * .25) * m
    return .62 * ader(1., 1.1) + .13 * ader(2.2, .6) + .2 * np.clip(f.fbm(x * 1.4, y * 1.4, 4) + .15, 0, 1)
def holz(f):
    mitte, neigung = f.r.uniform(-1.2, 2.2), f.r.uniform(-.1, .1); x = X + f.r.uniform(0, 9)
    q = Y - mitte + neigung * X + f.r.uniform(-.12, .12) * (X - f.r.uniform(0, 1)) ** 2 + .1 * f.fbm(x * .7, Y * 1.1, 2) + .006 * f.fbm(x * 3, Y * 12, 2)
    ringe = .5 + f.fbm(np.full_like(X, f.r.uniform(0, 9)), q * f.r.uniform(7, 11), 3)   # Jahresringe, ungleich breit wie im echten Holz
    faser = f.fbm(x * 1.1, q * 55, 3); poren = np.clip(f.noise(x * 4, q * 70) - .3, 0, 1)
    return .42 * (.5 - ringe) - .13 * faser - .55 * poren - .05 + f.r.uniform(-.085, .06)
def stein(f):
    korn = f.noise(X * 15, Y * 15) + .6 * f.noise(X * 28, Y * 28)
    return .22 * f.fbm(X * 1.8, Y * 1.8, 3) - .75 * np.clip(korn - .3, 0, 1) + .75 * np.clip(-korn - .34, 0, 1) + f.r.uniform(-.06, .06)
def stoff(f):  # Samt: feines Gewebe, das je nach Strich heller oder dunkler schimmert
    w = f.r.uniform(0, 2 * np.pi); strich = f.fbm(X * 1.2, Y * 1.2, 2) + .35 * ((X - .5) * np.cos(w) + (Y - .5) * np.sin(w))
    return .42 * strich + .1 * f.noise(X * 42, Y * 5) + .1 * f.noise(X * 5, Y * 42)
def glanz(f):  # poliert: ein weicher Lichtstreifen, auf jedem Feld woanders
    w = f.r.uniform(.45, 1.15); q = X * np.cos(w) + Y * np.sin(w) + .1 * f.fbm(X, Y, 2); m, b = f.r.uniform(.1, 1.1), f.r.uniform(.14, .34)
    return .34 * np.exp(-((q - m) / b) ** 2) + .12 * np.exp(-((q - m - f.r.uniform(.3, .5)) / .06) ** 2) - .13 * np.clip(q - .3, 0, 1) + f.r.uniform(-.04, .04)
def bild(name, art, start, hell, dunkel):  # je Farbe: Ton fuer negative Werte, Ton fuer positive Werte, Staerke
    im = np.zeros((8 * P, 8 * P, 4), np.uint8)
    for k in range(64):
        s = start + k * 100; v = art(Feld(s)); d = (k // 8 + k % 8) % 2
        while art is marmor and not .035 < v[G:-G, G:-G].std() < .11: s += 1; v = art(Feld(s))   # weder leer noch wild
        if art is marmor and not d: v = -v
        minus, plus, kraft = dunkel if d else hell
        y, x = k // 8 * P, k % 8 * P; im[y:y + P, x:x + P, :3] = np.where(v[..., None] < 0, minus, plus); im[y:y + P, x:x + P, 3] = np.clip(np.abs(v) * kraft, 0, .75) * 255 + .5
    Image.fromarray(im).save(f"site/feld-{name}.webp", quality=60, alpha_quality=60 if art in (holz, stein) else 80, method=6)
ALLE = {"marmor": (marmor, 1, ((92, 86, 92), (255, 255, 255), .85), ((0, 0, 0), (255, 252, 246), .62)),
        "holz": (holz, 7, ((96, 50, 18), (255, 242, 214), 1), ((26, 9, 2), (255, 200, 140), 1.15)),
        "stoff": (stoff, 21, ((120, 90, 60), (255, 255, 255), .3), ((10, 0, 5), (255, 235, 235), .6)),
        "glanz": (glanz, 31, ((40, 34, 50), (255, 255, 255), 1.1), ((0, 0, 10), (255, 255, 255), .95)),
        "stein": (stein, 9, ((40, 40, 48), (255, 255, 255), .8), ((0, 0, 0), (255, 255, 255), .6))}
for n in sys.argv[1:] or ALLE: bild(n, *ALLE[n])
