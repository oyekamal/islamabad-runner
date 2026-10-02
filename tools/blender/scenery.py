"""Background scenery: Islamabad landmarks, Blue Area / Jinnah Super buildings, trees, Margalla Hills,
billboards, CDA road signs.

Detail (windows, Urdu/English signage, truck art, murals) comes from the painted decal atlas
(tools/blender/atlas.py) mapped onto flat quads, so every prop stays ONE mesh / ONE material
(one draw call) and far fewer triangles than modelled windows.

Origins at ground level, centred in X, near edge at y=0 (extends +Y). Building fronts face -Y
(= +Z in three.js before Track rotates them towards the road).
Run: blender --background --python tools/blender/scenery.py -> public/models/scenery.glb
(needs tools/blender/tex/atlas.png: python3 tools/blender/atlas.py)
"""
import math, sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Vector, Euler
from lib import *

PROPS = []
SCREENS = []
_cx = 0.0
random.seed(7)


def register(objs, name, tex="atlas", uv_scale=2.0, ao=True, vgrad=None, ao_strength=None):
    global _cx
    if tex == "atlas":
        plain_uv(objs)
    o = join(objs, name)
    set_origin(o, (0, 0, 0))
    o["tex"] = tex; o["uv_scale"] = uv_scale; o["ao"] = ao
    if vgrad: o["vgrad"] = vgrad
    # big street-frontage meshes: whole box faces have only 4 vertices, so per-vertex AO from the
    # building/awnings/stacked containers around them darkened ENTIRE faces to near-black (the d1400
    # "unlit black blocks"); cap it so AO only shades, never blacks out
    if ao_strength is None and name.startswith("fr_"): ao_strength = 0.4
    if ao_strength is not None: o["ao_strength"] = ao_strength
    _cx += 60.0
    o.location = (_cx, 0, 0)
    PROPS.append(o)
    return o


def mesh_from(name, verts, faces, material, smooth=False, both=False):
    """both=True adds a reversed copy (own vertices) so thin shells render from either side."""
    verts = [tuple(v) for v in verts]
    if both:
        nv = len(verts)
        faces = list(faces) + [tuple(nv + i for i in reversed(f)) for f in faces]
        verts = verts + verts
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.uv_layers.new(name="UVMap")
    o.data.materials.append(material)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o


# ============================================================================ landmarks
def _ribbed_tri(name, a, b, apex, n, m1, m2, inset=0.0):
    """Triangle a-b-apex split into n vertical strips alternating two materials: the ribbed faces of the
    Faisal Mosque hall. inset pulls the middle of the base edge towards the apex (folded face)."""
    a = Vector(a); b = Vector(b); apex = Vector(apex)
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        p = a.lerp(b, t)
        fold = inset * math.sin(t * math.pi)
        p = p.lerp(apex, fold)
        verts.append(tuple(p))
    verts.append(tuple(apex))
    ai = n + 1
    for i in range(n):
        faces.append((i, i + 1, ai))
    o = mesh_from(name, verts, faces, m1, both=True)   # visible from either side under FrontSide Lambert
    o.data.materials.append(m2)
    for p in o.data.polygons:
        p.material_index = (p.index % n) % 2
    return o


def _faisal(o, S, white, shade, glass, gold, base_m):
    """Faisal Mosque, from the photos: a WIDE, LOW tent hall of FLAT triangular faces meeting on a short
    central ridge (front face = one big triangle, split down the middle by the fold), a glass band at
    its foot, and four tapered, fluted pencil minarets standing out at the corners of the courtyard."""
    R = 11.0 * S            # half-width of the hall
    D = R + 2.2 * S         # minaret offset from the hall centre: close in, at the courtyard corners
    cy = D + 1.5 * S        # hall centre: front minarets stand just behind the origin line
    H = 12.5 * S            # apex height above the hall floor: wide and low
    ridge = 3.5 * S
    o.append(box("court", (2 * D + 6 * S, 2 * D + 3 * S, 0.5 * S), (0, cy, 0.25 * S), base_m))
    o.append(box("plinth", (2 * R + 3 * S, 2 * R + 3 * S, 1.0 * S), (0, cy, 1.0 * S), shade))
    o.append(box("court_wall", (2 * D + 6 * S, 0.8 * S, 3.0 * S), (0, cy - D - 1.5 * S, 1.5 * S), white))
    o.append(atlas_quad("court_arcade", 2 * D + 5 * S, 2.6 * S, (0, cy - D - 1.92 * S, 1.5 * S), "fac_govt", '-Y', (4, 1)))
    zb = 1.5 * S
    o.append(box("glass", (2 * R - 1.5 * S, 2 * R - 1.5 * S, 2.4 * S), (0, cy, zb + 1.2 * S), glass))
    zt = zb + 2.4 * S
    c = [(-R, cy - R, zt), (R, cy - R, zt), (R, cy + R, zt), (-R, cy + R, zt)]
    af = (0, cy - ridge, zt + H); ab = (0, cy + ridge, zt + H)
    # every face of the tent is folded inwards along its middle: the base edge's midpoint is pulled in
    # and up, so each side reads as TWO flat triangular facets (light / shaded) meeting in a V crease
    mf = (0, cy - R * 0.5, zt + 2.6 * S); mb = (0, cy + R * 0.5, zt + 2.6 * S)
    mr = (R * 0.5, cy, zt + 2.6 * S); ml = (-R * 0.5, cy, zt + 2.6 * S)
    lite = mat("fm_face_lite", "#ffffff"); dim = mat("fm_face_dim", "#e9edf2")
    facets = [([c[0], mf, af], lite), ([mf, c[1], af], dim),
              ([c[2], mb, ab], lite), ([mb, c[3], ab], dim),
              ([c[1], mr, af], lite), ([mr, c[2], ab], dim), ([mr, ab, af], white),
              ([c[3], ml, ab], lite), ([ml, c[0], af], dim), ([ml, af, ab], white)]
    for k, (vs, m) in enumerate(facets):
        o.append(mesh_from(f"hall_{k}", vs, [tuple(range(len(vs)))], m, both=True))
    o.append(beam("ridge", af, ab, 0.35 * S, shade))
    edge = mat("fm_edge", "#b9c1cb")
    for p0, apex in ((c[0], af), (c[1], af), (c[2], ab), (c[3], ab), (mf, af), (mb, ab), (mr, af), (ml, af)):
        o.append(beam("crease", p0, apex, 0.24 * S, edge))   # grey edge/crease lines make the folds read
    o.append(box("front_slot", (0.5 * S, 0.2 * S, H * 0.6), (0, cy - R + 0.4 * S, zt + H * 0.3), glass))
    o.append(cyl("finial", 0.15 * S, 2.6 * S, (0, cy, zt + H + 1.2 * S), gold, verts=6))
    o.append(torus("crescent", 0.6 * S, 0.12 * S, (0, cy, zt + H + 2.9 * S), gold, rot=(90, 0, 0), seg=12, ring=4))
    MH = 34.0 * S
    for sx in (-1, 1):
        for sy in (-1, 1):
            x = sx * D; y = cy + sy * D
            o.append(cyl("minaret", 1.05 * S, MH, (x, y, MH / 2), white, verts=8, r2=0.62 * S, smooth=False))
            for k in range(4):       # fluting: four slim ribs running up the shaft
                a = math.radians(22.5 + k * 90)
                o.append(beam("flute", (x + math.cos(a) * 1.0 * S, y + math.sin(a) * 1.0 * S, 0.2 * S),
                              (x + math.cos(a) * 0.6 * S, y + math.sin(a) * 0.6 * S, MH * 0.97), 0.16 * S, shade))
            o.append(cyl("gallery", 0.95 * S, 0.7 * S, (x, y, MH * 0.7), shade, verts=8))
            o.append(cone("tip", 0.62 * S, 0.0, 12.0 * S, (x, y, MH + 6.0 * S), white, verts=8, smooth=False))   # long sharp pencil point


def faisal_mosque():
    white = mat("fm_white", "#f8f6f0"); shade = mat("fm_shade", "#c9cdd6"); glass = mat("fm_glass", "#33506b")
    gold = mat("fm_gold", "#e8b923"); base_m = mat("fm_base", "#d8d0bf")
    o = []
    _faisal(o, 1.6, white, shade, glass, gold, base_m)
    register(o, "faisal_mosque", ao=False)


def landmark_faisal():
    """Trackside Faisal Mosque (one per lap in Faisal Avenue)."""
    white = mat("lf_white", "#fbfaf6"); shade = mat("lf_shade", "#e2e5ea"); glass = mat("lf_glass", "#33506b")
    gold = mat("lf_gold", "#e8b923"); base_m = mat("lf_base", "#d8d0bf")
    o = []
    _faisal(o, 0.85, white, shade, glass, gold, base_m)
    register(o, "landmark_faisal", ao=False)


def _leaf_petal(name, ang, r0, r1, H, half0, outer, inner, stripe, thick, cy=0.0, z0=0.0, segs=9, cols=6):
    """A Pakistan Monument petal: a tall, thin-edged curved SHELL that rises from near the centre and
    leans strongly OUTWARD to a pointed tip (r grows faster than z), broad in the middle. Dark granite
    outside; warm, light 'carved' inner face with panel stripes."""
    verts, faces = [], []
    for side in (0, 1):
        for i in range(segs + 1):
            t = i / segs
            r = r0 + (r1 - r0) * t ** 1.35 - side * thick * (1 - 0.8 * t)
            z = z0 + H * t ** 0.9
            half = half0 * (0.55 + 0.45 * math.sin(math.pi * min(1.0, t * 1.4))) * (1 - t ** 3) + 0.004
            for j in range(cols + 1):
                a = ang + (-half + 2 * half * j / cols)
                verts.append((math.cos(a) * r, cy + math.sin(a) * r, z))
    n = cols + 1
    off = (segs + 1) * n
    for i in range(segs):
        for j in range(cols):
            a = i * n + j
            faces.append((a, a + 1, a + n + 1, a + n))
            faces.append((off + a, off + a + n, off + a + n + 1, off + a + 1))
    for i in range(segs):
        faces.append((i * n, (i + 1) * n, off + (i + 1) * n, off + i * n))
        faces.append((i * n + cols, off + i * n + cols, off + (i + 1) * n + cols, (i + 1) * n + cols))
    p = mesh_from(name, verts, faces, outer, smooth=True)
    p.data.materials.append(inner); p.data.materials.append(stripe)
    half_faces = segs * cols
    for poly in p.data.polygons:
        k = poly.index
        if half_faces <= k < 2 * half_faces:
            q = k - half_faces
            poly.material_index = 2 if (q % cols) in (1, 4) and (q // cols) % 3 == 1 else 1
    return p


def _petal_shell(name, ang, R0, H, W, lean, bulge, outer, inner, stripe, thick, cx=0.0, cy=0.0, z0=0.0, nu=8, nv=10):
    """One Pakistan Monument petal: a curved SHELL shaped like a broad leaf -- wide, rounded shoulders,
    pointed tip -- rising from radius R0, leaning OUTWARD (lean, metres at the tip) and bowed outward
    across its width (bulge). Two skins: beige-gold granite outside, warm light 'carved' panel inside."""
    r = Vector((math.cos(ang), math.sin(ang), 0)); t = Vector((-math.sin(ang), math.cos(ang), 0)); up = Vector((0, 0, 1))
    c0 = Vector((cx, cy, z0))
    verts, faces = [], []
    for side in (0, 1):
        for j in range(nv + 1):
            v = j / nv
            wv = W * (math.sin(math.pi * (0.12 + 0.88 * v)) ** 0.55) * (1 - v ** 6) + 0.02   # broad, rounded, pointed
            for i in range(nu + 1):
                u = -1 + 2 * i / nu
                radial = R0 + lean * v ** 1.6 + bulge * (1 - u * u) * math.sin(math.pi * v) - side * thick
                p = c0 + r * radial + t * (wv * u) + up * (H * v)
                verts.append(tuple(p))
    n = nu + 1; off = (nv + 1) * n
    for j in range(nv):
        for i in range(nu):
            a_ = j * n + i
            faces.append((a_, a_ + 1, a_ + n + 1, a_ + n))                      # outer skin (faces out)
            faces.append((off + a_, off + a_ + n, off + a_ + n + 1, off + a_ + 1))  # inner skin (faces in)
    for j in range(nv):   # side rims
        faces.append((j * n, (j + 1) * n, off + (j + 1) * n, off + j * n))
        faces.append((j * n + nu, off + j * n + nu, off + (j + 1) * n + nu, (j + 1) * n + nu))
    m = mesh_from(name, verts, faces, outer, smooth=True)
    m.data.materials.append(inner); m.data.materials.append(stripe)
    half = nv * nu
    for poly in m.data.polygons:
        k = poly.index // 2 if poly.index < 2 * half else -1
        if poly.index < 2 * half and poly.index % 2 == 1:   # inner skin quads
            jj, ii = divmod(k, nu)
            poly.material_index = 2 if (ii in (2, 5) and jj % 3 == 1) else 1
    return m


def _monument(o, S, granite, inner, grey, steel):
    """Pakistan Monument: four big curved petal shells (the provinces) clustered round three smaller ones
    (the territories) and the steel star-and-crescent; a low wide bloom about 2x wider than tall.
    Petals at 0/90/180/270 deg so a rider approaching head-on sees the fan: left + right petals leaning
    out, the front one's outer shell in the middle, the back one's tip and lit inner face above it."""
    cy = 11.5 * S
    stripe = mat("pm_carving", "#c79a62")
    o.append(cyl("plinth", 11.5 * S, 0.8 * S, (0, cy, 0.4 * S), grey, verts=24))
    o.append(cyl("step", 10.0 * S, 0.4 * S, (0, cy, 1.0 * S), mat("pm_step", "#c9c2b4"), verts=24))
    z0 = 1.2 * S
    for k, a in enumerate((45, 135, 225, 315)):
        h = 10.0 if a in (45, 135) else 7.2    # the two rear petals rise behind (lit inner faces), the two front ones lower
        o.append(_petal_shell(f"petal_{k}", math.radians(a), 1.8 * S, h * 1.15 * S, 6.0 * S, 10.5 * S, 2.0 * S, granite, inner, stripe, 0.35 * S, cy=cy, z0=z0))
    for k, a in enumerate((90, 210, 330)):
        o.append(_petal_shell(f"spetal_{k}", math.radians(a), 1.0 * S, 6.0 * S, 2.4 * S, 2.6 * S, 0.8 * S, granite, inner, stripe, 0.25 * S, cy=cy, z0=z0, nu=6, nv=7))
    o.append(cyl("star_pole", 0.18 * S, 6.0 * S, (0, cy, z0 + 3.0 * S), steel, verts=6))
    o.append(torus("crescent", 1.0 * S, 0.18 * S, (0, cy, z0 + 7.2 * S), steel, rot=(90, 0, 0), seg=14, ring=4))
    o.append(cone("star", 0.6 * S, 0.0, 0.4 * S, (0.6 * S, cy, z0 + 7.3 * S), steel, rot=(90, 0, 0), verts=5))


def pakistan_monument():
    o = []
    _monument(o, 1.4, mat("pm_granite", "#c9a06e"), mat("pm_inner", "#f6dcb0"), mat("pm_grey", "#8a8f94"), mat("pm_steel", "#e3e6ea"))
    register(o, "pakistan_monument", ao=False)


def landmark_monument():
    o = []
    _monument(o, 1.4, mat("lm_granite", "#c9a06e"), mat("lm_inner", "#f6dcb0"), mat("lm_grey", "#8a8f94"), mat("lm_steel", "#e3e6ea"))
    register(o, "landmark_monument", ao=False)


def centaurus(name="centaurus", sp=22):
    """The Centaurus: three rounded-rectangle glass towers with fine floor banding, on a podium whose
    roof rolls in a long wave. Front (-Y) faces the road."""
    glass = mat("ct_glass", "#5f8fb0"); band = mat("ct_band", "#eef0ee"); mall = mat("ct_mall", "#dfe3e7")
    roof = mat("ct_roof", "#c8d2db"); dark = mat("ct_dark", "#36485a")
    pad = 10 if sp >= 20 else 6
    o = [box("mall", (2 * sp + 2 * pad, 26, 8), (0, 13, 4), mall),
         box("mall_glass", (2 * sp + 8, 0.2, 4.5), (0, -0.05, 3.2), dark)]
    o.append(atlas_quad("mall_shops", 2 * sp + 6, 3.2, (0, -0.17, 2.0), "fac_shopfront", '-Y', (4, 1)))
    o.append(atlas_quad("mall_sign", 12, 1.6, (0, -0.18, 6.6), "shop_3", '-Y'))
    o.append(atlas_quad("mall_upper", 2 * sp + 6, 2.4, (0, -0.17, 5.0), "fac_glass_blue", '-Y', (4, 1)))
    for sx, face in ((-1, '-X'), (1, '+X')):   # the end walls are what you see first, side-on
        o.append(atlas_quad("mall_end", 26, 3.0, (sx * (sp + pad + 0.02), 13, 2.0), "fac_shopfront", face, (2, 1)))
        o.append(atlas_quad("mall_end_up", 26, 2.6, (sx * (sp + pad + 0.02), 13, 5.3), "fac_glass_blue", face, (2, 1)))
    # the curved podium that ties the three towers together: a crescent of glass + stone
    arc = []
    for k in range(13):
        a_ = math.radians(200 + k * (140 / 12))
        arc.append((math.cos(a_) * (sp + 3.0), 13 + 6.0 + math.sin(a_) * 9.0))
    for k in range(12):
        (x0, y0), (x1, y1) = arc[k], arc[k + 1]
        o.append(beam("podium_glass", (x0, y0, 8.0), (x1, y1, 8.0), 4.0, glass, thick2=1.2))
        o.append(beam("podium_band", (x0, y0, 10.4), (x1, y1, 10.4), 1.0, band, thick2=1.5))
    N = 30
    verts, faces = [], []
    for i in range(N + 1):
        x = -(sp + pad - 4) + 2 * (sp + pad - 4) * i / N
        z = 8.0 + 4.0 * (0.5 + 0.5 * math.sin(i / N * math.pi * 3 - 0.6))
        verts += [(x, -1.5, z), (x, 27.5, z)]
    for i in range(N):
        a = i * 2
        faces.append((a, a + 2, a + 3, a + 1))
    o.append(mesh_from("wave_roof", verts, faces, roof, both=True))
    fv = [(-(sp + pad - 4) + 2 * (sp + pad - 4) * i / N, -1.5, 8.0) for i in range(N + 1)] + [v for i, v in enumerate(verts) if i % 2 == 0]
    ff = [(i, i + 1, N + 2 + i, N + 1 + i) for i in range(N)]
    o.append(mesh_from("wave_front", fv, ff, mat("ct_roof_front", "#f2f4f6"), both=True))
    # big contrasting arch over the podium entrance (the Centaurus' landmark front)
    for k in range(10):
        a0 = math.radians(k * 18); a1 = math.radians((k + 1) * 18)
        o.append(beam("arch", (math.cos(a0) * 10, -1.9, 8 + math.sin(a0) * 9), (math.cos(a1) * 10, -1.9, 8 + math.sin(a1) * 9), 1.4, mat("ct_arch", "#1f3e66"), thick2=0.9))
    for i, x in enumerate((-sp, 0, sp)):
        floors = 17 if i == 1 else 15
        tw = 11.0 if sp >= 20 else 8.0
        o.append(_rounded_tower("tower", x, 13, tw, tw * 0.78, 10.0, floors, 3.2, glass, band))   # rounded-rectangle glass
        o.append(cyl("crown", 5.3, 1.6, (x, 13, 10.0 + floors * 3.2 + 0.8), band, verts=16))
    register(o, name, ao=False)


def margalla_hills():
    """Margalla Hills skyline: THREE separate ridgelines stepping back into blue haze -- forest green in
    front, blue-green behind, pale blue at the back -- low and rounded, with the Pir Sohawa mast."""
    rng = random.Random(5)
    layers = [   # (y offset, base height, amplitude, colour_low, colour_high)
        (150, 44, 8, "#c2d3e4", "#d2dfec"),
        (75, 33, 7, "#94b5bf", "#a8c4cc"),
        (0, 19, 5, "#6f9c66", "#86b077"),
    ]
    o = []
    for li, (y, h0, amp, c_lo, c_hi) in enumerate(layers):
        lo = mat(f"hill_lo_{li}", c_lo); hi = mat(f"hill_hi_{li}", c_hi)
        N = 54
        ph = rng.uniform(0, 6)
        verts, faces = [], []
        for i in range(N + 1):
            x = -150 + 300 * i / N
            crest = h0 + amp * (0.7 * math.sin(i * 0.12 + ph) + 0.3 * math.sin(i * 0.31 + ph * 2))
            crest *= 1.0 - 0.6 * (abs(x) / 150) ** 4
            verts += [(x, y + 18, 0), (x, y + 9, crest * 0.62), (x, y + 3, crest * 0.92), (x, y, crest)]
        for i in range(N):
            a = i * 4; b = (i + 1) * 4
            for r in range(3):
                faces.append((a + r, b + r, b + r + 1, a + r + 1))
        m = mesh_from(f"ridge_{li}", verts, faces, lo, smooth=True)
        m.data.materials.append(hi)
        for p in m.data.polygons:
            p.material_index = 1 if p.index % 3 == 2 else 0
        o.append(m)
        if li == 2:
            fm = mat("forest_bump", "#6a9861")
            for k in range(24):
                x = -130 + k * 11 + rng.uniform(-3, 3)
                i = (x + 150) / 300 * N
                crest = h0 + amp * (0.7 * math.sin(i * 0.12 + ph) + 0.3 * math.sin(i * 0.31 + ph * 2))
                crest *= 1.0 - 0.6 * (abs(x) / 150) ** 4
                o.append(blob("crown", rng.uniform(3, 5), (x, y + 1.5, crest - 1.0), fm, seed=200 + k, subdiv=1, scale=(1.4, 1.0, 0.7)))
    steel = mat("mast", "#e8e8e8"); red = mat("mast_red", "#d6202b")
    o.append(cyl("mast", 0.6, 14, (38, 76, 40), steel, verts=4, r2=0.15))
    o.append(box("mast_band", (1.0, 1.0, 1.0), (38, 76, 44), red))
    o.append(box("damanekoh", (8, 4, 2.2), (-30, 1, 19), mat("dk_white", "#f2efe6")))
    register(o, "margalla_hills", tex="foliage", uv_scale=10.0, ao=False)


def landmark_supreme_court():
    """Supreme Court, exaggerated: white marble block with deep fins under a HUGE sloped canopy roof that
    rises steeply towards the road and overhangs the entrance on tall thin columns."""
    white = mat("sc_white", "#f6f3ea"); trim = mat("sc_trim", "#d8d2c2"); lawn = mat("sc_lawn", "#62a548")
    o = [box("steps", (20, 3, 1.0), (0, -1.5, 0.5), trim),
         box("block", (38, 15, 11), (0, 7.5, 5.5), white)]
    o.append(atlas_quad("fins_l", 14, 9, (-12, -0.02, 5.0), "fac_court", '-Y', (1, 3)))
    o.append(atlas_quad("fins_r", 14, 9, (12, -0.02, 5.0), "fac_court", '-Y', (1, 3)))
    o.append(box("entrance", (8, 0.2, 8), (0, -0.05, 4.0), mat("sc_dark", "#3f4b58")))
    # sloped canopy: rests on the block at the back (z 11) and rises to 16 m over the entrance colonnade
    cv = [(-21, -6, 16.5), (21, -6, 16.5), (21, 16, 11.6), (-21, 16, 11.6),
          (-21, -6, 15.3), (21, -6, 15.3), (21, 16, 10.9), (-21, 16, 10.9)]
    cf = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    o.append(mesh_from("canopy", cv, cf, white, both=True))
    o.append(box("canopy_edge", (42.4, 0.6, 1.4), (0, -6.2, 15.9), mat("sc_edge", "#bdb6a6")))
    o.append(box("canopy_soffit", (40, 5.6, 0.1), (0, -3.2, 14.6), mat("sc_dark", "#3f4b58")))
    for x in (-18, -12, -6, 0, 6, 12, 18):
        o.append(box("canopy_col", (0.9, 0.9, 15.2), (x, -5.0, 7.6), white))
    o.append(cyl("flagpole", 0.12, 6, (18, 2, 17.7), trim, verts=6))      # stands on the canopy
    o.append(box("flag", (2.4, 0.05, 1.6), (19.25, 2, 20.0), mat("sc_flag", "#0f7a3d")))
    register(o, "landmark_supreme_court", ao=False)


# ============================================================================ buildings
def _facade(o, w, d, floors, fh, base_z, region, ground_region, sides=True, inset=0.0):
    """Decal facade: one quad per (floor, ~11 m chunk) on the front, and on both long sides."""
    e = 0.015
    nfx = max(1, round(w / 11.0))
    nsx = max(1, round(d / 11.0))
    H = floors * fh
    o.append(atlas_quad("fac_f", w - inset, H, (0, -e, base_z + H / 2), region, '-Y', (nfx, floors)))
    if ground_region:
        o.append(atlas_quad("gnd_f", w - inset, fh * 0.75, (0, -e, fh * 0.375), ground_region, '-Y', (nfx, 1)))
    if sides:
        for sx, face in ((-1, '-X'), (1, '+X')):
            o.append(atlas_quad("fac_s", d - inset, H, (sx * (w / 2 + e), d / 2, base_z + H / 2), region, face, (nsx, floors)))
            if ground_region:
                o.append(atlas_quad("gnd_s", d - inset, fh * 0.75, (sx * (w / 2 + e), d / 2, fh * 0.375), ground_region, face, (nsx, 1)))


def _roof_clutter(o, w, d, h, rng):
    """Black Dura water tanks on steel stands, a dish, a mumty -- the Pakistani rooftop silhouette."""
    tank = mat("tank_black", "#1e1f22"); stand = mat("tank_stand", "#6b7280")
    for k in range(rng.choice((1, 2))):
        x = (k - 0.5) * w * 0.4
        o.append(cyl("tank", 0.6, 1.1, (x, d * 0.6, h + 0.9), tank, verts=8))
        o.append(box("stand", (1.2, 1.2, 0.35), (x, d * 0.6, h + 0.18), stand))
    o.append(box("mumty", (2.4, 2.6, 2.2), (-w * 0.28, d * 0.7, h + 1.1), mat("mumty", "#d9d1c0")))
    o.append(box("dish", (0.8, 0.08, 0.8), (w * 0.32, d * 0.3, h + 0.7), mat("dish", "#e8e8e8"), rot=(-30, 0, 20)))


def _shop_sign(o, w, z, idx, depth=0.0):
    o.append(box("signboard_back", (w * 0.94, 0.14, 1.05), (0, depth - 0.1, z), mat("sign_frame", "#2b2b2b")))
    o.append(atlas_quad("signboard", w * 0.9, 0.95, (0, depth - 0.18, z), f"shop_{idx % 8}", '-Y'))


def _awnings(o, w, z, col_a, col_b, n=4):
    for k in range(n):
        o.append(box("awning", (w * 0.94 / n - 0.1, 1.1, 0.06), (-w * 0.47 + (k + 0.5) * (w * 0.94 / n), -0.55, z), col_a if k % 2 else col_b, rot=(-22, 0, 0)))


def building_market(idx, name, w, d, floors, wall, trim, region, sign_idx, rng, arcade=True):
    """Jinnah Super / Kohsar style market block: arcade ground floor, shop signs, upper flats."""
    fh = 3.2
    h = floors * fh
    o = [box("body", (w, d, h), (0, d / 2, h / 2), wall),
         box("parapet", (w + 0.3, d + 0.3, 0.6), (0, d / 2, h + 0.3), trim)]
    _facade(o, w, d, floors - 1, fh, fh, region, None)
    if arcade:   # colonnade: corridor slab + piers standing proud of the facade
        o.append(atlas_quad("arcade", w, fh, (0, -0.016, fh / 2), "fac_arcade", '-Y', (max(1, round(w / 11)), 1)))
        o.append(box("arcade_slab", (w + 0.2, 2.0, 0.35), (0, -0.95, fh - 0.15), trim))
        for k in range(int(w / 3.2) + 1):
            o.append(box("pier", (0.4, 0.4, fh - 0.3), (-w / 2 + 0.2 + k * (w - 0.4) / int(w / 3.2), -1.75, (fh - 0.3) / 2), mat("pier", "#f1ece0")))
        _shop_sign(o, w, fh + 0.55, sign_idx, depth=-1.95)
    else:
        o.append(atlas_quad("shops", w, fh * 0.75, (0, -0.016, fh * 0.375), "fac_shopfront", '-Y', (max(1, round(w / 11)), 1)))
        _shop_sign(o, w, fh * 0.9, sign_idx)
        _awnings(o, w, fh * 0.72, mat(f"awn_{idx}", ["#d6202b", "#0f7a3d", "#1f4fa3", "#f5a400"][idx % 4]), mat("awn_white", "#f7f7f7"))
    for f in range(1, floors):  # thin balcony slabs give the flat facade depth + shadow lines
        if f % 2 == 1:
            o.append(box("balcony", (w * 0.96, 0.7, 0.14), (0, -0.35, fh * f + 0.05), trim))
            o.append(box("rail", (w * 0.96, 0.06, 0.8), (0, -0.68, fh * f + 0.5), mat("rail", "#3a3f44")))
    _roof_clutter(o, w, d, h, rng)
    register(o, name, vgrad=(0.78, h))


def building_tower(idx, name, w, d, floors, glass_region, frame, crown_col, sign_region, rng, podium=2):
    """Blue Area glass tower on a podium: curtain wall decals, concrete fins, lit crown."""
    fh = 3.4
    hp = podium * fh
    ht = floors * fh
    tw, td = w * 0.82, d * 0.8
    o = [box("podium", (w, d, hp), (0, d / 2, hp / 2), frame),
         box("tower", (tw, td, ht), (0, d / 2 + 0.3, hp + ht / 2), mat(f"tower_body_{idx}", "#406a86"))]
    o.append(atlas_quad("podium_glass", w, hp - 0.6, (0, -0.016, hp / 2 - 0.1), "fac_shopfront", '-Y', (max(1, round(w / 11)), 1)))
    # tower curtain wall on front + sides
    e = 0.015
    nfx = max(1, round(tw / 11.0)); nsx = max(1, round(td / 11.0))
    y0 = d / 2 + 0.3 - td / 2
    o.append(atlas_quad("cw_f", tw, ht, (0, y0 - e, hp + ht / 2), glass_region, '-Y', (nfx, floors)))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("cw_s", td, ht, (sx * (tw / 2 + e), d / 2 + 0.3, hp + ht / 2), glass_region, face, (nsx, floors)))
        o.append(box("fin", (0.5, 0.7, ht + 1.0), (sx * (tw / 2 + 0.1), y0 - 0.2, hp + ht / 2 + 0.5), frame))
    o.append(box("crown", (tw + 0.4, td + 0.4, 1.6), (0, d / 2 + 0.3, hp + ht + 0.8), crown_col))
    o.append(box("crown_light", (tw + 0.42, 0.1, 0.3), (0, y0 - 0.25, hp + ht + 1.2), mat("crown_lit", "#9be7ff", emissive="#9be7ff", emissive_strength=1.5)))
    o.append(box("podium_cap", (w + 0.3, d + 0.3, 0.5), (0, d / 2, hp + 0.25), frame))
    if sign_region:
        o.append(box("sign_back", (w * 0.7, 0.12, 1.0), (0, -0.12, hp - 0.6), mat("sign_frame", "#2b2b2b")))
        o.append(atlas_quad("plaza_sign", w * 0.66, 0.9, (0, -0.2, hp - 0.6), sign_region, '-Y'))
    o.append(cyl("antenna", 0.08, 4.0, (tw * 0.3, d / 2, hp + ht + 3.6), mat("ant", "#c9d1d9"), verts=4))
    register(o, name, vgrad=(0.8, hp + ht))


def building_house(idx, name, rng):
    """F-6 / F-7 CDA house: red brick + white cornices, boundary wall with gate, bougainvillea."""
    w, d = 10.0, 9.0
    fh = 3.2
    brick = mat("house_brick", "#b4583e"); white = mat("house_white", "#f2eee4")
    o = [box("body", (w, d, fh * 2), (2.0, d / 2 + 3.0, fh), brick),
         box("cornice", (w + 0.5, d + 0.5, 0.35), (2.0, d / 2 + 3.0, fh + 0.1), white),
         box("parapet", (w + 0.4, d + 0.4, 0.7), (2.0, d / 2 + 3.0, fh * 2 + 0.35), white),
         box("porch_roof", (4.0, 3.0, 0.3), (-1.5, 1.6, fh - 0.1), white)]
    o.append(atlas_quad("fac", w, fh * 2, (2.0, 3.0 - 0.015, fh), "fac_brick", '-Y', (1, 2)))
    o.append(atlas_quad("fac_s", d, fh * 2, (2.0 - w / 2 - 0.015, d / 2 + 3.0, fh), "fac_brick", '-X', (1, 2)))
    o.append(atlas_quad("fac_s2", d, fh * 2, (2.0 + w / 2 + 0.015, d / 2 + 3.0, fh), "fac_brick", '+X', (1, 2)))
    for x in (-3.3, 0.3):
        o.append(box("porch_col", (0.3, 0.3, fh - 0.2), (x, 0.4, (fh - 0.2) / 2), white))
    # boundary wall along the front with a black steel gate and the house number plate
    wall = mat("bwall", "#e9e1cf")
    o.append(box("bwall_l", (5.0, 0.3, 1.8), (-4.5, -2.0, 0.9), wall))
    o.append(box("bwall_r", (5.0, 0.3, 1.8), (4.5, -2.0, 0.9), wall))
    o.append(box("gate", (2.8, 0.1, 1.9), (0, -2.0, 0.95), mat("gate", "#26292e")))
    o.append(box("plate", (0.6, 0.05, 0.3), (2.6, -2.17, 1.3), mat("plate", "#0f7a3d")))
    pink = mat("bougainvillea", "#e0388f"); green = mat("bv_green", "#3f8a3a")
    for k, (x, z) in enumerate(((-6.0, 2.2), (-4.4, 2.5), (5.5, 2.3))):
        o.append(blob("bv", 1.0, (x, -1.8, z), pink if k != 1 else green, seed=20 + k + idx, subdiv=1, scale=(1.3, 0.7, 0.8)))
    _roof_clutter(o, w, d, fh * 2, rng)
    register(o, name, vgrad=(0.8, fh * 2))


def buildings():
    rng = random.Random(11)
    # 0: Jinnah Super market block (cream + green trim, arcade)
    building_market(0, "building_0", 11.0, 9.0, 3, mat("bld_0", "#efe3c8"), mat("bld_trim_0", "#2f7d4a"), "fac_market", 1, rng, arcade=True)
    # 1: Blue Area glass tower
    building_tower(1, "building_1", 11.0, 10.0, 9, "fac_glass_blue", mat("bld_frame_1", "#e3e6e8"), mat("bld_crown_1", "#c9d1d9"), "road_5", rng)
    # 2: Blue Area plaza: cream concrete + ribbon windows, shops below
    building_market(2, "building_2", 11.5, 10.0, 6, mat("bld_2", "#e6d6b6"), mat("bld_trim_2", "#b99f78"), "fac_office", 3, rng, arcade=False)
    # 3: F-6 brick house with boundary wall
    building_house(3, "building_3", rng)
    # 4: teal glass tower (taller)
    building_tower(4, "building_4", 10.0, 10.0, 12, "fac_glass_teal", mat("bld_frame_4", "#f0f0ea"), mat("bld_crown_4", "#1f6b5a"), None, rng, podium=1)
    # 5: pastel market block with balconies (G-9 Karachi Company vibe)
    building_market(5, "building_5", 10.5, 9.0, 4, mat("bld_5", "#efbfa4"), mat("bld_trim_5", "#a85a3c"), "fac_pastel", 5, rng, arcade=False)


# ============================================================================ trees
def pine():
    """Chir pine (Pinus roxburghii) -- THE Margalla / Islamabad tree: tall bare reddish trunk with a
    slight lean, a couple of dead lower stubs, and dark blue-green needle clumps in flat tiers up top."""
    trunk = mat("pine_trunk", "#8a5236")
    d1 = mat("pine_dark", "#3a7a44"); d2 = mat("pine_mid", "#4a8a4c"); d3 = mat("pine_light", "#6aa858")
    o = [beam("trunk", (0, 0, 0), (0.45, 0.15, 8.6), 0.32, trunk, thick2=0.32),
         beam("stub_a", (0.12, 0.04, 2.6), (0.8, 0.1, 3.0), 0.07, trunk),
         beam("stub_b", (0.18, 0.06, 3.6), (-0.6, -0.2, 4.0), 0.06, trunk),
         beam("limb_a", (0.3, 0.1, 5.8), (1.6, 0.4, 6.5), 0.12, trunk),
         beam("limb_b", (0.36, 0.12, 6.6), (-1.2, -0.3, 7.3), 0.11, trunk)]
    clumps = [((1.7, 0.4, 6.6), 1.2, d1), ((-1.3, -0.3, 7.4), 1.15, d1), ((0.45, 0.15, 8.4), 1.5, d2),
              ((0.9, 0.7, 7.7), 1.0, d2), ((0.2, -0.2, 9.4), 0.95, d3)]
    for k, (c, r, m) in enumerate(clumps):
        o.append(blob(f"clump_{k}", r, c, m, seed=60 + k, jitter=0.3, subdiv=1, scale=(1.45, 1.3, 0.5)))
    register(o, "pine", tex="foliage", uv_scale=1.0)


def _frond_path(base, direction, length, segs, rise, dip):
    pts, widths = [], []
    for s in range(segs + 1):
        t = s / segs
        h = rise * math.sin(t * math.pi * 0.85) - dip * t * t
        pts.append(base + direction * (length * t) + Vector((0, 0, h)))
        widths.append(0.5 * (1 - t) + 0.08 * t)
    return pts, widths


def palm():
    trunk = mat("palm_trunk", "#8b6b47")
    trunk_d = mat("palm_trunk_dark", "#6b4f33")
    leaf = mat("palm_leaf", "#2f9e44"); leaf2 = mat("palm_leaf2", "#3fbf58"); old_leaf = mat("palm_leaf_old", "#8a6a38")
    o = [cyl("trunk", 0.20, 5.0, (0.05, 0, 2.5), trunk, verts=6, r2=0.13)]
    for k in range(4):
        o.append(cyl("ring", 0.21 - k * 0.01, 0.12, (0.05, 0, 0.8 + k * 1.0), trunk_d, verts=6))
    o.append(sphere("crown", 0.26, (0.05, 0, 5.05), trunk_d, seg=6, rings=4))
    crown = Vector((0.05, 0, 5.12))
    rng = random.Random(42)
    for i in range(8):
        a = math.radians(i * 45 + rng.uniform(-6, 6))
        d = Vector((math.cos(a), math.sin(a), 0))
        pts, widths = _frond_path(crown, d, rng.uniform(2.2, 2.7), segs=4, rise=0.85, dip=1.5)
        o.append(blade(f"frond_{i}", pts, widths, leaf if i % 2 else leaf2, thickness=0.0))
    for i, a0 in enumerate((55, 225)):
        a = math.radians(a0)
        d = Vector((math.cos(a), math.sin(a), 0))
        pts, widths = _frond_path(crown, d, 2.0, segs=3, rise=0.25, dip=2.1)
        o.append(blade(f"frond_old_{i}", pts, widths, old_leaf, thickness=0.0))
    register(o, "palm", tex="foliage", uv_scale=1.6)


def tree_pipal():
    trunk = mat("pipal_trunk", "#6b4a2b")
    leaf1 = mat("pipal_leaf1", "#4a9c4f"); leaf2 = mat("pipal_leaf2", "#3a7d40"); leaf3 = mat("pipal_leaf3", "#63b562")
    o = [cyl("trunk", 0.42, 2.2, (0, 0, 1.1), trunk, verts=7, r2=0.30),
         beam("branch_l", (0, 0, 1.9), (1.0, 0.3, 2.7), 0.16, trunk),
         beam("branch_r", (0, 0, 2.1), (-0.9, -0.4, 2.8), 0.15, trunk),
         blob("c1", 2.2, (0, 0.1, 3.9), leaf1, seed=11, subdiv=1),
         blob("c2", 1.5, (1.3, 0.3, 3.7), leaf2, seed=12, subdiv=1),
         blob("c3", 1.4, (-1.3, -0.3, 3.7), leaf2, seed=13, subdiv=1),
         blob("c4", 1.3, (0.2, -1.3, 3.6), leaf2, seed=14, subdiv=1),
         blob("c5", 1.2, (0.3, 1.2, 4.6), leaf3, seed=15, subdiv=1)]
    register(o, "tree_pipal", tex="foliage", uv_scale=1.6)


# ============================================================================ street furniture
SCREEN_W, SCREEN_H = 8.0, 3.0   # billboard_screen size in metres (see report / README)


def billboard(idx, style):
    """Roadside hoarding on a lattice mast. The ad face is a SEPARATE flat mesh named
    'billboard_screen' (8 x 3 m, UV 0..1 across the whole face, u left->right / v bottom->top as seen
    from the road) so live text can be rendered onto it at runtime."""
    steel = mat("bb_steel", "#59606b"); dark = mat("bb_dark", "#2b2f36"); lamp = mat("bb_lamp", "#fff5c2", emissive="#fff5c2", emissive_strength=1.5)
    accent = mat(f"bb_accent_{idx}", ["#0f7a3d", "#d6202b", "#1f4fa3"][idx])
    zc = 7.4
    o = [cyl("mast", 0.32, zc - 1.2, (0, 0.5, (zc - 1.2) / 2), steel, verts=8),
         box("back", (SCREEN_W + 0.5, 0.35, SCREEN_H + 0.5), (0, 0.5, zc), dark),
         box("frame_top", (SCREEN_W + 0.7, 0.5, 0.25), (0, 0.4, zc + SCREEN_H / 2 + 0.3), accent),
         box("frame_bot", (SCREEN_W + 0.7, 0.5, 0.25), (0, 0.4, zc - SCREEN_H / 2 - 0.3), accent),
         box("catwalk", (SCREEN_W, 0.9, 0.08), (0, -0.1, zc - SCREEN_H / 2 - 0.5), steel)]
    for x in (-2.8, 0, 2.8):
        o.append(box("lamp_arm", (0.08, 0.9, 0.08), (x, -0.1, zc + SCREEN_H / 2 + 0.55), steel))
        o.append(box("lamp", (0.5, 0.2, 0.15), (x, -0.5, zc + SCREEN_H / 2 + 0.5), lamp))
    if style == 1:   # roadside chai-stall style: little Pakistani flag on top
        o.append(cyl("flagpole", 0.04, 1.6, (SCREEN_W / 2, 0.4, zc + SCREEN_H / 2 + 1.1), steel, verts=4))
        o.append(box("flag", (1.0, 0.04, 0.65), (SCREEN_W / 2 - 0.55, 0.4, zc + SCREEN_H / 2 + 1.55), mat("flag_green", "#0f7a3d")))
    body = register(o, f"billboard_{idx}")
    # the screen: one quad, its own material/texture, child of the billboard node
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new("UVMap")
    y = 0.5 - 0.2   # 2.5 cm proud of the backing box: no z-fighting at distance
    vs = [bm.verts.new((-SCREEN_W / 2, y, zc - SCREEN_H / 2)), bm.verts.new((SCREEN_W / 2, y, zc - SCREEN_H / 2)),
          bm.verts.new((SCREEN_W / 2, y, zc + SCREEN_H / 2)), bm.verts.new((-SCREEN_W / 2, y, zc + SCREEN_H / 2))]
    f = bm.faces.new(vs)
    for lp, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uvl].uv = uv
    me = bpy.data.meshes.new("billboard_screen"); bm.to_mesh(me); bm.free()
    scr = bpy.data.objects.new("billboard_screen", me)
    bpy.context.collection.objects.link(scr)
    scr.data.materials.append(mat("bb_screen_white", "#ffffff"))
    scr.parent = body
    scr["tex"] = f"billboard_ad_{idx}"; scr["ao"] = False; scr["keep_uv"] = True
    SCREENS.append(scr)


def metro_station():
    """Metro bus stop shelter: red canopy, glass back, bilingual Metro sign."""
    red = mat("ms_red", "#d6202b"); glass = mat("ms_glass", "#9fd8ff", rough=0.2)
    steel = mat("bb_steel", "#59606b")
    o = [box("deck", (4, 14, 0.4), (0, 7, 0.2), mat("ms_deck", "#cfc7b8")),
         box("roof", (4.4, 14.4, 0.3), (0, 7, 4.2), red),
         box("roof_trim", (4.5, 14.5, 0.12), (0, 7, 4.0), mat("ms_white", "#f7f7f7")),
         box("back", (0.15, 14, 3.0), (1.8, 7, 2.0), glass)]
    for y in (1, 7, 13):
        for x in (-1.6, 1.6):
            o.append(cyl("post", 0.12, 3.8, (x, y, 2.1), steel, verts=6))
    o.append(box("sign_back", (0.2, 5.2, 1.1), (-1.9, 7, 3.4), mat("sign_frame", "#2b2b2b")))
    o.append(atlas_quad("sign", 5.0, 1.0, (-2.02, 7, 3.4), "metro_side", '-X', sub=(0, 0.5, 1, 1)))
    o.append(box("bench", (0.6, 6.0, 0.45), (1.2, 7, 0.65), steel))
    register(o, "metro_station")


def container_yard():
    cols = [mat("cy_red", "#c8322b"), mat("cy_blue", "#1f4fa3"), mat("cy_orange", "#f08a1d"), mat("cy_green", "#2a8c4a")]
    o = []
    random.seed(11)
    for i in range(4):
        for j in range(random.choice((1, 2, 3))):
            o.append(box("cont", (2.4, 6.0, 2.4), (-4 + i * 2.7, 3.0 + random.uniform(-0.3, 0.3), 1.2 + j * 2.4), random.choice(cols)))
    register(o, "container_yard", tex="rust_metal", uv_scale=3.0)


def overpass_sign():
    """Green CDA gantry sign spanning the road: 'D-CHOWK >' + 'JINNAH AVENUE' (bilingual)."""
    steel = mat("bb_steel", "#59606b")
    o = [box("beam", (12, 0.3, 0.3), (0, 0, 6.2), steel),
         box("beam2", (12, 0.2, 0.2), (0, 0, 7.9), steel),
         cyl("post_l", 0.18, 8.2, (-5.8, 0, 4.1), steel, verts=8),
         cyl("post_r", 0.18, 8.2, (5.8, 0, 4.1), steel, verts=8),
         box("panel_l", (4.6, 0.12, 1.8), (-2.5, 0.1, 7.15), mat("hs_back", "#0b5e2f")),
         box("panel_r", (4.6, 0.12, 1.8), (2.5, 0.1, 7.15), mat("hs_back", "#0b5e2f"))]
    o.append(atlas_quad("sign_l", 4.5, 1.7, (-2.5, 0.03, 7.15), "road_0", '-Y'))
    o.append(atlas_quad("sign_r", 4.5, 1.7, (2.5, 0.03, 7.15), "road_2", '-Y'))
    register(o, "overpass_sign")


def lamp_bunting():
    """Pair of CDA street lamps spanning the road joined by Jashn-e-Azadi bunting (green/white flags).
    Replaces two separate lamp_posts -> one draw call instead of two. Lowest flag 8.6 m (well above
    the 4.2 m jetpack flight and super-jump apex), purely visual."""
    grey = mat("gantry", "#6b7280"); lampm = mat("street_lamp", "#fff5c2", emissive="#fff5c2", emissive_strength=2.0)
    rope = mat("rope", "#2b2b2b"); green = mat("flag_green_lit", "#14a050", emissive="#0f7a3d", emissive_strength=0.6); white = mat("flag_white_lit", "#ffffff", emissive="#ffffff", emissive_strength=0.8)
    o = []
    X = 6.4
    for sx in (-1, 1):
        o.append(cyl("post", 0.1, 9.4, (sx * X, 0, 4.7), grey, verts=6, r2=0.07))
        o.append(box("arm", (1.6, 0.1, 0.1), (sx * (X - 0.75), 0, 9.3), grey))
        o.append(box("head", (0.7, 0.32, 0.16), (sx * (X - 1.5), 0, 9.24), grey))
        o.append(box("bulb", (0.6, 0.26, 0.05), (sx * (X - 1.5), 0, 9.14), lampm))
    n = 14
    pts = []
    for i in range(n + 1):
        t = i / n
        x = -X + 2 * X * t
        z = 9.4 - 0.8 * (1 - (2 * t - 1) ** 2)
        pts.append((x, z))
    for i in range(n):
        (x0, z0), (x1, z1) = pts[i], pts[i + 1]
        o.append(beam("rope", (x0, 0, z0), (x1, 0, z1), 0.03, rope))
        if 0 < i < n:
            xm, zm = (x0 + x1) / 2, (z0 + z1) / 2
            m = green if i % 2 else white
            o.append(mesh_from("pennant", [(xm - 0.32, 0, zm), (xm + 0.32, 0, zm), (xm, 0, zm - 0.62)], [(0, 1, 2), (2, 1, 0)], m))
    register(o, "lamp_bunting")


# ============================================================================ trackside landmarks
def landmark_parliament():
    """Parliament House, exaggerated: STEPPED white mass (wide base, set-back upper block, roof slab)
    fronted by a giant colonnade of thick white columns against a dark recess, with a big flag."""
    white = mat("lp_white", "#f7f5ee"); trim = mat("lp_trim", "#d8d2c2"); recess = mat("lp_recess", "#3f4a57")
    o = [box("lawn", (50, 6, 0.14), (0, -10, 0.07), mat("lp_lawn", "#62a548")),
         box("steps", (34, 3.0, 1.2), (0, -6.0, 0.6), trim),
         box("base", (48, 16, 10), (0, 4.0, 5.0), white),
         box("recess", (34, 0.2, 8.0), (0, -3.95, 5.2), recess),
         box("upper", (34, 11, 6), (0, 6.0, 13.0), white),
         box("upper_band", (34.2, 0.2, 1.6), (0, 0.4, 13.0), recess),
         box("crown", (24, 8, 3), (0, 7.0, 17.5), white),
         box("roof", (36, 13, 0.9), (0, 6.0, 16.4), trim)]
    for k in range(13):
        x = -16.8 + k * 2.8
        o.append(box("column", (1.3, 1.3, 9.6), (x, -4.9, 5.4), white))
    o.append(box("entab", (38, 2.2, 1.2), (0, -4.6, 10.6), white))
    for sx, face in ((-1, '-X'), (1, '+X')):   # side elevations (the view you get approaching on the avenue)
        o.append(atlas_quad("side", 16, 8.5, (sx * 24.02, 4.0, 5.0), "fac_govt", face, (2, 3)))
        o.append(atlas_quad("side_up", 11, 5, (sx * 17.02, 6.0, 13.0), "fac_govt", face, (1, 2)))
        for k in range(4):
            o.append(box("side_col", (1.0, 1.0, 9.6), (sx * 24.6, -2.5 + k * 4.0, 5.4), white))
    o.append(cyl("flagpole", 0.16, 8.0, (0, 7.0, 23.0), trim, verts=6))
    o.append(box("flag", (4.4, 0.06, 2.9), (2.3, 7.0, 25.5), mat("lp_flag", "#0f7a3d")))
    o.append(box("flag_w", (1.1, 0.07, 2.9), (0.65, 7.0, 25.5), mat("lp_flag_w", "#ffffff")))
    register(o, "landmark_parliament", ao=False)


def landmark_dchowk_gate():
    steel = mat("dg_steel", "#6b7280"); green = mat("dg_green", "#0f7a3d"); white = mat("dg_white", "#ffffff")
    o = [cyl("post_l", 0.2, 6.5, (-5.8, 0, 3.25), steel, verts=8),
         cyl("post_r", 0.2, 6.5, (5.8, 0, 3.25), steel, verts=8),
         box("beam", (12.2, 0.32, 0.32), (0, 0, 6.5), steel),
         box("panel", (7.2, 0.2, 2.0), (0, 0.05, 7.4), mat("dg_back", "#0b5e2f"))]
    o.append(atlas_quad("panel_face", 7.0, 1.8, (0, -0.06, 7.4), "road_2", '-Y'))
    for k, fx in enumerate((-4.6, -2.3, 2.3, 4.6)):
        o.append(box(f"flag_{k}", (0.6, 0.03, 0.4), (fx, 0, 6.95), green if k % 2 else white, rot=(0, 0, 12 if k % 2 else -12)))
    register(o, "landmark_dchowk_gate")


def landmark_container_wall():
    """Side prop: shipping containers stacked 3 high (the Srinagar Highway lockdown wall)."""
    cols = [mat("cw_blue", "#0a3a7a"), mat("cw_red", "#c8322b"), mat("cw_rust", "#8b4513")]
    o = []
    for row in range(3):
        z = 1.2 + row * 2.5
        for i in range(4):
            y = -3.75 + i * 2.5
            o.append(box(f"container_{row}_{i}", (2.5, 2.4, 2.4), (0, y, z), cols[(row + i) % len(cols)]))
    register(o, "landmark_container_wall", tex="rust_metal", uv_scale=3.0)


def landmark_metro_bridge():
    """Elevated Metro Bus bridge spanning the road, deck at 7 m, 12 m long, red bus on top.
    Deck/post geometry unchanged (tools/qa/bridge-probe.mjs guards the 6.7-7.3 m slab)."""
    steel = mat("mb_steel", "#6b7280"); red = mat("mb_red", "#d6202b"); white = mat("mb_white", "#f7f7f7")
    o = []
    for x in (-6.3, 6.3):
        for y in (-4.5, 0, 4.5):
            o.append(cyl(f"post_{x}_{y}", 0.35, 7.0, (x, y, 3.5), mat("mb_concrete", "#b9b4aa"), verts=8))
    o.append(box("deck", (13.2, 12.2, 0.6), (0, 0, 7.0), mat("mb_deck", "#cfc9bd")))
    # lit soffit: emissive strips flush with the deck underside (z = 6.70, no clearance lost) so passing
    # under the bridge reads as a lit underpass instead of a flat dark band across the top of the screen
    soffit = mat("mb_soffit", "#fff1c9", emissive="#fff1c9", emissive_strength=1.2)
    o.append(mesh_from("soffit", [(-6.5, -6.0, 6.698), (6.5, -6.0, 6.698), (6.5, 6.0, 6.698), (-6.5, 6.0, 6.698)], [(0, 1, 2, 3)], mat("mb_soffit_panel", "#ece6d8"), both=True))
    for x in (-4.4, 0.0, 4.4):
        o.append(mesh_from("soffit_light", [(x - 0.5, -5.5, 6.696), (x + 0.5, -5.5, 6.696), (x + 0.5, 5.5, 6.696), (x - 0.5, 5.5, 6.696)], [(0, 1, 2, 3)], soffit, both=True))
    o.append(box("rail_l", (0.15, 12.2, 0.5), (-6.5, 0, 7.55), red))
    o.append(box("rail_r", (0.15, 12.2, 0.5), (6.5, 0, 7.55), red))
    o.append(box("bus_body", (2.1, 4.0, 1.9), (0, 1.0, 7.3 + 0.95), red))
    o.append(box("bus_roof", (2.0, 3.8, 0.2), (0, 1.0, 7.3 + 1.95), white))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("bus_side", 3.9, 1.6, (sx * 1.065, 1.0, 7.3 + 1.0), "metro_side", face))
    o.append(atlas_quad("deck_sign", 4.4, 0.55, (0, -6.115, 7.0), "metro_side", '-Y', sub=(0, 0.5, 1, 1)))
    register(o, "landmark_metro_bridge")


def _rounded_tower(name, cx, cy, w, d, z0, floors, fh, glass, band, segs=16):
    """Rounded-rectangle glass tower with a fine horizontal band at every floor (Centaurus)."""
    ring = []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        ca, sa = math.cos(a), math.sin(a)
        ex = 0.55   # rounded rectangle (the real towers are squarish glass with rounded corners)
        ring.append((cx + w / 2 * math.copysign(abs(ca) ** ex, ca), cy + d / 2 * math.copysign(abs(sa) ** ex, sa)))
    verts, faces, mats = [], [], []
    zs = []
    for f in range(floors):
        zs += [z0 + f * fh, z0 + f * fh + fh * 0.78]
    zs.append(z0 + floors * fh)
    for z in zs:
        for (x, y) in ring:
            verts.append((x, y, z))
    for r in range(len(zs) - 1):
        for k in range(segs):
            a = r * segs + k; b = r * segs + (k + 1) % segs
            faces.append((a, b, b + segs, a + segs))
            mats.append(0 if r % 2 == 0 else 1)
    top = len(verts); verts.append((cx, cy, zs[-1]))
    for k in range(segs):
        faces.append((len(zs) * segs - segs + k, len(zs) * segs - segs + (k + 1) % segs, top)); mats.append(1)
    m = mesh_from(name, verts, faces, glass)
    m.data.materials.append(band)
    for p, mi in zip(m.data.polygons, mats):
        p.material_index = mi
    return m


# ============================================================================ broadleaf trees + frontages
def _canopy_tree(o, base, kind, seed):
    """Broadleaf street tree with a real clumped canopy, appended to o at base=(x, y). kind:
    amaltas (golden-shower: green + hanging yellow racemes), jacaranda (lilac), kachnar (pink-white),
    green (plain sukh-chain)."""
    rng = random.Random(seed)
    bx, by = base
    trunk = mat("bl_trunk", "#6e4a30")
    pal = {"amaltas": ("#52a04a", "#6cb854", "#ffd21f"), "jacaranda": ("#8f7ee3", "#a998f0", "#6aa850"),
           "kachnar": ("#e9a6c8", "#f4c9dc", "#6aa850"), "green": ("#4c9c48", "#6ac05a", "#3f8a40")}[kind]
    c_dark, c_light, c_acc = (mat(f"cn_{kind}_{i}", c) for i, c in enumerate(pal))
    h = rng.uniform(3.6, 4.4)
    o.append(beam("trunk", (bx, by, 0), (bx + 0.2, by, h), 0.28, trunk))
    for k in range(3):
        a = k * 2.1 + rng.uniform(-0.3, 0.3)
        o.append(beam("limb", (bx + 0.1, by, h * 0.75), (bx + math.cos(a) * 1.3, by + math.sin(a) * 1.3, h + 0.6), 0.12, trunk))
    clumps = []
    for k in range(7):
        a = k * 2 * math.pi / 7 + rng.uniform(-0.3, 0.3)
        r = rng.uniform(0.9, 1.6)
        clumps.append(((bx + math.cos(a) * r, by + math.sin(a) * r, h + rng.uniform(0.3, 1.1)), rng.uniform(0.95, 1.25)))
    clumps.append(((bx + 0.1, by, h + 1.6), 1.3))
    for k, (c, r) in enumerate(clumps):
        m = c_light if c[2] > h + 0.9 else c_dark
        if kind in ("jacaranda", "kachnar") and k % 3 == 2:
            m = c_acc        # a few green clumps through the flowers
        o.append(blob("clump", r, c, m, seed=seed * 10 + k, subdiv=1, jitter=0.22, scale=(1.15, 1.15, 0.78)))
    if kind == "amaltas":   # hanging golden racemes under the canopy
        for k in range(9):
            a = rng.uniform(0, 6.28); r = rng.uniform(0.6, 1.8)
            c = (bx + math.cos(a) * r, by + math.sin(a) * r, h + rng.uniform(-0.3, 0.3))
            o.append(blob("raceme", 0.28, c, c_acc, seed=seed * 7 + k, subdiv=0, jitter=0.1, scale=(0.6, 0.6, 1.6)))


def tree():
    o = []
    _canopy_tree(o, (0, 0), "green", 3)
    register(o, "tree", tex="foliage", uv_scale=1.4)


def tree_amaltas():
    o = []
    _canopy_tree(o, (0, 0), "amaltas", 5)
    register(o, "tree_amaltas", tex="foliage", uv_scale=1.4)


def tree_jacaranda():
    o = []
    _canopy_tree(o, (0, 0), "jacaranda", 7)
    register(o, "tree_jacaranda", tex="foliage", uv_scale=1.4)


def _pine_parts(o, base):
    bx, by = base
    trunk = mat("pine_trunk", "#8a5236")
    d1 = mat("pine_dark", "#3a7a44"); d2 = mat("pine_mid", "#4a8a4c"); d3 = mat("pine_light", "#6aa858")
    o.append(beam("trunk", (bx, by, 0), (bx + 0.4, by + 0.1, 8.0), 0.3, trunk))
    o.append(beam("limb_a", (bx + 0.28, by + 0.07, 5.6), (bx + 1.5, by + 0.4, 6.3), 0.12, trunk))
    for k, (c, r, m) in enumerate((((1.6, 0.4, 6.4), 1.1, d1), ((-1.0, -0.3, 7.0), 1.05, d1), ((0.4, 0.1, 7.9), 1.4, d2), ((0.2, -0.2, 8.9), 0.9, d3))):
        o.append(blob("pclump", r, (bx + c[0], by + c[1], c[2]), m, seed=60 + k, jitter=0.3, subdiv=1, scale=(1.45, 1.3, 0.5)))


# ============================================================================ verge clutter
# Non-colliding street life merged INTO the frontage meshes (zero extra draw calls), parked on the
# footpath / green-belt strip right next to the camera: local y ~ -1.3 = world |x| ~ 5.9.

def _motorbike(o, x, y, col, ang=0.0):
    """Honda CD70-style bike parked at an angle: the most common vehicle on any Pakistani street."""
    dark = mat("cl_dark", "#1f1f22"); chrome = mat("cl_chrome", "#cfd5db"); c = mat("cl_bike_" + col, col)
    ca, sa = math.cos(ang), math.sin(ang)
    P = lambda u, v, z: (x + u * ca - v * sa, y + u * sa + v * ca, z)
    for u in (-0.6, 0.6):
        o.append(cyl("bk_wheel", 0.3, 0.09, P(u, 0, 0.3), dark, rot=(90, 0, math.degrees(ang)), verts=10))
    o.append(beam("bk_frame", P(-0.55, 0, 0.45), P(0.5, 0, 0.75), 0.08, c))
    o.append(box("bk_tank", (0.45, 0.24, 0.2), P(0.2, 0, 0.8), c, rot=(0, 0, math.degrees(ang))))
    o.append(box("bk_seat", (0.6, 0.24, 0.1), P(-0.3, 0, 0.82), dark, rot=(0, 0, math.degrees(ang))))
    o.append(beam("bk_fork", P(0.6, 0, 0.3), P(0.48, 0, 1.0), 0.05, chrome))
    o.append(beam("bk_bar", P(0.48, -0.35, 1.02), P(0.48, 0.35, 1.02), 0.04, chrome))
    o.append(box("bk_light", (0.08, 0.16, 0.14), P(0.56, 0, 0.92), mat("cl_lamp", "#fff2b0", emissive="#fff2b0", emissive_strength=1.5), rot=(0, 0, math.degrees(ang))))


def _parked_rickshaw(o, x, y, blue=False):
    body = mat("cl_rk_blue" if blue else "cl_rk_green", "#1f5fd1" if blue else "#1f8f4a")
    top = mat("cl_rk_hood" if blue else "cl_rk_canopy", "#1e1f22" if blue else "#f5c400"); dark = mat("cl_dark", "#1f1f22")
    o.append(box("rk_body", (2.1, 1.2, 0.7), (x, y, 0.7), body))
    o.append(box("rk_nose", (0.6, 0.8, 0.8), (x + 1.25, y, 0.75), body))
    o.append(box("rk_top", (1.9, 1.3, 0.75 if blue else 0.08), (x - 0.1, y, 1.5 if blue else 1.85), top))
    o.append(atlas_quad("rk_side", 1.6, 0.55, (x - 0.1, y - 0.612, 0.72), "cng" if blue else "qingqi", '-Y'))
    for (u, v) in ((1.25, 0), (-0.7, -0.62), (-0.7, 0.62)):
        o.append(cyl("rk_wheel", 0.27, 0.15, (x + u, y + v, 0.27), dark, rot=(90, 0, 0), verts=10))
    if not blue:
        for u in (-1.0, 0.7):
            o.append(cyl("rk_pole", 0.03, 0.75, (x + u, y - 0.6, 1.45), mat("cl_chrome", "#cfd5db"), verts=4))


def _thela(o, x, y):
    wood = mat("thela_wood", "#8b5a2b"); dark = mat("cl_dark", "#1f1f22")
    o.append(box("th_bed", (1.7, 0.9, 0.12), (x, y, 0.5), wood))
    o.append(atlas_quad("th_art", 1.6, 0.24, (x, y - 0.47, 0.38), "thela", '-Y'))
    o.append(box("th_side", (1.7, 0.04, 0.24), (x, y - 0.45, 0.38), mat("thela_green", "#2a9a52")))
    for k, c in enumerate(("#ff8a1a", "#f2c230", "#d6202b", "#ff8a1a", "#7cc23f")):
        o.append(sphere("th_fruit", 0.17, (x - 0.6 + k * 0.3, y + (0.1 if k % 2 else -0.15), 0.72), mat("cl_fruit_" + c, c), seg=6, rings=4))
    for u in (-0.55, 0.55):
        o.append(cyl("th_wheel", 0.27, 0.07, (x + u, y - 0.48, 0.27), dark, rot=(90, 0, 0), verts=8))
    o.append(cyl("th_umbrella_pole", 0.03, 1.6, (x + 0.7, y, 1.2), wood, verts=4))
    o.append(cone("th_umbrella", 1.1, 0.05, 0.4, (x + 0.7, y, 2.05), mat("cl_umbrella", "#e0382b"), verts=8))


def _chai_stall(o, x, y):
    wood = mat("dh_wood", "#8b5a2b"); steel = mat("dh_steel", "#c9d1d9"); chair = mat("dh_chair", "#d6202b")
    o.append(box("cs_counter", (1.6, 0.7, 0.9), (x, y, 0.45), mat("dh_counter", "#2f7d4a")))
    o.append(atlas_quad("cs_front", 1.5, 0.6, (x, y - 0.36, 0.45), "truck_b", '-Y'))
    o.append(cyl("cs_degchi", 0.22, 0.3, (x - 0.4, y, 1.05), steel, verts=8))
    o.append(cyl("cs_kettle", 0.12, 0.22, (x + 0.2, y, 1.0), steel, verts=8))
    o.append(box("cs_sign", (1.3, 0.05, 0.6), (x, y + 0.3, 1.9), mat("cs_sign_back", "#2b2b2b")))
    o.append(atlas_quad("cs_sign_face", 1.25, 0.6, (x, y + 0.27, 1.9), "dhaba_sign", '-Y'))
    for u in (-0.6, 0.6):
        o.append(cyl("cs_pole", 0.04, 1.8, (x + u, y + 0.3, 0.9), wood, verts=4))
    o.append(box("cs_tarp", (2.0, 1.4, 0.04), (x, y - 0.2, 2.25), mat("dh_tarp", "#1f6fd1"), rot=(-10, 0, 0)))
    for u in (-0.9, 1.1):   # plastic chairs out front
        o.append(box("cs_chair", (0.42, 0.42, 0.45), (x + u, y - 0.9, 0.23), chair))
        o.append(box("cs_chair_back", (0.42, 0.06, 0.45), (x + u, y - 0.7, 0.68), chair))


def _donkey_cart(o, x, y):
    """Donkey cart (the gadha-gari that still hauls bricks and fodder through Islamabad's markets)."""
    grey = mat("cl_donkey", "#8a8278"); light = mat("cl_donkey_belly", "#c9c0b3"); dark = mat("cl_dark", "#1f1f22")
    wood = mat("thela_wood", "#8b5a2b"); hay = mat("cl_hay", "#e0c060")
    dx = x + 1.3
    o.append(box("dk_body", (1.0, 0.42, 0.45), (dx, y, 0.95), grey))
    o.append(box("dk_belly", (0.8, 0.36, 0.1), (dx, y, 0.72), light))
    o.append(beam("dk_neck", (dx + 0.45, y, 1.05), (dx + 0.75, y, 1.4), 0.22, grey))
    o.append(box("dk_head", (0.45, 0.22, 0.24), (dx + 0.9, y, 1.38), grey, rot=(0, 25, 0)))
    for v in (-0.07, 0.07):
        o.append(box("dk_ear", (0.06, 0.05, 0.3), (dx + 0.72, y + v, 1.65), grey, rot=(0, -15, 0)))
    for u in (-0.38, 0.38):
        for v in (-0.14, 0.14):
            o.append(box("dk_leg", (0.09, 0.09, 0.72), (dx + u, y + v, 0.36), grey))
    o.append(box("ct_bed", (1.6, 1.1, 0.12), (x - 0.2, y, 0.7), wood))
    o.append(box("ct_load", (1.4, 0.9, 0.45), (x - 0.25, y, 1.0), hay))
    for v in (-0.6, 0.6):
        o.append(cyl("ct_wheel", 0.42, 0.08, (x - 0.2, y + v, 0.42), dark, rot=(90, 0, 0), verts=10))
        o.append(beam("ct_shaft", (x + 0.6, y + v * 0.45, 0.7), (dx + 0.3, y + v * 0.4, 0.95), 0.05, wood))


def _news_stall(o, x, y):
    o.append(box("ns_rack", (1.2, 0.35, 1.4), (x, y, 0.7), mat("ns_wood", "#7a5232")))
    o.append(atlas_quad("ns_papers", 1.15, 0.6, (x, y - 0.18, 1.0), "news", '-Y'))
    o.append(box("ns_stool", (0.4, 0.4, 0.45), (x + 0.9, y - 0.2, 0.23), mat("dh_chair", "#d6202b")))
    o.append(cone("ns_umbrella", 1.0, 0.05, 0.35, (x, y, 2.1), mat("cl_umbrella_b", "#1f6fd1"), verts=8))
    o.append(cyl("ns_pole", 0.03, 1.4, (x, y + 0.15, 1.4), mat("cl_chrome", "#cfd5db"), verts=4))


def _barrier_row(o, x, y):
    """Spare police barriers + cones stacked on the verge (Srinagar Chokepoint)."""
    red = mat("bar_red", "#e0382b"); white = mat("bar_white", "#f7f7f7"); orange = mat("cone_orange", "#ff6a1a")
    for k in range(2):
        u = x - 1.0 + k * 2.1
        o.append(box("vb_bar", (1.8, 0.1, 0.22), (u, y, 0.85), red))
        o.append(atlas_quad("vb_sign", 1.0, 0.25, (u, y - 0.056, 0.55), "police_sign", '-Y'))
        for s_ in (-0.8, 0.8):
            o.append(box("vb_leg", (0.08, 0.5, 0.9), (u + s_, y, 0.45), white))
    for k in range(3):
        o.append(cone("vb_cone", 0.18, 0.03, 0.6, (x + 2.2 + k * 0.45, y - 0.3, 0.3), orange, verts=6))


CLUTTER = {
    "motorbikes": lambda o, x, y, rng: [_motorbike(o, x + k * 0.95, y, rng.choice(["#d6202b", "#1a1a1a", "#1f4fa3"]), 0.35) for k in range(rng.choice((2, 3)))],
    "rickshaw": lambda o, x, y, rng: _parked_rickshaw(o, x, y, blue=rng.random() < 0.5),
    "thela": lambda o, x, y, rng: _thela(o, x, y),
    "chai": lambda o, x, y, rng: _chai_stall(o, x, y),
    "donkey": lambda o, x, y, rng: _donkey_cart(o, x, y),
    "news": lambda o, x, y, rng: _news_stall(o, x, y),
    "barriers": lambda o, x, y, rng: _barrier_row(o, x, y),
}


def _kerb_lamp(o, x):
    """Tall CDA street lamp at the kerb, arm over the carriageway, lit head (part of the frontage mesh)."""
    grey = mat("gantry", "#6b7280"); lamp = mat("street_lamp", "#fff5c2", emissive="#fff5c2", emissive_strength=2.0)
    o.append(cyl("kl_post", 0.11, 9.0, (x, -2.9, 4.5), grey, verts=6, r2=0.07))
    o.append(box("kl_arm", (0.1, 1.8, 0.1), (x, -3.75, 8.95), grey))
    o.append(box("kl_head", (0.32, 0.8, 0.16), (x, -4.55, 8.88), grey))
    o.append(box("kl_bulb", (0.26, 0.7, 0.05), (x, -4.55, 8.79), lamp))
    o.append(box("kl_glow", (0.5, 0.5, 0.02), (x, -4.55, 8.77), mat("kl_glow", "#fffbe0", emissive="#fffbe0", emissive_strength=2.5)))


def add_clutter(o, kinds, seed):
    """Two clutter items per frontage: one in each half of the 12 m slice, on the footpath strip."""
    rng = random.Random(seed)
    for half, kind in zip((-3.0, 3.0), kinds):
        if kind:
            CLUTTER[kind](o, half + rng.uniform(-0.8, 0.4), -1.3, rng)


# ============================================================================ near-verge set pieces
# BIG non-colliding shapes for the 10-30 m band (the bar's "side trains"): merged into special frontage
# variants (fr_*_bus / _lorry / _rk / _cont / _picket) in place of their usual verge clutter, so they
# cost nothing extra. Local frame as frontages: X along the road, -Y towards the carriageway; they sit
# on the green belt at y ~ -1.8 (world |x| ~ 4.8 with the frontage at 6.6).

def _sp_metro_bus(o):
    red = mat("sp_bus_red", "#e3262e"); white = mat("metro_white", "#f7f7f7"); dark = mat("cl_dark", "#1f1f22")
    y = -1.75
    o.append(box("bus_body", (11.0, 2.5, 2.4), (0, y, 1.55), red))
    o.append(box("bus_roof", (10.6, 2.3, 0.35), (0, y, 2.9), white))
    o.append(box("bus_skirt", (10.8, 2.4, 0.3), (0, y, 0.45), dark))
    o.append(atlas_quad("bus_livery", 10.4, 1.3, (0, y - 1.262, 1.85), "metro_side", '-Y', (3, 1)))
    for xx, face in ((5.52, '+X'), (-5.52, '-X')):
        o.append(atlas_quad("bus_end", 2.3, 1.2, (xx, y, 1.9), "metro_side", face, sub=(0, 0, 0.3, 1)))
    for xx in (-3.8, 3.8):
        o.append(cyl("bus_wheel", 0.48, 0.3, (xx, y - 1.1, 0.48), dark, rot=(90, 0, 0), verts=10))


def _sp_lorry(o):
    body = mat("ta_wood_hot", "#ffc400"); cab = mat("truck_cab", "#1f6fd1"); dark = mat("cl_dark", "#1f1f22")
    black = mat("outline_black", "#141414")
    y = -1.8
    o.append(box("lr_chassis", (10.0, 2.0, 0.35), (0, y, 0.8), mat("lr_chassis", "#4a4c52")))
    o.append(box("lr_cargo", (7.2, 2.3, 2.3), (-1.2, y, 2.15), body))
    o.append(atlas_quad("lr_side", 7.0, 2.0, (-1.2, y - 1.162, 2.15), "truck_a", '-Y', (2, 1)))
    o.append(atlas_quad("lr_rear", 2.2, 2.0, (-4.82, y, 2.15), "truck_front", '-X'))
    o.append(atlas_quad("lr_chamak", 7.2, 0.35, (-1.2, y - 1.163, 0.85), "chamak", '-Y', (3, 1)))
    for xx in (-4.8, 2.4):
        for zz in (1.0, 3.3):
            o.append(box("lr_edge", (0.1, 2.36, 0.1), (xx, y, zz), black))
    o.append(box("lr_cab", (2.4, 2.3, 2.0), (3.7, y, 1.9), cab))
    o.append(box("lr_taj", (2.8, 2.3, 0.7), (3.8, y, 3.25), mat("ta_crown", "#e0382b")))
    o.append(atlas_quad("lr_taj_art", 2.3, 0.62, (5.21, y, 3.25), "chamak", '+X'))
    o.append(atlas_quad("lr_door", 1.8, 1.0, (3.7, y - 1.162, 1.9), "qingqi", '-Y'))
    o.append(box("lr_glass", (0.06, 1.9, 0.8), (4.92, y, 2.3), mat("glass", "#8fd3ff", rough=0.2)))
    for xx in (-3.6, -1.6, 3.7):
        o.append(cyl("lr_wheel", 0.52, 0.34, (xx, y - 1.0, 0.52), dark, rot=(90, 0, 0), verts=10))


def _sp_containers(o):
    cols = [mat("cw_blue_c", "#3f7ee0"), mat("cw_red_c", "#e2473b"), mat("cw_orange_c", "#f59a36"), mat("cw_green_c", "#46bd6a")]
    y = -1.7
    for k, (x, z, c, reg) in enumerate(((-3.0, 1.3, 0, "banner_0"), (3.0, 1.3, 2, "mural_chalking"), (-0.5, 3.9, 3, "banner_1"))):
        o.append(box("sp_cont", (5.9, 2.4, 2.6), (x, y, z), cols[c]))
        o.append(atlas_quad("sp_cont_decal", 5.0, 1.3 if reg.startswith("banner") else 2.2, (x, y - 1.215, z), reg, '-Y'))
        for xx in (x - 2.95, x + 2.95):        # thin dark corner posts only (the old full-face slabs read as black boxes)
            for yy in (y - 1.17, y + 1.17):
                o.append(box("sp_cont_post", (0.14, 0.12, 2.64), (xx, yy, z), mat("outline_black", "#141414")))
    o.append(box("sp_flag_pole", (0.08, 0.08, 3.0), (2.2, y, 6.6), mat("gantry", "#6b7280")))
    o.append(box("sp_flag", (1.8, 0.04, 1.2), (3.1, y, 7.5), mat("flag_green", "#0f7a3d")))
    o.append(box("sp_flag_w", (0.45, 0.05, 1.2), (2.42, y, 7.5), mat("flag_white", "#ffffff")))


def _sp_picket(o):
    """Police picket: sandbag breastwork + a tall watch post with the bilingual police board and a flag."""
    sand = mat("sandbag", "#b39a6a"); sand2 = mat("sandbag2", "#9c8558"); steel = mat("gantry", "#6b7280")
    blue = mat("police_blue", "#1f4fd6"); white = mat("bar_white", "#ffffff")
    y = -1.7
    for row in range(3):
        for k in range(8):
            o.append(box("sb", (0.75, 0.5, 0.32), (-4.6 + k * 0.78 + (0.39 if row % 2 else 0), y - 0.6, 0.17 + row * 0.32), sand if (k + row) % 2 else sand2))
    for xx in (1.6, 3.4):
        for yy in (y - 0.6, y + 0.6):
            o.append(box("wt_leg", (0.14, 0.14, 4.4), (xx, yy, 2.2), steel))
    o.append(box("wt_cabin", (2.2, 1.6, 1.6), (2.5, y, 5.2), blue))
    o.append(box("wt_window", (1.8, 0.05, 0.6), (2.5, y - 0.82, 5.5), mat("glass", "#8fd3ff", rough=0.2)))
    o.append(atlas_quad("wt_sign", 2.1, 0.5, (2.5, y - 0.83, 4.75), "police_sign", '-Y'))
    o.append(box("wt_roof", (2.6, 2.0, 0.2), (2.5, y, 6.1), white))
    o.append(box("wt_light", (0.5, 0.3, 0.25), (2.5, y, 6.32), mat("siren_red", "#ff2a2a", emissive="#ff2a2a", emissive_strength=2)))
    o.append(box("wt_flagpole", (0.07, 0.07, 2.2), (3.5, y, 7.3), steel))
    o.append(box("wt_flag", (1.3, 0.04, 0.85), (2.83, y, 7.95), mat("flag_green", "#0f7a3d")))
    o.append(box("wt_flag_w", (0.33, 0.05, 0.85), (3.33, y, 7.95), white))


def _sp_rickshaw_queue(o):
    for k, x in enumerate((-4.4, -1.5, 1.4, 4.3)):
        _parked_rickshaw(o, x, -1.8, blue=(k % 2 == 1))


SETPIECES = {"bus": _sp_metro_bus, "lorry": _sp_lorry, "cont": _sp_containers, "picket": _sp_picket, "rk": _sp_rickshaw_queue}


# Frontages: one 12 m slice of street (building + its kerbside clutter) per tile per side, so the
# corridor is continuous and costs ONE draw call per side per tile. Local frame: X along the road
# (-6..6), front faces -Y, origin on the outer edge of the footpath (Track: x = +-7.2). Local y < 0 is
# the green belt (trees sit at y = -2.0 -> x ~ 5.2); the arcade/shopfront line is at y = 0..2.2.
FW = 11.8


def _frontage_common(o, rng, h):
    o.append(box("plinth", (12.0, 2.4, 0.16), (0, 1.0, 0.08), mat("fr_plinth", "#cbbd9f")))
    _roof_clutter(o, FW, 9.0, h, rng)


def _blade_sign(o, x, z, idx, y0):
    """A signboard sticking out perpendicular to the facade -- readable as you approach."""
    yc = y0 - 0.85
    o.append(box("blade_arm", (0.08, 1.6, 0.08), (x, y0 - 0.8, z + 0.6), mat("sign_frame", "#2b2b2b")))
    o.append(box("blade_back", (0.12, 1.3, 0.75), (x, yc, z), mat("sign_frame", "#2b2b2b")))
    o.append(atlas_quad("blade_a", 1.2, 0.68, (x + 0.07, yc, z), f"shop_{idx % 8}", '+X'))
    o.append(atlas_quad("blade_b", 1.2, 0.68, (x - 0.07, yc, z), f"shop_{(idx + 3) % 8}", '-X'))


def frontage_bluearea(idx, floors, region, wall_hex, trim_hex, tree_kind=None, setpiece=None, name=None):
    """Blue Area plaza: arcaded ground floor (piers + dark corridor + shop signs), office floors above,
    a rooftop signboard, a projecting blade sign, and optionally a street tree on the green belt."""
    rng = random.Random(300 + idx)
    fh = 3.3
    h = floors * fh
    wall = mat(f"frb_wall_{idx}", wall_hex); trim = mat(f"frb_trim_{idx}", trim_hex)
    y0 = 2.2
    o = [box("body", (FW, 9.0, h), (0, y0 + 4.5, h / 2), wall),
         box("parapet", (FW + 0.3, 9.3, 0.6), (0, y0 + 4.5, h + 0.3), trim),
         box("arcade_slab", (12.0, 2.3, 0.4), (0, 1.05, fh - 0.2), trim),
         box("arcade_shadow", (FW, 0.04, 0.5), (0, y0 - 0.03, fh - 0.62), mat("crevice", "#4a4440"))]
    o.append(atlas_quad("arcade", FW, fh, (0, y0 - 0.016, fh / 2), "fac_arcade", '-Y', (1, 1)))
    for k in range(5):
        o.append(box("pier", (0.45, 0.45, fh - 0.4), (-5.6 + k * 2.8, 0.25, (fh - 0.4) / 2), mat("pier", "#f1ece0")))
    o.append(box("sign_back", (FW, 0.14, 1.0), (0, -0.1, fh + 0.45), mat("sign_frame", "#2b2b2b")))
    o.append(atlas_quad("sign_l", FW / 2 - 0.2, 0.9, (-FW / 4, -0.18, fh + 0.45), f"shop_{idx % 8}", '-Y'))
    o.append(atlas_quad("sign_r", FW / 2 - 0.2, 0.9, (FW / 4, -0.18, fh + 0.45), f"shop_{(idx + 5) % 8}", '-Y'))
    o.append(atlas_quad("upper", FW, h - fh, (0, y0 - 0.016, fh + (h - fh) / 2), region, '-Y', (1, floors - 1)))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("side", 9.0, h - fh, (sx * (FW / 2 + 0.015), y0 + 4.5, fh + (h - fh) / 2), region, face, (1, floors - 1)))
    for f in range(2, floors):
        if f % 2 == 0:
            o.append(box("sunshade", (FW, 0.6, 0.12), (0, y0 - 0.3, f * fh + 0.1), trim))
    o.append(box("roof_sign_back", (7.0, 0.2, 1.6), (0, y0 + 0.4, h + 1.4), mat("sign_frame", "#2b2b2b")))
    o.append(atlas_quad("roof_sign", 6.8, 1.5, (0, y0 + 0.28, h + 1.4), f"shop_{(idx + 2) % 8}", '-Y'))
    for x in (-2.4, 2.4):
        o.append(box("roof_sign_leg", (0.15, 0.15, 1.2), (x, y0 + 0.5, h + 0.4), mat("sign_frame", "#2b2b2b")))
    _blade_sign(o, 5.4 if idx % 2 else -5.4, fh + 2.2, idx + 1, y0)
    if setpiece:
        SETPIECES[setpiece](o)
    else:
        if tree_kind == "pine":
            _pine_parts(o, (rng.uniform(-3, 3), -2.0))
        elif tree_kind:
            _canopy_tree(o, (rng.uniform(-3, 3), -2.0), tree_kind, 400 + idx)
        add_clutter(o, [("motorbikes", "news"), ("rickshaw", "motorbikes"), ("news", "thela"), ("thela", "rickshaw")][idx % 4], 900 + idx)
    _kerb_lamp(o, 5.6 if idx % 2 else -5.6)
    _frontage_common(o, rng, h)
    register(o, name or f"fr_bluearea_{idx}", vgrad=(0.68, h))


def frontage_market(idx, floors, region, wall_hex, trim_hex, awn_hex, tree_kind=None, containers=False, setpiece=None, name=None):
    """Jinnah Super / G-9 / Karachi Company market strip: rolling-shutter shops, striped awnings, stacked
    signboards, balconies with laundry, blade signs. containers=True puts the lockdown container stack
    in front of it (Srinagar Chokepoint), replacing the old separate wall + container props."""
    rng = random.Random(500 + idx)
    fh = 3.2
    h = floors * fh
    wall = mat(f"frm_wall_{idx}", wall_hex); trim = mat(f"frm_trim_{idx}", trim_hex)
    y0 = 1.2
    o = [box("body", (FW, 9.0, h), (0, y0 + 4.5, h / 2), wall),
         box("parapet", (FW + 0.3, 9.3, 0.5), (0, y0 + 4.5, h + 0.25), trim)]
    o.append(atlas_quad("shops", FW, fh * 0.8, (0, y0 - 0.016, fh * 0.4), "fac_shopfront", '-Y', (1, 1)))
    o.append(atlas_quad("upper", FW, h - fh, (0, y0 - 0.016, fh + (h - fh) / 2), region, '-Y', (1, floors - 1)))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("side", 9.0, h - fh, (sx * (FW / 2 + 0.015), y0 + 4.5, fh + (h - fh) / 2), region, face, (1, floors - 1)))
    # two rows of signboards: the bazaar look
    for row, z in enumerate((fh * 0.9, fh * 1.35)):
        for k in range(2):
            x = -FW / 4 + k * FW / 2 + (0.4 if row else 0)
            w = FW / 2 - (0.3 if row == 0 else 1.6)
            o.append(box("sb_back", (w + 0.1, 0.12, 0.95 if row == 0 else 0.8), (x, y0 - 0.1, z), mat("sign_frame", "#2b2b2b")))
            o.append(atlas_quad("sb", w, 0.85 if row == 0 else 0.7, (x, y0 - 0.17, z), f"shop_{(idx * 3 + row * 2 + k) % 8}", '-Y'))
    awn_a = mat(f"frm_awn_{idx}", awn_hex); awn_b = mat("awn_white", "#f7f7f7")
    o.append(box("awning_shadow", (FW, 0.04, 0.55), (0, y0 - 0.03, fh * 0.6), mat("crevice", "#4a4440")))
    for k in range(6):
        o.append(box("awning", (FW / 6 - 0.08, 1.4, 0.06), (-FW / 2 + (k + 0.5) * FW / 6, y0 - 0.7, fh * 0.74), awn_a if k % 2 else awn_b, rot=(-24, 0, 0)))
    for f in range(1, floors):
        o.append(box("balcony", (FW * 0.9, 0.8, 0.14), (0, y0 - 0.4, fh * f + 0.05), trim))
        rail = mat("rail_light", "#d5d9de")   # was a solid dark 0.85 m slab per floor: read as black bands
        o.append(box("rail", (FW * 0.9, 0.06, 0.08), (0, y0 - 0.78, fh * f + 0.9), rail))
        for k in range(6):
            o.append(box("rail_post", (0.06, 0.06, 0.8), (-FW * 0.45 + k * FW * 0.9 / 5, y0 - 0.78, fh * f + 0.5), rail))
        if rng.random() < 0.7:   # laundry
            for k in range(rng.randint(2, 4)):
                c = mat(f"laundry_{k}", ["#d6202b", "#f5c400", "#1f6fd1", "#ffffff", "#2f9e44"][k % 5])
                o.append(box("cloth", (0.5, 0.03, 0.6), (rng.uniform(-4.5, 4.5), y0 - 0.8, fh * f + 0.75), c))
    _blade_sign(o, -5.5 if idx % 2 else 5.5, fh * 1.8, idx + 4, y0)
    if setpiece:
        SETPIECES[setpiece](o)
    elif containers:
        cols = [mat("cw_blue_c", "#3f7ee0"), mat("cw_red_c", "#e2473b"), mat("cw_orange_c", "#f59a36"), mat("cw_green_c", "#46bd6a")]
        for k in range(2):
            x = -3.0 + k * 6.0
            c = cols[(idx + k) % 4]
            o.append(box("cont", (5.9, 2.4, 2.5), (x, -0.4, 1.25), c))
            o.append(atlas_quad("cont_mural", 5.6, 2.2, (x, -1.615, 1.25), ["mural_chalking", "mural_posters", "mural_cda"][(idx + k) % 3], '-Y'))
            if (idx + k) % 2 == 0:
                o.append(box("cont2", (5.9, 2.4, 2.5), (x + 0.3, -0.2, 3.75), cols[(idx + k + 1) % 4]))
        o.append(box("razor", (12.0, 0.1, 0.35), (0, -1.2, 2.7), mat("razor", "#9aa0a6")))
        o.append(box("razor_post", (0.1, 0.1, 0.1), (0, -1.2, 2.7), mat("razor", "#9aa0a6")))
        for half, kind in zip((-3.0, 3.0), [("barriers", "motorbikes"), ("donkey", "barriers"), ("barriers", "thela")][idx % 3]):
            CLUTTER[kind](o, half, -2.5, rng)
    elif tree_kind == "pine":
        _pine_parts(o, (rng.uniform(-3, 3), -2.0))
    elif tree_kind:
        _canopy_tree(o, (rng.uniform(-3, 3), -2.0), tree_kind, 600 + idx)
    if not containers and not setpiece:
        add_clutter(o, [("chai", "motorbikes"), ("donkey", None), ("thela", "motorbikes"), ("rickshaw", "chai")][idx % 4], 950 + idx)
    _frontage_common(o, rng, h)
    register(o, name or (f"fr_choke_{idx % 10}" if containers else f"fr_market_{idx}"), vgrad=(0.75, h))


def frontage_govt(idx, wide_lawn=True, setpiece=None, name=None):
    """Constitution Avenue: a low white government block (Secretariat style) set back behind a lawn,
    clipped hedge, white colonnade, flag pole. Open and bright -- no high-rises."""
    rng = random.Random(700 + idx)
    white = mat("gv_white", "#f5f2ea"); trim = mat("gv_trim", "#d9d3c4"); lawn = mat("gv_lawn", "#62a548")
    hedge = mat("hedge", "#3f7f35")
    yb = 7.0
    h = 9.0 if idx % 2 == 0 else 11.5
    o = [box("lawn", (12.0, yb, 0.14), (0, yb / 2, 0.07), lawn),
         box("hedge", (11.0, 0.6, 0.7), (0, 0.5, 0.35), hedge),
         box("walk", (2.0, yb - 1.0, 0.16), (0, yb / 2 + 0.5, 0.08), mat("gv_walk", "#e2d8c2")),
         box("body", (FW, 10.0, h), (0, yb + 5.0, h / 2), white),
         box("roofcap", (FW + 0.4, 10.4, 0.6), (0, yb + 5.0, h + 0.3), trim),
         box("podium", (FW + 0.4, 1.2, 0.8), (0, yb - 0.6, 0.4), trim)]
    floors = 2 if h < 10 else 3
    o.append(atlas_quad("fac", FW, h - 0.8, (0, yb - 0.016, 0.8 + (h - 0.8) / 2), "fac_govt", '-Y', (2, floors)))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("fac_s", 10.0, h - 0.8, (sx * (FW / 2 + 0.015), yb + 5.0, 0.8 + (h - 0.8) / 2), "fac_govt", face, (1, floors)))
    for k in range(6):   # giant-order colonnade
        o.append(box("col", (0.6, 0.6, h - 1.4), (-5.0 + k * 2.0, yb - 1.0, 0.8 + (h - 1.4) / 2), white))
    o.append(box("entab", (FW, 1.6, 0.8), (0, yb - 0.8, h - 0.4), trim))
    if idx % 2 == 0:
        o.append(cyl("flagpole", 0.07, 7.5, (4.5, 1.6, 3.75), mat("gantry", "#6b7280"), verts=6))
        o.append(box("flag", (1.6, 0.04, 1.05), (3.65, 1.6, 6.9), mat("flag_green", "#0f7a3d")))
        o.append(box("flag_w", (0.42, 0.05, 1.05), (4.36, 1.6, 6.9), mat("flag_white", "#ffffff")))
    lamp = mat("street_lamp", "#fff5c2", emissive="#fff5c2", emissive_strength=1.6)
    o.append(cyl("orn_lamp", 0.07, 3.6, (-4.5, 1.4, 1.8), mat("orn_black", "#22252a"), verts=6))
    o.append(sphere("orn_globe", 0.28, (-4.5, 1.4, 3.75), lamp, seg=8, rings=5))
    if rng.random() < 0.6:
        _canopy_tree(o, (rng.uniform(-2.5, 2.5), 3.4), rng.choice(["amaltas", "green", "kachnar"]), 800 + idx)
    if setpiece:
        SETPIECES[setpiece](o)
    elif idx % 2:
        add_clutter(o, ("rickshaw", None), 990 + idx)
    register(o, name or f"fr_govt_{idx}", vgrad=(0.72, h))


def frontages():
    frontage_bluearea(0, 7, "fac_office", "#e8dcc2", "#b99f78", "pine")
    frontage_bluearea(1, 12, "fac_glass_blue", "#dfe3e6", "#9aa6b2", None)
    frontage_bluearea(2, 5, "fac_market", "#efe3c8", "#2f7d4a", "amaltas")
    frontage_bluearea(3, 11, "fac_glass_teal", "#e9eceb", "#6f8f86", "jacaranda")
    frontage_market(0, 4, "fac_pastel", "#efbfa4", "#a85a3c", "#d6202b", "kachnar")
    frontage_market(1, 5, "fac_market", "#f1e6c8", "#2f7d4a", "#0f7a3d", None)
    frontage_market(2, 4, "fac_brick", "#b4583e", "#f2eee4", "#1f4fa3", "pine")
    frontage_market(3, 5, "fac_pastel", "#cfe1d6", "#4b7f63", "#f5a400", "amaltas")
    for k in range(3):
        frontage_market(10 + k, 3 + k % 2, ["fac_market", "fac_pastel", "fac_brick"][k], ["#efe3c8", "#e9c9a8", "#b4583e"][k], ["#2f7d4a", "#a85a3c", "#f2eee4"][k], ["#d6202b", "#1f4fa3", "#0f7a3d"][k], containers=True)
    for k in range(4):
        frontage_govt(k)
    # near-verge set-piece variants (same buildings, a big parked shape on the verge instead of clutter)
    frontage_bluearea(10, 7, "fac_office", "#e8dcc2", "#b99f78", setpiece="bus", name="fr_bluearea_bus")
    frontage_bluearea(11, 12, "fac_glass_blue", "#dfe3e6", "#9aa6b2", setpiece="lorry", name="fr_bluearea_lorry")
    frontage_bluearea(13, 11, "fac_glass_teal", "#e9eceb", "#6f8f86", setpiece="rk", name="fr_bluearea_rk")
    frontage_market(20, 4, "fac_pastel", "#efbfa4", "#a85a3c", "#d6202b", setpiece="lorry", name="fr_market_lorry")
    frontage_market(21, 5, "fac_market", "#f1e6c8", "#2f7d4a", "#0f7a3d", setpiece="rk", name="fr_market_rk")
    frontage_market(22, 4, "fac_brick", "#b4583e", "#f2eee4", "#1f4fa3", containers=True, setpiece="cont", name="fr_choke_cont")
    frontage_market(23, 3, "fac_market", "#efe3c8", "#2f7d4a", "#d6202b", containers=True, setpiece="picket", name="fr_choke_picket")
    frontage_market(24, 4, "fac_pastel", "#e9c9a8", "#a85a3c", "#1f4fa3", containers=True, setpiece="lorry", name="fr_choke_lorry")
    frontage_govt(4, setpiece="picket", name="fr_govt_picket")
    frontage_govt(5, setpiece="bus", name="fr_govt_bus")


if __name__ == "__main__":
    reset()
    faisal_mosque(); centaurus(); centaurus("landmark_centaurus", 10.0); pakistan_monument(); margalla_hills(); buildings(); tree(); palm(); pine()
    tree_amaltas(); tree_jacaranda(); frontages(); landmark_supreme_court()
    for i in range(3):
        billboard(i, i)
    metro_station(); container_yard(); overpass_sign(); lamp_bunting()
    tree_pipal()
    landmark_faisal(); landmark_monument(); landmark_parliament()
    landmark_dchowk_gate(); landmark_container_wall(); landmark_metro_bridge()
    export("scenery.glb", PROPS + SCREENS, bake=True)
