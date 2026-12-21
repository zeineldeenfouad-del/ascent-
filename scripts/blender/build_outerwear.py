"""Builds the shirts, jackets, coats, cardigan and vest into public/models/<garment>.glb.

Run:  blender --background --factory-startup --python scripts/blender/build_outerwear.py
Options:  ... -- [--only <garment>] [--preview <folder>]

Body and sleeves come from build_tshirt.py, trims shared with the hoodies from
build_tops.py; this file adds collars, lapels, plackets, buttons and quilting.
"""

import math
import os
import sys

from mathutils import Vector

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import build_tops as B
import build_tshirt as T

METAL = B.METAL
UP_Z = Vector((0, 0, 1))


# ---------------------------------------------------------------- trims

def top_of_front():
    return T.neck_height(0, True) - 0.008


def button(trim, bvh, x, y, radius=0.017, material=None, lift=0.026):
    material = T.ACCENT if material is None else material
    uv_layer = trim.loops.layers.uv.active
    centre = B.front_point(bvh, x, y, lift)
    for r, z, z_mid in ((radius, 0.0, 0.007),):
        ring = [trim.verts.new(T.bl(centre + Vector((r * math.cos(a / 14 * math.tau), r * math.sin(a / 14 * math.tau), z))))
                for a in range(14)]
        mid = trim.verts.new(T.bl(centre + Vector((0, 0, z_mid))))
        for i in range(14):
            f = trim.faces.new((mid, ring[i], ring[(i + 1) % 14]))
            f.material_index = material
            for loop in f.loops:
                loop[uv_layer].uv = (0, 0)


def panel(trim, bvh, rows, lift, material, thickness=0.006, across=14):
    """A patch of cloth on the front: rows of (y, left x, right x) from the bottom up."""
    grid = []
    for (y0, a0, b0), (y1, a1, b1) in zip(rows, rows[1:]):
        steps = max(2, int((y1 - y0) / 0.025))
        for k in range(steps):
            t = k / steps
            y, a, b = y0 + (y1 - y0) * t, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
            grid.append([B.front_point(bvh, a + (b - a) * j / across, y, lift) for j in range(across + 1)])
    y, a, b = rows[-1]
    grid.append([B.front_point(bvh, a + (b - a) * j / across, y, lift) for j in range(across + 1)])
    before = set(trim.faces)
    T.add_sheet(trim, grid, material, thickness=thickness)
    # planar UVs: the artwork carries across, and the weave is the same size as on the body
    B.planar(trim, [f for f in trim.faces if f not in before])


def outline(trim, bvh, points, lift=0.022, material=None, radius=0.0024):
    B.line(trim, bvh, points, T.STITCH if material is None else material, radius=radius, lift=lift)


def placket(trim, bvh, top, bottom, half=0.034, buttons=0, radius=0.015):
    panel(trim, bvh, [(bottom, -half, half), (top, -half, half)], 0.010, T.FRONT, across=4)
    for s in (-1, 1):
        outline(trim, bvh, [(s * half, bottom + (top - bottom) * k / 8) for k in range(9)], lift=0.014)
    for k in range(buttons):
        button(trim, bvh, 0.0, top - 0.06 - (top - bottom - 0.20) * k / max(1, buttons - 1), radius, lift=0.018)


def patch_pocket(trim, bvh, x, y, w, h, flap=False, press=False):
    """x, y: centre of the pocket mouth."""
    panel(trim, bvh, [(y - h, x - w * 0.36, x + w * 0.36), (y - h * 0.8, x - w / 2, x + w / 2), (y, x - w / 2, x + w / 2)],
          0.012, T.FRONT, across=8)
    outline(trim, bvh, [(x - w / 2, y), (x - w / 2, y - h * 0.8), (x - w * 0.36, y - h), (x + w * 0.36, y - h),
                        (x + w / 2, y - h * 0.8), (x + w / 2, y)], lift=0.016)
    if flap:
        edge = [(x - w * 0.54, y + 0.025), (x - w * 0.54, y - 0.035), (x, y - 0.065), (x + w * 0.54, y - 0.035),
                (x + w * 0.54, y + 0.025), (x - w * 0.54, y + 0.025)]
        panel(trim, bvh, [(y - 0.040, x - w * 0.54, x + w * 0.54), (y + 0.025, x - w * 0.54, x + w * 0.54)],
              0.024, T.FRONT, across=8)
        outline(trim, bvh, edge, lift=0.028)
        if press:
            button(trim, bvh, x, y - 0.025, 0.013, METAL, lift=0.030)


def welt(trim, bvh, start, end, material=None, radius=0.008):
    B.line(trim, bvh, [start, end], T.COLLAR if material is None else material, radius=radius, lift=0.012, thick=0.004)


def neck_ring(neck):
    pts = [p for p, _ in neck]
    start = min(range(len(pts)), key=lambda i: abs(pts[i].x) + (0 if pts[i].z > 0 else 9))
    pts = pts[start:] + pts[:start]
    return [pts[int(i * len(pts) / 120) % len(pts)] for i in range(121)]


def fold_collar(trim, bvh, neck, width=0.075, point=0.08, stand=0.045):
    """Turned-down collar that opens at the front."""
    ring = neck_ring(neck)
    base, fold, edge = [], [], []
    for i, p in enumerate(ring[5:-5], start=5):
        front = min(i, 120 - i) / 120
        tip = max(0.0, 1 - front / 0.20)
        radial = Vector((p.x, 0, p.z)).normalized()
        out = p + radial * (width + 0.05 * tip) + Vector((0, -0.015 - point * 1.5 * tip, 0))
        base.append(p + Vector((0, 0.004, 0)) + radial * 0.004)
        fold.append(p + Vector((0, stand, 0)) + radial * 0.008)
        edge.append(T.on_surface(bvh, out, 0.028))
    base, fold, edge = T.relax(base, 6), T.relax(fold, 8), T.relax(edge, 12)
    mid = [a.lerp(b, 0.5) + Vector((0, 0.016, 0)) for a, b in zip(fold, edge)]
    T.add_sheet(trim, [base, fold], T.COLLAR)
    T.add_sheet(trim, [fold, mid, edge], T.COLLAR, thickness=0.008, inner=T.COLLAR)
    T.add_band(trim, [(p, UP_Z) for p in edge], 0.004, 0.004, T.STITCH, closed=False)


def rib_collar(trim, neck, height=0.05):
    ring = neck_ring(neck)[2:-2]
    rows = [[Vector((p.x * (1 - 0.07 * k / 3), p.y + height * k / 3, p.z * (1 - 0.05 * k / 3))) for p in ring]
            for k in range(4)]
    T.add_sheet(trim, rows, T.COLLAR, thickness=0.016, inner=T.COLLAR)
    T.add_band(trim, [(p, UP_Z) for p in rows[-1]], 0.011, 0.011, T.ACCENT, ribs=60, closed=False, sides=10)


def lapels(trim, bvh, break_y, width=0.13, notch=True):
    """A V opening framed by notched lapels, laid over the closed front."""
    top = top_of_front()
    span = top - break_y
    opening = 0.155
    panel(trim, bvh, [(break_y, -0.004, 0.004), (top, -opening, opening)], 0.006, T.FRONT, thickness=0.003)
    for s in (-1, 1):
        inner = lambda y, s=s: s * opening * (y - break_y) / span
        steps = [(0.0, 0.004), (0.35, width * 0.55), (0.60, width * 0.85), (0.69, width), (0.73, width * 0.55 if notch else width),
                 (0.80, width * 0.92), (1.0, width * 0.45)]
        rows = []
        for t, w in steps:
            y = break_y + span * t
            a, b = inner(y), inner(y) + s * w
            rows.append((y, min(a, b), max(a, b)))
        panel(trim, bvh, rows, 0.020, T.COLLAR, thickness=0.008, across=6)
        outline(trim, bvh, [((r[2] if s > 0 else r[1]), r[0]) for r in rows], lift=0.024)


def back_band(trim, neck, material, radius=0.02):
    ring = neck_ring(neck)
    T.add_band(trim, [(p, UP_Z) for p in ring[26:-26]], radius, radius * 0.6, material, ribs=50, closed=False, sides=10)


def v_band(trim, bvh, break_y, opening=0.17):
    top = top_of_front()
    panel(trim, bvh, [(break_y, -0.004, 0.004), (top, -opening, opening)], 0.006, T.FRONT, thickness=0.003)
    for s in (-1, 1):
        B.line(trim, bvh, [(s * 0.20, 0.772), (s * (opening + 0.01), top), (s * 0.03, break_y), (s * 0.03, T.HEM_Y + 0.02)],
               T.COLLAR, radius=0.028, lift=0.016, ribs=60, thick=0.007)


def seams(trim, bvh, yoke=0.36, sides=0.0):
    outline(trim, bvh, [(x / 10, yoke - 0.02 * (1 - abs(x) / 4)) for x in range(-4, 5)], lift=0.004)
    if sides:
        for s in (-1, 1):
            outline(trim, bvh, [(s * sides, yoke), (s * sides * 0.82, T.HEM_Y + 0.09)], lift=0.004)


def sleeve_stripes(trim, bvh, offsets=(-0.22, 0.22)):
    for side in (-1, 1):
        a, b = T.mirror(T.SLEEVE_A, side), T.mirror(T.SLEEVE_B, side)
        out = (b - a).normalized().cross(Vector((0, 0, 1))).normalized()
        if out.x * side < 0:
            out = -out
        for angle in offsets:
            direction = out * math.cos(angle) + UP_Z * math.sin(angle)
            run = []
            for k in range(3, 24):
                t = k / 25
                radius = T.lerp_table(T.SLEEVE_SHAPE, t)[0]
                run.append((T.on_surface(bvh, a.lerp(b, t) + direction * (radius + 0.02), 0.004), UP_Z))
            T.add_band(trim, run, 0.008, 0.003, T.ACCENT, closed=False)


def cuff_buttons(trim, shell, bvh):
    for loop in B.cuff_loops(shell, 0.028):
        T.add_band(trim, T.surface_loop(bvh, loop), 0.028, 0.006, T.COLLAR, lift=0.003, sides=10)


def pockets_slanted(trim, bvh, x=0.27, y=None, material=None):
    y = T.HEM_Y + 0.36 if y is None else y
    for s in (-1, 1):
        welt(trim, bvh, (s * (x - 0.035), y + 0.09), (s * (x + 0.04), y - 0.09), material)


def belt(trim, shell, bvh, y, material, buckle=True):
    tmp = shell.copy()
    loop = T.ordered_loops(T.bisect(tmp, Vector((0, y, 0)), Vector((0, 1, 0)), lambda c: abs(c.x) < 0.56))[0]
    T.add_band(trim, T.surface_loop(bvh, loop), 0.036, 0.008, material, lift=0.012, sides=10)
    tmp.free()
    if buckle:
        frame = [(-0.055, y + 0.045), (0.055, y + 0.045), (0.055, y - 0.045), (-0.055, y - 0.045), (-0.055, y + 0.045)]
        B.line(trim, bvh, frame, METAL, radius=0.008, lift=0.034)


# ---------------------------------------------------------------- garments

def shirt(trim, shell, bvh, neck):
    placket(trim, bvh, top_of_front(), T.HEM_Y + 0.02, buttons=6)
    patch_pocket(trim, bvh, -0.245, 0.20, 0.19, 0.22)
    fold_collar(trim, bvh, neck)
    cuff_buttons(trim, shell, bvh)


def dress_shirt(trim, shell, bvh, neck):
    placket(trim, bvh, top_of_front(), T.HEM_Y + 0.02, half=0.030, buttons=7, radius=0.013)
    fold_collar(trim, bvh, neck, width=0.085, point=0.10, stand=0.052)
    cuff_buttons(trim, shell, bvh)


def flannel_shirt(trim, shell, bvh, neck):
    placket(trim, bvh, top_of_front(), T.HEM_Y + 0.02, half=0.040, buttons=5, radius=0.018)
    for s in (-1, 1):
        patch_pocket(trim, bvh, s * 0.25, 0.20, 0.21, 0.23, flap=True, press=True)
    fold_collar(trim, bvh, neck, width=0.082)
    cuff_buttons(trim, shell, bvh)


def jacket(trim, shell, bvh, neck):
    B.ribbing(trim, shell, bvh, 0.050, 0.045, T.COLLAR)
    B.zipper(trim, bvh, top_of_front(), T.HEM_Y + 0.02)
    B.stand_collar(trim, neck, 0.085)
    pockets_slanted(trim, bvh, material=METAL)
    sleeve_stripes(trim, bvh)


def varsity_jacket(trim, shell, bvh, neck):
    B.ribbing(trim, shell, bvh, 0.060, 0.055, T.COLLAR)
    for off in (0.038, 0.082):
        tmp = shell.copy()
        loop = T.ordered_loops(T.bisect(tmp, Vector((0, T.HEM_Y + off, 0)), Vector((0, 1, 0))))[0]
        T.add_band(trim, T.surface_loop(bvh, loop), 0.008, 0.003, T.ACCENT, lift=0.013)
        tmp.free()
    for k in range(6):
        button(trim, bvh, 0.0, top_of_front() - 0.07 - k * 0.235, 0.022, METAL)
    outline(trim, bvh, [(0.030, top_of_front() - 0.01), (0.030, T.HEM_Y + 0.12)], lift=0.006)
    pockets_slanted(trim, bvh, material=T.ACCENT)
    rib_collar(trim, neck)


def puffer_jacket(trim, shell, bvh, neck):
    B.ribbing(trim, shell, bvh, 0.040, 0.040, T.COLLAR, ribbed=False, lift=0.014)
    B.zipper(trim, bvh, top_of_front(), T.HEM_Y + 0.02)
    B.stand_collar(trim, neck, 0.12)
    pockets_slanted(trim, bvh, material=METAL)


def cardigan(trim, shell, bvh, neck):
    B.ribbing(trim, shell, bvh, 0.055, 0.052, T.COLLAR)
    v_band(trim, bvh, -0.02)
    back_band(trim, neck, T.COLLAR, 0.028)
    for k in range(4):
        button(trim, bvh, 0.0, -0.10 - k * 0.20, 0.022, lift=0.028)
    for s in (-1, 1):
        patch_pocket(trim, bvh, s * 0.27, -0.45, 0.20, 0.20)


def denim_jacket(trim, shell, bvh, neck):
    placket(trim, bvh, top_of_front(), T.HEM_Y + 0.10, half=0.042)
    for k in range(6):
        button(trim, bvh, 0.0, top_of_front() - 0.07 - k * 0.22, 0.020, METAL, lift=0.022)
    seams(trim, bvh, yoke=0.34, sides=0.21)
    for s in (-1, 1):
        patch_pocket(trim, bvh, s * 0.25, 0.22, 0.21, 0.22, flap=True, press=True)
    pockets_slanted(trim, bvh, x=0.30, material=T.STITCH)
    B.ribbing(trim, shell, bvh, 0.048, 0.035, T.COLLAR, ribbed=False)
    fold_collar(trim, bvh, neck, width=0.085)


def leather_jacket(trim, shell, bvh, neck):
    top = top_of_front()
    B.line(trim, bvh, [(0.17, top - 0.10), (0.09, -0.25), (0.06, T.HEM_Y + 0.03)], METAL, radius=0.012, lift=0.016, ribs=55)
    lapels(trim, bvh, 0.12, width=0.17)
    for s, y in ((-1, 0.18), (-1, -0.34), (1, -0.34)):
        welt(trim, bvh, (s * 0.17, y - 0.02), (s * 0.34, y + 0.09), METAL, radius=0.009)
    belt(trim, shell, bvh, T.HEM_Y + 0.05, T.COLLAR)
    for loop in B.cuff_loops(shell, 0.014):
        T.add_band(trim, T.surface_loop(bvh, loop), 0.014, 0.006, T.COLLAR, lift=0.003)
    fold_collar(trim, bvh, neck, width=0.09, point=0.06)


def bomber_jacket(trim, shell, bvh, neck):
    B.ribbing(trim, shell, bvh, 0.065, 0.058, T.COLLAR)
    B.zipper(trim, bvh, top_of_front(), T.HEM_Y + 0.13)
    pockets_slanted(trim, bvh, y=T.HEM_Y + 0.40)
    rib_collar(trim, neck, 0.055)
    # MA-1 utility pocket on the left sleeve
    a, b = T.mirror(T.SLEEVE_A, -1), T.mirror(T.SLEEVE_B, -1)
    for t0, t1, material, radius in ((0.22, 0.38, T.COLLAR, 0.030), (0.21, 0.23, METAL, 0.008)):
        run = []
        for k in range(8):
            t = t0 + (t1 - t0) * k / 7
            r = T.lerp_table(T.SLEEVE_SHAPE, t)[0]
            run.append((T.on_surface(bvh, a.lerp(b, t) + Vector((-0.4, 0, 1)).normalized() * (r + 0.03), 0.008), UP_Z))
        T.add_band(trim, run, radius, 0.008, material, closed=False)


def windbreaker(trim, shell, bvh, neck):
    B.ribbing(trim, shell, bvh, 0.028, 0.026, T.COLLAR, ribbed=False)
    B.zipper(trim, bvh, top_of_front(), T.HEM_Y + 0.02)
    panel(trim, bvh, [(T.HEM_Y + 0.05, 0.020, 0.075), (top_of_front() - 0.02, 0.020, 0.075)], 0.014, T.FRONT, across=4)
    outline(trim, bvh, [(0.075, T.HEM_Y + 0.05), (0.075, -0.2), (0.075, top_of_front() - 0.02)], lift=0.018)
    seams(trim, bvh, yoke=0.30)
    pockets_slanted(trim, bvh, material=METAL)
    B.hood(trim, neck)
    B.drawstrings(trim, bvh)


def blazer(trim, shell, bvh, neck):
    lapels(trim, bvh, -0.26)
    for y in (-0.32, -0.48):
        button(trim, bvh, 0.035, y, 0.022)
    outline(trim, bvh, [(0.004, -0.27), (0.03, -0.55), (0.11, T.HEM_Y + 0.02)], lift=0.006)
    welt(trim, bvh, (-0.34, 0.18), (-0.19, 0.20), radius=0.007)
    for s in (-1, 1):
        patch_pocket(trim, bvh, s * 0.28, -0.52, 0.19, 0.05, flap=True)
        outline(trim, bvh, [(s * 0.17, 0.10), (s * 0.20, -0.45)], lift=0.004)
    fold_collar(trim, bvh, neck, width=0.06, point=0.0)


def overcoat(trim, shell, bvh, neck):
    lapels(trim, bvh, -0.12, width=0.17)
    for s in (-1, 1):
        for y in (-0.24, -0.62):
            button(trim, bvh, s * 0.11, y, 0.024)
        welt(trim, bvh, (s * 0.24, -0.66), (s * 0.37, -0.88), radius=0.014)
    outline(trim, bvh, [(0.004, -0.13), (0.004, T.HEM_Y + 0.02)], lift=0.006)
    belt(trim, shell, bvh, -0.44, T.COLLAR)
    for loop in B.cuff_loops(shell, 0.09):
        T.add_band(trim, T.surface_loop(bvh, loop), 0.014, 0.006, T.COLLAR, lift=0.006)
    fold_collar(trim, bvh, neck, width=0.09, point=0.04)


def raincoat(trim, shell, bvh, neck):
    placket(trim, bvh, top_of_front(), T.HEM_Y + 0.03, half=0.048)
    for k in range(7):
        button(trim, bvh, 0.0, top_of_front() - 0.09 - k * 0.27, 0.019, METAL, lift=0.022)
    for s in (-1, 1):
        patch_pocket(trim, bvh, s * 0.29, -0.55, 0.22, 0.24, flap=True)
    seams(trim, bvh, yoke=0.30)
    B.ribbing(trim, shell, bvh, 0.028, 0.030, T.COLLAR, ribbed=False)
    B.hood(trim, neck, size=1.08)
    B.drawstrings(trim, bvh)


def vest(trim, shell, bvh, neck):
    tmp = shell.copy()
    loop = T.ordered_loops(T.bisect(tmp, Vector((0, T.HEM_Y + 0.045, 0)), Vector((0, 1, 0))))[0]
    T.add_band(trim, T.surface_loop(bvh, loop), 0.045, 0.008, T.COLLAR, lift=0.014, sides=10)
    tmp.free()
    B.zipper(trim, bvh, top_of_front(), T.HEM_Y + 0.02)
    B.stand_collar(trim, neck, 0.11)
    pockets_slanted(trim, bvh, material=METAL)


# ---------------------------------------------------------------- cloth

def quilted(pitch, depth):
    """Horizontal down-filled baffles across the body and around the arms."""
    def amount(p, _):
        if B.in_sleeve(p):  # never true on the vest
            wave = abs(math.sin(math.pi * B.sleeve_frame(p)[0] * 1.25 / pitch))
        else:
            wave = abs(math.sin(math.pi * (p.y - T.HEM_Y - 0.08) / pitch))
        fade = max(0.0, min(1.0, (0.66 - p.y) / 0.10))
        return depth * (wave ** 0.45 - 0.55) * fade
    return lambda bm: B.displace(bm, amount)


def coat(width, hem):
    """The torso carried down to a long hem with a slight flare."""
    rows = [(y, w * width, f * width * 1.04, b * width * 1.04) for y, w, f, b in T.TORSO[2:]]
    return [(hem - 0.08, 0.535, 0.215, 0.215), (hem, 0.530, 0.214, 0.214), (-0.95, 0.490, 0.198, 0.196)] + rows


def variants():
    common = dict(
        SLEEVE_A=B.ARM_A, SLEEVE_B=B.ARM_B, SLEEVE_SHAPE=B.arm(1.05, 1.0), CUT_X=0.58, ARMHOLE_MIN_Y=-1.0,
        SLEEVE_UV_RADIUS=0.12, SLEEVE_UV_SPAN=0.66, SLEEVE_UV_CENTRE=0.34, MUSCLE=0.08,
        PINCH=None, RIB_HEM=False, REMESH=0.018, NECK_FRONT=0.10, FOLDS=B.bunching(0.0035),
    )
    loose = T.armhole(1.04, 0.03)
    roomy = dict(
        TORSO=T.torso(1.09, 1.14), SLEEVE_SHAPE=B.arm(1.22, 1.08), ARMHOLE_CURVE=loose, ARMPIT_Y=loose[0][0],
        RIB_HEM=True,
    )
    vest_hole = [(0.06, 0.60), (0.14, 0.470), (0.26, 0.415), (0.46, 0.385), (0.62, 0.368), (0.90, 0.368)]
    shirting = dict(NECK_BAND=False, V_NECK=True, NECK_FRONT=0.17, NECK_RX=0.19)
    tailored = dict(NECK_BAND=False, V_NECK=True, NECK_FRONT=0.07)
    cuts = {
        "shirt": dict(shirting, TORSO=T.torso(1.0), EXTRAS=shirt),
        "dress_shirt": dict(shirting, TORSO=T.torso(0.97, 0.98), SLEEVE_SHAPE=B.arm(0.98, 0.98), EXTRAS=dress_shirt),
        "flannel_shirt": dict(shirting, TORSO=T.torso(1.05, 1.07), SLEEVE_SHAPE=B.arm(1.12, 1.05), EXTRAS=flannel_shirt,
                              FOLDS=B.bunching(0.005)),
        "jacket": dict(TORSO=T.torso(1.04, 1.08), SLEEVE_SHAPE=B.arm(1.10, 1.0), EXTRAS=jacket, RIB_HEM=True),
        "varsity_jacket": dict(roomy, EXTRAS=varsity_jacket),
        "puffer_jacket": dict(
            roomy, TORSO=T.torso(1.11, 1.22), SLEEVE_SHAPE=B.arm(1.36, 1.15), FOLDS=quilted(0.21, 0.040),
            REMESH=0.015, EXTRAS=puffer_jacket,
        ),
        "cardigan": dict(TORSO=T.torso(1.04, 1.06), EXTRAS=cardigan, FOLDS=B.knit_ribs, REMESH=0.015, RIB_HEM=True,
                         NECK_BAND=False, V_NECK=True, NECK_FRONT=0.05),
        "denim_jacket": dict(shirting, TORSO=T.torso(1.06, 1.10), SLEEVE_SHAPE=B.arm(1.13, 1.05), HEM_Y=-0.76,
                             EXTRAS=denim_jacket, RIB_HEM=True, FOLDS=B.bunching(0.005)),
        "leather_jacket": dict(tailored, TORSO=T.torso(1.02, 1.08), SLEEVE_SHAPE=B.arm(1.08, 1.0), HEM_Y=-0.80,
                               EXTRAS=leather_jacket, RIB_HEM=True, FOLDS=B.bunching(0.005)),
        "bomber_jacket": dict(roomy, HEM_Y=-0.80, FOLDS=B.bunching(0.007), EXTRAS=bomber_jacket),
        "windbreaker": dict(roomy, FOLDS=B.bunching(0.007), EXTRAS=windbreaker),
        "blazer": dict(tailored, TORSO=T.torso(1.02, 1.08), SLEEVE_SHAPE=B.arm(1.06, 1.05), HEM_Y=-0.96, EXTRAS=blazer,
                       RIB_HEM=True, FOLDS=B.bunching(0.002)),
        "overcoat": dict(tailored, TORSO=coat(1.07, -1.42), BOTTOM=-1.50, HEM_Y=-1.42, SLEEVE_SHAPE=B.arm(1.14, 1.10),
                         EXTRAS=overcoat, RIB_HEM=True, FOLDS=B.bunching(0.003)),
        "raincoat": dict(TORSO=coat(1.07, -1.38), BOTTOM=-1.46, HEM_Y=-1.38, SLEEVE_SHAPE=B.arm(1.18, 1.05),
                         EXTRAS=raincoat, RIB_HEM=True, FOLDS=B.bunching(0.006)),
        "vest": dict(
            # cut straight: a gilet does not follow the waist
            TORSO=[(y, 0.475 if y <= 0.45 else w, f, b) for y, w, f, b in T.torso(1.0, 1.16)], SLEEVELESS=True, ARMHOLE_CURVE=vest_hole, ARMPIT_Y=vest_hole[0][0],
            NECK_RX=0.21, NECK_BACK=0.035, FOLDS=quilted(0.20, 0.036), REMESH=0.015, EXTRAS=vest, RIB_HEM=True,
        ),
    }
    return {name: {**common, **cut} for name, cut in cuts.items()}


def build_all():
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    base = dict(vars(T))
    for name, cut in variants().items():
        if only and name != only:
            continue
        vars(T).update(base)
        vars(T).update(cut)
        T.main(name)


if __name__ == "__main__":  # build_extras.py imports the trims above
    build_all()
