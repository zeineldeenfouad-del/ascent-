"""Builds the studio's trousers, shorts, leggings and skirt into
public/models/<garment>.glb.

Run:  blender --background --factory-startup --python scripts/blender/build_bottoms.py
Options:  ... -- [--only <garment>] [--preview <folder>]

Studio (three.js) coordinates: +Y up, +Z front. The artwork window is on the
right-hand leg (+X); the rest of each half is exported as front_rest/back_rest,
which wear the same dyed material but sample only the plain margin of the canvas.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_tshirt as kit  # noqa: E402
from build_tshirt import (add_band, add_loft, add_sheet, bisect, bl, bump, lerp_table,  # noqa: E402
                          ordered_loops, studio, surface_loop)

FRONT, BACK, FRONT_REST, BACK_REST, RIB, STITCH, LINING, ACCENT, METAL = range(9)
MATERIALS = ["front", "back", "front_rest", "back_rest", "collar", "stitch", "lining", "accent", "metal"]
CLOTH = FRONT_REST  # trims cut from the body cloth; split front/back afterwards
MARGIN = 0.07  # share of the canvas edge the cloth outside the window repeats

# (height, half width, front depth, back depth)
HIPS = [
    (-0.22, 0.400, 0.150, 0.170), (-0.12, 0.465, 0.215, 0.245), (0.06, 0.500, 0.245, 0.285),
    (0.20, 0.492, 0.240, 0.270), (0.34, 0.470, 0.228, 0.245), (0.47, 0.455, 0.225, 0.240),
    (0.56, 0.450, 0.222, 0.236),
]


def style(thigh=0.232, knee=0.190, hem=0.172, hem_y=-1.56, **extra):
    base = dict(
        thigh=thigh, knee=knee, hem=hem, hem_y=hem_y, top=0.47, hips=1.0,
        folds=1.0, stack=0.0, crease=False, waist="band", features=(),
    )
    base.update(extra)
    return base


def shorts(thigh, hem, hem_y, *features, **extra):
    return style(thigh, hem, hem, hem_y, features=features, **extra)


DENIM = ("fly", "button", "loops", "rivets", "scoop_pockets", "back_patches", "yoke")
TAILORED = ("fly", "button", "loops", "slant_pockets", "back_welts")
FLEECE = ("drawcord", "slant_pockets")

STYLES = {
    "jeans": style(0.232, 0.188, 0.172, features=DENIM),
    "straight_jeans": style(0.238, 0.202, 0.192, features=DENIM),
    "skinny_jeans": style(0.214, 0.146, 0.112, hips=0.975, features=DENIM, folds=1.3),
    "baggy_jeans": style(0.272, 0.252, 0.245, hips=1.05, features=DENIM, folds=1.3, stack=1.0),
    "chinos": style(0.226, 0.176, 0.150, features=TAILORED, folds=0.6, crease=True),
    "pant": style(0.236, 0.200, 0.182, features=TAILORED, folds=0.4, crease=True),
    "cargo_pants": style(0.248, 0.214, 0.180, hips=1.02, features=("fly", "button", "loops", "cargo", "back_welts")),
    "joggers": style(0.238, 0.180, 0.118, waist="elastic", features=FLEECE + ("cuffs",), stack=0.6),
    "sweatpants": style(0.248, 0.214, 0.190, waist="elastic", features=FLEECE, stack=0.9, folds=1.2),
    "track_pants": style(0.226, 0.178, 0.140, waist="elastic", features=FLEECE + ("track_stripes",), folds=0.8),
    "leggings": style(0.206, 0.132, 0.092, hips=0.93, top=0.52, waist="wide", folds=0.35),
    "sports_leggings": style(
        0.206, 0.132, 0.096, hips=0.93, top=0.52, waist="wide", folds=0.35, features=("leg_panel",)),
    "shorts": shorts(0.238, 0.218, -0.76, "drawcord", "slant_pockets", waist="elastic"),
    "basketball_shorts": shorts(0.268, 0.258, -0.80, "drawcord", "wide_stripe", waist="elastic", hips=1.03),
    "sports_shorts": shorts(0.236, 0.232, -0.66, "drawcord", "piping", waist="elastic"),
    "athletic_shorts": shorts(0.242, 0.222, -0.72, "drawcord", "twin_stripe", waist="elastic"),
    "skirt": style(top=0.44, hem_y=-1.08),
    "underwear": shorts(0.214, 0.206, -0.42, "briefs", waist="elastic", hips=0.95, folds=0.3),
    "boxers": shorts(0.246, 0.240, -0.58, "drawcord", "boxer_fly", waist="elastic", folds=1.1),
}


def leg_table(cut):
    """(height, centre distance, radius) down one leg; the gap between legs never closes."""
    rows = [
        (cut["hem_y"] - 0.07, 0.272, cut["hem"]),
        (cut["hem_y"], 0.272, cut["hem"]),
    ]
    if cut["hem_y"] < -1.0:
        rows += [(-1.15, 0.268, (cut["knee"] + cut["hem"]) / 2), (-0.75, 0.262, cut["knee"])]
    rows += [(-0.38, 0.248, cut["thigh"]), (-0.18, 0.232, cut["thigh"] * 1.02), (0.04, 0.222, cut["thigh"] * 0.92)]
    return [(y, max(cx, r + 0.024) if y <= -0.34 else cx, r) for y, cx, r in rows]


def ellipse_ring(cx, y, rx, front, back, count=64, power=2.2):
    ring = []
    for i in range(count):
        a = i / count * math.tau
        c, s = math.cos(a), math.sin(a)
        e = 2 / power
        ring.append(Vector((
            cx + rx * math.copysign(abs(c) ** e, c), y,
            (front if s >= 0 else back) * math.copysign(abs(s) ** e, s),
        )))
    return ring


def build_solid(cut):
    bm = bmesh.new()
    k = cut["hips"]
    top = cut["top"] + 0.07
    ys = [-0.22 + (top + 0.22) * i / 30 for i in range(31)]
    add_loft(bm, [ellipse_ring(0, y, w * k, f * k, b * k, 72, 2.4) for y in ys for w, f, b in [lerp_table(HIPS, y)]])
    table = leg_table(cut)
    low, high = table[0][0], table[-1][0]
    for side in (-1, 1):
        rings = []
        for i in range(49):
            y = low + (high - low) * i / 48
            cx, r = lerp_table(table, y)
            rings.append(ellipse_ring(side * cx, y, r, r * 0.88, r * 0.94, 48, 2.0))
        add_loft(bm, rings)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("bottom")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("bottom", me)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    me.remesh_voxel_size = 0.011
    bpy.ops.object.voxel_remesh()
    return obj


def add_folds(bm, cut):
    bm.normal_update()
    table = leg_table(cut)
    moves = []
    for v in bm.verts:
        p = studio(v.co)
        ax = abs(p.x)
        cx = lerp_table(table, p.y)[0]
        # whiskers fanning from the crotch, creases at the knee, loose drape
        d = 0.0045 * bump(ax, p.y, 0.16, -0.20, 0.15, 0.11) * math.sin((p.y - ax * 0.55) * 62)
        d += 0.0050 * math.exp(-((p.y + 0.78) / 0.13) ** 2) * math.sin(p.y * 48 + p.x * 9 + p.z * 6)
        d += 0.0028 * math.sin(p.x * 11 + 2.2 * math.sin(p.y * 3.1 + p.z * 4)) * min(1.0, max(0.0, -p.y))
        d += 0.0028 * noise.noise(p * 3.4)
        d *= cut["folds"]
        if cut["stack"]:
            near = math.exp(-((p.y - cut["hem_y"] - 0.14) / 0.12) ** 2)
            d += 0.011 * cut["stack"] * near * math.sin(p.y * 52 + 2.5 * math.sin(p.x * 13 + p.z * 9))
        if cut["crease"] and p.y < -0.16:
            d += 0.010 * math.exp(-((ax - cx) / 0.022) ** 2) * min(1.0, (-0.16 - p.y) / 0.2)
        d *= min(1.0, max(0.0, (p.y - cut["hem_y"]) / 0.07 + 0.25), max(0.25, (cut["top"] - p.y) / 0.12))
        moves.append((v, v.normal * d))
    for v, m in moves:
        v.co += m


def skirt_shell(cut):
    """An A-line with knife pleats, built directly as an open tube."""
    profile = [
        (-1.08, 0.850, 0.440, 0.060), (-0.78, 0.760, 0.392, 0.050), (-0.44, 0.660, 0.342, 0.036),
        (-0.10, 0.560, 0.292, 0.022), (0.22, 0.480, 0.256, 0.004), (0.44, 0.458, 0.244, 0.000),
    ]
    around, down, pleats = 336, 56, 24
    bm = bmesh.new()
    rings = []
    for j in range(down + 1):
        y = -1.08 + 1.52 * j / down
        rx, rz, amp = lerp_table(profile, y)
        ring = []
        for i in range(around):
            a = i / around * math.tau
            phase = (i * pleats / around) % 1.0
            # a slow fall then a quick return, which reads as overlapping pleats
            saw = phase / 0.78 if phase < 0.78 else (1 - phase) / 0.22
            r = 1 + amp * (saw - 0.5) * 2
            ring.append(bm.verts.new(bl(Vector((rx * r * math.cos(a), y, rz * r * math.sin(a))))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(around):
            bm.faces.new((a[i], a[(i + 1) % around], b[(i + 1) % around], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    probe = max(bm.faces, key=lambda f: studio(f.calc_center_median()).z)
    if studio(probe.normal).z < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def tri(d):
    return MARGIN - abs(d % (2 * MARGIN) - MARGIN)


def fold_uv(t):
    if t < 0:
        return tri(-t)
    if t > 1:
        return 1 - tri(t - 1)
    return t


def window_for(garment, cut):
    """(centre x, width, bottom, top) of the printable area, as SidePrintCanvas expects it."""
    if garment == "skirt":
        return 0.0, 1.72, -1.10, 0.44
    # the print canvas is square, so the window is too: artwork keeps its shape
    low = max(cut["hem_y"] + 0.03, -0.72)
    return 0.243, 0.48, low, low + 0.48


def assign_zones(bm, window):
    cx, width, y0, y1 = window
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        pts = [studio(l.vert.co) for l in f.loops]
        c = sum(pts, Vector()) / len(pts)
        front = c.z >= 0
        inside = abs(c.x - cx) <= width / 2 and y0 <= c.y <= y1
        f.material_index = (FRONT if front else BACK) if inside else (FRONT_REST if front else BACK_REST)
        for loop, p in zip(f.loops, pts):
            u = (1 if front else -1) * (p.x - cx) / width + 0.5
            t = (p.y - y0) / (y1 - y0)
            if inside:
                u, t = min(1.0, max(0.0, u)), min(1.0, max(0.0, t))
            else:
                u, t = fold_uv(u), fold_uv(t)
            loop[uv_layer].uv = (u, 1 - t)  # the exporter flips V back
        f.smooth = True


class Trimmer:
    """Draws pockets, seams and hardware onto a finished shell."""

    def __init__(self, shell, trim, cut):
        self.bvh = BVHTree.FromBMesh(shell)
        self.shell = shell
        self.trim = trim
        self.cut = cut

    def hit(self, origin, direction):
        point, normal, _, _ = self.bvh.ray_cast(bl(origin), bl(direction))
        if point is None:
            point, normal, _, _ = self.bvh.find_nearest(bl(origin + direction * 1.5))
        n = studio(normal).normalized()
        if n.dot(direction) > 0:
            n = -n
        return studio(point), n

    def face_on(self, x, y, s):
        """The surface seen head-on from the front (s=1) or back (s=-1)."""
        return self.hit(Vector((x, y, 1.5 * s)), Vector((0, 0, -s)))

    def side_on(self, z, y, s):
        """The outer side of the right (s=1) or left (s=-1) leg."""
        return self.hit(Vector((1.5 * s, y, z)), Vector((-s, 0, 0)))

    def line(self, cast, points, radius=0.0022, material=STITCH, lift=0.0015, depth=None):
        samples = []
        for a, b in zip(points, points[1:]):
            for k in range(14):
                t = k / 14
                samples.append(cast(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        samples.append(cast(*points[-1]))
        add_band(self.trim, samples, radius, depth or radius * 0.7, material, lift=lift, closed=False)

    def patch(self, cast, corners, lift, material=CLOTH, walls=False, steps=8):
        """A raised piece of cloth between four corners (top two first)."""
        tl, tr, br, bl_ = [Vector((*c, 0)) for c in corners]
        rows, base = [], []
        for j in range(steps + 1):
            t = j / steps
            left, right = tl.lerp(bl_, t), tr.lerp(br, t)
            row = [cast(*left.lerp(right, i / steps).xy) for i in range(steps + 1)]
            rows.append([p + n * lift for p, n in row])
            base.append([p + n * 0.001 for p, n in row])
        add_sheet(self.trim, rows, material)
        if walls:
            for top, bottom in (
                (rows[0], base[0]), (rows[-1], base[-1]),
                ([r[0] for r in rows], [r[0] for r in base]), ([r[-1] for r in rows], [r[-1] for r in base]),
            ):
                add_sheet(self.trim, [top, bottom], material)

    def disc(self, cast, a, b, radius, lift, material=METAL):
        p, n = cast(a, b)
        across = n.orthogonal().normalized()
        other = n.cross(across)
        uv_layer = self.trim.loops.layers.uv.active
        rim = [p + n * lift + (across * math.cos(i / 16 * math.tau) + other * math.sin(i / 16 * math.tau)) * radius
               for i in range(16)]
        foot = [q - n * lift for q in rim]
        top = [self.trim.verts.new(bl(q)) for q in rim]
        low = [self.trim.verts.new(bl(q)) for q in foot]
        faces = [self.trim.faces.new(top)]
        faces += [self.trim.faces.new((low[i], low[(i + 1) % 16], top[(i + 1) % 16], top[i])) for i in range(16)]
        for f in faces:
            f.material_index = material
            for loop in f.loops:
                loop[uv_layer].uv = (0, 0)

    def ring(self, y, radius_a, radius_b, material, lift, ribs=0, legs=False):
        """A band right round the waist (or round each leg)."""
        tmp = self.shell.copy()
        loops = ordered_loops(bisect(tmp, Vector((0, y, 0)), Vector((0, 1, 0))))
        for loop in loops[: 2 if legs else 1]:
            add_band(self.trim, surface_loop(self.bvh, loop), radius_a, radius_b, material,
                     lift=lift, ribs=ribs, sides=10)
        tmp.free()


def dress(t, garment, cut):
    top, hem = cut["top"], cut["hem_y"]
    f = cut["features"]
    table = leg_table(cut)
    front = lambda x, y: t.face_on(x, y, 1)  # noqa: E731
    back = lambda x, y: t.face_on(x, y, -1)  # noqa: E731

    if garment == "skirt":
        t.ring(top - 0.035, 0.036, 0.008, CLOTH, 0.004)
        for y in (top - 0.006, top - 0.07):
            t.ring(y, 0.0022, 0.0016, STITCH, 0.012)
        t.ring(hem + 0.035, 0.0022, 0.0016, STITCH, 0.002)
        return

    if cut["waist"] == "elastic":
        t.ring(top - 0.038, 0.036, 0.009, RIB, 0.003, ribs=130)
        t.ring(top - 0.078, 0.0022, 0.0016, STITCH, 0.0015)
    elif cut["waist"] == "wide":
        t.ring(top - 0.055, 0.052, 0.004, CLOTH, 0.002)
        for y in (top - 0.008, top - 0.108):
            t.ring(y, 0.0022, 0.0016, STITCH, 0.0058)
    else:
        t.ring(top - 0.034, 0.032, 0.006, CLOTH, 0.003)
        for y in (top - 0.010, top - 0.060):
            t.ring(y, 0.0022, 0.0016, STITCH, 0.009)

    if "cuffs" in f:
        t.ring(hem + 0.055, 0.055, 0.007, RIB, 0.002, ribs=60, legs=True)
    else:
        for off in (0.030, 0.044):
            t.ring(hem + off, 0.0022, 0.0016, STITCH, 0.0015, legs=True)
    t.ring(hem + 0.006, 0.007, 0.006, CLOTH, 0.0, legs=True)

    if "boxer_fly" in f:
        t.line(front, [(0.0, top - 0.09), (0.0, -0.14)])
        t.line(front, [(0.036, top - 0.09), (0.036, -0.10), (0.0, -0.14)])
        t.disc(front, 0.018, -0.02, 0.013, 0.006, material=ACCENT)
    if "briefs" in f:
        t.ring(top - 0.052, 0.050, 0.006, ACCENT, 0.008)
        for s in (-1, 1):
            t.line(front, [(0.13 * s, top - 0.11), (0.10 * s, -0.04), (0.025 * s, -0.20)])
    if "fly" in f:
        t.line(front, [(0.052, top - 0.07), (0.052, -0.06), (0.038, -0.115), (0.0, -0.14)])
        t.line(front, [(0.004, top - 0.07), (0.004, -0.14)])
    if "button" in f:
        t.disc(front, 0.0, top - 0.034, 0.022, 0.020)
    if "loops" in f:
        for x in (-0.33, -0.13, 0.13, 0.33):
            for cast in (front, back):
                t.patch(cast, [(x - 0.014, top - 0.003), (x + 0.014, top - 0.003),
                               (x + 0.014, top - 0.085), (x - 0.014, top - 0.085)], 0.020, walls=True, steps=4)
    for s in (-1, 1):
        if "scoop_pockets" in f:
            curve = [(0.16, top - 0.07), (0.19, 0.24), (0.27, 0.17), (0.38, 0.155), (0.46, 0.17)]
            t.line(front, [(x * s, y) for x, y in curve])
            t.line(front, [(x * s, y - 0.016) for x, y in curve])
        if "slant_pockets" in f:
            for off in (0.0, 0.016):
                t.line(front, [((0.27 + off) * s, top - 0.08), ((0.43 + off) * s, 0.02)])
        if "back_patches" in f:
            shape = [(0.075, 0.215), (0.295, 0.215), (0.285, 0.02), (0.185, -0.055), (0.085, 0.02)]
            mirrored = [(x * s, y) for x, y in shape]
            t.patch(back, [mirrored[0], mirrored[1], mirrored[2], mirrored[4]], 0.008)
            t.patch(back, [mirrored[4], mirrored[2], mirrored[3], mirrored[3]], 0.008)
            t.line(back, mirrored + mirrored[:1], lift=0.010)
        if "back_welts" in f:
            for off in (0.0, 0.022):
                t.line(back, [(0.09 * s, 0.14 - off), (0.29 * s, 0.14 - off)])
        if "rivets" in f:
            for x, y in ((0.17, top - 0.085), (0.44, 0.17)):
                t.disc(front, x * s, y, 0.009, 0.007)
        if "drawcord" in f:
            cord = [(0.035 * s, top - 0.045), (0.062 * s, top - 0.16), (0.052 * s, top - 0.29)]
            t.line(front, cord, radius=0.007, lift=0.016)
            t.disc(front, *cord[-1], 0.010, 0.022)

        side = lambda z, y, s=s: t.side_on(z, y, s)  # noqa: E731
        if "cargo" in f:
            t.patch(side, [(-0.11, -0.45), (0.11, -0.45), (0.11, -0.76), (-0.11, -0.76)], 0.015, walls=True)
            t.patch(side, [(-0.12, -0.42), (0.12, -0.42), (0.12, -0.52), (-0.12, -0.52)], 0.023, walls=True)
            t.line(side, [(-0.11, -0.75), (0.11, -0.75)], lift=0.016)
            t.line(side, [(-0.112, -0.508), (0.112, -0.508)], lift=0.025)
            t.line(side, [(0.0, -0.53), (0.0, -0.75)], lift=0.016)
            t.disc(side, 0.0, -0.475, 0.014, 0.030)
        if "track_stripes" in f:
            for z in (-0.028, 0.028):
                t.line(side, [(z, 0.36), (z, -0.3), (z, -0.9), (z, hem + 0.05)], radius=0.011,
                       material=ACCENT, lift=0.002, depth=0.003)
        if "wide_stripe" in f:
            t.line(side, [(0.0, 0.34), (0.0, -0.3), (0.0, hem + 0.02)], radius=0.048,
                   material=ACCENT, lift=0.002, depth=0.004)
        if "twin_stripe" in f:
            for z, width in ((-0.035, 0.018), (0.02, 0.008)):
                t.line(side, [(z, 0.34), (z, -0.3), (z, hem + 0.02)], radius=width,
                       material=ACCENT, lift=0.002, depth=0.003)
        if "piping" in f:
            t.line(side, [(0.07, 0.34), (0.02, 0.0), (0.0, -0.3), (0.0, hem + 0.13), (0.05, hem + 0.02)],
                   radius=0.008, material=ACCENT, lift=0.003)
        if "leg_panel" in f:
            t.line(side, [(0.09, 0.40), (0.02, 0.05), (-0.04, -0.4), (0.0, -0.9), (0.04, hem + 0.05)],
                   radius=0.020, material=ACCENT, lift=0.002, depth=0.003)

    if "yoke" in f:
        t.line(back, [(-0.44, 0.31), (0.0, 0.245), (0.44, 0.31)])
        t.line(back, [(0.0, top - 0.07), (0.0, -0.16)])

    # outer seam and inseam, down each leg
    for s in (-1, 1):
        outer = lambda z, y, s=s: t.side_on(z, y, s)  # noqa: E731
        if not set(f) & {"track_stripes", "wide_stripe", "twin_stripe", "piping", "leg_panel"}:
            t.line(outer, [(0.0, top - 0.08), (0.0, -0.3), (0.0, -0.5 if hem > -1.0 else -0.9), (0.0, hem + 0.05)])
        rows = [y for y, _, _ in table if hem < y < -0.36]
        samples = []
        for y in [hem + 0.05] + sorted(rows) + [-0.34]:
            cx = lerp_table(table, y)[0]
            samples.append((y, cx))

        def inner(y, _z, s=s):
            cx = lerp_table(table, y)[0]
            return t.hit(Vector((s * 0.002, y, 0)), Vector((s, 0, 0)))

        t.line(inner, [(y, 0) for y, _ in samples])


def finish(garment, bm, cut):
    shell = bm.copy()
    bm.normal_update()
    trim = bmesh.new()
    trim.loops.layers.uv.new("UVMap")
    dress(Trimmer(shell, trim, cut), garment, cut)

    # trims cut from the body cloth sample the plain margin of the matching half
    uv_layer = trim.loops.layers.uv.active
    for face in trim.faces:
        if face.material_index != CLOTH:
            continue
        c = studio(face.calc_center_median())
        face.material_index = FRONT_REST if c.z >= 0 else BACK_REST
        for loop in face.loops:
            p = studio(loop.vert.co)
            loop[uv_layer].uv = (tri(p.x / 0.48), 1 - tri(p.y / 0.82))

    bm.normal_update()
    inner = bm.copy()
    inner.normal_update()
    for v, src in zip(inner.verts, bm.verts):
        v.co = src.co - src.normal * 0.007
    for face in inner.faces:
        face.material_index = LINING
    bmesh.ops.reverse_faces(inner, faces=inner.faces)

    final = bpy.data.meshes.new(garment)
    for name in MATERIALS:
        final.materials.append(bpy.data.materials[name])
    combined = bmesh.new()
    for part in (bm, inner, trim):
        tmp = bpy.data.meshes.new("part")
        part.to_mesh(tmp)
        combined.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        part.free()
    combined.to_mesh(final)
    combined.free()
    shell.free()
    return final


def main(garment):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in MATERIALS:
        bpy.data.materials.new(name)
    cut = STYLES[garment]
    window = window_for(garment, cut)

    if garment == "skirt":
        bm = skirt_shell(cut)
        obj = bpy.data.objects.new(garment, bpy.data.meshes.new(garment))
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
    else:
        obj = build_solid(cut)
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        for _ in range(10):
            bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.remesh_voxel_size = 0.022
        bpy.ops.object.voxel_remesh()
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bisect(bm, Vector((0, cut["top"], 0)), Vector((0, 1, 0)), clear_outer=True)
        bisect(bm, Vector((0, cut["hem_y"], 0)), Vector((0, -1, 0)), clear_outer=True)
        openings = ordered_loops([e for e in bm.edges if e.is_boundary])
        assert len(openings) == 3, f"{garment}: expected waist and two hems, got {len(openings)}"
        add_folds(bm, cut)
        # clean edges round the artwork window and along the side seams
        cx, width, y0, y1 = window
        for x in (cx - width / 2, cx + width / 2):
            bisect(bm, Vector((x, 0, 0)), Vector((1, 0, 0)), lambda c: y0 - 0.05 < c.y < y1 + 0.05)
        for y in (y0, y1):
            bisect(bm, Vector((0, y, 0)), Vector((0, 1, 0)))
        bisect(bm, Vector((0, 0, 0)), Vector((0, 0, 1)))

    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.normal_update()
    assign_zones(bm, window)
    final = finish(garment, bm, cut)
    obj.data = final
    obj.name = garment

    out = os.path.join(kit.MODELS, f"{garment}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out, export_format="GLB", use_selection=True,
        export_yup=True, export_normals=True, export_texcoords=True,
    )
    print(f"BUILT {garment} tris={len(final.polygons)} bytes={os.path.getsize(out)}")
    if "--preview" in sys.argv:
        preview(sys.argv[sys.argv.index("--preview") + 1], garment)


def preview(folder, garment):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    colours = [(0.55, 0.65, 0.85), (0.85, 0.65, 0.55), (0.8, 0.8, 0.8), (0.8, 0.8, 0.8), (0.6, 0.6, 0.6),
               (0.25, 0.25, 0.25), (0.4, 0.4, 0.4), (0.15, 0.2, 0.35), (0.7, 0.55, 0.3)]
    for name, c in zip(MATERIALS, colours):
        bpy.data.materials[name].diffuse_color = (*c, 1)
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = scene.render.resolution_y = 600
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.2
    scene.collection.objects.link(cam)
    scene.camera = cam
    for name, direction in (("front", (0, 0.12, 1)), ("side", (1, 0.12, 0)),
                            ("back", (0, 0.12, -1)), ("angle", (0.7, 0.3, 0.7))):
        d = bl(Vector(direction)).normalized()
        cam.location = bl(Vector((0, -0.52, 0))) + d * 4
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(folder, f"{garment}_{name}.png")
        bpy.ops.render.render(write_still=True)


def build_all():
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    for garment in STYLES:
        if not only or garment == only:
            main(garment)


build_all()
