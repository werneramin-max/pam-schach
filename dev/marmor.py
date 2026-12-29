# Zeichnet die Adern der Marmorplatte (durchsichtig, liegt ueber der Feldfarbe). Aufruf: python3 dev/marmor.py [Startzahl]
import sys, numpy as np
from PIL import Image
N = 1200; rng = np.random.default_rng(int(sys.argv[1]) if len(sys.argv) > 1 else 7)
X, Y = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
def noise(x, y, f):
    g = rng.uniform(0, 2 * np.pi, (64, 64)); x, y = x * f + 20, y * f + 20; i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j
    d = lambda a, b: np.cos(g[(j + b) % 64, (i + a) % 64]) * (u - a) + np.sin(g[(j + b) % 64, (i + a) % 64]) * (v - b)
    s = lambda t: t * t * t * (t * (t * 6 - 15) + 10); a, b = s(u), s(v)
    return (d(0, 0) * (1 - a) + d(1, 0) * a) * (1 - b) + (d(0, 1) * (1 - a) + d(1, 1) * a) * b
fbm = lambda x, y, f, o: sum(noise(x, y, f * 2 ** k) / 2 ** k for k in range(o))
wx, wy = fbm(X, Y, 2.2, 6), fbm(X, Y, 2.2, 6)
x, y = X + .16 * wx, Y + .16 * wy
u, v = (x + y) * .75, (y - x) * .42  # Adern laufen schraeg ueber die Platte
def veins(f, width, sharp):
    n = fbm(u, v, f, 3); gy, gx = np.gradient(n); d = np.abs(n) / (np.hypot(gx, gy) + 2e-4)  # Abstand zur Ader in Bildpunkten
    w = width * (.35 + 1.3 * np.clip(fbm(X, Y, 3, 3) + .5, 0, 1)); fade = np.clip(fbm(X, Y, 2.4, 3) * 2.4 + .55, 0, 1)
    return (np.exp(-(d / w) ** sharp) * .8 + np.exp(-d / (w * 7)) * .22) * fade
cloud = np.clip(fbm(x, y, 2.6, 5) + .12, 0, 1)
a = 1 - (1 - .62 * veins(2.3, 2.6, 1.3)) * (1 - .3 * veins(5.2, 1.2, 1.2)) * (1 - .26 * cloud)
a = np.clip(a, 0, .72)
for name, rgb, k in (("hell", (92, 86, 92), .8), ("dunkel", (255, 252, 246), .62)):
    im = np.zeros((N, N, 4), np.uint8); im[..., :3] = rgb; im[..., 3] = (a * k * 255 + .5).astype(np.uint8)
    Image.fromarray(im).save(f"site/marmor-{name}.webp", quality=60, alpha_quality=88, method=6)
