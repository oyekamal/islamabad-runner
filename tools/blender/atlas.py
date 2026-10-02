"""Painted 1024x1024 decal atlas for Islamabad scenery (PIL, system python3).

Everything with real detail -- facade window strips, Urdu+English shop signs, green CDA road
signs, truck-art panels, wall chalking murals, Metro bus livery -- is painted HERE once and
mapped onto flat quads in the Blender scripts (lib.atlas_quad). That replaces thousands of tiny
window/rib/bar boxes with 2-triangle quads, so the scene gets much richer AND cheaper.

Run: python3 tools/blender/atlas.py
  -> tools/blender/tex/atlas.png          (the atlas, shared by every scenery/prop mesh)
  -> tools/blender/tex/atlas.json         (region name -> pixel rect, read by lib.py)
  -> tools/blender/tex/billboard_ad_N.png (default artwork for the billboard_screen meshes)
"""
import json, math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "tex")
S = 1024
PAD = 4          # gutter around every region (edge pixels are extended into it: no mip bleed)

FONT_DIR = "/usr/share/fonts/truetype/noto/"
def _font(names, size):
    for n in names:
        for p in (FONT_DIR + n, "/usr/share/fonts/truetype/dejavu/" + n):
            if os.path.exists(p):
                return ImageFont.truetype(p, size, layout_engine=ImageFont.Layout.RAQM)
    return ImageFont.load_default()

def EN(size, cond=False):
    return _font(["NotoSansDisplay-CondensedExtraBold.ttf" if cond else "NotoSansDisplay-ExtraBold.ttf",
                  "NotoSansDisplay-Bold.ttf", "DejaVuSans-Bold.ttf"], size)

def UR(size, bold=True):
    return _font(["NotoNastaliqUrdu-Bold.ttf" if bold else "NotoNastaliqUrdu-Regular.ttf", "NotoSansArabic-Bold.ttf"], size)


def ur_text(d, xy, text, size, fill, anchor="mm", stroke=0, stroke_fill=None, maxw=None):
    while maxw and size > 8 and d.textlength(text, font=UR(size), direction="rtl", language="ur") > maxw:
        size -= 1
    d.text(xy, text, font=UR(size), fill=fill, anchor=anchor, direction="rtl", language="ur",
           stroke_width=stroke, stroke_fill=stroke_fill)


def en_text(d, xy, text, size, fill, anchor="mm", cond=False, stroke=0, stroke_fill=None):
    d.text(xy, text, font=EN(size, cond), fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=stroke_fill)


def fit_en(d, text, maxw, size, cond=False):
    while size > 8 and d.textlength(text, font=EN(size, cond)) > maxw:
        size -= 1
    return size


def vgrad(w, h, top, bot):
    im = Image.new("RGB", (w, h))
    px = im.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return im


def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


# ----------------------------------------------------------------------------- packer
class Atlas:
    def __init__(self):
        self.img = Image.new("RGB", (S, S), (255, 255, 255))
        self.regions = {}
        self.x = PAD; self.y = PAD; self.row_h = 0

    def add(self, name, tile):
        self.pending = getattr(self, "pending", [])
        self.pending.append((name, tile))

    def pack(self):
        for name, tile in sorted(self.pending, key=lambda nt: -nt[1].size[1]):
            self._place(name, tile)

    def _place(self, name, tile):
        w, h = tile.size
        if self.x + w + PAD > S:
            self.x = PAD; self.y += self.row_h + 2 * PAD; self.row_h = 0
        if self.y + h + PAD > S:
            raise RuntimeError("atlas full at " + name)
        x, y = self.x, self.y
        # gutter: paste a stretched copy first so the PAD ring repeats the edge pixels
        big = tile.resize((w + 2 * PAD, h + 2 * PAD), Image.NEAREST)
        self.img.paste(big, (x - PAD, y - PAD))
        self.img.paste(tile, (x, y))
        self.regions[name] = [x, y, w, h]
        self.x += w + 2 * PAD
        self.row_h = max(self.row_h, h)


# ----------------------------------------------------------------------------- facades (one floor x N bays)
def window(d, x0, y0, x1, y1, glass_top, glass_bot, frame, sill=None, lit=0.0, rng=None, curtain=None):
    d.rectangle([x0, y0, x1, y1], fill=frame)
    gx0, gy0, gx1, gy1 = x0 + 3, y0 + 3, x1 - 3, y1 - 3
    for yy in range(gy0, gy1 + 1):
        t = (yy - gy0) / max(1, gy1 - gy0)
        c = tuple(int(glass_top[i] * (1 - t) + glass_bot[i] * t) for i in range(3))
        d.line([(gx0, yy), (gx1, yy)], fill=c)
    if curtain and rng and rng.random() < 0.55:
        cw = int((gx1 - gx0) * rng.uniform(0.25, 0.5))
        side = rng.random() < 0.5
        cx0 = gx0 if side else gx1 - cw
        d.rectangle([cx0, gy0, cx0 + cw, gy1], fill=curtain)
    # sky reflection diagonal
    d.polygon([(gx0, gy0 + (gy1 - gy0) * 0.55), (gx0 + (gx1 - gx0) * 0.5, gy0), (gx0 + (gx1 - gx0) * 0.75, gy0), (gx0, gy1)], fill=shade(glass_top, 1.18))
    d.line([(int((x0 + x1) / 2), gy0), (int((x0 + x1) / 2), gy1)], fill=frame, width=2)
    if sill:
        d.rectangle([x0 - 3, y1, x1 + 3, y1 + 4], fill=sill)


def fac_strip(kind, seed):
    W, H = 256, 64
    rng = random.Random(seed)
    if kind == "glass_blue":     # Blue Area curtain wall: blue-green glass, silver mullions
        im = vgrad(W, H, (150, 210, 236), (60, 128, 170)); d = ImageDraw.Draw(im)
        for i in range(8):
            x = i * 32
            d.polygon([(x + 4, 6), (x + 20, 6), (x + 8, 58), (x + 2, 58)], fill=(196, 232, 246))
        for x in range(0, W + 1, 32): d.rectangle([x - 2, 0, x + 1, H], fill=(205, 214, 220))
        d.rectangle([0, 0, W, 6], fill=(226, 230, 232)); d.rectangle([0, H - 3, W, H], fill=(150, 160, 168))
    elif kind == "glass_teal":   # greener tinted tower glass with strong white floor slabs
        im = vgrad(W, H, (140, 214, 204), (46, 136, 132)); d = ImageDraw.Draw(im)
        for i in range(4):
            x = i * 64 + rng.randint(0, 20)
            d.polygon([(x + 6, 10), (x + 30, 10), (x + 12, 54), (x + 2, 54)], fill=(196, 240, 230))
        for x in range(0, W + 1, 64): d.rectangle([x - 2, 0, x + 1, H], fill=(230, 236, 236))
        d.rectangle([0, 0, W, 9], fill=(244, 244, 238))
    elif kind == "centaurus":    # Centaurus: dark gold-tinted glass bands + pale stone band
        im = vgrad(W, H, (60, 92, 118), (36, 60, 84)); d = ImageDraw.Draw(im)
        d.rectangle([0, 0, W, 14], fill=(226, 218, 200))
        d.rectangle([0, 14, W, 17], fill=(170, 160, 140))
        for x in range(0, W + 1, 16): d.line([(x, 17), (x, H)], fill=(96, 128, 150), width=1)
        for i in range(5):
            x = rng.randint(0, W - 30); d.rectangle([x, 22, x + 14, 56], fill=(230, 196, 120))   # a few lit offices
    elif kind == "office":       # cream concrete plaza with dark ribbon windows (Blue Area plazas)
        im = vgrad(W, H, (232, 220, 196), (214, 200, 174)); d = ImageDraw.Draw(im)
        d.rectangle([0, 18, W, 48], fill=(74, 102, 126))
        for x in range(0, W, 21): d.line([(x, 18), (x, 48)], fill=(150, 150, 140), width=2)
        d.polygon([(10, 48), (60, 18), (90, 18), (40, 48)], fill=(70, 100, 122))
        d.polygon([(150, 48), (200, 18), (215, 18), (165, 48)], fill=(70, 100, 122))
        d.rectangle([0, 48, W, 52], fill=(186, 170, 146))
    elif kind in ("market", "pastel", "brick"):
        if kind == "market":
            im = vgrad(W, H, (238, 226, 198), (222, 206, 176)); frame = (250, 248, 240); g0, g1 = (64, 104, 120), (34, 60, 74); cur = (196, 64, 60)
        elif kind == "pastel":
            im = vgrad(W, H, (240, 196, 170), (226, 174, 148)); frame = (255, 250, 242); g0, g1 = (84, 128, 150), (44, 74, 96); cur = (240, 210, 90)
        else:
            im = Image.new("RGB", (W, H), (176, 88, 62)); frame = (244, 240, 230); g0, g1 = (72, 110, 130), (40, 64, 80); cur = (90, 150, 110)
        d = ImageDraw.Draw(im)
        if kind == "brick":
            for row, y in enumerate(range(0, H, 6)):
                off = 0 if row % 2 else 7
                d.line([(0, y), (W, y)], fill=(150, 74, 52))
                for x in range(-off, W, 14): d.line([(x, y), (x, y + 6)], fill=(150, 74, 52))
        for i in range(4):
            x0 = i * 64 + 14; x1 = x0 + 36
            window(d, x0, 12, x1, 50, g0, g1, frame, sill=shade(frame, 0.8), rng=rng, curtain=cur)
            if kind == "market":
                d.rectangle([x0 - 4, 10, x0 - 1, 52], fill=(40, 120, 70)); d.rectangle([x1 + 1, 10, x1 + 4, 52], fill=(40, 120, 70))   # green shutters
            if rng.random() < 0.45:   # AC unit + drip stain
                ax = x1 + 4 if i < 3 else x0 - 22
                d.rectangle([ax, 36, ax + 16, 48], fill=(226, 226, 222)); d.rectangle([ax + 2, 38, ax + 8, 46], fill=(120, 120, 120))
                d.line([(ax + 8, 48), (ax + 8, 63)], fill=shade(im.getpixel((ax + 8, 60)), 0.85), width=3)
        d.rectangle([0, 0, W, 3], fill=shade(frame, 0.85))
    elif kind == "shopfront":    # ground floor: rolling shutters half up, lit shop interiors
        im = vgrad(W, H, (60, 56, 52), (36, 32, 30)); d = ImageDraw.Draw(im)
        for i in range(4):
            x0 = i * 64 + 3; x1 = x0 + 58
            up = rng.randint(14, 40)
            d.rectangle([x0, up, x1, H - 2], fill=(250, 226, 160))
            for k in range(3):   # shelves of goods
                yy = up + 6 + k * 8
                if yy < H - 6:
                    for gx in range(x0 + 3, x1 - 4, 7):
                        d.rectangle([gx, yy, gx + 5, yy + 5], fill=rng.choice([(220, 60, 50), (40, 140, 80), (40, 90, 190), (240, 190, 40), (250, 250, 250)]))
            for yy in range(0, up, 3): d.line([(x0, yy), (x1, yy)], fill=(170, 172, 176) if yy % 6 else (130, 132, 136))
            d.rectangle([x0 - 3, 0, x0, H], fill=(210, 200, 180))
    elif kind == "govt":         # Constitution Avenue white stone: tall slender arched recesses
        im = vgrad(W, H, (246, 244, 236), (228, 224, 212)); d = ImageDraw.Draw(im)
        for i in range(8):
            x0 = i * 32 + 9; x1 = x0 + 14
            d.rectangle([x0, 14, x1, 60], fill=(70, 86, 100))
            d.ellipse([x0, 7, x1, 21], fill=(70, 86, 100))
            d.rectangle([x0 + 2, 30, x1 - 2, 58], fill=(96, 120, 138))
            d.line([(x0 - 3, 0), (x0 - 3, H)], fill=(214, 208, 194), width=2)
        d.rectangle([0, 0, W, 4], fill=(214, 208, 194))
    elif kind == "court":        # Supreme Court: deep vertical fins over dark glass
        im = vgrad(W, H, (60, 76, 92), (40, 52, 64)); d = ImageDraw.Draw(im)
        for x in range(0, W, 16):
            d.rectangle([x, 0, x + 7, H], fill=(244, 240, 230))
            d.line([(x + 7, 0), (x + 7, H)], fill=(196, 190, 176), width=2)
        d.rectangle([0, 0, W, 6], fill=(244, 240, 230))
    elif kind == "arcade":       # Jinnah Super style colonnade: dark corridor behind white piers
        im = vgrad(W, H, (70, 60, 52), (110, 96, 80)); d = ImageDraw.Draw(im)
        for i in range(4):
            x0 = i * 64 + 10
            d.rectangle([x0, 14, x0 + 44, H], fill=(246, 216, 150))
            d.rectangle([x0 + 4, 20, x0 + 40, 34], fill=(30, 110, 60))
            d.text((x0 + 22, 27), ["CHAI", "MOBILE", "BOOKS", "TAILOR"][i], font=EN(9), fill=(255, 255, 255), anchor="mm")
        for x in range(0, W + 1, 64): d.rectangle([x - 6, 0, x + 6, H], fill=(240, 236, 226))
        d.rectangle([0, 0, W, 8], fill=(240, 236, 226))
    return im


# ----------------------------------------------------------------------------- signs
SHOP_SIGNS = [
    ("CHAI KHANA", "چائے خانہ", "#d6202b", "#ffffff", "#ffd43b"),
    ("JINNAH SUPER", "جناح سپر مارکیٹ", "#0f7a3d", "#ffffff", "#ffd43b"),
    ("SAJJI & KARAHI", "سجی کڑاہی", "#f5a400", "#2b1d12", "#7a1010"),
    ("ISLAMABAD BAKERS", "اسلام آباد بیکرز", "#1f4fa3", "#ffffff", "#ffd43b"),
    ("MOBILE ZONE", "موبائل زون", "#1a1a1a", "#3cff8f", "#ffffff"),
    ("KHAN TRAVELS", "خان ٹریولز", "#7b3fe4", "#ffffff", "#ffd43b"),
    ("NAAN & TANDOOR", "نان تندور", "#b5381e", "#fff3d6", "#ffd43b"),
    ("KITAB GHAR", "کتاب گھر", "#0f6a6a", "#ffffff", "#ffd43b"),
]
ROAD_SIGNS = [   # green CDA guide signs: (english, urdu)
    ("JINNAH AVENUE", "جناح ایونیو"),
    ("7th AVENUE", "ساتواں ایونیو"),
    ("D-CHOWK  →", "ڈی چوک"),
    ("FAISAL AVENUE", "فیصل ایونیو"),
    ("SRINAGAR HWY", "سری نگر ہائی وے"),
    ("BLUE AREA", "بلیو ایریا"),
    ("F-6  ←   →  G-6", "ایف سکس   جی سکس"),
    ("G-9  KARACHI CO.", "جی نائن"),
]


def shop_sign(en, ur, bg, fg, accent, seed):
    W, H = 256, 64
    bgc = hexc(bg)
    im = vgrad(W, H, shade(bgc, 1.12), shade(bgc, 0.86)); d = ImageDraw.Draw(im)
    d.rectangle([1, 1, W - 2, H - 2], outline=hexc(accent), width=3)
    ur_text(d, (W * 0.75, 26), ur, 25, hexc(fg), maxw=114)
    sz = fit_en(d, en, 120, 18, cond=True)
    en_text(d, (W * 0.27, 30), en, sz, hexc(fg), cond=True)
    d.line([(W * 0.5, 10), (W * 0.5, H - 10)], fill=hexc(accent), width=2)
    en_text(d, (W * 0.27, 50), "0300-" + str(1000000 + seed * 732117 % 8999999)[:7], 9, hexc(accent))
    return im


def road_sign(en, ur):
    W, H = 256, 64
    im = vgrad(W, H, (22, 132, 72), (12, 104, 56)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([3, 3, W - 4, H - 4], radius=6, outline=(255, 255, 255), width=3)
    left, right = en.startswith("< "), en.endswith(" >")
    en = en.strip("<> ")
    sz = fit_en(d, en, 180 if (left or right) else 226, 24)
    en_text(d, (W / 2, 21), en, sz, (255, 255, 255))
    ur_text(d, (W / 2, 44), ur, 18, (255, 255, 255), maxw=200)
    def arrow(cx, cy, dirn):
        d.rectangle([cx - 10, cy - 3, cx + 10, cy + 3], fill=(255, 255, 255))
        tip = cx + dirn * 18
        d.polygon([(cx + dirn * 6, cy - 10), (tip, cy), (cx + dirn * 6, cy + 10)], fill=(255, 255, 255))
    if right: arrow(W - 32, 32, 1)
    if left: arrow(32, 32, -1)
    return im


# ----------------------------------------------------------------------------- truck art
TA = [(230, 32, 50), (255, 196, 0), (24, 160, 80), (30, 110, 220), (255, 110, 20), (240, 60, 160), (255, 255, 255), (120, 40, 200)]


def flower(d, cx, cy, r, petals, c1, c2, rng):
    for k in range(petals):
        a = k * 2 * math.pi / petals
        px, py = cx + math.cos(a) * r * 0.62, cy + math.sin(a) * r * 0.62
        d.ellipse([px - r * 0.42, py - r * 0.42, px + r * 0.42, py + r * 0.42], fill=c1, outline=(20, 20, 20))
    d.ellipse([cx - r * 0.34, cy - r * 0.34, cx + r * 0.34, cy + r * 0.34], fill=c2, outline=(20, 20, 20))
    d.ellipse([cx - r * 0.12, cy - r * 0.12, cx + r * 0.12, cy + r * 0.12], fill=(255, 255, 255))


def ta_border(d, x0, y0, x1, y1, rng, t=8):
    """chamak-patti style border: alternating reflective triangles."""
    d.rectangle([x0, y0, x1, y1], outline=(20, 20, 20), width=t)
    k = 0
    for x in range(x0, x1, t * 2):
        for (yy, flip) in ((y0, 1), (y1 - t, -1)):
            c = TA[k % len(TA)]; k += 1
            d.polygon([(x, yy + (t if flip > 0 else 0)), (x + t, yy + (0 if flip > 0 else t)), (x + 2 * t, yy + (t if flip > 0 else 0))], fill=c)
    for y in range(y0, y1, t * 2):
        for xx in (x0, x1 - t):
            c = TA[k % len(TA)]; k += 1
            d.polygon([(xx, y), (xx + t, y + t), (xx, y + 2 * t)], fill=c)


def truck_panel(seed, W=256, H=128):
    rng = random.Random(seed)
    base = rng.choice([(250, 196, 30), (24, 140, 210), (220, 40, 60), (30, 150, 90)])
    im = vgrad(W, H, shade(base, 1.1), shade(base, 0.85)); d = ImageDraw.Draw(im)
    ta_border(d, 0, 0, W - 1, H - 1, rng)
    # central medallion with peacock-eye rings
    cx, cy = W / 2, H / 2
    for r, c in ((44, (20, 20, 20)), (40, rng.choice(TA)), (30, rng.choice(TA)), (20, (255, 255, 255)), (14, rng.choice(TA))):
        d.ellipse([cx - r * 1.4, cy - r, cx + r * 1.4, cy + r], fill=c)
    flower(d, cx, cy, 16, 8, rng.choice(TA), (255, 210, 0), rng)
    for sx in (-1, 1):
        for k in range(2):
            fx = cx + sx * (72 + k * 34); fy = cy + (k * 2 - 1) * 18
            flower(d, fx, fy, 15 - k * 2, rng.choice((5, 6, 8)), rng.choice(TA), rng.choice(TA), rng)
        # leaf swirls
        for k in range(4):
            lx = cx + sx * (50 + k * 18); ly = 18 + (k % 2) * (H - 36)
            d.ellipse([lx - 9, ly - 4, lx + 9, ly + 4], fill=(30, 150, 60), outline=(10, 60, 20))
    return im


def chamak_strip(W=256, H=32):
    im = Image.new("RGB", (W, H), (20, 20, 20)); d = ImageDraw.Draw(im)
    k = 0
    for x in range(0, W, 16):
        c = TA[k % len(TA)]; k += 1
        d.polygon([(x, 0), (x + 16, 0), (x + 8, 18)], fill=c)
        d.ellipse([x + 4, 20, x + 12, 28], fill=TA[(k + 3) % len(TA)])   # hanging chain bells
        d.line([(x + 8, 18), (x + 8, 21)], fill=(230, 200, 60), width=2)
    return im


def truck_front(W=128, H=128):
    """Bedford cab crown ('taj') and windscreen header with 'Allah hu' style calligraphy panel."""
    rng = random.Random(77)
    im = vgrad(W, H, (40, 130, 210), (20, 80, 160)); d = ImageDraw.Draw(im)
    ta_border(d, 0, 0, W - 1, H - 1, rng, t=6)
    d.ellipse([22, 14, 106, 66], fill=(255, 210, 0), outline=(20, 20, 20), width=2)
    ur_text(d, (64, 38), "ماشاءاللہ", 17, (190, 20, 40))
    for sx in (-1, 1):
        flower(d, 64 + sx * 38, 92, 13, 6, (230, 32, 50), (255, 196, 0), rng)   # 'eyes' of the truck
    flower(d, 64, 96, 10, 8, (24, 160, 80), (255, 255, 255), rng)
    return im


def qingqi_side(W=128, H=64):
    rng = random.Random(9)
    im = vgrad(W, H, (40, 168, 84), (24, 120, 60)); d = ImageDraw.Draw(im)
    ta_border(d, 0, 0, W - 1, H - 1, rng, t=5)
    flower(d, 34, 32, 12, 6, (255, 196, 0), (230, 32, 50), rng)
    flower(d, 94, 32, 12, 6, (255, 110, 20), (30, 110, 220), rng)
    ur_text(d, (64, 30), "قنگچی", 13, (255, 230, 0))
    return im


def cng_side(W=128, H=64):
    rng = random.Random(10)
    im = vgrad(W, H, (40, 110, 210), (24, 70, 160)); d = ImageDraw.Draw(im)
    d.rectangle([0, 44, W, 52], fill=(255, 255, 255))
    d.rectangle([0, 52, W, 64], fill=(20, 20, 20))
    for x in range(4, W, 12): d.polygon([(x, 44), (x + 6, 52), (x + 12, 44)], fill=TA[(x // 12) % len(TA)])
    en_text(d, (64, 22), "CNG", 22, (255, 220, 40), stroke=2, stroke_fill=(20, 20, 20))
    return im


# ----------------------------------------------------------------------------- walls
def mural(kind, W=256, H=128):
    rng = random.Random(sum(map(ord, kind)))   # stable seed (str hash() is randomised per run)
    if kind == "chalking":       # whitewashed boundary wall with red/green/black Urdu wall-chalking
        im = vgrad(W, H, (244, 240, 230), (226, 220, 206)); d = ImageDraw.Draw(im)
        ur_text(d, (W * 0.5, 40), "اسلام آباد زندہ باد", 34, (16, 120, 60), stroke=1, stroke_fill=(255, 255, 255))
        ur_text(d, (W * 0.3, 92), "سڑک بند ہے", 24, (200, 20, 30))
        en_text(d, (W * 0.76, 94), "NO PARKING", 16, (20, 20, 20), cond=True)
        for _ in range(30):   # grime / rain streaks
            x = rng.randrange(W); d.line([(x, H - rng.randint(10, 40)), (x, H)], fill=(196, 188, 170), width=2)
    elif kind == "cda":          # CDA painted kerb-wall: blue-white bands + Margalla mural
        im = vgrad(W, H, (130, 196, 236), (200, 230, 246)); d = ImageDraw.Draw(im)
        pts = [(0, 80)] + [(x, 80 - 34 * abs(math.sin(x * 0.03 + 1.2)) - 10 * math.sin(x * 0.11)) for x in range(0, W + 1, 8)] + [(W, 80)]
        d.polygon(pts + [(W, 100), (0, 100)], fill=(70, 120, 80))
        pts2 = [(x, 92 - 20 * abs(math.sin(x * 0.05))) for x in range(0, W + 1, 8)]
        d.polygon(pts2 + [(W, 104), (0, 104)], fill=(50, 96, 60))
        # tiny Faisal Mosque silhouette
        d.polygon([(150, 84), (176, 62), (202, 84)], fill=(250, 250, 246))
        for mx in (142, 210): d.rectangle([mx, 52, mx + 3, 86], fill=(250, 250, 246))
        d.rectangle([0, 100, W, 114], fill=(255, 255, 255)); d.rectangle([0, 114, W, H], fill=(30, 80, 170))
        en_text(d, (60, 20), "CLEAN & GREEN", 15, (20, 70, 150), cond=True)
        ur_text(d, (196, 20), "صاف سرسبز", 16, (20, 70, 150))
    elif kind == "truckart":     # truck-art mural panel
        im = truck_panel(31, W, H)
    else:                        # posters & political banners pasted on a brick wall
        im = Image.new("RGB", (W, H), (178, 92, 64)); d = ImageDraw.Draw(im)
        for row, y in enumerate(range(0, H, 8)):
            off = 0 if row % 2 else 9
            d.line([(0, y), (W, y)], fill=(150, 76, 54))
            for x in range(-off, W, 18): d.line([(x, y), (x, y + 8)], fill=(150, 76, 54))
        for i in range(5):
            x = 8 + i * 50 + rng.randint(-4, 4); y = 18 + rng.randint(-6, 14); w = 40; h = 54
            c = rng.choice([(250, 240, 210), (255, 220, 60), (40, 150, 90), (230, 60, 60), (250, 250, 250)])
            d.rectangle([x, y, x + w, y + h], fill=c, outline=(40, 40, 40))
            d.ellipse([x + 10, y + 6, x + 30, y + 26], fill=(120, 80, 60))
            d.rectangle([x + 4, y + 32, x + w - 4, y + 38], fill=(20, 20, 20))
            d.rectangle([x + 4, y + 42, x + w - 10, y + 46], fill=(200, 30, 30))
    return im


def metro_side(W=256, H=64):
    """Red Metro bus livery: black window band, white pinstripe, bilingual name."""
    im = vgrad(W, H, (226, 40, 46), (186, 24, 32)); d = ImageDraw.Draw(im)
    d.rectangle([0, 4, W, 30], fill=(26, 28, 34))
    for x in range(0, W, 42):
        d.polygon([(x + 6, 30), (x + 22, 4), (x + 30, 4), (x + 14, 30)], fill=(64, 72, 84))
        d.line([(x, 4), (x, 30)], fill=(10, 10, 12), width=2)
    d.rectangle([0, 34, W, 36], fill=(255, 255, 255))
    en_text(d, (66, 49), "METRO BUS", 15, (255, 255, 255))
    ur_text(d, (190, 47), "میٹرو بس", 15, (255, 255, 255))
    return im


def dhaba_sign(W=128, H=64):
    im = vgrad(W, H, (250, 210, 40), (230, 170, 20)); d = ImageDraw.Draw(im)
    d.rectangle([1, 1, W - 2, H - 2], outline=(190, 20, 30), width=3)
    ur_text(d, (64, 22), "چائے پراٹھا", 20, (190, 20, 30))
    en_text(d, (64, 48), "DHABA", 15, (30, 30, 30))
    return im


def billboard_ad(idx):
    W, H = 512, 192
    if idx == 0:
        im = vgrad(W, H, (31, 178, 166), (14, 120, 112)); d = ImageDraw.Draw(im)
        en_text(d, (W * 0.38, 70), "ISLAMABAD", 58, (255, 255, 255), stroke=3, stroke_fill=(10, 70, 64))
        en_text(d, (W * 0.38, 130), "RUNNER", 52, (255, 214, 50), stroke=3, stroke_fill=(10, 70, 64))
        ur_text(d, (W * 0.865, 92), "دوڑو", 42, (255, 255, 255))
    elif idx == 1:
        im = vgrad(W, H, (255, 206, 30), (240, 160, 10)); d = ImageDraw.Draw(im)
        ur_text(d, (W * 0.7, 80), "چائے  پراٹھا", 56, (120, 20, 20))
        en_text(d, (W * 0.7, 150), "CHAI • PARATHA", 30, (43, 29, 18))
        d.ellipse([40, 40, 160, 160], fill=(255, 255, 255), outline=(120, 20, 20), width=6)
        d.ellipse([66, 64, 134, 132], fill=(170, 100, 40))
        d.arc([136, 70, 180, 120], -90, 90, fill=(255, 255, 255), width=10)
    else:
        im = vgrad(W, H, (110, 180, 240), (44, 62, 143)); d = ImageDraw.Draw(im)
        pts = [(0, 150)] + [(x, 150 - 50 * abs(math.sin(x * 0.012 + 0.6)) - 14 * math.sin(x * 0.05)) for x in range(0, W + 1, 8)] + [(W, 150)]
        d.polygon(pts + [(W, H), (0, H)], fill=(40, 100, 70))
        en_text(d, (W * 0.5, 52), "MARGALLA TOURS", 46, (255, 255, 255), stroke=3, stroke_fill=(30, 40, 100))
        ur_text(d, (W * 0.5, 120), "مارگلہ ٹورز   ۔   دامن کوہ", 30, (255, 236, 120))
    d.rectangle([0, 0, W - 1, H - 1], outline=(255, 255, 255), width=4)
    return im



def police_sign(W=256, H=64):
    """Blue Islamabad Police barrier panel with reflective white/red chevrons."""
    im = vgrad(W, H, (30, 70, 170), (18, 48, 130)); d = ImageDraw.Draw(im)
    for x in range(-40, W, 40):
        d.polygon([(x, H), (x + 20, H), (x + 44, H - 16), (x + 24, H - 16)], fill=(250, 250, 250))
    d.rectangle([0, H - 16, W, H], outline=(230, 30, 40), width=0)
    en_text(d, (W * 0.28, 22), "ISLAMABAD POLICE", 15, (255, 255, 255), cond=True)
    ur_text(d, (W * 0.76, 20), "اسلام آباد پولیس", 17, (255, 230, 80), maxw=110)
    return im


def closed_sign(W=256, H=64):
    """Red/white ROAD CLOSED board with Urdu."""
    im = Image.new("RGB", (W, H), (214, 28, 36)); d = ImageDraw.Draw(im)
    d.rectangle([4, 4, W - 5, H - 5], outline=(255, 255, 255), width=4)
    en_text(d, (W * 0.3, 32), "ROAD CLOSED", 22, (255, 255, 255), cond=True)
    ur_text(d, (W * 0.76, 28), "سڑک بند ہے", 24, (255, 255, 255))
    return im


def banner(i, W=256, H=64):
    """Protest-container banners: flag-green cloth with white Urdu slogans (generic, no party)."""
    if i == 0:
        im = Image.new("RGB", (W, H), (12, 110, 52)); d = ImageDraw.Draw(im)
        d.rectangle([0, 0, 52, H], fill=(250, 250, 250))
        d.ellipse([70, 12, 110, 52], fill=(250, 250, 250)); d.ellipse([80, 10, 116, 46], fill=(12, 110, 52))
        d.polygon([(122, 20), (126, 30), (136, 30), (128, 36), (131, 46), (122, 40), (113, 46), (116, 36), (108, 30), (118, 30)], fill=(250, 250, 250))
        ur_text(d, (196, 30), "پاکستان زندہ باد", 20, (255, 255, 255), maxw=110)
    else:
        im = Image.new("RGB", (W, H), (250, 244, 228)); d = ImageDraw.Draw(im)
        d.rectangle([0, 0, W, 10], fill=(12, 110, 52)); d.rectangle([0, H - 10, W, H], fill=(12, 110, 52))
        ur_text(d, (W * 0.5, 32), "ہمارا حق، ہماری آواز", 22, (190, 20, 30), maxw=230)
    return im


def thela_side(W=128, H=64):
    """Painted side of a fruit thela (hand cart): truck-art border, mango/orange crates."""
    rng = random.Random(21)
    im = vgrad(W, H, (40, 150, 80), (24, 110, 56)); d = ImageDraw.Draw(im)
    ta_border(d, 0, 0, W - 1, H - 1, rng, t=5)
    flower(d, 30, 32, 11, 6, (255, 196, 0), (230, 32, 50), rng)
    flower(d, 98, 32, 11, 6, (240, 60, 160), (255, 255, 255), rng)
    ur_text(d, (64, 30), "تازہ پھل", 13, (255, 236, 80))
    return im


def news_stall(W=128, H=64):
    """Newspaper hawker's rack: Urdu and English broadsheets pegged up."""
    rng = random.Random(8)
    im = Image.new("RGB", (W, H), (120, 84, 50)); d = ImageDraw.Draw(im)
    for k in range(5):
        x = 4 + k * 25
        d.rectangle([x, 6, x + 21, 58], fill=(244, 240, 228))
        d.rectangle([x + 2, 9, x + 19, 16], fill=rng.choice([(200, 30, 30), (20, 20, 20), (12, 110, 52)]))
        for yy in range(20, 56, 5):
            d.line([(x + 3, yy), (x + 18, yy)], fill=(150, 150, 150), width=1)
    ur_text(d, (32, 13), "اخبار", 9, (255, 255, 255))
    return im

# ----------------------------------------------------------------------------- build
def build():
    A = Atlas()
    A.add("white", Image.new("RGB", (24, 24), (255, 255, 255)))
    for k, kind in enumerate(["glass_blue", "glass_teal", "centaurus", "office", "market", "pastel", "brick", "shopfront", "arcade", "govt", "court"]):
        A.add("fac_" + kind, fac_strip(kind, k + 1))
    for i, s in enumerate(SHOP_SIGNS):
        A.add(f"shop_{i}", shop_sign(*s, seed=i))
    for i, (en, ur) in enumerate(ROAD_SIGNS):
        if i in (0, 2, 4, 5):     # only the signs the props use (frees room for the street-prop decals)
            A.add(f"road_{i}", road_sign(en, ur))
    A.add("police_sign", police_sign()); A.add("closed_sign", closed_sign())
    A.add("banner_0", banner(0)); A.add("banner_1", banner(1))
    A.add("thela", thela_side()); A.add("news", news_stall())
    A.add("truck_a", truck_panel(1)); A.add("truck_b", truck_panel(5))
    A.add("chamak", chamak_strip())
    A.add("truck_front", truck_front())
    A.add("qingqi", qingqi_side()); A.add("cng", cng_side()); A.add("dhaba_sign", dhaba_sign())
    for k in ("chalking", "cda", "posters"):
        A.add("mural_" + k, mural(k))
    A.add("metro_side", metro_side())
    A.pack()
    A.img.save(os.path.join(OUT, "atlas.png"))
    with open(os.path.join(OUT, "atlas.json"), "w") as f:
        json.dump({"size": S, "regions": A.regions}, f, indent=1)
    for i in range(3):
        billboard_ad(i).save(os.path.join(OUT, f"billboard_ad_{i}.png"))
    print("atlas used rows to y =", A.y + A.row_h, "of", S, "-", len(A.regions), "regions")



# ----------------------------------------------------------------------------- road surface
def tile_noise(size_x, size_y, cells, seed, amp=1.0):
    """Tileable (both axes) smooth value noise as a float32 numpy array in 0..1."""
    import numpy as np
    rng = np.random.default_rng(seed)
    acc = np.zeros((size_y, size_x), np.float32); tot = 0
    for c, w in cells:
        g = rng.random((c, max(1, int(c * size_x / size_y)))).astype(np.float32)
        gy, gx = g.shape
        im = Image.fromarray((g * 255).astype("uint8"))
        big = Image.new("L", (gx * 3, gy * 3))
        for a in range(3):
            for b in range(3): big.paste(im, (a * gx, b * gy))
        big = big.resize((size_x * 3, size_y * 3), Image.BICUBIC).crop((size_x, size_y, size_x * 2, size_y * 2))
        acc += np.asarray(big, np.float32) / 255 * w; tot += w
    return acc / tot


def road_texture():
    """1024x1024 hand-painted road: u 0..0.5 = the 7.2 m carriageway (12 m along v, tiles vertically),
    u 0.5..0.75 = CDA green-belt grass with mowing stripes, u 0.75..1 = footpath pavers, and a white
    patch (u .75-1, v top 3%) for plain vertex-coloured parts."""
    import numpy as np
    W, H = 512, 1024                      # carriageway: 71 px/m across, 85 px/m along
    n = tile_noise(W, H, [(16, 0.5), (48, 0.3), (160, 0.2)], 1)
    base = 104 + n * 28
    rgb = np.stack([base * 1.15, base * 1.07, base * 0.95], -1)   # warm-neutral asphalt, a touch more saturated   # warm, sun-baked asphalt
    xs = (np.arange(W) + 0.5) / W * 7.2 - 3.6               # metres across
    # tyre-polished lighter bands and oil drip down the middle of each lane
    for lc in (-2.2, 0.0, 2.2):
        for off in (-0.75, 0.75):
            band = np.exp(-((xs - lc - off) / 0.28) ** 2)[None, :, None]
            rgb = rgb * (1 + 0.10 * band)
        drip = np.exp(-((xs - lc) / 0.22) ** 2)[None, :, None]
        oil = tile_noise(W, H, [(24, 0.6), (90, 0.4)], 7 + int(lc * 3))[..., None]
        rgb = rgb * (1 - 0.32 * drip * np.clip(oil * 1.6 - 0.35, 0, 1))
    # kerb AO: darker towards both kerbs
    ao = np.clip(np.abs(xs) - 2.9, 0, None) / 0.7
    rgb = rgb * (1 - 0.38 * np.clip(ao, 0, 1) ** 1.5)[None, :, None]
    # wind-blown dust drifts along both kerbs: warm ochre, patchy
    dust = np.clip(np.abs(xs) - 2.6, 0, None) / 1.0
    dn = tile_noise(W, H, [(10, 0.6), (40, 0.4)], 23)
    dmask = (np.clip(dust, 0, 1) ** 1.2)[None, :] * np.clip(dn * 1.8 - 0.4, 0, 1)
    rgb = rgb * (1 - dmask[..., None] * 0.25) + np.array([170, 150, 124])[None, None, :] * dmask[..., None] * 0.25
    # large-scale warm/cool colour variation so the road is not one flat grey
    cv = tile_noise(W, H, [(4, 0.7), (12, 0.3)], 31)[..., None]
    rgb = rgb * (0.93 + 0.14 * cv)
    img = Image.fromarray(np.clip(rgb, 0, 255).astype("uint8"), "RGB")
    d = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(4)
    px_m = W / 7.2; py_m = H / 12.0
    X = lambda m: (m + 3.6) * px_m
    Y = lambda m: H - m * py_m
    # repaired patches (lighter and darker rectangles) and cracks
    for _ in range(5):
        cx, cy = rng.uniform(-3, 3), rng.uniform(1.5, 10.5); w, h = rng.uniform(0.6, 1.6), rng.uniform(0.6, 2.2)
        c = rng.choice([(122, 116, 108, 140), (72, 70, 70, 150)])
        d.rectangle([X(cx - w / 2), Y(cy + h / 2), X(cx + w / 2), Y(cy - h / 2)], fill=c)
        d.rectangle([X(cx - w / 2), Y(cy + h / 2), X(cx + w / 2), Y(cy - h / 2)], outline=(40, 40, 44, 120), width=2)
    for _ in range(7):
        x, y = rng.uniform(-3.2, 3.2), rng.uniform(1, 11)
        pts = [(X(x), Y(y))]
        for _ in range(rng.randint(6, 14)):
            x += rng.uniform(-0.25, 0.25); y += rng.uniform(-0.25, 0.25); pts.append((X(x), Y(y)))
        d.line(pts, fill=(34, 34, 38, 200), width=2)
    for _ in range(3):   # oil stains
        cx, cy, r = rng.uniform(-3, 3), rng.uniform(1, 11), rng.uniform(0.25, 0.6)
        for k in range(4):
            rr = r * (1 - k * 0.2)
            d.ellipse([X(cx - rr * 1.3), Y(cy + rr), X(cx + rr * 1.3), Y(cy - rr)], fill=(40, 40, 44, 28))
    # manhole cover
    cx, cy = -1.9, 6.5
    d.ellipse([X(cx - .35), Y(cy + .35), X(cx + .35), Y(cy - .35)], fill=(58, 58, 60, 255), outline=(30, 30, 30, 255), width=3)
    for k in range(-2, 3):
        d.line([(X(cx - .25), Y(cy + k * .1)), (X(cx + .25), Y(cy + k * .1))], fill=(84, 84, 86, 255), width=2)
    # lane paint: dashed white lines at +-1.1 with scuffed edges, solid yellow edge lines
    def paint_rect(x0, y0, x1, y1, col):
        d.rectangle([X(x0), Y(y1), X(x1), Y(y0)], fill=col)
        for _ in range(int((y1 - y0) * 3)):    # wear: a few chips knocked out of the paint
            yy = rng.uniform(y0, y1); xx = rng.uniform(x0, x1); r = rng.uniform(0.015, 0.03)
            d.ellipse([X(xx - r), Y(yy + r * 1.4), X(xx + r), Y(yy - r * 1.4)], fill=(128, 130, 136, 230))
    for x in (-1.1, 1.1):
        for i in range(4):
            y0 = 0.7 + i * 3.0
            paint_rect(x - 0.07, y0, x + 0.07, y0 + 1.6, (236, 234, 222, 235))
    for sx in (-1, 1):
        paint_rect(sx * 3.45 - 0.06, 0.0, sx * 3.45 + 0.06, 12.0, (240, 192, 40, 240))
        paint_rect(sx * 3.25 - 0.03, 0.0, sx * 3.25 + 0.03, 12.0, (236, 234, 222, 170))   # thin white inner edge line
    # extra surface story: worn paint ghosts, a square drain, a concrete patch, a red-ochre bus-stop box
    for _ in range(3):
        x, y = rng.choice((-2.2, 0.0, 2.2)) + rng.uniform(-0.5, 0.5), rng.uniform(1, 11)
        d.rectangle([X(x - 0.5), Y(y + 0.5), X(x + 0.5), Y(y - 0.5)], fill=(150, 146, 136, 60))
    cx, cy = 2.6, 9.2
    d.rectangle([X(cx - 0.3), Y(cy + 0.3), X(cx + 0.3), Y(cy - 0.3)], fill=(60, 60, 62, 255), outline=(36, 36, 38, 255), width=3)
    for k in range(-2, 3):
        d.line([(X(cx - 0.25), Y(cy + k * 0.1)), (X(cx + 0.25), Y(cy + k * 0.1))], fill=(36, 36, 38, 255), width=3)
    d.rectangle([X(-0.9), Y(3.6), X(0.5), Y(2.4)], fill=(176, 170, 158, 140), outline=(120, 116, 108, 160), width=2)
    d.rectangle([X(-3.35), Y(11.6), X(-2.7), Y(7.0)], fill=(168, 70, 52, 80))
    # tyre skid marks
    for _ in range(2):
        x = rng.uniform(-2.5, 2.5); y = rng.uniform(1, 8)
        for k in (0, 0.18):
            d.line([(X(x + k), Y(y)), (X(x + k + rng.uniform(-.2, .2)), Y(y + rng.uniform(1.5, 3)))], fill=(25, 25, 28, 90), width=5)
    out = Image.new("RGB", (1024, 1024), (255, 255, 255))
    out.paste(img, (0, 0))
    # green belt (u .5-.75): mowing stripes + clover speckle
    g = tile_noise(256, 1024, [(12, 0.5), (60, 0.5)], 11)
    gr = np.stack([92 + g * 26, 140 + g * 34, 66 + g * 18], -1)
    stripes = ((np.arange(1024) // 85) % 2)[:, None, None] * 0.07
    gr = gr * (1 + stripes)
    gim = Image.fromarray(np.clip(gr, 0, 255).astype("uint8"), "RGB")
    gd = ImageDraw.Draw(gim)
    for _ in range(500):
        x, y = rng.randrange(256), rng.randrange(1024)
        gd.ellipse([x, y, x + 3, y + 2], fill=rng.choice([(140, 200, 100), (80, 140, 60), (250, 230, 90)]))
    out.paste(gim, (512, 0))
    # footpath (u .75-1): square concrete pavers, every few a cracked/darker one
    fp = Image.new("RGB", (256, 1024), (206, 192, 168)); fd = ImageDraw.Draw(fp)
    s = 64
    for yy in range(0, 1024, s):
        for xx in range(0, 256, s):
            c = rng.choice([(210, 196, 170), (198, 184, 158), (214, 202, 178), (186, 170, 146)])
            fd.rectangle([xx + 2, yy + 2, xx + s - 2, yy + s - 2], fill=c)
    out.paste(fp, (768, 0))
    ImageDraw.Draw(out).rectangle([780, 0, 1023, 26], fill=(255, 255, 255))
    out.save(os.path.join(OUT, "road.png"))


if __name__ == "__main__":
    build()
    road_texture()
