"""Builds the last family into public/models/<garment>.glb: dress, sleepwear,
the two sets, hats, socks, scarf, gloves and bags. Underwear and boxers are cut
in build_bottoms.py with the other bottoms.

Run:  blender --background --factory-startup --python scripts/blender/build_extras.py
Options:  ... -- [--only <garment>] [--preview <folder>]

The sets are assembled from jacket/shirt and track_pants/sweatpants, so build
those first. Studio (three.js) coordinates: +Y up, +Z front.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import build_outerwear as O  # noqa: E402
import build_tops as B  # noqa: E402
import build_tshirt as T  # noqa: E402

MATERIALS = ["front", "back", "front_rest", "back_rest", "collar", "stitch", "lining", "accent", "metal",
             "sleeve_left", "sleeve_right"]
FRONT, BACK, FRONT_REST, BACK_REST, RIB, STITCH, LINING, ACCENT, METAL, SLEEVE_L, SLEEVE_R = range(11)
MARGIN = 0.07
UP_Z = Vector((0, 0, 1))


def V(x, y, z=0.0):
    return Vector((x, y, z))


# ---------------------------------------------------------------- solids

def loft(bm, rings):
    T.add_loft(bm, rings)


def oval(centre, rx, rz, count=56, power=2.0):
    """A horizontal superellipse."""
    e = 2 / power
    ring = []
    for i in range(count):
        a = i / count * math.tau
        c, s = math.cos(a), math.sin(a)
        ring.append(centre + V(rx * math.copysign(abs(c) ** e, c), 0, rz * math.copysign(abs(s) ** e, s)))
    return ring


def stack(bm, rows, cx=0.0, cz=0.0, power=2.0):
    """rows of (height, half width, half depth) from the bottom up."""
    loft(bm, [oval(V(cx, y, cz), rx, rz, power=power) for y, rx, rz in rows])


def tube(bm, path, radii, count=28, flat=UP_Z):
    """A round-ended solid swept along a path; radii are (in plane, across)."""
    rings = []
    n = len(path)
    for i, p in enumerate(path):
        tangent = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        side = tangent.cross(flat).normalized()
        other = side.cross(tangent).normalized()
        a, b = radii[i]
        rings.append([p + side * (a * math.cos(j / count * math.tau)) + other * (b * math.sin(j / count * math.tau))
                      for j in range(count)])
    loft(bm, rings)


def spline(points, steps=8):
    """Catmull-Rom through the points."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1:i + 3]
        for k in range(steps):
            t = k / steps
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(points[-1])
    return out


def fuse(bm, voxel=0.016, smooth=4):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("solid")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("solid", me)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    me.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    out = bmesh.new()
    out.from_mesh(obj.data)
    for _ in range(smooth):
        bmesh.ops.smooth_vert(out, verts=out.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bpy.data.objects.remove(obj)
    return out


def cut(bm, co, no, keep=None):
    """Removes everything on the side the normal points to."""
    T.bisect(bm, co, no, keep, clear_outer=True)


def wrinkle(bm, amount, scale=5.0):
    bm.normal_update()
    moves = [(v, v.normal * (amount * noise.noise(T.studio(v.co) * scale))) for v in bm.verts]
    for v, m in moves:
        v.co += m


def displace(bm, amount):
    bm.normal_update()
    moves = [(v, v.normal * amount(T.studio(v.co))) for v in bm.verts]
    for v, m in moves:
        v.co += m


# ---------------------------------------------------------------- print zones and export

def tri(d):
    return MARGIN - abs(d % (2 * MARGIN) - MARGIN)


def fold_uv(t):
    if t < 0:
        return tri(-t)
    if t > 1:
        return 1 - tri(t - 1)
    return t


def zones(bm, window):
    """window: (centre x, size, bottom); square, like the print canvas."""
    cx, size, low = window
    high = low + size
    for x in (cx - size / 2, cx + size / 2):
        T.bisect(bm, V(x, 0), V(1, 0), lambda c: low - 0.06 < c.y < high + 0.06)
    for y in (low, high):
        T.bisect(bm, V(0, y), V(0, 1), lambda c: cx - size / 2 - 0.06 < c.x < cx + size / 2 + 0.06)
    T.bisect(bm, V(0, 0), V(0, 0, 1))
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.normal_update()
    uv = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        pts = [T.studio(l.vert.co) for l in f.loops]
        c = sum(pts, Vector()) / len(pts)
        front = c.z >= 0
        facing = abs(T.studio(f.normal).z) > 0.15
        inside = facing and abs(c.x - cx) <= size / 2 and low <= c.y <= high
        f.material_index = (FRONT if front else BACK) if inside else (FRONT_REST if front else BACK_REST)
        for loop, p in zip(f.loops, pts):
            u = (1 if front else -1) * (p.x - cx) / size + 0.5
            t = (p.y - low) / size
            if inside:
                u, t = min(1.0, max(0.0, u)), min(1.0, max(0.0, t))
            else:
                u, t = fold_uv(u), fold_uv(t)
            loop[uv].uv = (u, 1 - t)
        f.smooth = True


class Kit:
    """A finished shell and the trims drawn onto it."""

    def __init__(self, shell):
        shell.normal_update()
        self.shell = shell.copy()
        self.bvh = BVHTree.FromBMesh(self.shell)
        self.trim = bmesh.new()
        self.trim.loops.layers.uv.new("UVMap")

    def hit(self, origin, direction):
        point, normal, _, _ = self.bvh.ray_cast(T.bl(origin), T.bl(direction))
        if point is None:
            point, normal, _, _ = self.bvh.find_nearest(T.bl(origin + direction * 1.5))
        n = T.studio(normal).normalized()
        if n.dot(direction) > 0:
            n = -n
        return T.studio(point), n

    def front(self, x, y):
        return self.hit(V(x, y, 2), V(0, 0, -1))

    def back(self, x, y):
        return self.hit(V(x, y, -2), V(0, 0, 1))

    def band(self, samples, radius, material=STITCH, depth=None, lift=0.0015, closed=False, ribs=0):
        T.add_band(self.trim, samples, radius, depth or radius * 0.7, material, lift=lift, closed=closed, ribs=ribs)

    def line(self, cast, points, radius=0.0022, material=STITCH, lift=0.0015, depth=None, ribs=0):
        samples = []
        for a, b in zip(points, points[1:]):
            samples += [cast(a[0] + (b[0] - a[0]) * k / 12, a[1] + (b[1] - a[1]) * k / 12) for k in range(12)]
        samples.append(cast(*points[-1]))
        self.band(samples, radius, material, depth, lift, ribs=ribs)

    def free(self, points, radius, material, depth=None, normal=UP_Z, ribs=0, closed=False):
        """A cord or strap that follows its own path instead of the surface."""
        self.band([(p, normal) for p in points], radius, material, depth or radius, 0.0, closed, ribs)

    def around(self, co, no, radius, material=STITCH, depth=None, lift=0.002, ribs=0, keep=None):
        """A band round every loop where a plane slices the shell."""
        tmp = self.shell.copy()
        for loop in T.ordered_loops(T.bisect(tmp, co, no, keep)):
            T.add_band(self.trim, T.surface_loop(self.bvh, loop), radius, depth or radius * 0.7, material,
                       lift=lift, ribs=ribs, sides=10)
        tmp.free()

    def openings(self, shell, radius, material=RIB, depth=0.008, ribs=0, lift=0.0):
        for loop in T.ordered_loops([e for e in shell.edges if e.is_boundary]):
            T.add_band(self.trim, T.surface_loop(self.bvh, loop), radius, depth, material,
                       lift=lift, ribs=ribs, sides=10)

    def patch(self, cast, corners, lift=0.008, material=None, steps=10, thickness=0.006):
        """A raised piece between four corners (top two first)."""
        tl, tr, br, bl_ = [V(x, y) for x, y in corners]
        rows = []
        for j in range(steps + 1):
            left, right = tl.lerp(bl_, j / steps), tr.lerp(br, j / steps)
            row = [cast(*left.lerp(right, i / steps).xy) for i in range(steps + 1)]
            rows.append([p + n * lift for p, n in row])
        before = set(self.trim.faces)
        T.add_sheet(self.trim, rows, FRONT_REST if material is None else material, thickness=thickness)
        if material is None:  # cut from the body cloth: sample its plain margin
            uv = self.trim.loops.layers.uv.active
            for f in [f for f in self.trim.faces if f not in before]:
                for loop in f.loops:
                    p = T.studio(loop.vert.co)
                    loop[uv].uv = (tri(p.x / 0.48), 1 - tri(p.y / 0.82))


def export(name, parts, keep=1.0):
    """parts: bmeshes whose faces already carry a material index into MATERIALS."""
    combined = bmesh.new()
    for part in parts:
        tmp = bpy.data.meshes.new("part")
        part.to_mesh(tmp)
        combined.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        part.free()
    me = bpy.data.meshes.new(name)
    for material in MATERIALS:
        me.materials.append(bpy.data.materials.get(material) or bpy.data.materials.new(material))
    combined.to_mesh(me)
    combined.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if keep < 1:  # two garments in one file must still fit the studio's size limit
        modifier = obj.modifiers.new("lighten", "DECIMATE")
        modifier.ratio = keep
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    out = os.path.join(T.MODELS, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out, export_format="GLB", use_selection=True,
        export_yup=True, export_normals=True, export_texcoords=True,
    )
    print(f"BUILT {name} tris={len(me.polygons)} bytes={os.path.getsize(out)}")
    if "--preview" in sys.argv:
        preview(obj, sys.argv[sys.argv.index("--preview") + 1], name)


def finish(name, shell, window, dress, lining=True):
    """shell: the cloth; dress(kit, shell) adds its trims."""
    zones(shell, window)
    kit = Kit(shell)
    dress(kit, shell)
    shell.normal_update()
    parts = [shell, kit.trim]
    inner = shell.copy()
    inner.normal_update()
    if lining:
        for v, src in zip(inner.verts, shell.verts):
            v.co = src.co - src.normal * 0.007
    else:  # closed all round: a token face keeps the part the studio expects
        bmesh.ops.delete(inner, geom=list(inner.faces)[4:], context="FACES")
        for v in inner.verts:
            v.co *= 0.5
    for f in inner.faces:
        f.material_index = LINING
    bmesh.ops.reverse_faces(inner, faces=inner.faces)
    kit.shell.free()
    export(name, parts + [inner])


def preview(obj, folder, name):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    colours = {"front": (0.55, 0.65, 0.85), "back": (0.85, 0.65, 0.55), "front_rest": (0.8, 0.8, 0.8),
               "back_rest": (0.8, 0.8, 0.8), "collar": (0.45, 0.45, 0.45), "stitch": (0.25, 0.25, 0.25),
               "lining": (0.4, 0.4, 0.4), "accent": (0.15, 0.2, 0.35), "metal": (0.7, 0.55, 0.3),
               "sleeve_left": (0.7, 0.75, 0.7), "sleeve_right": (0.7, 0.75, 0.7)}
    for material in obj.data.materials:
        material.diffuse_color = (*colours[material.name.split(".")[0]], 1)
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = scene.render.resolution_y = 500
    heights = [(obj.matrix_world @ v.co).z for v in obj.data.vertices]
    mid, tall = (max(heights) + min(heights)) / 2, max(heights) - min(heights)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(1.6, tall * 1.1)
    scene.collection.objects.link(cam)
    scene.camera = cam
    for view, direction in (("front", (0, 0.15, 1)), ("angle", (0.7, 0.35, 0.7))):
        d = T.bl(Vector(direction)).normalized()
        cam.location = T.bl(V(0, mid)) + d * 6
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(folder, f"{name}_{view}.png")
        bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- hats

def baseball_cap():
    bm = bmesh.new()
    rows = []
    for i in range(17):
        a = i / 16 * math.pi / 2 * 0.97
        r = math.cos(a) ** 0.72
        rows.append((-0.22 + 0.62 * math.sin(a), 0.50 * r, 0.52 * r))
    stack(bm, [(-0.30, 0.50, 0.52)] + rows)
    bm = fuse(bm, 0.016)
    cut(bm, V(0, -0.20), V(0, -1))

    def trims(kit, shell):
        kit.openings(shell, 0.028)
        for k in range(6):  # panel seams meeting at the button
            a = (k + 0.5) / 6 * math.tau
            ring = [kit.hit(V(math.sin(a) * math.cos(e) * 2, -0.2 + math.sin(e) * 2, math.cos(a) * math.cos(e) * 2),
                            -V(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)))
                    for e in (0.05 + i / 20 * 1.45 for i in range(21))]
            kit.band(ring, 0.004)
        kit.free([V(0.05 * math.cos(i / 16 * math.tau), 0.402, 0.05 * math.sin(i / 16 * math.tau))
                  for i in range(16)], 0.022, RIB, normal=V(0, 1), closed=True)
        # the peak, curved down at the sides
        rows = []
        for j in range(11):
            t = j / 10
            row = []
            for i in range(29):
                u = i / 28 * 2 - 1
                a = u * 1.12
                root = V(0.495 * math.sin(a), -0.19, 0.515 * math.cos(a))
                tip = V(0.47 * u, -0.245 - 0.11 * u * u, 0.87 - 0.17 * u * u)
                row.append(root.lerp(tip, t * (1 - 0.0 * u)) if abs(u) < 0.999 else root)
            rows.append(row)
        T.add_sheet(kit.trim, rows, RIB, thickness=0.022, inner=LINING)
        for off in (0.55, 0.75, 0.93):
            kit.free([rows[round(off * 10)][i] + V(0, 0.004, 0) for i in range(2, 27)], 0.003, STITCH)
        kit.free([rows[-1][i] for i in range(29)], 0.011, RIB)

    finish("baseball_cap", bm, (0.0, 0.40, -0.14), trims)


def bucket_hat():
    bm = bmesh.new()
    stack(bm, [(-0.22, 0.52, 0.52), (-0.12, 0.505, 0.505), (0.10, 0.46, 0.46), (0.28, 0.43, 0.43),
               (0.34, 0.40, 0.40), (0.37, 0.33, 0.33)])
    bm = fuse(bm, 0.016)
    wrinkle(bm, 0.008, 4)
    cut(bm, V(0, -0.13), V(0, -1))

    def trims(kit, shell):
        kit.openings(shell, 0.004, RIB)
        rows = []
        for j in range(9):
            t = j / 8
            row = []
            for i in range(97):
                a = i / 96 * math.tau
                r = 0.50 + 0.27 * t
                wave = 0.018 * math.sin(a * 5) * t
                row.append(V(r * math.sin(a), -0.11 - 0.24 * t ** 1.15 + wave, r * math.cos(a)))
            rows.append(row)
        T.add_sheet(kit.trim, rows[::-1], RIB, thickness=0.018, inner=LINING)
        for j in (2, 4, 6):
            kit.free([p + V(0, 0.008, 0) for p in rows[j][:-1]], 0.003, STITCH, closed=True)
        kit.free(rows[-1][:-1], 0.011, RIB, closed=True)
        kit.around(V(0, -0.07), V(0, 1), 0.028, RIB, 0.006)
        kit.around(V(0, 0.325), V(0, 1), 0.004)

    finish("bucket_hat", bm, (0.0, 0.34, -0.035), trims)


def beanie():
    bm = bmesh.new()
    rows = [(-0.50, 0.44, 0.44), (-0.20, 0.455, 0.455), (0.02, 0.45, 0.45)]
    for i in range(1, 12):
        a = i / 11 * math.pi / 2 * 0.95
        rows.append((0.02 + 0.50 * math.sin(a), 0.45 * math.cos(a) ** 0.75, 0.45 * math.cos(a) ** 0.75))
    stack(bm, rows)
    bm = fuse(bm, 0.012)
    displace(bm, lambda p: 0.006 * math.cos(math.atan2(p.z, p.x) * 44) * min(1.0, math.hypot(p.x, p.z) * 4))
    cut(bm, V(0, -0.44), V(0, -1))

    def trims(kit, shell):
        kit.openings(shell, 0.006)
        # the folded cuff
        ring = []
        for j, (y, r) in enumerate(((-0.43, 0.464), (-0.40, 0.482), (-0.21, 0.488), (-0.16, 0.474), (-0.145, 0.45))):
            ring.append([V((r + 0.008 * (i % 4 < 2)) * math.sin(i / 176 * math.tau), y,
                           (r + 0.008 * (i % 4 < 2)) * math.cos(i / 176 * math.tau)) for i in range(177)])
        T.add_sheet(kit.trim, ring, RIB, thickness=0.02, inner=RIB)
        for k in range(4):
            a = (k + 0.5) / 4 * math.tau
            seam = []
            for i in range(13):
                e = 0.55 + i / 12 * 0.95
                d = V(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))
                seam.append(kit.hit(V(0, 0.02, 0) + d * 2, -d))
            kit.band(seam, 0.003, lift=0.004)

    finish("beanie", bm, (0.0, 0.40, -0.11), trims)


# ---------------------------------------------------------------- socks, gloves, scarf

def socks():
    bm = bmesh.new()
    for cx in (-0.40, 0.30):
        leg = [V(cx, 0.70), V(cx, 0.35), V(cx, 0.0), V(cx - 0.005, -0.28), V(cx + 0.02, -0.46),
               V(cx + 0.09, -0.58, 0.01), V(cx + 0.20, -0.68, 0.02), V(cx + 0.30, -0.73, 0.03),
               V(cx + 0.36, -0.745, 0.03)]
        path = spline(leg, 6)
        radii = []
        for p in path:
            y = p.y
            r = 0.155 if y > 0.3 else 0.115 + 0.04 * max(0.0, (y + 0.3) / 0.6) if y > -0.3 else 0.135
            if p.x > cx + 0.24:
                r = 0.135 - 0.06 * min(1.0, (p.x - cx - 0.24) / 0.12) ** 2
            radii.append((r, r * 0.72))
        tube(bm, path, radii)
    bm = fuse(bm, 0.012)
    cut(bm, V(0, 0.64), V(0, 1))

    def trims(kit, shell):
        kit.openings(shell, 0.008)
        kit.around(V(0, 0.55), V(0, 1), 0.075, RIB, 0.010, lift=-0.002, ribs=34)
        for y in (0.42, 0.35):
            kit.around(V(0, y), V(0, 1), 0.017, ACCENT, 0.004)
        kit.around(V(0, -0.46), V(0, 1), 0.0025)  # ankle seam
        # reinforced heel and toe
        for f in shell.faces:
            c = T.studio(f.calc_center_median())
            for cx in (-0.40, 0.30):
                if abs(c.x - cx - 0.1) < 0.36 and (c.x > cx + 0.27 or (c.y < -0.45 and c.x < cx + 0.02)):
                    f.material_index = ACCENT

    finish("socks", bm, (0.30, 0.28, 0.0), trims)


def gloves():
    bm = bmesh.new()
    for side in (-1, 1):
        cx = 0.34 * side
        stack(bm, [(-0.55, 0.14, 0.085), (-0.34, 0.135, 0.08), (-0.22, 0.165, 0.085), (0.0, 0.205, 0.085),
                   (0.12, 0.20, 0.075), (0.17, 0.17, 0.05)], cx=cx, power=2.6)
        for k, (dx, length, lean) in enumerate(((-0.148, 0.27, -0.03), (-0.050, 0.34, -0.008),
                                                 (0.050, 0.36, 0.008), (0.148, 0.32, 0.03))):
            path = [V(cx + dx, 0.06), V(cx + dx + lean * 0.4, 0.06 + length * 0.5),
                    V(cx + dx + lean, 0.06 + length)]
            path = spline(path, 6)
            tube(bm, path + [path[-1] + V(lean * 0.1, 0.025)],
                 [(0.052, 0.055)] * (len(path) - 3) + [(0.050, 0.052), (0.046, 0.048), (0.040, 0.042), (0.020, 0.02)])
        # thumbs point towards each other
        thumb = spline([V(cx - side * 0.10, -0.24), V(cx - side * 0.23, -0.08, 0.02), V(cx - side * 0.27, 0.11, 0.03)], 6)
        tube(bm, thumb, [(0.075, 0.062)] * (len(thumb) - 3) + [(0.062, 0.056), (0.052, 0.048), (0.026, 0.026)])
    bm = fuse(bm, 0.010, 5)
    cut(bm, V(0, -0.50), V(0, -1))

    def trims(kit, shell):
        kit.openings(shell, 0.010)
        kit.around(V(0, -0.41), V(0, 1), 0.085, RIB, 0.010, lift=-0.002, ribs=30)
        for side in (-1, 1):
            cx = 0.34 * side
            for dx in (-0.07, 0.0, 0.07):
                kit.line(kit.front, [(cx + dx * 0.55, -0.27), (cx + dx, 0.02)])
            kit.line(kit.front, [(cx - side * 0.11, -0.27), (cx - side * 0.15, -0.06), (cx - side * 0.19, 0.03)])

    finish("gloves", bm, (0.34, 0.26, -0.22), trims)


def scarf():
    def ribbon(trim, centre, half, ribs=0.004, steps=60, across=36):
        path = spline(centre, steps // (len(centre) - 1))
        rows = []
        for i, p in enumerate(path):
            t = i / (len(path) - 1)
            tangent = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            side = V(1, 0) - tangent * tangent.x
            side.normalize()
            out = side.cross(tangent).normalized()
            row = []
            for j in range(across + 1):
                u = j / across * 2 - 1
                fold = 0.022 * math.sin(u * 4 + t * 5) * min(1.0, abs(t - 0.5) * 3)
                row.append(p + side * (u * half(t)) + out * (fold + ribs * math.cos(j * math.pi / 2)))
            rows.append(row)
        return rows

    cloth = bmesh.new()
    cloth.loops.layers.uv.new("UVMap")
    # the wrap round the neck, then two tails hanging in front of it
    loop = bmesh.new()
    loop.loops.layers.uv.new("UVMap")
    for k, (y, rx, rz, r) in enumerate(((0.52, 0.30, 0.20, 0.095), (0.66, 0.27, 0.18, 0.085))):
        ring = [(V(rx * math.sin(a), y - 0.09 * math.cos(a) + 0.02 * math.sin(a * 3 + k), rz * math.cos(a)), UP_Z)
                for a in (i / 40 * math.tau for i in range(40))]
        T.add_band(loop, ring, r, r * 0.62, FRONT_REST, sides=20)
    tails = (
        ([V(-0.14, 0.48, 0.14), V(-0.19, 0.20, 0.25), V(-0.22, -0.20, 0.22), V(-0.24, -0.52, 0.21)], 0.15),
        ([V(0.10, 0.50, 0.19), V(0.17, 0.22, 0.29), V(0.19, -0.30, 0.25), V(0.19, -0.82, 0.24)], 0.19),
    )
    ends = []
    for centre, width in tails:
        rows = ribbon(cloth, centre, lambda t, w=width: w * (0.55 + 0.45 * min(1.0, t * 1.8)))
        T.add_sheet(cloth, rows[::-1], FRONT_REST, thickness=0.018)
        ends.append(rows[-1])
    zones(cloth, (0.19, 0.36, -0.62))
    uv = cloth.loops.layers.uv.active
    cloth.normal_update()
    for f in cloth.faces:  # both faces of a tail are in front of the neck: tell them apart by facing
        if T.studio(f.normal).z < 0 and f.material_index in (FRONT, FRONT_REST):
            f.material_index = BACK if f.material_index == FRONT else BACK_REST
            for l in f.loops:
                l[uv].uv.x = 1 - l[uv].uv.x
    bmesh.ops.triangulate(loop, faces=loop.faces)
    uv = loop.loops.layers.uv.active
    for f in loop.faces:
        front = T.studio(f.calc_center_median()).z >= 0
        f.material_index = FRONT_REST if front else BACK_REST
        for l in f.loops:
            p = T.studio(l.vert.co)
            l[uv].uv = (tri(p.x / 0.36), 1 - tri(p.y / 0.36))
        f.smooth = True
    kit = Kit(cloth)
    for row in ends:
        for off in (0.07, 0.11):
            kit.line(kit.front, [(row[1].x, row[0].y + off), (row[-2].x, row[0].y + off)], 0.012, ACCENT, 0.002, 0.003)
        for j in range(0, len(row), 3):
            p = row[j]
            kit.free([p, p + V(0.004, -0.05, 0.004), p + V(-0.002, -0.11, 0)], 0.006, RIB)
    for row in ends:  # hem stitching
        kit.line(kit.front, [(row[1].x, row[0].y + 0.025), (row[-2].x, row[0].y + 0.025)], 0.003)
    inner = bmesh.new()
    a = inner.verts.new((0, 0, 0))
    b = inner.verts.new((0.001, 0, 0))
    c = inner.verts.new((0, 0, 0.001))
    inner.loops.layers.uv.new("UVMap")
    inner.faces.new((a, b, c)).material_index = LINING
    kit.shell.free()
    export("scarf", [cloth, loop, kit.trim, inner])


# ---------------------------------------------------------------- bags

def backpack():
    bm = bmesh.new()
    stack(bm, [(-0.72, 0.36, 0.16), (-0.66, 0.44, 0.21), (-0.30, 0.46, 0.23), (0.10, 0.45, 0.21),
               (0.38, 0.41, 0.18), (0.52, 0.33, 0.14), (0.59, 0.20, 0.09)], power=3.4)
    bm = fuse(bm, 0.016, 5)
    wrinkle(bm, 0.008, 3.5)

    def trims(kit, shell):
        front = kit.front
        # front pocket
        kit.patch(front, [(-0.33, -0.26), (0.33, -0.26), (0.34, -0.62), (-0.34, -0.62)], 0.045)
        for a, b in ((((-0.33, -0.26), (0.33, -0.26))), ((-0.34, -0.62), (0.34, -0.62)),
                     ((-0.33, -0.26), (-0.34, -0.62)), ((0.33, -0.26), (0.34, -0.62))):
            kit.line(front, [a, b], 0.012, RIB, 0.040)
        kit.line(front, [(-0.29, -0.31), (0.29, -0.31)], 0.012, METAL, 0.049, ribs=40)
        kit.line(front, [(0.20, -0.31), (0.22, -0.40)], 0.009, METAL, 0.058)
        # main zip arching over the panel
        arch = [(-0.41, -0.16), (-0.40, 0.20), (-0.33, 0.40), (-0.17, 0.51), (0.0, 0.53), (0.17, 0.51),
                (0.33, 0.40), (0.40, 0.20), (0.41, -0.16)]
        kit.line(front, arch, 0.016, RIB, 0.004)
        kit.line(front, arch, 0.008, METAL, 0.014, ribs=110)
        kit.line(front, [(-0.41, -0.16), (-0.39, -0.26)], 0.010, METAL, 0.026)
        kit.around(V(0, -0.66), V(0, 1), 0.012, RIB)
        kit.around(V(0, 0, -0.04), V(0, 0, 1), 0.012, RIB, lift=0.004)
        for y in (-0.56, -0.30 - 0.03):
            kit.line(front, [(-0.30, y), (0.30, y)], 0.0025, lift=0.050)
        # carry handle and shoulder straps
        kit.free(spline([V(-0.13, 0.55, -0.04), V(-0.09, 0.70, -0.05), V(0, 0.735, -0.05), V(0.09, 0.70, -0.05),
                         V(0.13, 0.55, -0.04)], 8), 0.034, RIB, 0.018)
        for s in (-1, 1):
            path = spline([V(s * 0.16, 0.54, -0.10), V(s * 0.34, 0.50, -0.30), V(s * 0.52, 0.20, -0.30),
                           V(s * 0.55, -0.20, -0.26), V(s * 0.50, -0.50, -0.18), V(s * 0.38, -0.66, -0.10)], 10)
            kit.free(path, 0.050, RIB, 0.022, normal=V(s, 0, 0))
            # side bottle pocket
            kit.patch(lambda z, y, s=s: kit.hit(V(2 * s, y, z), V(-s, 0, 0)),
                      [(-0.13, -0.36), (0.13, -0.36), (0.14, -0.66), (-0.14, -0.66)], 0.03)

    finish("backpack", bm, (0.0, 0.58, -0.20), trims, lining=False)


def gym_bag():
    bm = bmesh.new()
    rings = []
    for x, k in ((-0.80, 0.80), (-0.76, 0.93), (-0.68, 1.0), (-0.3, 0.97), (0.0, 0.96), (0.3, 0.97), (0.68, 1.0),
                 (0.76, 0.93), (0.80, 0.80)):
        ring = []
        for i in range(56):
            a = i / 56 * math.tau
            c, s = math.cos(a), math.sin(a)
            y = -0.20 + 0.38 * k * math.copysign(abs(s) ** 0.8, s)
            ring.append(V(x, max(y, -0.52), 0.34 * k * math.copysign(abs(c) ** 0.8, c)))
        rings.append(ring)
    loft(bm, rings)
    bm = fuse(bm, 0.018, 4)
    wrinkle(bm, 0.012, 3.5)

    def trims(kit, shell):
        front = kit.front
        for s in (-1, 1):
            kit.around(V(s * 0.66, 0), V(1, 0), 0.016, RIB, lift=0.002)
            # webbing running under the bag and up into the handles
            x = s * 0.40
            for cast in (front, kit.back):
                kit.line(cast, [(x, -0.50), (x, -0.2), (x, 0.06)], 0.036, ACCENT, 0.004, 0.008)
        for z, cast in ((0.20, front), (-0.20, kit.back)):
            p, _ = cast(-0.40, 0.06)
            q, _ = cast(0.40, 0.06)
            handle = spline([p, V(-0.30, 0.34, z * 0.75), V(-0.12, 0.47, z * 0.35), V(0.12, 0.47, z * 0.35),
                             V(0.30, 0.34, z * 0.75), q], 10)
            kit.free(handle, 0.034, ACCENT, 0.016)
        zip_line = [kit.hit(V(x / 20, 2, 0), V(0, -1, 0)) for x in range(-13, 14)]
        kit.band(zip_line, 0.020, RIB, lift=0.004)
        kit.band(zip_line, 0.009, METAL, lift=0.016, ribs=80)
        kit.line(front, [(-0.26, -0.42), (0.26, -0.42)], 0.010, METAL, 0.008, ribs=36)
        for y in (0.01, -0.46):
            for cast in (front, kit.back):
                kit.line(cast, [(-0.62, y), (-0.46, y)], 0.003)
                kit.line(cast, [(0.46, y), (0.62, y)], 0.003)
        # end pockets
        for s in (-1, 1):
            kit.free([V(s * 0.805, -0.20 + 0.20 * math.sin(i / 32 * math.tau), 0.19 * math.cos(i / 32 * math.tau))
                      for i in range(32)], 0.012, RIB, normal=V(s, 0, 0), closed=True)

    finish("gym_bag", bm, (0.0, 0.50, -0.40), trims, lining=False)


# ---------------------------------------------------------------- the two sets

def assemble(name, top, bottom, drop, waist_cover):
    """A top and trousers worn together; artwork prints on the top only."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts = []
    for source, offset, plain in ((top, 0.0, False), (bottom, drop, True)):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(T.MODELS, f"{source}.glb"))
        for obj in [o for o in bpy.data.objects if o not in before]:
            if obj.type != "MESH":
                continue
            names = [m.name.split(".")[0] for m in obj.data.materials]
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bm.transform(obj.matrix_world)
            uv = bm.loops.layers.uv.active
            for f in bm.faces:
                part = names[f.material_index]
                if plain and part in ("front", "back"):
                    part += "_rest"
                if plain and part in ("front_rest", "back_rest"):
                    for loop in f.loops:  # keep to the unprinted margin of the canvas
                        u, v = loop[uv].uv
                        loop[uv].uv = (tri(u * 0.9), 1 - tri((1 - v) * 0.9))
                f.material_index = MATERIALS.index(part)
            bmesh.ops.translate(bm, verts=bm.verts, vec=T.bl(V(0, offset)))
            if plain:  # the top of the trousers sits inside the top
                for v in bm.verts:
                    if T.studio(v.co).y > waist_cover:
                        v.co.x *= 0.90
                        v.co.y *= 0.82
            parts.append(bm)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj)
    for material in list(bpy.data.materials):
        bpy.data.materials.remove(material)
    export(name, parts, keep=0.55)


def sports_tracksuit():
    assemble("sports_tracksuit", "jacket", "track_pants", -1.22, -0.88)


def pajama_set():
    assemble("pajama_set", "shirt", "sweatpants", -1.22, -0.88)


ACCESSORIES = (baseball_cap, bucket_hat, beanie, socks, scarf, gloves, backpack, gym_bag)


# ---------------------------------------------------------------- dress and sleepwear

def sleep_shirt(trim, shell, bvh, neck):
    top = O.top_of_front()
    O.placket(trim, bvh, top, top - 0.55, half=0.030, buttons=4, radius=0.013)
    O.patch_pocket(trim, bvh, -0.25, 0.20, 0.17, 0.19)
    O.fold_collar(trim, bvh, neck, width=0.062, point=0.05, stand=0.035)


def dress(trim, shell, bvh, neck):
    for y, half in ((-0.22, 0.030),):
        tmp = shell.copy()
        loop = T.ordered_loops(T.bisect(tmp, V(0, y), V(0, 1)))[0]
        T.add_band(trim, T.surface_loop(bvh, loop), half, 0.006, T.COLLAR, lift=0.006, sides=10)
        tmp.free()
    for s in (-1, 1):  # princess seams shaping the bodice
        O.outline(trim, bvh, [(s * 0.27, 0.56), (s * 0.20, 0.25), (s * 0.17, -0.18)], lift=0.003)


def bathrobe(trim, shell, bvh, neck):
    O.lapels(trim, bvh, -0.22, width=0.17, notch=False)
    O.belt(trim, shell, bvh, -0.30, T.COLLAR, buckle=False)
    B.line(trim, bvh, [(0.06, -0.27), (0.10, -0.33), (0.04, -0.35), (0.02, -0.29), (0.09, -0.27)], T.COLLAR,
           radius=0.028, lift=0.03, thick=0.02)
    for x, end in ((0.04, -0.72), (0.11, -0.66)):
        B.line(trim, bvh, [(0.06, -0.33), (x, end)], T.COLLAR, radius=0.026, lift=0.028, thick=0.008)
    O.outline(trim, bvh, [(0.10, -0.34), (0.16, T.HEM_Y + 0.03)], lift=0.006)
    for s in (-1, 1):
        O.patch_pocket(trim, bvh, s * 0.30, -0.62, 0.22, 0.24)
    for loop in B.cuff_loops(shell, 0.06):
        T.add_band(trim, T.surface_loop(bvh, loop), 0.060, 0.010, T.COLLAR, lift=0.004, sides=10)
    O.fold_collar(trim, bvh, neck, width=0.07, point=0.0)


def pleats(bm):
    def amount(p, _):
        fade = max(0.0, min(1.0, (-0.24 - p.y) / 0.5))
        return 0.026 * fade * math.sin(math.atan2(p.z * 1.7, p.x) * 16)
    B.displace(bm, amount)


def worn():
    """Cuts made with the tee kit."""
    hole = T.TANK_ARMHOLE
    bodice = [row for row in T.torso(0.93, 0.96) if row[0] >= 0.30]
    loose = T.armhole(1.04, 0.03)
    return {
        "dress": dict(
            TORSO=[(-1.62, 0.70, 0.36, 0.36), (-1.50, 0.68, 0.35, 0.35), (-1.0, 0.57, 0.28, 0.28),
                   (-0.58, 0.48, 0.22, 0.23), (-0.36, 0.415, 0.172, 0.175), (-0.20, 0.375, 0.158, 0.155),
                   (0.08, 0.425, 0.195, 0.172)] + bodice,
            HEM_Y=-1.50, BOTTOM=-1.56, SLEEVELESS=True, ARMHOLE_CURVE=hole, ARMPIT_Y=hole[0][0], NECK_RX=0.24,
            NECK_FRONT=0.17, NECK_BACK=0.09, PINCH=None, MUSCLE=0.15, RIB_HEM=False, FOLDS=pleats, REMESH=0.018,
            EXTRAS=dress,
        ),
        "sleep_shirt": dict(
            TORSO=[(-1.48, 0.55, 0.20, 0.20), (-1.30, 0.525, 0.19, 0.19)] + T.torso(1.07, 1.10)[1:],
            HEM_Y=-1.38, BOTTOM=-1.44, SLEEVE_SHAPE=T.sleeve(1.10), NECK_BAND=False, V_NECK=True, NECK_FRONT=0.13,
            NECK_RX=0.19, MUSCLE=0.08, PINCH=None, EXTRAS=sleep_shirt,
        ),
        "bathrobe": dict(
            SLEEVE_A=B.ARM_A, SLEEVE_B=B.ARM_B, SLEEVE_SHAPE=B.arm(1.30, 1.35), CUT_X=0.58, ARMHOLE_MIN_Y=-1.0,
            SLEEVE_UV_RADIUS=0.12, SLEEVE_UV_SPAN=0.66, SLEEVE_UV_CENTRE=0.34, MUSCLE=0.05, PINCH=None,
            RIB_HEM=True, REMESH=0.018, FOLDS=B.bunching(0.007), TORSO=O.coat(1.12, -1.40), BOTTOM=-1.48,
            HEM_Y=-1.40, ARMHOLE_CURVE=loose, ARMPIT_Y=loose[0][0], NECK_BAND=False, V_NECK=True, NECK_FRONT=0.07,
            EXTRAS=bathrobe,
        ),
    }


def build_all():
    only = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else None
    base = dict(vars(T))
    for name, cut_ in worn().items():
        if only and name not in only:
            continue
        vars(T).update(base)
        vars(T).update(cut_)
        T.main(name)
    vars(T).update(base)
    for build in ACCESSORIES:
        if only and build.__name__ not in only:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build()
    for build in (sports_tracksuit, pajama_set):
        if not only or build.__name__ in only:
            build()


if __name__ == "__main__":
    build_all()
