"""Builds the studio's tee family (T-shirts, tank, crop top, jerseys, polo) into
public/models/<garment>.glb.

Run:  blender --background --factory-startup --python scripts/blender/build_tshirt.py
Options:  ... -- [--only <garment>] [--preview <folder>]

Everything below is written in the studio's (three.js) coordinates: +Y up, +Z front.
Print zones are exported as separate materials (front, back, sleeve_left,
sleeve_right) with UVs that match SidePrintCanvas in src/three/fabricTextures.ts.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODELS = os.path.join(ROOT, "public", "models")

# Planar print projection, same bounds as the generated T-shirt it replaces.
HALF_W, Y_MIN, Y_MAX = 0.56, -0.75, 0.64

HEM_Y = -0.90
NECK_RX = 0.205
# Cut as a knit tee on an athlete: the armhole seam sits on the point of the shoulder,
# curves in toward the chest and meets the underarm; the sleeve has a low cap over
# the deltoid and ends snug at mid-biceps.
SLEEVE_A = Vector((0.45, 0.52, 0.0))  # shoulder joint
SLEEVE_B = Vector((0.745, 0.082, 0.012))  # cuff centre
# (position along the sleeve, in-plane radius, depth radius)
SLEEVE_SHAPE = [
    (0.0, 0.142, 0.134), (0.28, 0.144, 0.138), (0.55, 0.135, 0.132),
    (0.80, 0.128, 0.124), (1.0, 0.120, 0.111),
]
DELTOID_C = Vector((0.530, 0.495, 0.0))
DELTOID_R = (0.086, 0.180, 0.128)  # across the arm, along it, front to back
# armhole seam seen from the front: (height, distance from the centre line)
ARMHOLE_CURVE = [
    (0.15, 0.530), (0.24, 0.482), (0.38, 0.472), (0.52, 0.498),
    (0.66, 0.528), (0.84, 0.505),
]
ARMPIT_Y = ARMHOLE_CURVE[0][0]
ARMHOLE_P = Vector((0.56, 0.56, 0.0))  # where the sleeve artwork starts
ARMHOLE_MIN_Y = -0.10
# fit, everyday build with a gentle taper: (height, half width, front depth, back depth)
TORSO = [
    (-0.98, 0.472, 0.178, 0.178),
    (-0.90, 0.470, 0.178, 0.180),
    (-0.62, 0.454, 0.174, 0.168),
    (-0.36, 0.446, 0.178, 0.162),
    (-0.10, 0.466, 0.192, 0.180),
    (0.10, 0.498, 0.208, 0.202),
    (0.30, 0.528, 0.224, 0.220),
    (0.45, 0.524, 0.220, 0.220),
    (0.56, 0.495, 0.200, 0.205),
    (0.64, 0.470, 0.178, 0.188),
    (0.68, 0.428, 0.168, 0.180),
    (0.72, 0.362, 0.160, 0.174),
    (0.76, 0.292, 0.154, 0.168),
    (0.80, 0.228, 0.142, 0.155),
    (0.83, 0.180, 0.110, 0.120),
]
SLEEVE_UV_RADIUS = 0.155
# sleeve length covered by the artwork canvas; above 1 the artwork prints larger
SLEEVE_UV_SPAN = 1.5
FRONT, BACK, SLEEVE_L, SLEEVE_R, COLLAR, STITCH, LINING, ACCENT = range(8)
MATERIALS = ["front", "back", "sleeve_left", "sleeve_right", "collar", "stitch", "lining", "accent"]

# per-garment cut; the values above are the regular T-shirt's
SLEEVELESS = False
CUT_X = 0.55  # the cuff planes only cut beyond this distance from the centre
NECK_FRONT, NECK_BACK, V_NECK = 0.135, 0.028, False
PINCH = (0.617, 0.522)  # remesh artefact on top of the sleeve, if the cut has one
# hooks used by build_tops.py for the long-sleeved family
SLEEVE_UV_CENTRE = 0.5  # position along the sleeve at the middle of the artwork canvas
REMESH = 0.024
FOLDS = None  # (bm) -> extra cloth texture
EXTRAS = None  # (trim, shell, bvh, neck_loop) -> hoods, pockets, zips, ribbing
RIB_HEM = False  # ribbed hem and cuffs replace the twin topstitching
NECK_BAND = True  # ribbed crew band; collared and lapelled garments drop it
BOTTOM = -0.98  # lowest ring of the torso loft; long coats go further


def torso(width=1.0, depth=1.0):
    """The regular torso, scaled; the neck rows stay so every collar fits."""
    return [
        (y, w * (width if y < 0.7 else 1), f * (depth if y < 0.7 else 1), b * (depth if y < 0.7 else 1))
        for y, w, f, b in TORSO
    ]


def sleeve(radius):
    return [(t, a * radius, b * radius) for t, a, b in SLEEVE_SHAPE]


def armhole(width, drop=0.0):
    return [(y - (drop if y < 0.8 else 0), x * width) for y, x in ARMHOLE_CURVE]


# seam of a sleeveless armhole seen from the front: (height, distance from the centre)
TANK_ARMHOLE = [(0.14, 0.60), (0.22, 0.485), (0.32, 0.425), (0.46, 0.385), (0.62, 0.368), (0.90, 0.368)]


def variants():
    over = armhole(1.13, 0.07)
    return {
        "tshirt": {},
        "oversized_tshirt": dict(
            TORSO=[
                (-0.98, 0.585, 0.196, 0.196), (-0.90, 0.582, 0.196, 0.198), (-0.62, 0.572, 0.192, 0.186),
                (-0.36, 0.568, 0.196, 0.180), (-0.10, 0.572, 0.210, 0.198), (0.10, 0.578, 0.224, 0.218),
                (0.30, 0.588, 0.240, 0.236), (0.45, 0.590, 0.236, 0.236), (0.56, 0.588, 0.216, 0.220),
                (0.64, 0.552, 0.190, 0.200), (0.68, 0.486, 0.176, 0.188), (0.72, 0.388, 0.166, 0.178),
                (0.76, 0.296, 0.156, 0.170), (0.80, 0.228, 0.142, 0.155), (0.83, 0.180, 0.110, 0.120),
            ],
            HEM_Y=-0.96, SLEEVE_A=Vector((0.48, 0.44, 0.0)), SLEEVE_B=Vector((0.845, 0.035, 0.012)),
            SLEEVE_SHAPE=[(0.0, 0.152, 0.148), (0.3, 0.162, 0.154), (0.6, 0.158, 0.148), (1.0, 0.146, 0.132)],
            DELTOID_C=Vector((0.565, 0.430, 0.0)), DELTOID_R=(0.090, 0.180, 0.130),
            ARMHOLE_CURVE=over, ARMPIT_Y=over[0][0], ARMHOLE_P=Vector((0.63, 0.50, 0.0)),
            ARMHOLE_MIN_Y=-0.20, CUT_X=0.64, SLEEVE_UV_RADIUS=0.17, MUSCLE=0.12, PINCH=None,
        ),
        "slim_tshirt": dict(
            TORSO=torso(0.945, 0.97), SLEEVE_SHAPE=sleeve(0.93), SLEEVE_B=Vector((0.730, 0.105, 0.012)),
            SLEEVE_A=Vector((0.43, 0.52, 0.0)), DELTOID_C=Vector((0.505, 0.495, 0.0)),
            ARMHOLE_CURVE=armhole(0.955), CUT_X=0.52, MUSCLE=0.45, PINCH=None,
        ),
        "crop_top": dict(TORSO=torso(0.97), HEM_Y=-0.36),
        "polo": dict(NECK_FRONT=0.10),
        "football_jersey": dict(
            TORSO=torso(1.05, 1.03), SLEEVE_SHAPE=sleeve(1.06), V_NECK=True, NECK_FRONT=0.20,
            ARMHOLE_CURVE=armhole(1.02), MUSCLE=0.25, PINCH=None,
        ),
        "soccer_jersey": dict(
            TORSO=torso(1.02), SLEEVE_SHAPE=sleeve(1.02), V_NECK=True, NECK_FRONT=0.15, MUSCLE=0.3, PINCH=None,
        ),
        "training_shirt": dict(TORSO=torso(0.975), SLEEVE_SHAPE=sleeve(0.96), MUSCLE=0.45, PINCH=None),
        "tank_top": dict(
            TORSO=torso(0.97), SLEEVELESS=True, ARMHOLE_CURVE=TANK_ARMHOLE, ARMPIT_Y=TANK_ARMHOLE[0][0],
            NECK_RX=0.225, NECK_FRONT=0.21, NECK_BACK=0.07, PINCH=None,
        ),
        "basketball_jersey": dict(
            TORSO=torso(1.05, 1.03), HEM_Y=-0.96, SLEEVELESS=True, ARMHOLE_CURVE=TANK_ARMHOLE,
            ARMPIT_Y=TANK_ARMHOLE[0][0], NECK_RX=0.22, NECK_FRONT=0.22, NECK_BACK=0.05, V_NECK=True,
            MUSCLE=0.25, PINCH=None,
        ),
    }



def bl(p):
    """Studio coordinates -> Blender coordinates (the glTF exporter converts back)."""
    return Vector((p.x, -p.z, p.y))


def studio(p):
    return Vector((p.x, p.z, -p.y))


def mirror(v, side):
    return Vector((v.x * side, v.y, v.z))


def lerp_table(table, y):
    if y <= table[0][0]:
        return table[0][1:]
    for (y0, *a), (y1, *b) in zip(table, table[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            return [i + (j - i) * t for i, j in zip(a, b)]
    return table[-1][1:]


def add_loft(bm, rings):
    """rings: list of equally sized point lists, capped at both ends."""
    verts = [[bm.verts.new(bl(p)) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(verts, verts[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(list(reversed(verts[0])))
    bm.faces.new(verts[-1])


def build_solid():
    """Torso and sleeves as closed solids, fused by a voxel remesh."""
    bm = bmesh.new()
    rings = []
    ys = [BOTTOM + i * 0.03 for i in range(round((0.82 - BOTTOM) / 0.03) + 1)]
    ys[-1] = 0.83
    for y in ys:
        rx, front_depth, back_depth = lerp_table(TORSO, y)
        ring = []
        for i in range(72):
            a = i / 72 * math.tau
            c, s = math.cos(a), math.sin(a)
            e = 2 / 2.4  # superellipse: flatter chest and back than a tube
            ring.append(Vector((
                rx * math.copysign(abs(c) ** e, c),
                y,
                (front_depth if s >= 0 else back_depth) * math.copysign(abs(s) ** e, s),
            )))
        rings.append(ring)
    add_loft(bm, rings)

    for side in () if SLEEVELESS else (-1, 1):
        a, b = mirror(SLEEVE_A, side), mirror(SLEEVE_B, side)
        axis = (b - a).normalized()
        depth = Vector((0, 0, 1))
        depth = (depth - axis * depth.dot(axis)).normalized()
        plane = axis.cross(depth).normalized()
        rings = []
        for i in range(25):
            t = i / 20  # runs past the cuff so it can be cut cleanly
            c = a.lerp(b, t)
            r0, r1 = lerp_table(SLEEVE_SHAPE, min(t, 1.0))
            rings.append([
                c + plane * (r0 * math.cos(j / 40 * math.tau)) + depth * (r1 * math.sin(j / 40 * math.tau))
                for j in range(40)
            ])
        add_loft(bm, rings)

        # deltoid: rounds off the shoulder and carries it into the sleeve
        centre = mirror(DELTOID_C, side)
        along = axis
        across = along.cross(Vector((0, 0, 1))).normalized()
        rings = []
        for i in range(1, 20):
            lat = -math.pi / 2 + i / 20 * math.pi
            rings.append([
                centre
                + along * (DELTOID_R[1] * math.sin(lat))
                + across * (DELTOID_R[0] * math.cos(lat) * math.cos(j / 40 * math.tau))
                + Vector((0, 0, DELTOID_R[2] * math.cos(lat) * math.sin(j / 40 * math.tau)))
                for j in range(40)
            ])
        add_loft(bm, rings)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("shirt")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("shirt", me)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    me.remesh_voxel_size = 0.011
    bpy.ops.object.voxel_remesh()
    return obj


def bisect(bm, co, no, keep_test=None, clear_outer=False):
    """Cuts an edge loop, optionally only through faces passing keep_test."""
    faces = [f for f in bm.faces if keep_test is None or keep_test(studio(f.calc_center_median()))]
    geom = set(faces)
    for f in faces:
        geom.update(f.edges)
        geom.update(f.verts)
    res = bmesh.ops.bisect_plane(
        bm, geom=list(geom), plane_co=bl(co), plane_no=bl(no).normalized(),
        clear_outer=clear_outer, dist=1e-5,
    )
    return [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]


def ordered_loops(edges):
    links = {}
    for e in edges:
        a, b = e.verts
        links.setdefault(a, []).append(b)
        links.setdefault(b, []).append(a)
    loops, seen = [], set()
    for start in sorted(links, key=lambda v: len(links[v])):  # ends of open runs first
        if start in seen:
            continue
        loop, v = [], start
        while v is not None:
            seen.add(v)
            loop.append(v)
            v = next((n for n in links[v] if n not in seen), None)
        if len(loop) > 8:
            loops.append(loop)
    return sorted(loops, key=len, reverse=True)


def neck_height(x, front):
    """Neckline height seen head-on: deeper scoop at the front than the back."""
    if front and V_NECK:
        scoop = max(0.0, 1 - abs(x) / NECK_RX) ** 0.9
    else:
        scoop = max(0.0, 1 - (x / NECK_RX) ** 2) ** 0.75
    return 0.792 - (NECK_FRONT if front else NECK_BACK) * scoop


def cut_openings(bm):
    bisect(bm, Vector((0, HEM_Y, 0)), Vector((0, -1, 0)), clear_outer=True)
    for side in () if SLEEVELESS else (-1, 1):
        end = mirror(SLEEVE_B, side)
        axis = (end - mirror(SLEEVE_A, side)).normalized()
        bisect(bm, end, axis, lambda c, s=side: c.x * s > CUT_X, clear_outer=True)

    doomed = []
    for f in bm.faces:
        c = studio(f.calc_center_median())
        if abs(c.x) < NECK_RX and c.y > neck_height(c.x, c.z >= 0):
            doomed.append(f)
    bmesh.ops.delete(bm, geom=doomed, context="FACES")

    neck_edges = [e for e in bm.edges if e.is_boundary and studio(e.verts[0].co).y > 0.45
                  and abs(studio(e.verts[0].co).x) < 0.4]
    ring = ordered_loops(neck_edges)[0]
    rim = set(ring)
    for v in ring:
        p = studio(v.co)
        x = min(NECK_RX, max(-NECK_RX, p.x))
        v.co = bl(Vector((x, neck_height(x, p.z >= 0), p.z)))
    near = {e.other_vert(v) for v in ring for e in v.link_edges} - rim
    near |= {e.other_vert(v) for v in near for e in v.link_edges} - rim
    for _ in range(8):
        bmesh.ops.smooth_vert(bm, verts=list(near), factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for _ in range(5 if V_NECK else 24):
        smoothed = [(v, (ring[i - 1].co + v.co * 2 + ring[(i + 1) % len(ring)].co) / 4)
                    for i, v in enumerate(ring)]
        for v, co in smoothed:
            v.co = co
    if SLEEVELESS:
        cut_armholes(bm)


def cut_armholes(bm):
    doomed = []
    for f in bm.faces:
        c = studio(f.calc_center_median())
        if c.y > ARMPIT_Y and abs(c.x) > lerp_table(ARMHOLE_CURVE, c.y)[0]:
            doomed.append(f)
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    edges = [e for e in bm.edges if e.is_boundary and studio(e.verts[0].co).y > ARMPIT_Y - 0.1
             and abs(studio(e.verts[0].co).x) > 0.28]
    for ring in ordered_loops(edges)[:2]:
        for v in ring:
            p = studio(v.co)
            if p.y > ARMPIT_Y + 0.04:
                v.co = bl(Vector((math.copysign(lerp_table(ARMHOLE_CURVE, p.y)[0], p.x), p.y, p.z)))
        for _ in range(20):
            smoothed = [(v, (ring[i - 1].co + v.co * 2 + ring[(i + 1) % len(ring)].co) / 4)
                        for i, v in enumerate(ring)]
            for v, co in smoothed:
                v.co = co


def bump(x, y, cx, cy, wx, wy):
    return math.exp(-((x - cx) / wx) ** 2 - ((y - cy) / wy) ** 2)


MUSCLE = 0.38  # 1 is an athlete, 0 is flat


def add_muscles(bm):
    """Chest, abdomen and back pushing through the fabric, mostly front-to-back."""
    bm.normal_update()
    for v in bm.verts:
        p = studio(v.co)
        normal = studio(v.normal)
        facing = min(1.0, abs(normal.z) * 1.4)
        if abs(p.x) > 0.50 or facing <= 0:
            continue
        ax = abs(p.x)
        d = 0.0
        if p.z > 0:
            # pectorals: full on top, with a firm lower edge
            d += 0.062 * bump(ax, p.y, 0.225, 0.355, 0.175, 0.155 if p.y > 0.355 else 0.085)
            d -= 0.014 * bump(ax, p.y, 0.0, 0.34, 0.045, 0.16)
            # midline and obliques, faint through cotton
            d -= 0.007 * bump(ax, p.y, 0.0, -0.10, 0.035, 0.25)
            d += 0.010 * bump(ax, p.y, 0.11, -0.08, 0.075, 0.24)
        else:
            d -= 0.026 * bump(ax, p.y, 0.0, 0.14, 0.055, 0.40)
            d += 0.036 * bump(ax, p.y, 0.26, 0.37, 0.17, 0.17)
            d += 0.012 * bump(ax, p.y, 0.33, 0.10, 0.12, 0.20)
        v.co += bl(Vector((0, 0, math.copysign(d * facing * MUSCLE, p.z))))


def add_folds(bm):
    bm.normal_update()
    moves = []
    for v in bm.verts:
        p = studio(v.co)
        d = 0.0
        # drape lines falling from each armpit toward the waist
        for side in (-1, 1):
            q = p - Vector((0.50 * side, 0.10, p.z))
            across = q.x * side * 0.72 - q.y * 0.69
            d += 0.0085 * math.exp(-(q.x * q.x / 0.075 + q.y * q.y / 0.11)) * math.sin(across * 34)
        # soft bunching above the waist and loose ripples toward the hem
        d += 0.0065 * math.exp(-((p.y + 0.40) / 0.15) ** 2) * math.sin(p.y * 30 + p.x * 7 + 2.2 * math.sin(p.x * 5))
        low = min(1.0, max(0.0, (0.05 - p.y) / 0.75))
        d += 0.0025 * low * math.sin(p.x * 9 + 2.4 * math.sin(p.y * 3.2 + p.z * 3))
        d += 0.0025 * noise.noise(p * 3.6)
        # creases inside the elbow side of each sleeve
        if abs(p.x) > 0.56 and p.y > ARMHOLE_MIN_Y:
            # only under the arm, so the top of the sleeve stays smooth
            d += 0.0022 * math.sin(abs(p.x) * 38 + p.y * 24) * max(0.0, min(1.0, (0.36 - p.y) / 0.15))
        # keep openings and shoulders crisp
        d *= min(1.0, (p.y - HEM_Y) / 0.09 + 0.25)
        if p.y > 0.55:
            d *= max(0.0, 1 - (p.y - 0.55) / 0.12)
        moves.append((v, v.normal * d))
    for v, m in moves:
        v.co += m


def in_sleeve(c):
    if SLEEVELESS:
        return 0
    side = 1 if c.x > 0 else -1
    if c.y >= ARMPIT_Y:
        return side if abs(c.x) > lerp_table(ARMHOLE_CURVE, c.y)[0] else 0
    # under the arm the sleeve hangs clear of the body
    return side if c.y > ARMHOLE_MIN_Y and abs(c.x) > lerp_table(TORSO, c.y)[0] + 0.03 else 0


def print_seams(bm):
    """Clean edge loops where one print zone ends and the next begins."""
    for side in () if SLEEVELESS else (-1, 1):
        for i, ((y0, x0), (y1, x1)) in enumerate(zip(ARMHOLE_CURVE, ARMHOLE_CURVE[1:])):
            top = 2.0 if i == len(ARMHOLE_CURVE) - 2 else y1
            bisect(
                bm, mirror(Vector((x0, y0, 0)), side), mirror(Vector((y1 - y0, x0 - x1, 0)), side),
                lambda c, s=side, a=y0, b=top: c.x * s > 0.35 and a <= c.y < b,
            )
    bisect(bm, Vector((0, 0, 0)), Vector((0, 0, 1)), lambda c: not in_sleeve(c))


def sleeve_uvs(points, side):
    a, b = mirror(SLEEVE_A, side), mirror(SLEEVE_B, side)
    axis = (b - a).normalized()
    front = Vector((0, 0, 1))
    front = (front - axis * front.dot(axis)).normalized()
    out = axis.cross(front).normalized()
    if out.y < 0:
        out = -out
    length = (b - a).length
    start = (mirror(ARMHOLE_P, side) - a).dot(axis) - 0.03

    def angle(p):
        r = p - a - axis * (p - a).dot(axis)
        return math.atan2(r.dot(front), r.dot(out))

    centre = angle(sum(points, Vector()) / len(points))
    uvs = []
    for p in points:
        ang = angle(p)
        while ang - centre > math.pi:
            ang -= math.tau
        while centre - ang > math.pi:
            ang += math.tau
        # arc length over sleeve length, so artwork on the sleeve is not stretched
        span = (length - start) * SLEEVE_UV_SPAN
        u = 0.5 - side * ang * SLEEVE_UV_RADIUS / span
        t = ((p - a).dot(axis) - start) / (length - start)
        v = 0.5 + (SLEEVE_UV_CENTRE - t) / SLEEVE_UV_SPAN
        uvs.append((min(0.98, max(0.02, u)), min(0.98, max(0.02, v))))
    return uvs


def assign_zones(bm):
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        pts = [studio(l.vert.co) for l in f.loops]
        c = sum(pts, Vector()) / len(pts)
        side = in_sleeve(c)
        if side:
            f.material_index = SLEEVE_L if side < 0 else SLEEVE_R
            uvs = sleeve_uvs(pts, side)
        else:
            f.material_index = FRONT if c.z >= 0 else BACK
            mirror_u = 1 if f.material_index == FRONT else -1
            uvs = [(
                min(0.99, max(0.01, mirror_u * p.x / (2 * HALF_W) + 0.5)),
                min(0.99, max(0.01, (p.y - Y_MIN) / (Y_MAX - Y_MIN))),
            ) for p in pts]
        for loop, (u, v) in zip(f.loops, uvs):
            loop[uv_layer].uv = (u, 1 - v)  # the exporter flips V back
        f.smooth = True


def add_band(bm, loop, radius_a, radius_b, material, lift=0.0, ribs=0, sides=8, closed=True):
    """Sweeps an elliptical band along a closed loop of (point, surface normal)."""
    uv_layer = bm.loops.layers.uv.active
    n = len(loop)
    # even spacing so ribs and stitches do not bunch up
    lengths = [0.0]
    for i in range(n if closed else n - 1):
        lengths.append(lengths[-1] + (loop[(i + 1) % n][0] - loop[i][0]).length)
    total = lengths[-1]
    count = max(96, ribs * 4)
    samples, j = [], 0
    for k in range(count):
        s = total * k / (count if closed else count - 1)
        while j + 2 < len(lengths) and lengths[j + 1] < s:
            j += 1
        t = (s - lengths[j]) / max(1e-6, lengths[j + 1] - lengths[j])
        p = loop[j][0].lerp(loop[(j + 1) % n][0], t)
        normal = loop[j][1].lerp(loop[(j + 1) % n][1], t).normalized()
        samples.append((p, normal))
    rings = []
    for k, (p, normal) in enumerate(samples):
        ahead = (k + 1) % count if closed else min(k + 1, count - 1)
        behind = k - 1 if closed else max(k - 1, 0)
        tangent = (samples[ahead][0] - samples[behind][0]).normalized()
        normal = (normal - tangent * normal.dot(tangent)).normalized()
        across = tangent.cross(normal).normalized()
        swell = 1 + (0.13 * math.cos(k / count * ribs * math.tau) if ribs else 0)
        centre = p + normal * lift
        rings.append([
            bm.verts.new(bl(centre
                            + across * (radius_a * math.cos(i / sides * math.tau))
                            + normal * (radius_b * swell * math.sin(i / sides * math.tau))))
            for i in range(sides)
        ])
    for k in range(count if closed else count - 1):
        a, b = rings[k], rings[(k + 1) % count]
        for i in range(sides):
            f = bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
            f.material_index = material
            f.smooth = True
            for l in f.loops:
                l[uv_layer].uv = (k / count * 8, i / sides)


def surface_loop(bvh, verts, smoothing=12, closed=True):
    """The loop as (point, outward normal) pairs, relaxed so trim runs smoothly."""
    points = [studio(v.co) for v in verts]
    normals = [studio(bvh.find_nearest(v.co)[1]).normalized() for v in verts]
    n = len(verts)
    for _ in range(smoothing):
        relaxed = [(points[i - 1] + points[i] * 2 + points[(i + 1) % n]) / 4 for i in range(n)]
        if not closed:
            relaxed[0], relaxed[-1] = points[0], points[-1]
        points = relaxed
        normals = [(normals[i - 1] + normals[i] * 2 + normals[(i + 1) % n]).normalized() for i in range(n)]
    return list(zip(points, normals))


def on_surface(bvh, p, lift):
    """Drops a point onto the shirt and raises it along the surface normal."""
    hit, normal, _, _ = bvh.find_nearest(bl(p))
    return studio(hit) + studio(normal).normalized() * lift


def add_sheet(trim, rows, material, thickness=0.004, inner=None):
    """A two-sided strip of cloth through rows of equally many points."""
    uv_layer = trim.loops.layers.uv.active
    normals = []
    for i, row in enumerate(rows):
        below, above = rows[max(i - 1, 0)], rows[min(i + 1, len(rows) - 1)]
        normals.append([
            (row[min(j + 1, len(row) - 1)] - row[max(j - 1, 0)]).cross(above[j] - below[j]).normalized()
            for j in range(len(row))
        ])
    for offset, flip in ((0.0, False), (-thickness, True)):
        verts = [
            [trim.verts.new(bl(p + n * offset)) for p, n in zip(row, ns)]
            for row, ns in zip(rows, normals)
        ]
        for i, (a, b) in enumerate(zip(verts, verts[1:])):
            for j in range(len(a) - 1):
                quad = [a[j], a[j + 1], b[j + 1], b[j]]
                f = trim.faces.new(list(reversed(quad)) if flip else quad)
                f.material_index = inner if flip and inner is not None else material
                f.smooth = True
                for loop in f.loops:
                    loop[uv_layer].uv = (j / 8, i / 4)


def relax(points, times):
    for _ in range(times):
        points = [points[0]] + [
            (points[i - 1] + points[i] * 2 + points[i + 1]) / 4 for i in range(1, len(points) - 1)
        ] + [points[-1]]
    return points


def add_polo_collar(trim, bvh, neck):
    """Fold-down collar with points, button placket and two buttons."""
    pts = [p for p, _ in neck]
    # start the collar at the front centre so it can open there
    start = min(range(len(pts)), key=lambda i: abs(pts[i].x) + (0 if pts[i].z > 0 else 9))
    pts = pts[start:] + pts[:start]
    count = 120
    ring = [pts[int(i * len(pts) / count) % len(pts)] for i in range(count + 1)]
    stand, fold, edge = [], [], []
    for i, p in enumerate(ring[3:-3], start=3):
        front = min(i, count - i) / count  # 0 at the opening
        point = max(0.0, 1 - front / 0.16)
        radial = Vector((p.x, 0, p.z)).normalized()
        top = p + Vector((0, 0.040, 0)) + radial * 0.006
        out = p + radial * (0.082 + 0.035 * point) + Vector((0, -0.020 - 0.085 * point, 0))
        stand.append(p + Vector((0, 0.004, 0)) + radial * 0.004)
        fold.append(top)
        edge.append(on_surface(bvh, out, 0.016))
    stand, fold, edge = relax(stand, 6), relax(fold, 8), relax(edge, 14)
    add_sheet(trim, [stand, fold], COLLAR)
    add_sheet(trim, [fold, [a.lerp(b, 0.5) + Vector((0, 0.014, 0)) for a, b in zip(fold, edge)], edge], COLLAR)

    top_y = neck_height(0, True) - 0.012
    rows = [[on_surface(bvh, Vector((x, top_y - 0.30 * k / 14, 0.3)), 0.006) for x in (-0.030, 0.0, 0.030)]
            for k in range(15)]
    add_sheet(trim, rows, COLLAR)
    for k in range(2):
        centre = on_surface(bvh, Vector((0, top_y - 0.07 - 0.13 * k, 0.3)), 0.012)
        ring3 = [centre + Vector((0.013 * math.cos(a / 16 * math.tau), 0.013 * math.sin(a / 16 * math.tau), 0))
                 for a in range(16)]
        uv_layer = trim.loops.layers.uv.active
        verts = [trim.verts.new(bl(p)) for p in ring3]
        f = trim.faces.new(verts)
        f.material_index = ACCENT
        for loop in f.loops:
            loop[uv_layer].uv = (0, 0)


def main(garment):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in MATERIALS:
        bpy.data.materials.new(name)
    obj = build_solid()
    jersey = garment.endswith("_jersey")

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for _ in range(12):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(obj.data)
    bm.free()

    # second, coarser remesh: even quads shade cleanly when folds are pushed in
    obj.data.remesh_voxel_size = REMESH
    bpy.ops.object.voxel_remesh()

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    cut_openings(bm)
    add_muscles(bm)
    add_folds(bm)
    if FOLDS:
        FOLDS(bm)
    # the remesh leaves a pinch on top of each sleeve that lets the lining show through
    pinched = [
        v for v in bm.verts
        if PINCH and any((studio(v.co) - Vector((PINCH[0] * side, PINCH[1], 0))).length < 0.035 for side in (-1, 1))
    ]
    bmesh.ops.remove_doubles(bm, verts=pinched, dist=0.004)
    pinched = [v for v in pinched if v.is_valid]
    for _ in range(12):
        bmesh.ops.smooth_vert(bm, verts=pinched, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    print_seams(bm)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.normal_update()
    assign_zones(bm)

    bm.verts.ensure_lookup_table()
    bvh = BVHTree.FromBMesh(bm)
    shell = bm.copy()

    boundary = [e for e in bm.edges if e.is_boundary]
    openings = ordered_loops(boundary)
    hem = min(openings, key=lambda l: sum(studio(v.co).y for v in l) / len(l))
    neck = max(openings, key=lambda l: sum(studio(v.co).y for v in l) / len(l))
    cuffs = [l for l in openings if l is not hem and l is not neck]
    assert len(openings) == 4, f"expected hem, neck and two cuffs, got {len(openings)}"

    trim = bmesh.new()
    trim.loops.layers.uv.new("UVMap")
    neck_loop = surface_loop(bvh, neck, smoothing=3 if V_NECK else 12)
    if garment == "polo":
        add_polo_collar(trim, bvh, neck_loop)
    elif jersey:
        add_band(trim, neck_loop, 0.022, 0.010, ACCENT, lift=0.001, sides=12)
    elif NECK_BAND:
        thin = 0.018 if SLEEVELESS else 0.028
        add_band(trim, neck_loop, thin, 0.012, COLLAR, lift=0.001, ribs=110, sides=12)
    add_band(trim, surface_loop(bvh, hem), 0.008, 0.007, COLLAR)
    for cuff in cuffs:
        width = 0.016 if jersey or SLEEVELESS else 0.008
        add_band(trim, surface_loop(bvh, cuff), width, 0.006, ACCENT if jersey else COLLAR)
    for off in () if RIB_HEM else (0.042, 0.056):
        tmp = shell.copy()
        loops = ordered_loops(bisect(tmp, Vector((0, HEM_Y + off, 0)), Vector((0, 1, 0))))
        add_band(trim, surface_loop(bvh, loops[0]), 0.0022, 0.0016, STITCH, lift=0.0015)
        tmp.free()
    for side in () if SLEEVELESS or RIB_HEM else (-1, 1):
        end = mirror(SLEEVE_B, side)
        axis = (end - mirror(SLEEVE_A, side)).normalized()
        for off in (0.030, 0.043):
            tmp = shell.copy()
            loops = ordered_loops(bisect(tmp, end - axis * off, axis, lambda c, s=side: c.x * s > CUT_X))
            add_band(trim, surface_loop(bvh, loops[0]), 0.0022, 0.0016, STITCH, lift=0.0015)
            tmp.free()
    # raised armhole and shoulder seams, wherever two print zones meet
    sleeves = (SLEEVE_L, SLEEVE_R)
    armhole, shoulder = [], []
    for e in bm.edges:
        if len(e.link_faces) != 2:
            continue
        a, b = (f.material_index for f in e.link_faces)
        if (a in sleeves) != (b in sleeves):
            armhole.append(e)
        elif {a, b} == {FRONT, BACK} and all(studio(v.co).y > 0.55 for v in e.verts):
            shoulder.append(e)
    for edges in (armhole, shoulder):
        for run in ordered_loops(edges):
            ends = sum(1 for e in run[0].link_edges if e in edges)
            closed = ends > 1
            add_band(trim, surface_loop(bvh, run, closed=closed), 0.0036, 0.0024, STITCH,
                     lift=0.0012, closed=closed)
            if garment == "football_jersey" and edges is shoulder:
                add_band(trim, surface_loop(bvh, run, closed=closed), 0.020, 0.0025, ACCENT,
                         lift=0.002, closed=closed)

    # side stripes run up the seam where front meets back
    if garment in ("basketball_jersey", "training_shirt"):
        top = ARMPIT_Y - 0.03
        sides = [
            e for e in bm.edges
            if len(e.link_faces) == 2 and {f.material_index for f in e.link_faces} == {FRONT, BACK}
            and all(studio(v.co).y < top and abs(studio(v.co).x) > 0.3 for v in e.verts)
        ]
        for run in ordered_loops(sides):
            add_band(trim, surface_loop(bvh, run, closed=False),
                     0.022 if jersey else 0.007, 0.003, ACCENT, lift=0.002, closed=False)

    if EXTRAS:
        EXTRAS(trim, shell, bvh, neck_loop)

    # inner face, so openings show fabric rather than a see-through hole
    bm.normal_update()
    inner = bm.copy()
    inner.normal_update()
    for v, src in zip(inner.verts, bm.verts):
        v.co = src.co - src.normal * 0.007
    for f in inner.faces:
        f.material_index = LINING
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
    obj.data = final
    obj.name = garment

    out = os.path.join(MODELS, f"{garment}.glb")
    os.makedirs(MODELS, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format="GLB", use_selection=True,
        export_yup=True, export_normals=True, export_texcoords=True,
    )
    print(f"BUILT {garment} tris={len(final.polygons)} bytes={os.path.getsize(out)}")

    if "--preview" in sys.argv:
        preview(obj, sys.argv[sys.argv.index("--preview") + 1], garment)


def preview(obj, folder, garment):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    colours = [(0.8, 0.8, 0.8), (0.8, 0.8, 0.8), (0.55, 0.65, 0.85), (0.85, 0.65, 0.55),
               (0.4, 0.4, 0.4), (0.3, 0.3, 0.3), (0.45, 0.45, 0.45), (0.15, 0.2, 0.35)]
    for name, c in zip(MATERIALS, colours):
        bpy.data.materials[name].diffuse_color = (*c, 1)
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = scene.render.resolution_y = 600
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.15
    scene.collection.objects.link(cam)
    scene.camera = cam
    for name, direction in (("front", (0, 0.15, 1)), ("side", (-1, 0.15, 0)),
                            ("back", (0, 0.45, -1)), ("angle", (0.7, 0.35, 0.7))):
        d = bl(Vector(direction)).normalized()
        cam.location = bl(Vector((0, -0.05, 0))) + d * 4
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(folder, f"{garment}_{name}.png")
        bpy.ops.render.render(write_still=True)


def build_all():
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    base = dict(globals())
    for name, cut in variants().items():
        if only and name != only:
            continue
        globals().update(base)
        globals().update(cut)
        main(name)


if __name__ == "__main__":  # build_bottoms.py imports the helpers above
    build_all()
