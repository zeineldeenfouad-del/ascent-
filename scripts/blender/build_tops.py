"""Builds the long-sleeved family (long-sleeve tee, compression shirt, sweatshirt,
sweater, hoodies, fleece) into public/models/<garment>.glb.

Run:  blender --background --factory-startup --python scripts/blender/build_tops.py
Options:  ... -- [--only <garment>] [--preview <folder>]

The body and sleeves come from build_tshirt.py with a longer arm; this file adds
hoods, pockets, zips, ribbing and knit texture.
"""

import math
import os
import sys

from mathutils import Vector, noise

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import build_tshirt as T

METAL = len(T.MATERIALS)
T.MATERIALS = T.MATERIALS + ["metal"]

ARM_A = Vector((0.45, 0.52, 0.0))  # shoulder joint
ARM_B = Vector((0.80, -0.69, 0.02))  # wrist
ARM = [(0.0, 0.142, 0.134), (0.2, 0.130, 0.126), (0.45, 0.108, 0.104),
       (0.62, 0.100, 0.096), (0.84, 0.084, 0.080), (1.0, 0.068, 0.062)]


def arm(radius, cuff=None):
    """The sleeve, scaled; the wrist stays snug unless told otherwise."""
    cuff = cuff or radius
    return [(t, a * (radius + (cuff - radius) * t), b * (radius + (cuff - radius) * t)) for t, a, b in ARM]


# ---------------------------------------------------------------- print zones

def in_sleeve(c):
    if T.SLEEVELESS:
        return 0
    side = 1 if c.x > 0 else -1
    if c.y >= T.ARMPIT_Y:
        return side if abs(c.x) > T.lerp_table(T.ARMHOLE_CURVE, c.y)[0] else 0
    # below the armpit: whatever wraps the arm and stands clear of the body
    a, b = T.mirror(T.SLEEVE_A, side), T.mirror(T.SLEEVE_B, side)
    axis = b - a
    t = max(0.0, min(1.1, (c - a).dot(axis) / axis.length_squared))
    radius = max(T.lerp_table(T.SLEEVE_SHAPE, min(t, 1.0)))
    near = (c - (a + axis * t)).length < radius + 0.022
    return side if near and abs(c.x) > T.lerp_table(T.TORSO, c.y)[0] + 0.006 else 0


T.in_sleeve = in_sleeve


# ---------------------------------------------------------------- cloth texture

def sleeve_frame(p):
    side = 1 if p.x > 0 else -1
    a, b = T.mirror(T.SLEEVE_A, side), T.mirror(T.SLEEVE_B, side)
    axis = (b - a).normalized()
    t = (p - a).dot(axis) / (b - a).length
    r = p - a - axis * (p - a).dot(axis)
    out = axis.cross(Vector((0, 0, 1))).normalized()
    return t, math.atan2(r.z, r.dot(out))


def displace(bm, amount):
    bm.normal_update()
    moves = [(v, v.normal * amount(T.studio(v.co), T.studio(v.normal))) for v in bm.verts]
    for v, m in moves:
        v.co += m


def bunching(strength):
    """Fabric gathering at the elbow and above the cuff."""
    def amount(p, _):
        if not in_sleeve(p):
            return 0.0
        t, ang = sleeve_frame(p)
        near = math.exp(-((t - 0.52) / 0.11) ** 2) + 1.2 * math.exp(-((t - 0.87) / 0.08) ** 2)
        return strength * near * math.sin(t * 62 + 2.2 * math.sin(ang * 2))
    return lambda bm: displace(bm, amount)


def knit_ribs(bm):
    def amount(p, n):
        if in_sleeve(p):
            return 0.0028 * math.cos(sleeve_frame(p)[1] * 14)
        return 0.0032 * math.cos(p.x / 0.062 * math.tau) * min(1.0, abs(n.z) * 2)
    displace(bm, amount)


def sherpa(bm):
    displace(bm, lambda p, n: 0.0065 * noise.noise(p * 24) + 0.003 * noise.noise(p * 47))


# ---------------------------------------------------------------- trims

def planar(trim, faces):
    """Pockets cut from the front panel carry the artwork straight across."""
    uv_layer = trim.loops.layers.uv.active
    for f in faces:
        for loop in f.loops:
            p = T.studio(loop.vert.co)
            u = p.x / (2 * T.HALF_W) + 0.5
            v = (p.y - T.Y_MIN) / (T.Y_MAX - T.Y_MIN)
            loop[uv_layer].uv = (min(0.99, max(0.01, u)), 1 - min(0.99, max(0.01, v)))


def front_point(bvh, x, y, lift):
    hit = bvh.ray_cast(T.bl(Vector((x, y, 2.0))), T.bl(Vector((0, 0, -1))).normalized())
    if hit[0] is None:
        return T.on_surface(bvh, Vector((x, y, 0.3)), lift)
    return T.studio(hit[0]) + T.studio(hit[1]).normalized() * lift


def line(trim, bvh, points, material, radius=0.0024, lift=0.002, ribs=0, thick=None):
    """A band following front-facing (x, y) points."""
    fine = []
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        fine += [(x0 + (x1 - x0) * k / 10, y0 + (y1 - y0) * k / 10) for k in range(10)]
    fine.append(points[-1])
    loop = [(front_point(bvh, x, y, lift), Vector((0, 0, 1))) for x, y in fine]
    T.add_band(trim, loop, radius, thick or radius * 0.7, material, ribs=ribs, closed=False, sides=8)


def pocket(trim, bvh, rows, mouth):
    """rows: (y, inner x, outer x) from the bottom up."""
    grid = []
    for (y0, a0, b0), (y1, a1, b1) in zip(rows, rows[1:]):
        for k in range(8):
            t = k / 8
            y, a, b = y0 + (y1 - y0) * t, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
            grid.append([front_point(bvh, a + (b - a) * j / 24, y, 0.016) for j in range(25)])
    y, a, b = rows[-1]
    grid.append([front_point(bvh, a + (b - a) * j / 24, y, 0.016) for j in range(25)])
    before = set(trim.faces)
    T.add_sheet(trim, grid, T.FRONT, thickness=0.006)
    planar(trim, [f for f in trim.faces if f not in before])
    outline = ([(a, y) for y, a, _ in rows] + [(b, y) for y, _, b in reversed(rows)] + [(rows[0][1], rows[0][0])])
    line(trim, bvh, outline, T.STITCH, lift=0.020)
    for run in mouth:
        line(trim, bvh, run, T.COLLAR, radius=0.009, lift=0.019)


def kangaroo(trim, bvh, wide=1.0):
    low = T.HEM_Y + 0.11
    rows = [(low, -0.30 * wide, 0.30 * wide), (low + 0.19, -0.31 * wide, 0.31 * wide),
            (low + 0.40, -0.20 * wide, 0.20 * wide)]
    mouths = [[(s * 0.31 * wide, low + 0.19), (s * 0.20 * wide, low + 0.40)] for s in (-1, 1)]
    pocket(trim, bvh, rows, mouths)


def split_pockets(trim, bvh):
    low = T.HEM_Y + 0.11
    for s in (-1, 1):
        rows = [(low, s * 0.035, s * 0.30), (low + 0.19, s * 0.035, s * 0.31), (low + 0.38, s * 0.035, s * 0.19)]
        pocket(trim, bvh, rows, [[(s * 0.31, low + 0.19), (s * 0.19, low + 0.38)]])


def hood(trim, neck, size=1.0):
    pts = [p for p, _ in neck]
    start = min(range(len(pts)), key=lambda i: abs(pts[i].x) + (0 if pts[i].z > 0 else 9))
    pts = pts[start:] + pts[:start]
    if pts[len(pts) // 4].x < 0:
        pts = [pts[0]] + pts[:0:-1]
    count = 96
    base = [pts[int(i * len(pts) / count) % len(pts)] for i in range(count)] + [pts[0]]

    def through(front, side, back, a):
        # quadratic through the three key shapes; a runs from the chin to the nape
        return front * (2 * (a - 0.5) * (a - 1)) + side * (-4 * a * (a - 1)) + back * (2 * a * (a - 0.5))

    rows = [[] for _ in range(11)]
    for i, p in enumerate(base):
        u = i / count
        a = 2 * min(u, 1 - u)
        s = 1 if u <= 0.5 else -1
        edge = through(p + Vector((0, 0.012, 0.022)), Vector((s * 0.285 * size, 0.90 * size, 0.035)),
                       Vector((0, 0.80 + 0.25 * size, -0.13)), a)
        bulge = through(p + Vector((0, 0.008, 0.015)), Vector((s * 0.345 * size, 0.79, -0.07)),
                        Vector((0, 0.78 + 0.12 * size, -0.20 - 0.17 * size)), a)
        for k, row in enumerate(rows):
            t = k / 10
            q = p * (1 - t) ** 2 + bulge * (2 * t * (1 - t)) + edge * t ** 2
            q += Vector((0, 0.006 * noise.noise(q * 9), 0.008 * noise.noise(q * 7)))
            row.append(q)
    T.add_sheet(trim, rows, T.COLLAR, thickness=0.012, inner=T.LINING)
    rim = [(p, Vector((0, 0, 1))) for p in rows[-1][:-1]]
    T.add_band(trim, rim, 0.012, 0.010, T.COLLAR, sides=10)


def drawstrings(trim, bvh):
    top = T.neck_height(0, True) - 0.012
    for s in (-1, 1):
        run = [(s * 0.055, top), (s * 0.072, top - 0.10), (s * 0.064, top - 0.22), (s * 0.074, top - 0.33)]
        line(trim, bvh, run, T.COLLAR, radius=0.0075, lift=0.016, thick=0.006)
        line(trim, bvh, [run[-1], (s * 0.076, top - 0.385)], METAL, radius=0.0085, lift=0.017, thick=0.007)


def zipper(trim, bvh, top, bottom):
    length = top - bottom
    run = [(0.0, top - length * k / 8) for k in range(9)]
    for s in (-1, 1):
        line(trim, bvh, [(s * 0.022, y) for _, y in run], T.COLLAR, radius=0.010, lift=0.008, thick=0.004)
    line(trim, bvh, run, METAL, radius=0.010, lift=0.011, ribs=int(length * 45), thick=0.005)
    line(trim, bvh, [(0.0, top - 0.005), (0.0, top - 0.085)], METAL, radius=0.011, lift=0.022, thick=0.005)


def stand_collar(trim, neck, height):
    pts = [p for p, _ in neck]
    start = min(range(len(pts)), key=lambda i: abs(pts[i].x) + (0 if pts[i].z > 0 else 9))
    pts = pts[start:] + pts[:start]
    count = 120
    base = [pts[int(i * len(pts) / count) % len(pts)] for i in range(count)] + [pts[0]]
    rows = [[] for _ in range(6)]
    for p in base:
        for k, row in enumerate(rows):
            t = k / 5
            q = Vector((p.x * (1 - 0.14 * t), p.y + height * t, p.z * (1 - 0.10 * t)))
            row.append(q)
    T.add_sheet(trim, rows, T.COLLAR, thickness=0.012, inner=T.LINING)
    T.add_band(trim, [(p, Vector((0, 0, 1))) for p in rows[-1][:-1]], 0.009, 0.009, T.ACCENT, sides=10)
    front = [(row[0] + Vector((0, 0, 0.012)), Vector((0, 0, 1))) for row in rows]
    T.add_band(trim, front, 0.010, 0.005, METAL, ribs=8, closed=False, sides=8)


def cuff_loops(shell, off):
    for side in (-1, 1):
        end = T.mirror(T.SLEEVE_B, side)
        axis = (end - T.mirror(T.SLEEVE_A, side)).normalized()
        tmp = shell.copy()
        yield T.ordered_loops(T.bisect(tmp, end - axis * off, axis, lambda c, s=side: c.x * s > T.CUT_X))[0]
        tmp.free()


def ribbing(trim, shell, bvh, hem, cuff, material, ribbed=True, lift=0.004):
    """Wide bands hugging the hem (half-width hem) and wrists (half-width cuff)."""
    tmp = shell.copy()
    loop = T.ordered_loops(T.bisect(tmp, Vector((0, T.HEM_Y + hem, 0)), Vector((0, 1, 0))))[0]
    T.add_band(trim, T.surface_loop(bvh, loop), hem, 0.008, material, lift=lift, ribs=120 if ribbed else 0, sides=12)
    tmp.free()
    for loop in cuff_loops(shell, cuff):
        T.add_band(trim, T.surface_loop(bvh, loop), cuff, 0.007, material, lift=lift - 0.001, ribs=36 if ribbed else 0, sides=12)


# ---------------------------------------------------------------- garments

def longsleeve(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.012, 0.038, T.COLLAR)
    for off in (0.042, 0.056):
        tmp = shell.copy()
        loop = T.ordered_loops(T.bisect(tmp, Vector((0, T.HEM_Y + off, 0)), Vector((0, 1, 0))))[0]
        T.add_band(trim, T.surface_loop(bvh, loop), 0.0022, 0.0016, T.STITCH, lift=0.0015)
        tmp.free()


def compression(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.020, 0.020, T.ACCENT, ribbed=False)
    for s in (-1, 1):
        line(trim, bvh, [(s * 0.34, -0.84), (s * 0.29, -0.45), (s * 0.33, 0.0), (s * 0.42, 0.22)], T.ACCENT,
             radius=0.006, thick=0.002)


def sweatshirt(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.052, 0.050, T.COLLAR)
    top = T.neck_height(0, True) - 0.022
    line(trim, bvh, [(-0.055, top + 0.005), (0.0, top - 0.085), (0.055, top + 0.005)], T.STITCH, radius=0.0035)


def sweater(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.055, 0.052, T.COLLAR)


def hoodie(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.052, 0.050, T.COLLAR)
    kangaroo(trim, bvh)
    hood(trim, neck)
    drawstrings(trim, bvh)


def oversized_hoodie(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.055, 0.055, T.COLLAR)
    kangaroo(trim, bvh, wide=1.15)
    hood(trim, neck, size=1.1)
    drawstrings(trim, bvh)


def zip_hoodie(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.050, 0.048, T.COLLAR)
    split_pockets(trim, bvh)
    zipper(trim, bvh, T.neck_height(0, True) - 0.015, T.HEM_Y + 0.02)
    hood(trim, neck)
    drawstrings(trim, bvh)


def fleece(trim, shell, bvh, neck):
    ribbing(trim, shell, bvh, 0.030, 0.028, T.ACCENT, ribbed=False, lift=0.011)  # clear of the pile
    zipper(trim, bvh, T.neck_height(0, True) - 0.012, 0.26)
    stand_collar(trim, neck, 0.115)


def variants():
    common = dict(
        SLEEVE_A=ARM_A, SLEEVE_B=ARM_B, SLEEVE_SHAPE=arm(1.0), CUT_X=0.58, ARMHOLE_MIN_Y=-1.0,
        SLEEVE_UV_RADIUS=0.12, SLEEVE_UV_SPAN=0.66, SLEEVE_UV_CENTRE=0.34, MUSCLE=0.12,
        PINCH=None, RIB_HEM=True, REMESH=0.018,
    )
    loose = dict(
        TORSO=T.torso(1.07, 1.10), SLEEVE_SHAPE=arm(1.16, 1.05), ARMHOLE_CURVE=T.armhole(1.04, 0.03),
    )
    loose["ARMPIT_Y"] = loose["ARMHOLE_CURVE"][0][0]
    over = T.armhole(1.13, 0.09)
    cuts = {
        "longsleeve": dict(TORSO=T.torso(1.01), MUSCLE=0.3, FOLDS=bunching(0.0025), EXTRAS=longsleeve),
        "compression_shirt": dict(
            TORSO=T.torso(0.92, 0.95), SLEEVE_SHAPE=arm(0.86, 0.82), MUSCLE=0.7, NECK_FRONT=0.09,
            SLEEVE_A=Vector((0.42, 0.52, 0.0)), DELTOID_C=Vector((0.485, 0.490, 0.0)), DELTOID_R=(0.070, 0.170, 0.108),
            ARMHOLE_CURVE=T.armhole(0.93), CUT_X=0.55,
            EXTRAS=compression,
        ),
        "sweatshirt": dict(loose, FOLDS=bunching(0.0045), EXTRAS=sweatshirt, NECK_FRONT=0.11),
        "sweater": dict(loose, REMESH=0.015, FOLDS=knit_ribs, EXTRAS=sweater, NECK_FRONT=0.11),
        "hoodie": dict(loose, FOLDS=bunching(0.0045), EXTRAS=hoodie, NECK_FRONT=0.11),
        "oversized_hoodie": dict(
            loose, TORSO=[(y, w * (1.20 if y < 0.6 else 1), f * (1.14 if y < 0.6 else 1),
                           b * (1.14 if y < 0.6 else 1)) for y, w, f, b in T.TORSO],
            HEM_Y=-0.96, SLEEVE_A=Vector((0.48, 0.45, 0.0)), SLEEVE_B=Vector((0.90, -0.72, 0.02)),
            SLEEVE_SHAPE=arm(1.28, 1.08), ARMHOLE_CURVE=over, ARMPIT_Y=over[0][0],
            ARMHOLE_P=Vector((0.63, 0.50, 0.0)), DELTOID_C=Vector((0.565, 0.430, 0.0)),
            DELTOID_R=(0.090, 0.180, 0.130), CUT_X=0.68, FOLDS=bunching(0.0055), EXTRAS=oversized_hoodie,
            NECK_FRONT=0.11,
        ),
        "zip_hoodie": dict(loose, FOLDS=bunching(0.0045), EXTRAS=zip_hoodie, NECK_FRONT=0.11),
        "fleece": dict(loose, FOLDS=sherpa, EXTRAS=fleece, NECK_FRONT=0.09),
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


if __name__ == "__main__":  # build_outerwear.py imports the trims above
    build_all()
