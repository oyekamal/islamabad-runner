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


def register(objs, name, tex="atlas", uv_scale=2.0, ao=True, vgrad=None):
    global _cx
    if tex == "atlas":
        plain_uv(objs)
    o = join(objs, name)
    set_origin(o, (0, 0, 0))
    o["tex"] = tex; o["uv_scale"] = uv_scale; o["ao"] = ao
    if vgrad: o["vgrad"] = vgrad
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
    """Faisal Mosque (S=1 -> hall apex ~22 m, minarets ~40 m). The hall is a steep tent: four big
    triangular faces folded inwards along their middles, with vertical ribs, a short ridge on top;
    four THICK square pencil minarets with long cone tips standing well clear of the hall."""
    W = 16.0 * S
    cy = W / 2 + 1.0 * S
    o.append(box("court", (W * 2.3, W * 1.9, 0.5 * S), (0, cy, 0.25 * S), base_m))
    o.append(box("plinth", (W * 1.15, W * 1.15, 1.2 * S), (0, cy, 0.5 * S + 0.6 * S), shade))
    zb = 1.7 * S
    o.append(box("glass", (W * 0.9, W * 0.9, 2.6 * S), (0, cy, zb + 1.3 * S), glass))
    o.append(box("gallery", (W * 1.2, 2.5 * S, 3.2 * S), (0, cy - W * 0.62, zb + 1.6 * S), white))   # front portico
    zt = zb + 2.6 * S
    H = 19.0 * S
    R = W * 0.62
    ridge = 1.6 * S
    corners = [(-R, cy - R, zt), (R, cy - R, zt), (R, cy + R, zt), (-R, cy + R, zt)]
    apex_f = (0, cy - ridge, zt + H); apex_b = (0, cy + ridge, zt + H)
    o.append(_ribbed_tri("hall_f", corners[0], corners[1], apex_f, 10, white, shade, inset=0.22))
    o.append(_ribbed_tri("hall_r", corners[1], corners[2], apex_b, 10, shade, white, inset=0.22))
    o.append(_ribbed_tri("hall_b", corners[2], corners[3], apex_b, 10, white, shade, inset=0.22))
    o.append(_ribbed_tri("hall_l", corners[3], corners[0], apex_f, 10, shade, white, inset=0.22))
    o.append(mesh_from("hall_r2", [corners[1], apex_b, apex_f], [(0, 1, 2)], white, both=True))   # ridge fills
    o.append(mesh_from("hall_l2", [corners[3], apex_f, apex_b], [(0, 1, 2)], shade, both=True))
    o.append(cyl("finial", 0.15 * S, 2.6 * S, (0, cy, zt + H + 1.2 * S), gold, verts=6))
    o.append(torus("crescent", 0.6 * S, 0.12 * S, (0, cy, zt + H + 2.9 * S), gold, rot=(90, 0, 0), seg=12, ring=4))
    MH = 34.0 * S
    for sx in (-1, 1):
        for sy in (-1, 1):
            x = sx * W * 0.95; y = cy + sy * W * 0.95
            o.append(cyl("minaret", 1.05 * S, MH, (x, y, MH / 2), white, verts=4, r2=0.82 * S, smooth=False))
            o.append(cyl("minaret_band", 1.12 * S, 0.6 * S, (x, y, MH * 0.62), shade, verts=4, smooth=False))
            o.append(cone("tip", 0.84 * S, 0.0, 9.0 * S, (x, y, MH + 4.5 * S), white, verts=4, smooth=False))


def faisal_mosque():
    white = mat("fm_white", "#f8f6f0"); shade = mat("fm_shade", "#c9cdd6"); glass = mat("fm_glass", "#33506b")
    gold = mat("fm_gold", "#e8b923"); base_m = mat("fm_base", "#d8d0bf")
    o = []
    _faisal(o, 1.6, white, shade, glass, gold, base_m)
    register(o, "faisal_mosque", ao=False)


def landmark_faisal():
    """Trackside Faisal Mosque (one per lap in Faisal Avenue)."""
    white = mat("lf_white", "#f8f6f0"); shade = mat("lf_shade", "#c6cad4"); glass = mat("lf_glass", "#33506b")
    gold = mat("lf_gold", "#e8b923"); base_m = mat("lf_base", "#d8d0bf")
    o = []
    _faisal(o, 1.0, white, shade, glass, gold, base_m)
    register(o, "landmark_faisal", ao=False)


def _leaf_petal(name, ang, r0, r1, H, half0, outer, inner, thick, cy=0.0, z0=0.0, segs=8, cols=5, lean=1.4):
    """One Pakistan Monument petal: a thin curved leaf that rises and splays strongly OUTWARD
    (r grows faster than height), pointed at the tip. Outer face dark granite, inner face light."""
    verts, faces = [], []
    for side in (0, 1):
        for i in range(segs + 1):
            t = i / segs
            r = r0 + (r1 - r0) * (t ** lean) - side * thick * (1 - 0.7 * t)
            z = z0 + H * math.sin(t * math.pi / 2) ** 0.85
            half = half0 * math.sin(math.pi * (0.15 + 0.85 * t)) ** 0.7 * (1 - t ** 4) + 0.004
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
    p.data.materials.append(inner)
    half_faces = segs * cols
    for poly in p.data.polygons:
        if half_faces <= poly.index < 2 * half_faces:
            poly.material_index = 1
    return p


def _monument(o, S, granite, inner, grey, steel):
    """Pakistan Monument: four big petals (provinces) + three small (territories) opening outward like a
    blooming flower -- about twice as wide as it is tall -- on a round granite platform."""
    cy = 9.0 * S
    o.append(cyl("plinth", 11.0 * S, 0.8 * S, (0, cy, 0.4 * S), grey, verts=20))
    o.append(cyl("step", 9.0 * S, 0.4 * S, (0, cy, 1.0 * S), mat("pm_step", "#b8b2a6"), verts=20))
    z0 = 1.2 * S
    # two big petals open sideways (left/right of the road view), two front/back
    for k, a in enumerate((0, 90, 180, 270)):
        o.append(_leaf_petal(f"petal_{k}", math.radians(a + 45), 1.6 * S, 10.0 * S, 10.5 * S, math.radians(38), granite, inner,
                             0.35 * S, cy=cy, z0=z0, lean=1.5))
    for k, a in enumerate((0, 120, 240)):
        o.append(_leaf_petal(f"spetal_{k}", math.radians(a + 15), 0.9 * S, 4.6 * S, 6.4 * S, math.radians(40), granite, inner,
                             0.25 * S, cy=cy, z0=z0, segs=6, cols=4, lean=1.3))
    o.append(cone("star_col", 0.5 * S, 0.05 * S, 4.0 * S, (0, cy, z0 + 2.0 * S), steel, verts=5))


def pakistan_monument():
    o = []
    _monument(o, 1.4, mat("pm_granite", "#a8603f"), mat("pm_inner", "#f1c9a0"), mat("pm_grey", "#8a8f94"), mat("pm_steel", "#e3e6ea"))
    register(o, "pakistan_monument", ao=False)


def landmark_monument():
    o = []
    _monument(o, 1.0, mat("lm_granite", "#a8603f"), mat("lm_inner", "#f3cda6"), mat("lm_grey", "#8a8f94"), mat("lm_steel", "#e3e6ea"))
    register(o, "landmark_monument", ao=False)


def centaurus():
    """The Centaurus: three cylindrical towers (glass + pale stone bands) rising from a mall whose roof
    rolls in a long wave. Front (-Y) faces the road."""
    glass = mat("ct_glass", "#7fa9c4"); stone = mat("ct_stone", "#e4dccb"); mall = mat("ct_mall", "#d9dee4")
    roof = mat("ct_roof", "#b9c4ce"); dark = mat("ct_dark", "#36485a")
    o = [box("mall", (52, 24, 8), (0, 12, 4), mall),
         box("mall_glass", (50, 0.2, 4.5), (0, -0.05, 3.2), dark)]
    # wave roof: a strip of quads following a sine across the width
    N = 26
    verts, faces = [], []
    for i in range(N + 1):
        x = -27 + 54 * i / N
        z = 8.0 + 3.2 * (0.5 + 0.5 * math.sin(i / N * math.pi * 3 - 0.6))
        verts += [(x, -1.5, z), (x, 25.5, z)]
    for i in range(N):
        a = i * 2
        faces.append((a, a + 2, a + 3, a + 1))
    o.append(mesh_from("wave_roof", verts, faces, roof, both=True))
    fv = [(-27 + 54 * i / N, -1.5, 8.0) for i in range(N + 1)] + [v for i, v in enumerate(verts) if i % 2 == 0]
    ff = []
    for i in range(N):
        ff.append((i, i + 1, N + 2 + i, N + 1 + i))
    o.append(mesh_from("wave_front", fv, ff, mat("ct_roof_front", "#e8edf2"), both=True))
    for i, x in enumerate((-15, 0, 15)):
        h = 56 if i == 1 else 50
        bands = 9
        for b in range(bands):
            z = 11 + b * h / bands
            o.append(cyl("tower_glass", 5.0, h / bands * 0.84, (x, 12, z + h / bands * 0.42), glass, verts=16))
            o.append(cyl("tower_band", 5.15, h / bands * 0.16, (x, 12, z + h / bands * 0.92), stone, verts=16))
        o.append(cyl("tower_foot", 5.2, 3.0, (x, 12, 9.5), stone, verts=16))
        o.append(cyl("crown", 5.4, 2.6, (x, 12, 11 + h + 1.3), stone, verts=16))
    register(o, "centaurus", ao=False)


def margalla_hills():
    """Margalla Hills (~270 m wide skyline prop): low, ROUNDED, densely forested ridges -- dark forest
    green in front, softer blue-green behind -- with the Pir Sohawa mast and Daman-e-Koh viewpoint."""
    rng = random.Random(5)
    layers = [   # (y offset, base height, amplitude, colour_low, colour_high)
        (70, 36, 7, "#5f8a6c", "#7fa487"),
        (36, 28, 7, "#3f6e42", "#5c8b52"),
        (0, 17, 5, "#2e5c2f", "#4c7d3c"),
    ]
    o = []
    for li, (y, h0, amp, c_lo, c_hi) in enumerate(layers):
        lo = mat(f"hill_lo_{li}", c_lo); hi = mat(f"hill_hi_{li}", c_hi)
        N = 54
        ph = rng.uniform(0, 6)
        verts, faces = [], []
        for i in range(N + 1):
            x = -140 + 280 * i / N
            crest = h0 + amp * (0.7 * math.sin(i * 0.12 + ph) + 0.3 * math.sin(i * 0.31 + ph * 2))
            crest *= 1.0 - 0.6 * (abs(x) / 140) ** 4
            # rows: foot, lower slope, shoulder, crest -- a rounded (convex) profile, no crags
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
        # tree-crown bumps along the front crest (dense forest silhouette), merged in the same mesh
        if li == 2:
            fm = mat("forest_bump", "#355f30")
            for k in range(22):
                x = -120 + k * 11 + rng.uniform(-3, 3)
                i = (x + 140) / 280 * N
                crest = h0 + amp * (0.7 * math.sin(i * 0.12 + ph) + 0.3 * math.sin(i * 0.31 + ph * 2))
                crest *= 1.0 - 0.6 * (abs(x) / 140) ** 4
                o.append(blob("crown", rng.uniform(3, 5), (x, y + 1.5, crest - 1.0), fm, seed=200 + k, subdiv=1, scale=(1.4, 1.0, 0.7)))
    steel = mat("mast", "#e8e8e8"); red = mat("mast_red", "#d6202b")
    o.append(cyl("mast", 0.6, 14, (38, 38, 37), steel, verts=4, r2=0.15))
    o.append(box("mast_band", (1.0, 1.0, 1.0), (38, 38, 41), red))
    o.append(box("damanekoh", (8, 4, 2.2), (-30, 1, 17), mat("dk_white", "#f2efe6")))
    register(o, "margalla_hills", tex="foliage", uv_scale=10.0, ao=False)


def landmark_supreme_court():
    """Supreme Court of Pakistan: white marble block, deep vertical fins, a raised central bay with a
    flat projecting canopy, wide steps; lawns in front. Front (-Y) faces the road. ~40 x 16 m."""
    white = mat("sc_white", "#f4f1e8"); trim = mat("sc_trim", "#d8d2c2"); lawn = mat("sc_lawn", "#5f9c45")
    o = [box("lawn", (44, 14, 0.15), (0, -7, 0.07), lawn),
         box("steps", (16, 3, 0.8), (0, -1.5, 0.4), trim),
         box("wing", (40, 14, 10), (0, 7, 5), white),
         box("centre", (16, 15, 15), (0, 7.5, 7.5), white),
         box("canopy", (18, 4, 0.6), (0, -1.2, 13.2), white),
         box("roof", (41, 15, 0.6), (0, 7, 10.3), trim)]
    o.append(atlas_quad("wing_l", 12, 9, (-14, -0.02, 4.8), "fac_court", '-Y', (1, 3)))
    o.append(atlas_quad("wing_r", 12, 9, (14, -0.02, 4.8), "fac_court", '-Y', (1, 3)))
    o.append(atlas_quad("centre_f", 14, 12, (0, -0.52, 6.5), "fac_court", '-Y', (1, 4)))
    for k in range(6):
        o.append(box("col", (0.8, 0.8, 12.6), (-6.5 + k * 2.6, -2.8, 6.6), white))
    o.append(cyl("flagpole", 0.1, 6, (0, 7, 18), trim, verts=6))
    o.append(box("flag", (1.6, 0.05, 1.0), (0.85, 7, 20.4), mat("sc_flag", "#0f7a3d")))
    register(o, "landmark_supreme_court")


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
    d1 = mat("pine_dark", "#24502f"); d2 = mat("pine_mid", "#2f6438"); d3 = mat("pine_light", "#4d8a46")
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
    white = mat("lp_white", "#efece2"); trim = mat("lp_trim", "#cfc8b6"); flagm = mat("lp_flag", "#0f7a3d")
    o = [box("steps", (29, 2.0, 0.6), (0, -7.2, 0.3), trim),
         box("block", (28, 12, 8), (0, -1.0, 4.6), white),
         box("roofcap", (28.6, 12.6, 0.8), (0, -1.0, 9.0), trim),
         box("dark_band", (27.6, 0.1, 5.5), (0, -7.02, 4.6), mat("lp_shadow", "#7d7b74"))]
    for k in range(10):
        x = -12 + k * (24 / 9)
        o.append(cyl("column", 0.35, 7.0, (x, -6.2, 4.1), white, verts=8))
    o.append(box("entablature", (24, 1.0, 1.0), (0, -6.2, 8.0), trim))
    o.append(cyl("flagpole", 0.1, 4.0, (0, -1.0, 9.4 + 2.0), trim, verts=6))
    o.append(box("flag", (1.2, 0.05, 0.8), (0.65, -1.0, 9.4 + 3.5), flagm))
    o.append(box("flag_w", (0.3, 0.06, 0.8), (0.2, -1.0, 9.4 + 3.5), white))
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


# ============================================================================ broadleaf trees + frontages
def _canopy_tree(o, base, kind, seed):
    """Broadleaf street tree with a real clumped canopy, appended to o at base=(x, y). kind:
    amaltas (golden-shower: green + hanging yellow racemes), jacaranda (lilac), kachnar (pink-white),
    green (plain sukh-chain)."""
    rng = random.Random(seed)
    bx, by = base
    trunk = mat("bl_trunk", "#6e4a30")
    pal = {"amaltas": ("#3f8a3a", "#5aa646", "#ffd21f"), "jacaranda": ("#7c6bd6", "#9a86ea", "#5f9a46"),
           "kachnar": ("#e9a6c8", "#f4c9dc", "#5f9a46"), "green": ("#3a8a3c", "#5bb04c", "#2f7034")}[kind]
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
    d1 = mat("pine_dark", "#24502f"); d2 = mat("pine_mid", "#2f6438"); d3 = mat("pine_light", "#4d8a46")
    o.append(beam("trunk", (bx, by, 0), (bx + 0.4, by + 0.1, 8.0), 0.3, trunk))
    o.append(beam("limb_a", (bx + 0.28, by + 0.07, 5.6), (bx + 1.5, by + 0.4, 6.3), 0.12, trunk))
    for k, (c, r, m) in enumerate((((1.6, 0.4, 6.4), 1.1, d1), ((-1.0, -0.3, 7.0), 1.05, d1), ((0.4, 0.1, 7.9), 1.4, d2), ((0.2, -0.2, 8.9), 0.9, d3))):
        o.append(blob("pclump", r, (bx + c[0], by + c[1], c[2]), m, seed=60 + k, jitter=0.3, subdiv=1, scale=(1.45, 1.3, 0.5)))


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


def frontage_bluearea(idx, floors, region, wall_hex, trim_hex, tree_kind=None):
    """Blue Area plaza: arcaded ground floor (piers + dark corridor + shop signs), office floors above,
    a rooftop signboard, a projecting blade sign, and optionally a street tree on the green belt."""
    rng = random.Random(300 + idx)
    fh = 3.3
    h = floors * fh
    wall = mat(f"frb_wall_{idx}", wall_hex); trim = mat(f"frb_trim_{idx}", trim_hex)
    y0 = 2.2
    o = [box("body", (FW, 9.0, h), (0, y0 + 4.5, h / 2), wall),
         box("parapet", (FW + 0.3, 9.3, 0.6), (0, y0 + 4.5, h + 0.3), trim),
         box("arcade_slab", (12.0, 2.3, 0.4), (0, 1.05, fh - 0.2), trim)]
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
    if tree_kind == "pine":
        _pine_parts(o, (rng.uniform(-3, 3), -2.0))
    elif tree_kind:
        _canopy_tree(o, (rng.uniform(-3, 3), -2.0), tree_kind, 400 + idx)
    _frontage_common(o, rng, h)
    register(o, f"fr_bluearea_{idx}", vgrad=(0.75, h))


def frontage_market(idx, floors, region, wall_hex, trim_hex, awn_hex, tree_kind=None, containers=False):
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
    for k in range(6):
        o.append(box("awning", (FW / 6 - 0.08, 1.4, 0.06), (-FW / 2 + (k + 0.5) * FW / 6, y0 - 0.7, fh * 0.74), awn_a if k % 2 else awn_b, rot=(-24, 0, 0)))
    for f in range(1, floors):
        o.append(box("balcony", (FW * 0.9, 0.8, 0.14), (0, y0 - 0.4, fh * f + 0.05), trim))
        o.append(box("rail", (FW * 0.9, 0.06, 0.85), (0, y0 - 0.78, fh * f + 0.5), mat("rail", "#3a3f44")))
        if rng.random() < 0.7:   # laundry
            for k in range(rng.randint(2, 4)):
                c = mat(f"laundry_{k}", ["#d6202b", "#f5c400", "#1f6fd1", "#ffffff", "#2f9e44"][k % 5])
                o.append(box("cloth", (0.5, 0.03, 0.6), (rng.uniform(-4.5, 4.5), y0 - 0.8, fh * f + 0.75), c))
    _blade_sign(o, -5.5 if idx % 2 else 5.5, fh * 1.8, idx + 4, y0)
    if containers:
        cols = [mat("cw_blue", "#1f4fa3"), mat("cw_red", "#c8322b"), mat("cw_orange", "#e2771b"), mat("cw_green", "#2a8c4a")]
        for k in range(2):
            x = -3.0 + k * 6.0
            c = cols[(idx + k) % 4]
            o.append(box("cont", (5.9, 2.4, 2.5), (x, -0.4, 1.25), c))
            o.append(atlas_quad("cont_mural", 5.6, 2.2, (x, -1.615, 1.25), ["mural_chalking", "mural_posters", "mural_cda"][(idx + k) % 3], '-Y'))
            if (idx + k) % 2 == 0:
                o.append(box("cont2", (5.9, 2.4, 2.5), (x + 0.3, -0.2, 3.75), cols[(idx + k + 1) % 4]))
        o.append(box("razor", (12.0, 0.1, 0.35), (0, -1.2, 2.7), mat("razor", "#9aa0a6")))
    elif tree_kind == "pine":
        _pine_parts(o, (rng.uniform(-3, 3), -2.0))
    elif tree_kind:
        _canopy_tree(o, (rng.uniform(-3, 3), -2.0), tree_kind, 600 + idx)
    _frontage_common(o, rng, h)
    register(o, f"fr_choke_{idx % 10}" if containers else f"fr_market_{idx}", vgrad=(0.75, h))


def frontage_govt(idx, wide_lawn=True):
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
    register(o, f"fr_govt_{idx}", vgrad=(0.85, h))


def frontages():
    frontage_bluearea(0, 7, "fac_office", "#e8dcc2", "#b99f78", "pine")
    frontage_bluearea(1, 9, "fac_glass_blue", "#dfe3e6", "#9aa6b2", None)
    frontage_bluearea(2, 5, "fac_market", "#efe3c8", "#2f7d4a", "amaltas")
    frontage_bluearea(3, 8, "fac_glass_teal", "#e9eceb", "#6f8f86", "jacaranda")
    frontage_market(0, 4, "fac_pastel", "#efbfa4", "#a85a3c", "#d6202b", "kachnar")
    frontage_market(1, 5, "fac_market", "#f1e6c8", "#2f7d4a", "#0f7a3d", None)
    frontage_market(2, 4, "fac_brick", "#b4583e", "#f2eee4", "#1f4fa3", "pine")
    frontage_market(3, 5, "fac_pastel", "#cfe1d6", "#4b7f63", "#f5a400", "amaltas")
    for k in range(3):
        frontage_market(10 + k, 3 + k % 2, ["fac_market", "fac_pastel", "fac_brick"][k], ["#efe3c8", "#e9c9a8", "#b4583e"][k], ["#2f7d4a", "#a85a3c", "#f2eee4"][k], ["#d6202b", "#1f4fa3", "#0f7a3d"][k], containers=True)
    for k in range(4):
        frontage_govt(k)


if __name__ == "__main__":
    reset()
    faisal_mosque(); centaurus(); pakistan_monument(); margalla_hills(); buildings(); tree(); palm(); pine()
    tree_amaltas(); tree_jacaranda(); frontages(); landmark_supreme_court()
    for i in range(3):
        billboard(i, i)
    metro_station(); container_yard(); overpass_sign(); lamp_bunting()
    tree_pipal()
    landmark_faisal(); landmark_monument(); landmark_parliament()
    landmark_dchowk_gate(); landmark_container_wall(); landmark_metro_bridge()
    export("scenery.glb", PROPS + SCREENS, bake=True)
