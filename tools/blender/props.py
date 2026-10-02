"""Track props: trains, barriers, tunnel pieces, pillars, poles, ground.

Every prop is a single joined mesh whose origin is at ground level at the
*near* end (the end the runner reaches first).  Length runs along +Y in
Blender (= -Z in Three.js, the running direction).

Run: python3 tools/blender/props.py   -> public/models/props.glb
"""
import math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from lib import *

TRAIN_W = 2.0
TRAIN_H = 2.6
COACH_L = 12.0
RAMP_L = 6.0
PROPS = []
_cursor_x = 0.0


def register(objs, name, origin=(0, 0, 0), tex="grime", uv_scale=2.0, alpha=None, ao=True, flip=False, keep_uv=False):
    """Join parts into a prop, set origin, and shelve it to the side. flip: turn it 180 deg about Z."""
    global _cursor_x
    if tex == "atlas":
        plain_uv(objs)
    o = join(objs, name)
    if flip:
        from mathutils import Matrix
        o.data.transform(o.matrix_world.inverted() @ Matrix.Rotation(math.pi, 4, 'Z') @ o.matrix_world)
    set_origin(o, origin)
    o["tex"] = tex; o["uv_scale"] = uv_scale; o["ao"] = ao
    if keep_uv: o["keep_uv"] = True
    if alpha is not None: o["alpha"] = alpha
    _cursor_x += 6.0
    o.location = (_cursor_x, 0, 0)
    PROPS.append(o)
    return o


def collect(start_count):
    objs = all_mesh_objects()
    return [o for o in objs if o not in PROPS]


# ----------------------------------------------------------------------------
# Trains
# ----------------------------------------------------------------------------
def wheels(objs, y0, length, m, r=0.35, spacing=None):
    """Bogies for a rail vehicle."""
    for yy in (y0 + 1.6, y0 + length - 1.6):
        for sx in (-1, 1):
            for dy in (-0.55, 0.55):
                objs.append(cyl("wheel", r, 0.25, (sx * 0.85, yy + dy, r), m, rot=(0, 90, 0), verts=12))
        objs.append(box("bogie", (1.9, 1.6, 0.25), (0, yy, 0.55), m))


def train_passenger():
    """Pakistan Railways style coach: dark green with cream band and yellow lines."""
    green = mat("pr_green", "#1f6b3a")
    cream = mat("pr_cream", "#f3e6c4")
    yellow = mat("pr_yellow", "#f5c400")
    dark = mat("pr_dark", "#2b2b2b")
    glass = mat("glass", "#8fd3ff", rough=0.2)
    roof = mat("pr_roof", "#6d7a6f")
    o = []
    L = COACH_L
    # body
    o.append(box("body", (TRAIN_W, L - 0.4, 1.7), (0, L / 2, 1.55), green, bevel=0.06))
    o.append(box("band", (TRAIN_W + 0.02, L - 0.4, 0.55), (0, L / 2, 1.75), cream))
    o.append(box("line", (TRAIN_W + 0.03, L - 0.4, 0.06), (0, L / 2, 1.44), yellow))
    o.append(box("line2", (TRAIN_W + 0.03, L - 0.4, 0.06), (0, L / 2, 2.06), yellow))
    o.append(box("skirt", (TRAIN_W - 0.1, L - 0.6, 0.3), (0, L / 2, 0.75), dark))
    # roof (slightly rounded look with two boxes)
    o.append(box("roof", (TRAIN_W - 0.1, L - 0.4, 0.22), (0, L / 2, TRAIN_H - 0.11), roof, bevel=0.08))
    o.append(box("roof_top", (TRAIN_W - 0.7, L - 0.8, 0.10), (0, L / 2, TRAIN_H + 0.02), roof, bevel=0.04))
    # windows along each side
    n = 6
    for i in range(n):
        yy = 0.9 + i * (L - 1.4) / (n - 1) + 0.25
        for sx in (-1, 1):
            o.append(box("win", (0.05, 0.9, 0.5), (sx * (TRAIN_W / 2 + 0.005), yy, 1.78), glass))
    # doors at both ends
    for yy in (0.9, L - 0.9):
        for sx in (-1, 1):
            o.append(box("door", (0.05, 0.8, 1.5), (sx * (TRAIN_W / 2 + 0.01), yy, 1.45), dark))
    # end faces: headlight + coupling
    for yy, face in ((0.0, -1), (L, 1)):
        o.append(box("endplate", (TRAIN_W - 0.3, 0.12, 1.6), (0, yy + face * 0.1, 1.55), dark))
        o.append(cyl("lamp", 0.16, 0.08, (0, yy + face * 0.14, 2.1), yellow, rot=(90, 0, 0), verts=12))
        o.append(box("coupler", (0.3, 0.4, 0.25), (0, yy + face * 0.15, 0.6), dark))
    wheels(o, 0, L, dark)
    register(o, "train_passenger", tex="rust_metal", uv_scale=3.0)


def train_metro():
    """Islamabad Metro Bus: bright red, black window band with white pinstripe, bilingual livery (atlas)."""
    red = mat("metro_red", "#d6202b")
    white = mat("metro_white", "#f7f7f7")
    dark = mat("pr_dark", "#2b2b2b")
    glass = mat("glass_dark", "#1f2a36")
    grey = mat("metro_grey", "#9aa3ad")
    o = []
    L = COACH_L
    o.append(box("body", (TRAIN_W, L - 0.3, 1.9), (0, L / 2, 1.45), red, bevel=0.10))
    o.append(box("roof", (TRAIN_W - 0.15, L - 0.5, 0.35), (0, L / 2, TRAIN_H - 0.17), white, bevel=0.10))
    o.append(box("ac", (1.2, 2.2, 0.16), (0, L / 2, TRAIN_H + 0.05), grey, bevel=0.04))
    o.append(box("skirt", (TRAIN_W - 0.2, L - 0.5, 0.35), (0, L / 2, 0.55), dark))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("livery", L - 1.0, 1.25, (sx * (TRAIN_W / 2 + 0.012), L / 2, 1.75), "metro_side", face, (3, 1)))
    for yy, face in ((0.0, -1), (L, 1)):
        o.append(box("windshield", (TRAIN_W - 0.4, 0.06, 0.9), (0, yy + face * 0.02, 1.9), glass))
        o.append(box("bumper", (TRAIN_W - 0.1, 0.2, 0.3), (0, yy + face * 0.1, 0.65), dark))
        for sx in (-1, 1):
            o.append(box("headlight", (0.3, 0.06, 0.18), (sx * 0.65, yy + face * 0.03, 1.0), white))
    for yy in (1.8, L - 1.8):
        for sx in (-1, 1):
            o.append(cyl("wheel", 0.45, 0.3, (sx * 0.85, yy, 0.45), dark, rot=(0, 90, 0), verts=10))
    for sx in (-1, 1):
        o.append(box("mirror", (0.06, 0.18, 0.3), (sx * 1.2, 0.3, 1.95), dark))
    o.append(box("dest_sign", (1.2, 0.04, 0.3), (0, -0.02, 2.35), mat("dest_amber", "#ffb300", emissive="#ffb300", emissive_strength=1.2)))
    register(o, "train_metro", tex="atlas")


def train_freight():
    """Container flat-wagon: two 20ft-style containers, one on top of another."""
    dark = mat("pr_dark", "#2b2b2b")
    steel = mat("steel", "#5b6770")
    cols = [("cont_red", "#c8322b"), ("cont_blue", "#1f4fa3"), ("cont_orange", "#f08a1d"), ("cont_green", "#2a8c4a")]
    o = []
    L = COACH_L
    o.append(box("flatbed", (TRAIN_W, L - 0.4, 0.3), (0, L / 2, 0.95), steel))
    wheels(o, 0, L, dark)
    for i in range(2):
        yy = 0.3 + i * (L / 2) + L / 4 - 0.15
        cm = mat(*cols[i % 2])
        o.append(box("container", (TRAIN_W - 0.05, L / 2 - 0.5, 1.5), (0, yy, 1.1 + 0.75), cm, bevel=0.03))
        # corrugation ribs
        for k in range(6):
            ry = yy - (L / 4 - 0.6) + k * ((L / 2 - 1.2) / 5)
            for sx in (-1, 1):
                o.append(box("rib", (0.05, 0.12, 1.4), (sx * (TRAIN_W / 2 - 0.02), ry, 1.85), cm))
        o.append(box("cdoor", (TRAIN_W - 0.3, 0.06, 1.3), (0, yy - (L / 4 - 0.25) - 0.02, 1.85), dark))
    register(o, "train_freight", tex="rust_metal", uv_scale=3.0)


def train_ramp():
    """A short sloped module: lets the runner run up onto train roofs."""
    steel = mat("steel", "#5b6770")
    dark = mat("pr_dark", "#2b2b2b")
    yellow = mat("pr_yellow", "#f5c400")
    o = []
    L = 6.0
    # a wedge from ground (y=0) up to roof height at y=L; build as a scaled+rotated cube slab plus a solid below
    steps = 8
    for i in range(steps):
        y0 = i * L / steps
        h = (i + 1) * TRAIN_H / steps
        o.append(box("step", (TRAIN_W, L / steps + 0.02, h), (0, y0 + L / steps / 2, h / 2), steel))
    for i in range(steps):
        y0 = i * L / steps
        h = (i + 1) * TRAIN_H / steps
        o.append(box("stripe", (TRAIN_W + 0.02, 0.15, h + 0.01), (0, y0 + L / steps - 0.1, h / 2), yellow if i % 2 else dark))
    register(o, "train_ramp", tex="rust_metal", uv_scale=2.0)


# ----------------------------------------------------------------------------
# Barriers
# ----------------------------------------------------------------------------
def barrier_low():
    """Police-style red & white barrier - jump over (or roll? no: jump only). Height 1.0"""
    red = mat("bar_red", "#e0382b")
    white = mat("bar_white", "#f7f7f7")
    dark = mat("pr_dark", "#2b2b2b")
    o = []
    o.append(box("plank", (TRAIN_W, 0.14, 0.34), (0, 0, 0.78), white, bevel=0.02))
    for i in range(4):
        o.append(box("stripe", (0.24, 0.16, 0.36), (-0.75 + i * 0.5, 0, 0.78), red))
    o.append(box("plank2", (TRAIN_W, 0.10, 0.12), (0, 0, 0.40), white))
    for sx in (-1, 1):
        o.append(box("leg", (0.10, 0.10, 0.95), (sx * 0.92, 0, 0.48), dark))
        o.append(box("foot", (0.20, 0.50, 0.06), (sx * 0.92, 0, 0.03), dark))
    o.append(box("light", (0.18, 0.18, 0.12), (0, 0, 1.02), mat("amber", "#ffb300", emissive="#ffb300", emissive_strength=2.0)))
    register(o, "barrier_low", tex="rust_metal", uv_scale=1.5)


def barrier_high():
    """Overhead sign gantry - roll under. Solid from 1.55 up. """
    grey = mat("gantry", "#6b7280")
    green = mat("sign_green", "#0f7a3d")
    white = mat("bar_white", "#f7f7f7")
    o = []
    for sx in (-1, 1):
        o.append(box("post", (0.12, 0.12, 2.8), (sx * 1.0, 0, 1.4), grey))
    o.append(box("beam", (TRAIN_W + 0.3, 0.14, 0.14), (0, 0, 2.75), grey))
    o.append(box("board", (TRAIN_W, 0.10, 1.1), (0, 0, 2.15), green, bevel=0.02))
    o.append(box("board_frame", (TRAIN_W + 0.06, 0.06, 1.16), (0, 0.04, 2.15), white))
    # arrow + text-ish blocks
    o.append(box("arrow_shaft", (0.7, 0.03, 0.10), (-0.4, -0.07, 2.15), white))
    o.append(box("arrow_head", (0.25, 0.03, 0.25), (-0.05, -0.07, 2.15), white, rot=(0, 45, 0)))
    for i in range(3):
        o.append(box("txt", (0.45, 0.03, 0.08), (0.55, -0.07, 2.42 - i * 0.27), white))
    register(o, "barrier_high", tex="rust_metal", uv_scale=1.5)


def barrier_mid():
    """Police tape strung between two poles at head height - duck under (or super-jump)."""
    yellow = mat("tape_yellow", "#f5c400")
    dark = mat("pr_dark", "#2b2b2b")
    white = mat("bar_white", "#f7f7f7")
    o = []
    o.append(box("tape", (TRAIN_W, 0.04, 0.22), (0, 0, 1.62), yellow))
    for i in range(5):
        o.append(box("tape_txt", (0.18, 0.05, 0.10), (-0.8 + i * 0.4, 0, 1.62), dark))
    for sx in (-1, 1):
        o.append(cyl("pole", 0.05, 1.85, (sx * 0.95, 0, 0.93), white, verts=8))
        o.append(cyl("pole_base", 0.22, 0.08, (sx * 0.95, 0, 0.04), dark, verts=10))
        o.append(box("pole_stripe", (0.11, 0.11, 0.3), (sx * 0.95, 0, 1.2), mat("bar_red", "#e0382b")))
    register(o, "barrier_mid", tex="rust_metal", uv_scale=1.5)


def barrier_wall():
    """Concrete block wall - jump or roll impossible, must switch lane. (not used for lane-blocking alone)"""
    conc = mat("concrete", "#b9b4a6")
    red = mat("bar_red", "#e0382b")
    o = []
    o.append(box("block", (TRAIN_W, 0.9, 1.1), (0, 0.45, 0.55), conc, bevel=0.04))
    o.append(box("stripe", (TRAIN_W + 0.02, 0.06, 0.25), (0, 0.0, 0.7), red))
    register(o, "barrier_block", tex="plaster", uv_scale=1.5)


def bush():
    g1 = mat("bush1", "#3f9b3f")
    g2 = mat("bush2", "#2f7d34")
    pot = mat("pot", "#8b5a2b")
    o = []
    o.append(box("pot", (1.6, 0.8, 0.5), (0, 0, 0.25), pot, bevel=0.04))
    o.append(sphere("b1", 0.55, (-0.4, 0, 0.8), g1, seg=10, rings=6))
    o.append(sphere("b2", 0.6, (0.35, 0.05, 0.85), g2, seg=10, rings=6))
    o.append(sphere("b3", 0.45, (0, -0.1, 1.05), g1, seg=10, rings=6))
    register(o, "bush", tex="foliage", uv_scale=1.2)


def light_pole():
    """Signal pole standing between lanes - stumble if hit."""
    grey = mat("gantry", "#6b7280")
    red = mat("sig_red", "#ff2a2a", emissive="#ff2a2a", emissive_strength=2.5)
    green = mat("sig_green", "#2aff5a", emissive="#2aff5a", emissive_strength=1.5)
    dark = mat("pr_dark", "#2b2b2b")
    o = []
    o.append(cyl("pole", 0.07, 2.6, (0, 0, 1.3), grey, verts=10))
    o.append(cyl("base", 0.2, 0.15, (0, 0, 0.07), dark, verts=10))
    o.append(box("head", (0.34, 0.26, 0.7), (0, 0, 2.6), dark, bevel=0.03))
    o.append(cyl("l1", 0.1, 0.05, (0, -0.14, 2.78), red, rot=(90, 0, 0), verts=12))
    o.append(cyl("l2", 0.1, 0.05, (0, -0.14, 2.45), green, rot=(90, 0, 0), verts=12))
    register(o, "light_pole", tex="rust_metal", uv_scale=2.0)


# ----------------------------------------------------------------------------
# Tunnel & structural
# ----------------------------------------------------------------------------
def tunnel():
    """Tunnel section spanning all three lanes. Length 12. Open at both ends."""
    conc = mat("tunnel_conc", "#b9b1a2")
    inner = mat("tunnel_inner", "#d8d2c4")
    lamp = mat("tunnel_lamp", "#fff2b0", emissive="#fff2b0", emissive_strength=3.0)
    trim = mat("tunnel_trim", "#d9d3c5")
    o = []
    L = 12.0
    W = 8.4
    H = 4.6
    o.append(box("wall_l", (0.6, L, H), (-W / 2, L / 2, H / 2), conc))
    o.append(box("wall_r", (0.6, L, H), (W / 2, L / 2, H / 2), conc))
    o.append(box("ceiling", (W + 0.6, L, 0.6), (0, L / 2, H), conc))
    # inner dark lining
    o.append(box("lining_l", (0.05, L, H - 0.6), (-W / 2 + 0.33, L / 2, (H - 0.6) / 2), inner))
    o.append(box("lining_r", (0.05, L, H - 0.6), (W / 2 - 0.33, L / 2, (H - 0.6) / 2), inner))
    o.append(box("lining_c", (W - 0.6, L, 0.05), (0, L / 2, H - 0.32), inner))
    for i in range(3):   # two rows of strip lights: the underpass reads lit, not as a dark slab overhead
        for x in (-2.2, 2.2):
            o.append(box("lamp", (0.5, 2.6, 0.08), (x, 2 + i * 4, H - 0.36), lamp))
    o.append(atlas_quad("sign", 5.0, 1.25, (0, -0.04, H + 0.15), "road_4", '-Y'))
    strip = mat("tunnel_strip", "#ff7a1a", emissive="#ff7a1a", emissive_strength=1.5)
    strip2 = mat("tunnel_strip2", "#1fb2a6", emissive="#1fb2a6", emissive_strength=1.5)
    for sx in (-1, 1):
        o.append(box("strip", (0.06, L, 0.12), (sx * (W / 2 - 0.36), L / 2, 1.2), strip))
        o.append(box("strip2", (0.06, L, 0.12), (sx * (W / 2 - 0.36), L / 2, 2.6), strip2))
        for k in range(3):
            o.append(box("tg", (0.05, 1.6, 1.0), (sx * (W / 2 - 0.37), 2 + k * 4, 1.9), (mat("g_pink", "#e83e8c"), mat("g_yellow", "#ffcc33"), mat("g_teal", "#1fb2a6"))[k], bevel=0.1))
    o.append(box("trim", (W + 0.7, 0.3, 0.4), (0, 0.15, H + 0.2), trim))
    o.append(box("trim2", (W + 0.7, 0.3, 0.4), (0, L - 0.15, H + 0.2), trim))
    register(o, "tunnel", tex="atlas")


def pillar():
    """Overpass pillar standing in one lane. Deadly."""
    conc = mat("pillar_conc", "#a39d90")
    dark = mat("pr_dark", "#2b2b2b")
    yellow = mat("pr_yellow", "#f5c400")
    o = []
    o.append(box("shaft", (1.4, 1.4, 4.4), (0, 0.7, 2.2), conc, bevel=0.06))
    o.append(box("cap", (1.9, 1.9, 0.4), (0, 0.7, 4.6), conc))
    for i in range(4):
        o.append(box("stripe", (1.44, 1.44, 0.18), (0, 0.7, 0.3 + i * 0.36), yellow if i % 2 == 0 else dark))
    register(o, "pillar", tex="plaster", uv_scale=2.5)


def overpass():
    """Beam connecting pillars, spanning all lanes over head (decoration)."""
    conc = mat("pillar_conc", "#a39d90")
    rail = mat("gantry", "#6b7280")
    o = []
    o.append(box("deck", (11, 3.0, 0.5), (0, 1.5, 5.0), conc))
    o.append(box("rail1", (11, 0.1, 0.9), (0, 0.1, 5.7), rail))
    o.append(box("rail2", (11, 0.1, 0.9), (0, 2.9, 5.7), rail))
    register(o, "overpass", tex="plaster", uv_scale=3.0)


def station_platform():
    """Raised platform to the side of the tracks with a canopy - decoration."""
    conc = mat("plat_conc", "#cfc7b8")
    edge = mat("pr_yellow", "#f5c400")
    steel = mat("gantry", "#6b7280")
    canopy = mat("canopy", "#c9302c")
    o = []
    L = 24.0
    o.append(box("deck", (3.0, L, 1.0), (0, L / 2, 0.5), conc))
    o.append(box("edge", (0.25, L, 0.05), (-1.4, L / 2, 1.02), edge))
    for i in range(4):
        yy = 3 + i * 6
        o.append(cyl("post", 0.1, 3.4, (0.8, yy, 2.7), steel, verts=8))
    o.append(box("roof", (3.6, L, 0.15), (0.2, L / 2, 4.4), canopy))
    o.append(box("bench", (0.5, 1.8, 0.45), (1.0, L / 2, 1.22), steel))
    register(o, "station_platform", tex="plaster", uv_scale=3.0)


# ----------------------------------------------------------------------------
# Ground
# ----------------------------------------------------------------------------
def ground_tile():
    """One 3-lane track tile, 12 m long: gravel bed, sleepers, rails, kerbs."""
    gravel = mat("gravel", "#8f8578")
    sleeper = mat("sleeper", "#5a4634")
    rail = mat("rail", "#b8bcc2", rough=0.4, metal=0.6)
    kerb = mat("kerb", "#d9d3c5")
    o = []
    L = 12.0
    o.append(box("bed", (7.6, L, 0.2), (0, L / 2, -0.1), gravel))
    for lane in (-2.2, 0, 2.2):
        for i in range(10):
            o.append(box("sleeper", (1.6, 0.28, 0.08), (lane, 0.6 + i * 1.2, -0.02), sleeper))
        for sx in (-1, 1):
            o.append(box("rail", (0.08, L, 0.10), (lane + sx * 0.55, L / 2, 0.05), rail))
    for sx in (-1, 1):
        o.append(box("kerb", (0.5, L, 0.35), (sx * 4.05, L / 2, 0.05), kerb))
    register(o, "ground_tile", tex="asphalt", uv_scale=4.0)


def _wall(name, murals, base_col="#e9e1cf", seed=0):
    """12 m boundary wall (placed at x = +/-7.6, road-facing side = -X): plaster + brick base + cap,
    murals/chalking painted on as atlas decals, a bit of rain staining via vertex gradient."""
    import random
    rng = random.Random(seed)
    plaster = mat("wall_" + base_col, base_col)
    brick = mat("wall_brick", "#b4583e")
    o = []
    L = 12.0
    o.append(box("wall", (0.5, L, 3.0), (0, L / 2, 1.5), plaster))
    o.append(box("base", (0.6, L, 0.5), (0, L / 2, 0.25), brick))
    o.append(box("cap", (0.7, L, 0.18), (0, L / 2, 3.08), brick))
    for k in range(3):   # pilasters break up the long run
        o.append(box("pilaster", (0.62, 0.45, 3.2), (0, k * 6.0 + 0.2, 1.6), plaster))
    y = 0.8
    for reg in murals:
        w = 4.6
        o.append(atlas_quad("mural", w, w * 0.5, (-0.262, y + w / 2, 1.55 + rng.uniform(-0.1, 0.1)), reg, '-X'))
        y += w + 0.9
    register(o, name, tex="atlas")


def wall_segment():
    _wall("wall_segment", ["mural_chalking"], seed=1)


def container_stack():
    """Shipping containers stacked beside the track — a nod to the prototype."""
    cols = [mat("cont_red", "#c8322b"), mat("cont_blue", "#1f4fa3"), mat("cont_orange", "#f08a1d")]
    o = []
    for i, cm in enumerate(cols):
        o.append(box("cont", (2.4, 6.0, 2.4), (0, 3.0 + (i % 2) * 0.4, 1.2 + i * 2.4), cm, bevel=0.03))
    register(o, "container_stack", tex="rust_metal", uv_scale=3.0)



def wall_graffiti(idx):
    sets = [["mural_chalking", "mural_posters"], ["mural_cda", "mural_cda"], ["truck_b", "mural_chalking"], ["mural_posters", "mural_cda"]]
    cols = ["#ece4d2", "#f3efe6", "#e3d5b8", "#efe7d4"]
    _wall(f"wall_graffiti_{idx}", sets[idx], cols[idx], seed=10 + idx)


def lamp_post():
    grey = mat("gantry", "#6b7280")
    lamp = mat("street_lamp", "#fff5c2", emissive="#fff5c2", emissive_strength=2.0)
    o = [cyl("post", 0.09, 6.0, (0, 0, 3.0), grey, verts=6, r2=0.06),
         box("arm", (1.4, 0.1, 0.1), (-0.65, 0, 5.95), grey),
         box("head", (0.6, 0.3, 0.15), (-1.3, 0, 5.9), grey),
         box("bulb", (0.5, 0.24, 0.05), (-1.3, 0, 5.81), lamp),
         box("band", (0.22, 0.22, 0.5), (0, 0, 0.25), mat("lamp_band", "#f2c230"))]
    register(o, "lamp_post", tex="rust_metal", uv_scale=2.0)


def dhaba():
    """Roadside chai dhaba: blue tarpaulin awning on bamboo, counter with the steaming degchi,
    clay tandoor, two charpais and red plastic chairs, bilingual sign."""
    wood = mat("dh_wood", "#8b5a2b"); bamboo = mat("dh_bamboo", "#c8a46a")
    tarp = mat("dh_tarp", "#1f6fd1"); steel = mat("dh_steel", "#c9d1d9")
    clay = mat("dh_clay", "#b5714a"); rope = mat("dh_rope", "#e8d7a8"); chair = mat("dh_chair", "#d6202b")
    o = [box("counter", (2.6, 1.0, 1.0), (0, 0.6, 0.5), mat("dh_counter", "#2f7d4a")),
         box("top", (2.8, 1.2, 0.08), (0, 0.6, 1.04), steel),
         atlas_quad("counter_front", 2.4, 0.8, (0, 0.085, 0.5), "truck_b", '-Y')]
    for x, y in ((-1.6, -0.6), (1.6, -0.6), (-1.6, 1.4), (1.6, 1.4)):
        o.append(cyl("pole", 0.05, 2.7, (x, y, 1.35), bamboo, verts=5))
    o.append(box("tarp", (3.6, 2.4, 0.05), (0, 0.4, 2.65), tarp, rot=(-8, 0, 0)))
    o.append(box("sign_back", (1.8, 0.08, 0.9), (0, 1.35, 2.15), wood))
    o.append(atlas_quad("sign", 1.7, 0.85, (0, 1.30, 2.15), "dhaba_sign", '-Y'))
    o.append(cyl("degchi", 0.24, 0.32, (-0.7, 0.6, 1.24), steel, verts=8))
    o.append(cyl("stove", 0.3, 0.12, (-0.7, 0.6, 1.1), mat("dh_dark", "#2b2b2b"), verts=8))
    o.append(cyl("kettle", 0.14, 0.25, (-0.1, 0.7, 1.2), steel, verts=8))
    o.append(cyl("tandoor", 0.45, 0.9, (2.0, 1.0, 0.45), clay, verts=8, r2=0.35))
    for k, (x, y, a) in enumerate(((-1.0, -1.6, 8), (1.2, -1.9, -12))):   # charpais
        o.append(box("charpai_frame", (1.0, 1.9, 0.12), (x, y, 0.45), wood, rot=(0, 0, a)))
        o.append(box("charpai_weave", (0.86, 1.76, 0.04), (x, y, 0.52), rope, rot=(0, 0, a)))
        for lx in (-0.42, 0.42):
            for ly in (-0.85, 0.85):
                ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
                o.append(box("charpai_leg", (0.1, 0.1, 0.45), (x + lx * ca - ly * sa, y + lx * sa + ly * ca, 0.22), wood))
    for x in (0.4, 1.0):
        o.append(box("chair_seat", (0.45, 0.45, 0.06), (x, -0.6, 0.45), chair))
        o.append(box("chair_back", (0.45, 0.06, 0.45), (x, -0.4, 0.7), chair))
        o.append(box("chair_legs", (0.4, 0.4, 0.42), (x, -0.6, 0.21), chair))
    register(o, "dhaba", tex="atlas", flip=True)


def bench():
    wood = mat("dh_wood", "#8b5a2b")
    steel = mat("gantry", "#6b7280")
    o = [box("seat", (1.8, 0.5, 0.08), (0, 0, 0.45), wood), box("back", (1.8, 0.08, 0.5), (0, -0.25, 0.75), wood),
         box("leg1", (0.08, 0.5, 0.45), (-0.8, 0, 0.22), steel), box("leg2", (0.08, 0.5, 0.45), (0.8, 0, 0.22), steel)]
    register(o, "bench", tex="grime", uv_scale=1.0)


def rickshaw():
    """Qingqi: motorbike front + passenger cabin with canopy and fringe, green truck-art panels."""
    green = mat("rk_green", "#1f8f4a"); yellow = mat("pr_yellow", "#f5c400")
    dark = mat("pr_dark", "#2b2b2b"); chrome = mat("rk_chrome", "#d0d6dc"); seat = mat("rk_seat", "#7a1f2a")
    o = [box("cabin", (1.3, 1.6, 0.6), (0, -0.4, 0.75), green),
         box("seat_a", (1.2, 0.5, 0.25), (0, -0.85, 1.1), seat), box("seat_b", (1.2, 0.5, 0.25), (0, 0.05, 1.1), seat),
         box("canopy", (1.45, 2.0, 0.08), (0, -0.4, 2.0), yellow),
         box("fringe_l", (0.04, 2.0, 0.18), (-0.72, -0.4, 1.88), mat("rk_red", "#e0382b")),
         box("fringe_r", (0.04, 2.0, 0.18), (0.72, -0.4, 1.88), mat("rk_red", "#e0382b")),
         box("tank", (0.35, 0.7, 0.3), (0, 1.0, 0.9), green),
         box("bike_seat", (0.3, 0.6, 0.12), (0, 0.6, 1.0), dark),
         beam("fork", (0, 1.35, 1.25), (0, 1.75, 0.35), 0.06, chrome),
         box("handlebar", (0.8, 0.06, 0.06), (0, 1.35, 1.3), chrome),
         box("headlight", (0.2, 0.08, 0.2), (0, 1.45, 1.12), mat("headlamp", "#fff2b0", emissive="#fff2b0", emissive_strength=2)),
         cyl("wheel_f", 0.3, 0.14, (0, 1.75, 0.3), dark, rot=(0, 90, 0), verts=10),
         cyl("wheel_l", 0.3, 0.16, (-0.62, -0.5, 0.3), dark, rot=(0, 90, 0), verts=10),
         cyl("wheel_r", 0.3, 0.16, (0.62, -0.5, 0.3), dark, rot=(0, 90, 0), verts=10)]
    for x in (-0.68, 0.68):
        for y in (-1.3, 0.5):
            o.append(cyl("pole", 0.03, 0.9, (x, y, 1.55), chrome, verts=4))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("panel", 1.5, 0.55, (sx * 0.662, -0.4, 0.75), "qingqi", face))
    o.append(atlas_quad("back", 1.2, 0.55, (0, -1.213, 0.75), "chamak", '-Y'))
    register(o, "rickshaw", tex="atlas")


def rickshaw_cng():
    """Blue CNG auto-rickshaw: three-wheeler body with black canvas hood."""
    blue = mat("cng_blue", "#1f5fd1"); dark = mat("pr_dark", "#2b2b2b"); hood = mat("cng_hood", "#1e1f22")
    chrome = mat("rk_chrome", "#d0d6dc")
    o = [box("body", (1.3, 2.3, 0.75), (0, 0, 0.7), blue, bevel=0.08),
         box("nose", (0.9, 0.6, 0.9), (0, 1.25, 0.8), blue, bevel=0.1),
         box("hood", (1.35, 1.9, 0.9), (0, -0.15, 1.55), hood, bevel=0.12),
         box("windshield", (0.9, 0.05, 0.55), (0, 0.85, 1.45), mat("glass", "#8fd3ff", rough=0.2)),
         box("headlight", (0.22, 0.06, 0.18), (0, 1.56, 1.0), mat("headlamp", "#fff2b0", emissive="#fff2b0", emissive_strength=2)),
         cyl("wheel_f", 0.28, 0.16, (0, 1.2, 0.28), dark, rot=(0, 90, 0), verts=10),
         cyl("wheel_l", 0.28, 0.18, (-0.62, -0.7, 0.28), dark, rot=(0, 90, 0), verts=10),
         cyl("wheel_r", 0.28, 0.18, (0.62, -0.7, 0.28), dark, rot=(0, 90, 0), verts=10),
         box("bumper", (1.2, 0.1, 0.12), (0, -1.18, 0.45), chrome)]
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("panel", 1.6, 0.6, (sx * 0.662, -0.3, 0.72), "cng", face))
    register(o, "rickshaw_cng", tex="atlas")


def gantry():
    """Overhead catenary gantry spanning the three lanes."""
    steel = mat("gantry_steel", "#7d8791")
    dark = mat("pr_dark", "#2b2b2b")
    o = [cyl("post_l", 0.12, 6.0, (-4.1, 0, 3.0), steel, verts=8), cyl("post_r", 0.12, 6.0, (4.1, 0, 3.0), steel, verts=8),
         box("beam", (8.5, 0.14, 0.3), (0, 0, 5.9), steel), box("beam2", (8.5, 0.14, 0.14), (0, 0, 5.5), steel)]
    for i in range(8):
        o.append(box("truss", (0.08, 0.08, 0.45), (-3.5 + i * 1.0, 0, 5.7), steel))
    for lane in (-2.2, 0, 2.2):
        o.append(box("hanger", (0.06, 0.06, 0.3), (lane, 0, 5.72), dark))
    register(o, "gantry", tex="rust_metal", uv_scale=2.0)


def wires():
    """Overhead wires for one 12 m tile (3 lanes)."""
    dark = mat("wire", "#555e66")
    o = []
    for lane in (-2.2, 0, 2.2):
        o.append(box("wire", (0.025, 12.0, 0.025), (lane, 6.0, 5.6), dark))
    register(o, "wires", tex=None, ao=False)


def station_roof():
    """Big station canopy over all lanes (24 m) with steel columns outside the track."""
    red = mat("canopy", "#c9302c")
    white = mat("canopy_white", "#f4f4f4")
    steel = mat("gantry_steel", "#7d8791")
    glass = mat("glass", "#8fd3ff", rough=0.2)
    o = []
    L = 24.0
    for y in (2, 12, 22):
        o.append(cyl("col_l", 0.18, 6.4, (-4.2, y, 3.2), steel, verts=8))
        o.append(cyl("col_r", 0.18, 6.4, (4.2, y, 3.2), steel, verts=8))
    for i in range(6):
        c = red if i % 2 == 0 else white
        o.append(box("roof", (10.4, 4.0, 0.2), (0, 2 + i * 4, 6.6), c))
    o.append(box("skylight", (3.0, L - 1, 0.1), (0, L / 2, 6.75), glass))
    o.append(box("edge_l", (0.3, L, 0.5), (-5.2, L / 2, 6.45), steel))
    o.append(box("edge_r", (0.3, L, 0.5), (5.2, L / 2, 6.45), steel))
    register(o, "station_roof", tex="rust_metal", uv_scale=3.0)



# ----------------------------------------------------------------------------
# Islamabad road theme
# ----------------------------------------------------------------------------
def road_tile(variant="plain"):
    """3-lane road tile (12 m). The carriageway, green belt and footpath are single quads carrying the
    hand-painted road.png (lane paint, oil drips, tyre polish, patches, cracks, kerb AO); kerbs, hedges
    and flower beds are geometry. variant: plain | zebra | wires (overhead cable bundle + bunting on
    poles -- the cross-street clutter of a Pakistani bazaar road, same single draw call)."""
    kerb = mat("kerb_yellow", "#f0c02a"); kerb_stripe = mat("kerb_stripe", "#232323")   # black/yellow CDA kerb paint
    grass = mat("grass", "#5e9c40"); path = mat("footpath", "#cdb79a")
    hedge = mat("hedge", "#3f7f35"); marigold = mat("marigold", "#ff9a1a"); rose = mat("rosebed", "#e8366d")
    white = mat("paint_white", "#ffffff")
    o = []
    L = 12.0
    o.append(tex_quad("carriageway", 7.2, L, (0, L / 2, 0.0), (0.0005, 0.0005, 0.4995, 0.9995), '+Z'))
    for sx in (-1, 1):
        o.append(box("kerb", (0.4, L, 0.3), (sx * 3.8, L / 2, 0.05), kerb))
        for i in range(6):
            o.append(box("kstripe", (0.41, 1.0, 0.31), (sx * 3.8, 1.0 + i * 2.0, 0.05), kerb_stripe))
        o.append(box("grass", (2.0, L, 0.22), (sx * 5.0, L / 2, 0.0), grass))
        o.append(tex_quad("grass_top", 2.0, L, (sx * 5.0, L / 2, 0.112), (0.501, 0.0005, 0.749, 0.9995), '+Z'))
        o.append(box("hedge", (0.45, L * 0.2, 0.4), (sx * 5.0, L * 0.85, 0.3), hedge))   # short clipped hedge; the rest of the verge is for parked street life
        o.append(box("bed", (0.9, 1.3, 0.12), (sx * 5.1, L * 0.5, 0.15), marigold if sx > 0 else rose))
        o.append(box("path", (1.2, L, 0.24), (sx * 6.6, L / 2, 0.0), path))
        o.append(tex_quad("path_top", 1.2, L, (sx * 6.6, L / 2, 0.122), (0.751, 0.0005, 0.999, 0.97), '+Z'))
    if variant == "zebra":
        for k in range(9):
            o.append(box("zebra", (0.45, 2.6, 0.012), (-3.0 + k * 0.75, 6.0, 0.007), white))
        for yy in (4.2, 7.8):
            o.append(box("stop_line", (6.8, 0.25, 0.012), (0, yy, 0.007), white))
    if variant == "wires":
        pole = mat("wpole", "#7a7f86"); cable = mat("cable", "#1c1c1e"); tbox = mat("transformer", "#5b6b5a")
        green = mat("flag_green_lit", "#14a050", emissive="#0f7a3d", emissive_strength=0.6)
        white_f = mat("flag_white_lit", "#ffffff", emissive="#ffffff", emissive_strength=0.8)
        X = 7.0
        for sx in (-1, 1):
            o.append(cyl("pole", 0.13, 10.6, (sx * X, 4.0, 5.3), pole, verts=6, r2=0.09))
            o.append(box("crossarm", (1.2, 0.1, 0.1), (sx * (X - 0.3), 4.0, 10.2), pole))
        o.append(box("transformer", (0.7, 0.6, 1.0), (7.4, 4.0, 7.2), tbox))
        o.append(box("meter_bank", (0.25, 1.2, 0.8), (-7.25, 4.0, 3.2), mat("meters", "#d8d8d0")))
        n = 12
        for wire, (dz, sag, dy) in enumerate(((10.2, 1.0, 3.9), (10.0, 0.85, 4.1), (9.7, 0.9, 4.0))):
            pts = []
            for i in range(n + 1):
                t = i / n
                pts.append((-X + 2 * X * t, dy + 0.15 * math.sin(t * 6 + wire), dz - sag * (1 - (2 * t - 1) ** 2)))
            for i in range(n):
                o.append(beam("cable", pts[i], pts[i + 1], 0.035, cable))
            if wire == 1:   # bunting hangs off the middle cable
                for i in range(1, n):
                    (x0, y0, z0), (x1, y1, z1) = pts[i], pts[i + 1]
                    xm, ym, zm = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
                    if zm - 0.6 < 8.4:
                        continue
                    o.append(mesh_tri("pennant", [(xm - 0.3, ym, zm), (xm + 0.3, ym, zm), (xm, ym, zm - 0.6)], green if i % 2 else white_f))
        # one bundle sags lower towards the poles: the tangle
        for sx in (-1, 1):
            o.append(beam("tangle", (sx * X, 4.0, 9.6), (sx * (X - 2.2), 4.2, 9.2), 0.06, cable))
    name = {"plain": "road_tile", "zebra": "road_tile_zebra", "wires": "road_tile_wires"}[variant]
    plain_uv(o, at=(0.88, 0.995))
    register(o, name, tex="road", keep_uv=True, ao=False)   # 4-vertex quads: per-vertex AO would darken the whole carriageway from its kerb corners; kerb AO is painted in road.png


def mesh_tri(name, verts, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], [(0, 1, 2), (2, 1, 0)])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.uv_layers.new(name="UVMap")
    ob.data.materials.append(material)
    return ob


def container(idx):
    """40 ft shipping container placed along the lane: 12 m long, 2.0 wide, roof at 2.6. Ridable."""
    import random
    rng = random.Random(100 + idx)
    cols = [("cont_blue", "#1f4fa3"), ("cont_red", "#c8322b"), ("cont_orange", "#f08a1d"), ("cont_green", "#2a8c4a"), ("cont_maroon", "#7a2a3a"), ("cont_grey", "#7b8794")]
    name, hexc = cols[idx % len(cols)]
    cm = mat(name, hexc)
    # darker shade for rust patches / recesses
    r, g, b = int(hexc[1:3], 16), int(hexc[3:5], 16), int(hexc[5:7], 16)
    dark_hex = "#%02x%02x%02x" % (int(r * 0.55), int(g * 0.5), int(b * 0.45))
    cd = mat(name + "_dark", dark_hex)
    dark = mat("pr_dark", "#2b2b2b")
    rust = mat("rust", "#7a4a2a")
    white = mat("stencil_white", "#f2f2f2")
    o = []
    L = COACH_L
    o.append(box("body", (TRAIN_W, L - 0.1, TRAIN_H - 0.15), (0, L / 2, (TRAIN_H - 0.15) / 2 + 0.05), cm, bevel=0.03))
    o.append(box("roof", (TRAIN_W - 0.1, L - 0.3, 0.12), (0, L / 2, TRAIN_H - 0.06), cm))
    for k in range(4):   # roof ribs
        o.append(box("roof_rib", (TRAIN_W - 0.2, 0.08, 0.04), (0, 1.5 + k * 3.0, TRAIN_H + 0.02), cd))
    # corrugation ribs on both sides
    for k in range(8):   # corrugation ribs (was 13 + 48 rivets: invisible at phone scale, ~1.4k tris)
        ry = 0.6 + k * (L - 1.2) / 7
        for sx in (-1, 1):
            o.append(box("rib", (0.06, 0.12, TRAIN_H - 0.5), (sx * (TRAIN_W / 2 - 0.01), ry, TRAIN_H / 2), cm))
    for sx in (-1, 1):
        o.append(box("rail", (0.08, L, 0.08), (sx * (TRAIN_W / 2 - 0.02), L / 2, TRAIN_H - 0.02), dark))
        o.append(box("rail_b", (0.08, L, 0.12), (sx * (TRAIN_W / 2 - 0.02), L / 2, 0.11), dark))
        # rust patches
        for k in range(3):
            o.append(box("rust", (0.03, rng.uniform(0.4, 1.2), rng.uniform(0.2, 0.6)), (sx * (TRAIN_W / 2 + 0.035), rng.uniform(1.5, L - 1.5), rng.uniform(0.35, 1.2)), rust if k == 0 else cd))
        # stencil id plate (was an extruded text mesh: ~600 tris for a label nobody can read at speed)
        o.append(box("id_plate", (0.03, 1.4, 0.3), (sx * (TRAIN_W / 2 + 0.035), L * 0.7, 1.9), white))
    # corner castings + fork pockets
    for sx in (-1, 1):
        for yy in (0.15, L - 0.15):
            o.append(box("cast", (0.2, 0.2, 0.25), (sx * (TRAIN_W / 2 - 0.08), yy, 0.2), dark))
            o.append(box("cast_t", (0.2, 0.2, 0.25), (sx * (TRAIN_W / 2 - 0.08), yy, TRAIN_H - 0.15), dark))
    for yy in (L * 0.35, L * 0.65):
        o.append(box("fork_pocket", (TRAIN_W + 0.02, 0.4, 0.14), (0, yy, 0.22), dark))
    # doors at the near end with locking bars & hinges
    o.append(box("door", (TRAIN_W - 0.2, 0.05, TRAIN_H - 0.5), (0, 0.02, TRAIN_H / 2), cm))
    o.append(box("door_seam", (0.03, 0.06, TRAIN_H - 0.6), (0, -0.01, TRAIN_H / 2), dark))
    for x in (-0.55, -0.25, 0.25, 0.55):
        o.append(box("lockbar", (0.06, 0.08, TRAIN_H - 0.7), (x, -0.02, TRAIN_H / 2), dark))
        for zz in (0.5, TRAIN_H - 0.6):
            o.append(box("bracket", (0.12, 0.10, 0.10), (x, -0.03, zz), dark))
    for sx in (-1, 1):
        for zz in (0.6, 2.0):
            o.append(box("hinge", (0.08, 0.08, 0.16), (sx * (TRAIN_W / 2 - 0.06), -0.02, zz), dark))
    o.append(box("handle", (0.5, 0.06, 0.06), (0, -0.05, 1.1), dark))
    o.append(box("placard", (0.3, 0.02, 0.3), (0.6, -0.05, 1.7), mat("placard_orange", "#f08a1d")))
    # the containers that seal Islamabad's roads on protest days carry banners, flags and wall chalking
    decals = [("banner_0", "mural_chalking"), ("mural_posters", "banner_1"), ("banner_1", "banner_0"),
              ("mural_chalking", "mural_posters"), ("banner_0", "mural_cda"), ("mural_posters", "banner_0")][idx % 6]
    for sx, face in ((-1, '-X'), (1, '+X')):
        reg = decals[0 if sx < 0 else 1]
        hgt = 1.15 if reg.startswith("banner") else 1.45
        o.append(atlas_quad("decal", 4.6, hgt, (sx * (TRAIN_W / 2 + 0.05), L * (0.3 if sx < 0 else 0.55), 1.35), reg, face))
    register(o, f"container_{idx}", tex="atlas")


def container_truck():
    """Pakistani Bedford truck (12 m, roof ridable at 2.6 m like a container): truck-art cargo body
    painted on every side, chamak-patti strips and chains, a decorated cab at the far end."""
    body_m = mat("ta_wood_hot", "#ffc400"); dark = mat("truck_dark", "#2b2b2b")
    cab = mat("truck_cab", "#1f6fd1"); steel = mat("steel", "#5b6770")
    glass = mat("glass", "#8fd3ff", rough=0.2)
    o = []
    L = COACH_L
    bl = L - 3.2
    o.append(box("chassis", (TRAIN_W - 0.2, L - 0.4, 0.3), (0, L / 2, 0.75), steel))
    o.append(box("cargo", (TRAIN_W, bl, TRAIN_H - 0.95), (0, bl / 2 + 0.05, 0.95 + (TRAIN_H - 0.95) / 2), body_m))
    o.append(box("cargo_rim", (TRAIN_W + 0.06, bl, 0.12), (0, bl / 2 + 0.05, TRAIN_H - 0.06), mat("ta_red", "#d6202b")))
    black = mat("outline_black", "#141414")
    for sx in (-1, 1):       # dark corner posts + sill: a crisp outline round the painted body
        for yy in (0.05, bl + 0.05):
            o.append(box("edge_post", (0.1, 0.1, TRAIN_H - 0.9), (sx * (TRAIN_W / 2 + 0.02), yy, 0.95 + (TRAIN_H - 0.9) / 2), black))
        o.append(box("edge_sill", (0.1, bl, 0.1), (sx * (TRAIN_W / 2 + 0.02), bl / 2 + 0.05, 0.95), black))
    zc = 0.95 + (TRAIN_H - 0.95) / 2
    hh = TRAIN_H - 1.15
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("side_art", bl - 0.3, hh, (sx * (TRAIN_W / 2 + 0.012), bl / 2 + 0.05, zc), "truck_a" if sx < 0 else "truck_b", face, (2, 1)))
        o.append(atlas_quad("side_chamak", bl, 0.3, (sx * (TRAIN_W / 2 + 0.013), bl / 2 + 0.05, 0.8), "chamak", face, (4, 1)))
    # the rear panel the runner rides up to: poetry panel + hanging chain strip
    o.append(atlas_quad("rear_art", TRAIN_W - 0.15, hh, (0, 0.038, zc), "truck_front", '-Y'))
    o.append(atlas_quad("rear_chamak", TRAIN_W, 0.42, (0, 0.03, 0.66), "chamak", '-Y', (2, 1)))
    o.append(box("bumper", (TRAIN_W, 0.18, 0.22), (0, 0.1, 0.5), dark))
    for sx in (-1, 1):
        o.append(box("taillight", (0.24, 0.05, 0.14), (sx * 0.72, 0.0, 0.52), mat("tail_red", "#ff2a2a", emissive="#ff2a2a", emissive_strength=1.5)))
    # cab (far end) with the decorated wooden 'taj' crown, flush with the 2.6 m roof
    o.append(box("cab", (TRAIN_W, 2.6, 1.6), (0, L - 1.4, 1.5), cab, bevel=0.08))
    o.append(box("taj", (TRAIN_W, 2.9, 0.45), (0, L - 1.3, TRAIN_H - 0.22), mat("ta_crown", "#e0382b")))
    o.append(atlas_quad("taj_front", TRAIN_W, 0.42, (0, L + 0.21, TRAIN_H - 0.22), "chamak", '+Y', (2, 1)))
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(atlas_quad("door_art", 1.6, 0.9, (sx * (TRAIN_W / 2 + 0.012), L - 1.4, 1.3), "qingqi", face))
    o.append(box("windshield", (TRAIN_W - 0.4, 0.06, 0.7), (0, L - 0.1, 1.95), glass))
    o.append(box("grille", (1.4, 0.08, 0.6), (0, L - 0.08, 1.1), dark))
    for yy in (1.5, 3.0, L - 1.2):
        for sx in (-1, 1):
            o.append(cyl("wheel", 0.5, 0.35, (sx * 0.85, yy, 0.5), dark, rot=(0, 90, 0), verts=10))
    register(o, "container_truck", tex="atlas")


def army_jeep():
    """Olive army jeep, 5 m long, deadly. Origin at the front bumper (the side facing the runner)."""
    olive = mat("olive_dark_body", "#4a5a26")
    olive_dark = mat("olive_dark", "#3e4a27")
    dark = mat("pr_dark", "#2b2b2b")
    glass = mat("jeep_glass", "#9fc8e0", rough=0.2)
    steel = mat("steel", "#5b6770")
    sand = mat("jerrycan", "#8a7a45")
    o = []
    L = 5.0
    o.append(box("body", (2.0, L - 0.4, 0.9), (0, L / 2, 0.95), olive, bevel=0.06))
    o.append(box("hood", (1.9, 1.6, 0.5), (0, 1.0, 1.35), olive, bevel=0.06))
    o.append(box("hood_vent", (0.8, 0.5, 0.04), (0, 1.2, 1.62), olive_dark))
    o.append(box("cabin", (1.9, 2.4, 0.9), (0, 3.2, 1.85), olive, bevel=0.08))
    o.append(box("roof", (2.0, 2.6, 0.1), (0, 3.2, 2.35), olive_dark))
    o.append(box("rack", (1.6, 2.0, 0.06), (0, 3.4, 2.44), steel))
    for sx in (-1, 1):
        o.append(box("rack_rail", (0.05, 2.0, 0.12), (sx * 0.8, 3.4, 2.5), steel))
    o.append(box("jerrycan", (0.5, 0.25, 0.4), (-0.4, 3.9, 2.66), sand, bevel=0.03))
    o.append(box("jerrycan2", (0.5, 0.25, 0.4), (0.2, 3.9, 2.66), olive_dark, bevel=0.03))
    o.append(box("windshield", (1.7, 0.06, 0.7), (0, 2.0, 1.85), glass))
    o.append(box("ws_frame", (1.8, 0.08, 0.06), (0, 2.0, 2.22), olive_dark))
    o.append(box("grille", (1.2, 0.08, 0.5), (0, 0.24, 1.0), dark))
    for k in range(5):
        o.append(box("slat", (1.1, 0.06, 0.03), (0, 0.19, 0.82 + k * 0.09), steel))
    o.append(box("bumper", (2.1, 0.2, 0.25), (0, 0.15, 0.6), dark))
    for sx in (-1, 1):
        o.append(box("hook", (0.12, 0.2, 0.1), (sx * 0.7, 0.05, 0.62), steel))
        o.append(cyl("headlight", 0.2, 0.06, (sx * 0.7, 0.2, 1.15), mat("headlamp_hot", "#ffffff", emissive="#fff6c8", emissive_strength=4), rot=(90, 0, 0), verts=12))
        o.append(cyl("hl_rim", 0.18, 0.04, (sx * 0.7, 0.24, 1.15), dark, rot=(90, 0, 0), verts=12))
        o.append(box("win_side", (0.06, 1.6, 0.6), (sx * 0.96, 3.2, 1.9), glass))
        o.append(box("door_line", (0.02, 0.03, 0.9), (sx * 1.0, 3.2, 1.0), olive_dark))
        o.append(box("mirror_arm", (0.25, 0.04, 0.04), (sx * 1.1, 2.1, 1.75), dark))
        o.append(box("mirror", (0.06, 0.16, 0.2), (sx * 1.22, 2.1, 1.8), dark))
        o.append(box("step", (0.2, 1.4, 0.06), (sx * 1.05, 3.2, 0.5), dark))
        for yy in (1.1, 3.9):
            o.append(box("arch", (0.12, 1.3, 0.5), (sx * 0.98, yy, 0.85), olive_dark, bevel=0.05))
            o.append(cyl("wheel", 0.48, 0.4, (sx * 0.9, yy, 0.48), dark, rot=(0, 90, 0), verts=16))
            o.append(cyl("hubcap", 0.22, 0.42, (sx * 0.9, yy, 0.48), steel, rot=(0, 90, 0), verts=10))
    o.append(box("antenna", (0.04, 0.04, 1.6), (-0.8, 4.4, 3.0), dark))
    o.append(box("spare", (0.35, 0.9, 0.9), (0, L - 0.05, 1.2), dark, bevel=0.1))
    o.append(box("light_bar", (1.2, 0.3, 0.2), (0, 3.2, 2.6), mat("siren_blue", "#2a6bff", emissive="#2a6bff", emissive_strength=2)))
    o.append(box("light_bar_r", (0.4, 0.32, 0.22), (0.5, 3.2, 2.6), mat("siren_red", "#ff2a2a", emissive="#ff2a2a", emissive_strength=2)))
    o.append(text_mesh("ARMY", 0.26, (0, 1.1, 1.62), mat("stencil_white", "#f2f2f2"), rot=(0, 0, 180), extrude=0.005))
    register(o, "army_jeep", tex="rust_metal", uv_scale=2.0)


def dirt_ramp():
    """Plank-and-rubble ramp up onto a container roof (6 m)."""
    wood = mat("ramp_wood", "#a97c50")
    wood_dark = mat("ramp_wood_dark", "#7a5230")
    rubble = mat("rubble", "#8f8578")
    o = []
    L = RAMP_L if 'RAMP_L' in globals() else 6.0
    steps = 8
    for i in range(steps):
        y0 = i * L / steps
        h = (i + 1) * TRAIN_H / steps
        o.append(box("step", (TRAIN_W - 0.1, L / steps + 0.02, h), (0, y0 + L / steps / 2, h / 2), rubble))
    # planks on top
    for k in range(2):
        x = -0.5 + k * 1.0
        o.append(beam(f"plank_{k}", (x, 0.0, 0.03), (x, L, TRAIN_H + 0.03), 0.7, wood if k else wood_dark, thick2=0.08))
    register(o, "dirt_ramp", tex="grime", uv_scale=1.5)


def _prism(name, poly, y0, depth, material):
    """Extrude a 2D polygon (list of (x, z)) along +Y from y0 by depth into a closed prism."""
    import bmesh
    bm = bmesh.new()
    front = [bm.verts.new((x, y0, z)) for x, z in poly]
    back = [bm.verts.new((x, y0 + depth, z)) for x, z in poly]
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    n = len(poly)
    for i in range(n):
        bm.faces.new((front[i], front[(i + 1) % n], back[(i + 1) % n], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(material)
    return o


def _clip_x(poly, xmin, xmax):
    """Sutherland-Hodgman clip of a convex (x, z) polygon to xmin <= x <= xmax."""
    def clip(pts, inside, cross):
        out = []
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            ia, ib = inside(a), inside(b)
            if ia:
                out.append(a)
            if ia != ib:
                out.append(cross(a, b))
        return out
    def cross_at(x):
        def f(a, b):
            t = (x - a[0]) / (b[0] - a[0])
            return (x, a[1] + t * (b[1] - a[1]))
        return f
    poly = clip(poly, lambda p: p[0] >= xmin - 1e-9, cross_at(xmin))
    poly = clip(poly, lambda p: p[0] <= xmax + 1e-9, cross_at(xmax))
    return poly


def _striped_bar(prefix, width, height, depth, zc, red, white, n=8, shear=0.7):
    """Horizontal bar made of alternating red/white 45-degree parallelogram stripes."""
    out = []
    step = width / n
    sh = height * shear
    z0, z1 = zc - height / 2, zc + height / 2
    xmin, xmax = -width / 2, width / 2
    for i in range(-1, n + 1):
        x0 = xmin + i * step
        poly = [(x0, z0), (x0 + step, z0), (x0 + step + sh, z1), (x0 + sh, z1)]
        poly = _clip_x(poly, xmin, xmax)
        if len(poly) >= 3:
            out.append(_prism(f"{prefix}_s{i}", poly, -depth / 2, depth, red if i % 2 == 0 else white))
    return out


def police_barricade():
    """Red/white striped A-frame barricade with the blue bilingual ISLAMABAD POLICE panel - jump over.
    Same footprint as before (TRAIN_W wide, ~1 m tall); collider lives in Track.js."""
    red = mat("bar_red_hot", "#ff1f1f")
    white = mat("bar_white", "#ffffff")
    blue = mat("police_blue", "#1f4fd6")
    black = mat("outline_black", "#141414")
    o = []
    # black backing board + frame: a dark silhouette outline behind the red/white chevrons
    o.append(box("backing", (TRAIN_W + 0.08, 0.06, 0.74), (0, 0.07, 0.64), black))
    o.append(box("frame_top", (TRAIN_W + 0.12, 0.16, 0.06), (0, 0, 0.99), black))
    o.append(box("frame_bot", (TRAIN_W + 0.12, 0.16, 0.06), (0, 0, 0.30), black))
    o += _striped_bar("bar_top", TRAIN_W, 0.28, 0.12, 0.84, red, white)
    o += _striped_bar("bar_low", TRAIN_W, 0.24, 0.12, 0.44, red, white)
    for sx in (-1, 1):
        o.append(box("bar_cap", (0.05, 0.13, 0.26), (sx * (TRAIN_W / 2 - 0.02), 0, 0.84), white))
        o.append(box("bar_cap2", (0.05, 0.13, 0.22), (sx * (TRAIN_W / 2 - 0.02), 0, 0.44), white))
    o.append(box("sign", (1.42, 0.05, 0.36), (0, -0.05, 0.64), blue))
    o.append(atlas_quad("sign_face", 1.4, 0.35, (0, -0.077, 0.64), "police_sign", '-Y'))
    for sx in (-1, 1):
        x = sx * (TRAIN_W / 2 - 0.14)
        for sy in (-1, 1):
            o.append(beam("leg", (x, sy * 0.36, 0.03), (x, sy * 0.05, 1.02), 0.09, white))
        o.append(box("foot", (0.12, 0.84, 0.06), (x, 0, 0.03), white))
        o.append(box("apex", (0.12, 0.22, 0.08), (x, 0, 1.02), white))
        o.append(box("brace", (0.09, 0.50, 0.05), (x, 0, 0.30), white))
    register(o, "police_barricade", tex="atlas")


def road_closed_gantry():
    """Overhead bilingual ROAD CLOSED / سڑک بند ہے board - duck under."""
    grey = mat("gantry", "#6b7280")
    red = mat("bar_red", "#e0382b")
    o = []
    for sx in (-1, 1):
        o.append(box("post", (0.14, 0.14, 2.8), (sx * 1.0, 0, 1.4), mat("outline_black", "#141414")))
        for k in range(4):
            o.append(box("post_band", (0.16, 0.16, 0.3), (sx * 1.0, 0, 0.35 + k * 0.6), mat("plank_yellow", "#ffd400")))
    o.append(box("beam", (TRAIN_W + 0.3, 0.14, 0.14), (0, 0, 2.75), grey))
    o.append(box("board_outline", (TRAIN_W + 0.12, 0.08, 1.02), (0, 0.03, 2.15), mat("outline_black", "#141414")))
    o.append(box("board", (TRAIN_W, 0.10, 0.9), (0, 0, 2.15), mat("bar_red_hot", "#ff1f1f")))
    o.append(atlas_quad("board_face", TRAIN_W - 0.04, 0.5, (0, -0.055, 2.15), "closed_sign", '-Y'))
    for k in range(3):   # strip lights hanging off the beam: the board reads at speed
        o.append(box("flasher", (0.18, 0.08, 0.1), (-0.7 + k * 0.7, -0.06, 2.62), mat("flasher", "#ffb000", emissive="#ffb000", emissive_strength=2)))
    register(o, "road_closed_gantry", tex="atlas")


def cones():
    """Three fat traffic cones joined by a black/yellow plank across the lane - stumble.
    Same 0.8 m-deep, ~0.9 m-tall lane footprint as before; chunkier + higher contrast so it reads at 30 m."""
    orange = mat("cone_hot", "#ff5200")
    white = mat("bar_white", "#ffffff")
    black = mat("outline_black", "#141414")
    yellow = mat("plank_yellow", "#ffd400")
    o = []
    for x in (-0.65, 0.0, 0.65):
        o.append(box("base", (0.5, 0.5, 0.08), (x, 0, 0.04), black))
        o.append(cone("cone", 0.24, 0.05, 0.8, (x, 0, 0.46), orange, verts=10))
        o.append(cyl("band", 0.18, 0.1, (x, 0, 0.48), white, verts=10))
        o.append(cyl("band2", 0.12, 0.07, (x, 0, 0.67), white, verts=10))
    for k in range(6):   # striped plank resting on the cones
        o.append(box("plank", (TRAIN_W * 0.9 / 6, 0.08, 0.16), (-TRAIN_W * 0.45 + (k + 0.5) * TRAIN_W * 0.9 / 6, -0.2, 0.58), yellow if k % 2 else black))
    register(o, "cones", tex="grime", uv_scale=1.0)


def teargas():
    """Tear-gas canister spewing a yellow-green cloud at head height - duck under it."""
    steel = mat("gas_can", "#a7adb4", rough=0.4, metal=0.5)
    dark = mat("pr_dark", "#2b2b2b")
    gas1 = mat("gas1", "#d8e04a", alpha=0.85)
    gas2 = mat("gas2", "#c2cc3a", alpha=0.85)
    o = []
    o.append(cyl("can", 0.14, 0.5, (0.2, 0, 1.55), steel, rot=(0, 70, 0), verts=12))
    o.append(cyl("cap", 0.08, 0.1, (0.46, 0, 1.63), dark, rot=(0, 70, 0), verts=10))
    import random
    random.seed(5)
    for i in range(9):
        r = random.uniform(0.35, 0.7)
        o.append(sphere("gas", r, (random.uniform(-0.9, 0.9), random.uniform(-0.4, 0.4), 1.85 + random.uniform(-0.2, 0.5)), gas1 if i % 2 else gas2, seg=10, rings=6))
    register(o, "teargas", tex="grime", uv_scale=1.0, alpha=0.82, ao=False)


def tyre_stack():
    """Fruit thela (wooden hand-cart) parked in the lane - stumble obstacle. Kept the old name and the
    same ~1.9 x 1.0 x 0.7 m footprint so collisions, spawns and the tip-over hit animation are unchanged:
    painted truck-art sides, a pyramid of oranges and mangoes, bananas hung from the canopy pole."""
    wood = mat("thela_wood", "#8b5a2b"); dark = mat("pr_dark", "#2b2b2b")
    orange = mat("orange_hot", "#ff7300"); mango = mat("mango_hot", "#ffd21a"); banana = mat("banana", "#ffe14a")
    o = [box("bed", (1.8, 0.9, 0.12), (0, 0, 0.5), wood),
         box("crate", (1.7, 0.8, 0.14), (0, 0, 0.63), mat("crate", "#c79a5a")),
         box("skirt", (1.86, 0.96, 0.08), (0, 0, 0.24), mat("outline_black", "#141414"))]
    for sx, face in ((-1, '-X'), (1, '+X')):
        o.append(box("side", (0.04, 0.9, 0.24), (sx * 0.9, 0, 0.38), wood))
    for sy, face in ((-1, '-Y'), (1, '+Y')):
        o.append(box("panel", (1.8, 0.04, 0.24), (0, sy * 0.45, 0.38), mat("thela_green_hot", "#13c457")))
        o.append(atlas_quad("panel_art", 1.7, 0.24, (0, sy * 0.475, 0.38), "thela", face))
    for k in range(9):   # fruit pyramid (low-poly spheres)
        x = -0.6 + (k % 3) * 0.6 + (0.3 if k >= 6 else 0); y = -0.2 + (k // 3 % 2) * 0.4
        z = 0.78 + (0.12 if k >= 6 else 0)
        o.append(sphere("fruit", 0.16, (x, y if k < 6 else 0.0, z), orange if k % 2 else mango, seg=6, rings=4))
    for x in (-0.55, 0.55):
        o.append(cyl("wheel", 0.28, 0.08, (x, 0.48, 0.28), dark, rot=(90, 0, 0), verts=10))
        o.append(cyl("wheel_b", 0.28, 0.08, (x, -0.48, 0.28), dark, rot=(90, 0, 0), verts=10))
    o.append(cyl("pole", 0.025, 0.6, (0.85, 0.35, 0.95), wood, verts=4))
    for k in range(3):
        o.append(box("banana", (0.12, 0.08, 0.22), (0.85, 0.35 - 0.1 * k, 1.12), banana, rot=(0, 18 * (k - 1), 0)))
    o.append(beam("handle", (-0.9, 0, 0.55), (-1.25, 0, 0.75), 0.05, wood))
    register(o, "tyre_stack", tex="atlas")


def police_van():
    """Parked white police van with blue stripe - side decoration."""
    white = mat("van_white", "#f2f2f2")
    blue = mat("police_blue", "#1f3a93")
    dark = mat("pr_dark", "#2b2b2b")
    glass = mat("glass", "#8fd3ff", rough=0.2)
    o = [box("body", (2.0, 5.0, 1.4), (0, 2.5, 1.0), white, bevel=0.08), box("cab", (1.9, 1.4, 0.9), (0, 4.9, 0.95), white, bevel=0.08),
         box("stripe", (2.02, 5.0, 0.25), (0, 2.5, 1.0), blue), box("windshield", (1.7, 0.06, 0.6), (0, 5.6, 1.15), glass),
         box("lights", (1.0, 0.4, 0.2), (0, 2.5, 1.8), mat("siren_red", "#ff2a2a", emissive="#ff2a2a", emissive_strength=2))]
    for yy in (1.0, 4.5):
        for sx in (-1, 1):
            o.append(cyl("wheel", 0.4, 0.3, (sx * 0.9, yy, 0.4), dark, rot=(0, 90, 0), verts=14))
    register(o, "police_van", tex="rust_metal", uv_scale=2.0)


def flag_pole():
    green = mat("flag_green", "#0f7a3d")
    white = mat("flag_white", "#ffffff")
    steel = mat("gantry", "#6b7280")
    o = [cyl("pole", 0.06, 7.0, (0, 0, 3.5), steel, verts=8), box("flag", (0.06, 2.2, 1.4), (0, 1.1, 6.2), green), box("flag_white", (0.07, 0.55, 1.4), (0, 0.27, 6.2), white),
         sphere("moon", 0.35, (0, 1.3, 6.2), white, seg=12, rings=8, scale=(0.1, 1, 1))]
    register(o, "flag_pole", tex=None)


if __name__ == "__main__":
    reset()
    for fn in (
        # train_passenger,  # dead: unused in Track.js, not exported
        train_metro,
        # train_freight,    # dead: unused in Track.js, not exported
        # train_ramp,       # dead: unused in Track.js, not exported
        # barrier_low,      # dead: unused in Track.js, not exported
        # barrier_high,     # dead: 'barrier_high' obstacle type no longer exists (see Track.js)
        barrier_mid, barrier_wall,
        # bush,             # dead: unused in Track.js, not exported
        # light_pole,       # dead: unused in Track.js, not exported
        tunnel, pillar, overpass,
        # station_platform, # dead: unused in Track.js, not exported
        # ground_tile,      # dead: unused in Track.js, not exported
        wall_segment, container_stack,
        lamp_post, dhaba, bench, rickshaw, rickshaw_cng,
        # gantry,           # dead: unused in Track.js, not exported
        # wires,            # dead: unused in Track.js, not exported
        # station_roof,     # dead: unused in Track.js, not exported
        road_tile, container_truck, army_jeep, dirt_ramp, police_barricade, road_closed_gantry, cones, teargas, tyre_stack, police_van, flag_pole,
    ):
        fn()
    road_tile("zebra"); road_tile("wires")
    for i in range(4):
        wall_graffiti(i)
    for i in range(6):
        container(i)
    export("props.glb", PROPS, bake=True)
