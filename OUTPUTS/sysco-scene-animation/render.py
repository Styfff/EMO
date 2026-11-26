import sys, subprocess, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SRC, OUT = sys.argv[1], sys.argv[2]
PREVIEW = len(sys.argv) > 3  # render only stills
W, H, FPS, DUR = 1920, 1080, 25, 16.0
NF = int(FPS * DUR)

src = Image.open(SRC).convert("RGB")
SW, SH = src.size                     # 2000 x 1102
base2 = src.resize((SW * 2, SH * 2), Image.LANCZOS)   # haute définition pour les zooms

# --- Écran géant : région (coordonnées source)
SX0, SY0, SX1, SY1 = 452, 139, 1458, 487
scr = base2.crop((SX0 * 2, SY0 * 2, SX1 * 2, SY1 * 2))
scrW, scrH = scr.size
scr_big = scr.resize((int(scrW * 1.10), int(scrH * 1.10)), Image.LANCZOS)

# --- Calque lumière basse résolution (0.5x)
LW, LH = SW // 2, SH // 2
yy, xx = np.mgrid[0:LH, 0:LW].astype(np.float32)
xs, ys = xx * 2, yy * 2  # coordonnées source

def ease(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)

# Images clés caméra (t, cx, cy, zoom)
KEYS = [(0.0, 955, 315, 1.75), (1.2, 955, 318, 1.70), (6.5, 1000, 551, 1.0),
        (8.0, 1000, 551, 1.0), (11.8, 1045, 600, 1.24), (13.4, 1000, 551, 1.0), (16.0, 1000, 551, 1.03)]

def camera(t):
    for (t0, x0, y0, z0), (t1, x1, y1, z1) in zip(KEYS, KEYS[1:]):
        if t <= t1:
            u = ease((t - t0) / (t1 - t0))
            cx, cy, z = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u
            break
    else:
        _, cx, cy, z = KEYS[-1]
    cx += 5 * math.sin(0.6 * t); cy += 3 * math.sin(0.85 * t + 1)
    s = H / SH * z
    hx, hy = (W / 2) / s, (H / 2) / s
    cx = min(max(cx, hx), SW - hx); cy = min(max(cy, hy), SH - hy)
    return cx, cy, s

def affine(cx, cy, s, f):
    return (f / s, 0, f * (cx - (W / 2) / s), 0, f / s, f * (cy - (H / 2) / s))

BEAMS = [  # apex x, apex y, angle base, amplitude, fréquence, phase, largeur, couleur
    (180, -40, -0.35, 0.22, 0.35, 0.0, 0.085, (150, 200, 255)),
    (640, -60, 0.10, 0.28, 0.27, 1.7, 0.070, (190, 220, 255)),
    (1360, -60, -0.10, 0.28, 0.31, 3.1, 0.070, (190, 220, 255)),
    (1830, -40, 0.38, 0.22, 0.38, 4.4, 0.085, (150, 200, 255)),
]
SPOTS = [(1010, 560, 135, 0.0), (370, 575, 120, 2.1), (1545, 415, 110, 4.0)]
# Passerelle vitrée (trapèze)
TRAP = [(790, 752), (1140, 752), (1182, 985), (752, 985)]
tm = Image.new("L", (LW, LH), 0)
ImageDraw.Draw(tm).polygon([(x / 2, y / 2) for x, y in TRAP], fill=255)
trap_mask = np.asarray(tm.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255

def light_layer(t):
    L = np.zeros((LH, LW, 3), np.float32)
    for ax, ay, a0, amp, fr, ph, w, col in BEAMS:
        th = a0 + amp * math.sin(fr * t * 2 * math.pi * 0.5 + ph)
        dx, dy = xs - ax, ys - ay
        ang = np.arctan2(dx, dy)
        d = np.sqrt(dx * dx + dy * dy)
        I = np.exp(-((ang - th) / w) ** 2) * np.clip(1 - d / 1300, 0, 1) ** 1.5
        I *= 0.24 * (0.85 + 0.15 * math.sin(3.1 * t + ph))
        L += I[..., None] * (np.array(col, np.float32) / 255)
    for cx, cy, r, ph in SPOTS:
        p = 0.5 + 0.5 * math.sin(1.6 * t + ph)
        I = np.exp(-(((xs - cx) ** 2 + (ys - cy) ** 2) / (r * r))) * (0.05 + 0.13 * p)
        L += I[..., None] * np.array([0.85, 0.93, 1.0], np.float32)
    # balayage lumineux de la passerelle (du public vers la scène)
    for k in range(2):
        u = ((t / 2.4) + k * 0.5) % 1.0
        yband = 985 - u * 233
        I = np.exp(-((ys - yband) / 14) ** 2) * trap_mask * 0.55 * math.sin(math.pi * u)
        L += I[..., None] * np.array([0.55, 0.9, 1.0], np.float32)
    L += (trap_mask * 0.07 * (0.5 + 0.5 * math.sin(2.2 * t)))[..., None] * np.array([0.5, 0.85, 1.0], np.float32)
    return L

def screen_frame(t):
    u = t / DUR
    ox = int((scr_big.width - scrW) * (0.15 + 0.7 * u))
    oy = int((scr_big.height - scrH) * (0.6 - 0.3 * u))
    sub = scr_big.crop((ox, oy, ox + scrW, oy + scrH))
    a = np.asarray(sub, np.float32) / 255
    # reflet de soleil en diagonale (2 passages)
    gy, gx = np.mgrid[0:scrH, 0:scrW].astype(np.float32)
    for t0 in (2.0, 9.0):
        v = (t - t0) / 1.8
        if 0 <= v <= 1:
            pos = -0.3 + 1.6 * v
            band = np.exp(-(((gx / scrW) + 0.35 * (gy / scrH) - pos) / 0.05) ** 2) * 0.35 * math.sin(math.pi * v)
            a = 1 - (1 - a) * (1 - band[..., None])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))

# Particules (poussière lumineuse dans les faisceaux)
rng = np.random.default_rng(7)
NP = 220
P = dict(x=rng.uniform(0, W, NP), y=rng.uniform(0, H, NP), z=rng.uniform(0.3, 1.0, NP),
         ph=rng.uniform(0, 6.28, NP), dr=rng.uniform(-8, 8, NP))

def particles(t):
    img = Image.new("L", (W, H), 0); d = ImageDraw.Draw(img)
    for i in range(NP):
        z = P["z"][i]
        x = (P["x"][i] + P["dr"][i] * t + 12 * math.sin(0.5 * t + P["ph"][i])) % W
        y = (P["y"][i] + 28 * z * t) % H
        r = 0.8 + 2.2 * z
        b = int(255 * (0.25 + 0.55 * z) * (0.6 + 0.4 * math.sin(2.5 * t + P["ph"][i])))
        d.ellipse((x - r, y - r, x + r, y + r), fill=b)
    return np.asarray(img.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255

FONT_B = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
FONT_M = "/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf"
f1, f2 = ImageFont.truetype(FONT_B, 64), ImageFont.truetype(FONT_M, 30)
L1, L2 = "TOUS À LA CONQUÊTE DE NOUVEAUX SOMMETS !", "RÉUNION NATIONALE DES VENTES"
grad = np.clip((np.arange(H, dtype=np.float32) - H * 0.55) / (H * 0.45), 0, 1)[:, None, None]

def title(frame, t):
    T0 = 13.4
    if t < T0: return frame
    a = ease((t - T0) / 0.8)
    frame = frame * (1 - 0.72 * a * grad)
    img = Image.fromarray((np.clip(frame, 0, 1) * 255).astype(np.uint8))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    tw = d.textlength(L1, font=f1); x = (W - tw) / 2; y = 860
    for i, ch in enumerate(L1):
        ca = ease((t - T0 - 0.2 - i * 0.025) / 0.35)
        if ca > 0:
            d.text((x, y + 18 * (1 - ca)), ch, font=f1, fill=(255, 255, 255, int(255 * ca)))
        x += d.textlength(L1[:i + 1], font=f1) - d.textlength(L1[:i], font=f1)
    ca = ease((t - T0 - 1.3) / 0.6)
    tw2 = d.textlength(L2, font=f2)
    d.text(((W - tw2) / 2, 950), L2, font=f2, fill=(140, 200, 255, int(255 * ca)))
    lw = 260 * ease((t - T0 - 1.0) / 0.6)
    d.rectangle((W / 2 - lw, 940, W / 2 + lw, 942), fill=(120, 190, 255, int(220 * ca + 30)))
    img = Image.alpha_composite(img.convert("RGBA"), lay).convert("RGB")
    return np.asarray(img, np.float32) / 255

def render(t):
    cx, cy, s = camera(t)
    b = base2.copy()
    b.paste(screen_frame(t), (SX0 * 2, SY0 * 2))
    frame = np.asarray(b.transform((W, H), Image.AFFINE, affine(cx, cy, s, 2), Image.BICUBIC), np.float32) / 255
    L = light_layer(t)
    Li = Image.fromarray((np.clip(L, 0, 1) * 255).astype(np.uint8))
    L = np.asarray(Li.transform((W, H), Image.AFFINE, affine(cx, cy, s, 0.5), Image.BILINEAR), np.float32) / 255
    frame = 1 - (1 - frame) * (1 - L)
    pa = particles(t)[..., None] * np.array([0.8, 0.9, 1.0], np.float32) * 0.8
    frame = 1 - (1 - frame) * (1 - pa)
    frame = title(frame, t)
    fade = ease(t / 1.0) * ease((DUR - t) / 0.8)
    frame *= fade
    return (np.clip(frame, 0, 1) * 255).astype(np.uint8)

if PREVIEW:
    for t in [0.5, 4, 7.5, 11.5, 15]:
        Image.fromarray(render(t)).save(f"{OUT}_{t}.jpg", quality=85)
    sys.exit()

ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                       "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow",
                       "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
for i in range(NF):
    ff.stdin.write(render(i / FPS).tobytes())
    if i % 50 == 0: print(i, flush=True)
ff.stdin.close(); ff.wait()
print("done", ff.returncode)
