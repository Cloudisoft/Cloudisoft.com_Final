"""Build Cloudi, the Cloudisoft mascot, in Blender from script.

Run headless (Blender 5.x as the `bpy` Python module, see blender/README.md):

    python blender/cloudi/build_cloudi.py            # build + export public/cloudi/cloudi.glb
    python blender/cloudi/build_cloudi.py --blend    # also save blender/cloudi/cloudi.blend

Everything is procedural so the character can be re-generated and tweaked in
code review. Scene units are Blender metres; the front of the character faces
-Y (Blender's front view). glTF export converts to three.js' +Y-up.

What the GLB contains
  * meshes: body (fur), emblem (gold circuit crest), eyeL/eyeR, brows, mouth,
    blushL/blushR, handL/handR, headphones, heart (prop, hidden by the runtime)
  * morph targets (blendshapes) for expressions, listed in cloudi.json
  * an armature (root > body > headset, handL, handR, prop) and actions:
    idle, wave, greet, bye, talk, listen, happy, sad, sleep, angry
"""
from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
OUT_DIR = REPO / "public" / "cloudi"

# --------------------------------------------------------------------------
# palette (linear-ish sRGB values tuned against the reference art)
FUR = (0.99, 0.985, 0.98, 1)
FUR_WARM = (1.0, 0.7, 0.36, 1)
GOLD = (1.0, 0.62, 0.16, 1)
GOLD_GLOW = (1.0, 0.55, 0.12, 1)
CHROME = (0.86, 0.84, 0.82, 1)
CUP = (0.025, 0.02, 0.018, 1)
EYE_DARK = (0.012, 0.005, 0.003, 1)
IRIS = (0.62, 0.24, 0.03, 1)
MOUTH = (0.30, 0.025, 0.03, 1)
TONGUE = (0.95, 0.32, 0.34, 1)
LASH = (0.13, 0.03, 0.0, 1)
BLUSH = (1.0, 0.40, 0.33, 1)
HEART = (0.85, 0.03, 0.05, 1)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = 24
    s.unit_settings.system = "METRIC"


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def material(name, color, rough=0.5, metal=0.0, emit=None, emit_strength=0.0,
             sheen=0.0, coat=0.0, alpha_tex=None, vcol=False, vtex=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = color
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = emit
        p.inputs["Emission Strength"].default_value = emit_strength
    if sheen:
        p.inputs["Sheen Weight"].default_value = sheen
        p.inputs["Sheen Roughness"].default_value = 0.35
        p.inputs["Sheen Tint"].default_value = (1, 0.95, 0.9, 1)
    if coat:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.03
    if vcol:
        a = nt.nodes.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    if alpha_tex is not None:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = alpha_tex
        nt.links.new(t.outputs["Alpha"], p.inputs["Alpha"])
        if vtex:
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs[6].default_value = color
            nt.links.new(t.outputs["Color"], mix.inputs[7])
            nt.links.new(mix.outputs[2], p.inputs["Base Color"])
            nt.links.new(mix.outputs[2], p.inputs["Emission Color"])
        m.surface_render_method = "BLENDED"
    return m


def ellipsoid(name, center, radii, mat, segments=40, rings=24):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) + Vector(center)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def tube(name, pts, radius, mat, res=4, closed=False, taper=None):
    """Polyline -> round tube mesh. `taper(i/n)` scales radius along the path."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
        if taper:
            sp.points[i].radius = taper(i / max(1, len(pts) - 1))
    sp.use_cyclic_u = closed
    ob = link(bpy.data.objects.new(name, cu))
    cu.materials.append(mat)
    return to_mesh(ob)


def to_mesh(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    name = ob.name
    mats = list(ob.data.materials) if hasattr(ob.data, "materials") else []
    bpy.data.objects.remove(ob)
    out = link(bpy.data.objects.new(name, me))
    if not me.materials:
        for m in mats:
            me.materials.append(m)
    for f in me.polygons:
        f.use_smooth = True
    return out


def join(name, objs):
    """Join meshes into one object (keeps their materials)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    mats = []
    for o in objs:
        tmp = bmesh.new()
        tmp.from_mesh(o.data)
        tmp.transform(o.matrix_world)
        idx = {}
        for i, m in enumerate(o.data.materials):
            if m not in mats:
                mats.append(m)
            idx[i] = mats.index(m)
        for f in tmp.faces:
            f.material_index = idx.get(f.material_index, 0)
        tmp_me = bpy.data.meshes.new("_tmp")
        tmp.to_mesh(tmp_me)
        tmp.free()
        bm.from_mesh(tmp_me)
        bpy.data.meshes.remove(tmp_me)
        bpy.data.objects.remove(o)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    for f in me.polygons:
        f.use_smooth = True
    return link(bpy.data.objects.new(name, me))


def track(direction: Vector) -> Matrix:
    """Rotation whose local -Y points along `direction` (local front)."""
    return (-direction).to_track_quat("Y", "Z").to_matrix().to_4x4()


# --------------------------------------------------------------------------
# body: fused metaball cloud
BODY_PUFFS = [
    # centre x, y, z     radii x, y, z      (front faces -Y)
    # Matched to the reference silhouette: a tall round crown carrying the
    # emblem, small shoulder puffs, round cheeks and a fat, soft bottom.
    ((0.00, 0.00, 0.00), (0.86, 0.62, 0.56)),   # core / face
    ((0.00, 0.03, 0.40), (0.62, 0.54, 0.52)),   # crown dome (carries the emblem)
    ((-0.58, 0.05, 0.34), (0.34, 0.44, 0.34)),  # shoulder left
    ((0.58, 0.05, 0.34), (0.34, 0.44, 0.34)),   # shoulder right
    ((-0.84, 0.05, -0.02), (0.36, 0.46, 0.38)), # cheek puff left
    ((0.84, 0.05, -0.02), (0.36, 0.46, 0.38)),  # cheek puff right
    ((-0.46, -0.10, -0.26), (0.40, 0.50, 0.33)), # puffy cheeks under the eyes
    ((0.46, -0.10, -0.26), (0.40, 0.50, 0.33)),
    ((-0.62, 0.00, -0.34), (0.40, 0.50, 0.32)), # bottom: three big soft lobes
    ((0.00, -0.02, -0.40), (0.52, 0.56, 0.34)),
    ((0.62, 0.00, -0.34), (0.40, 0.50, 0.32)),
]


def build_body(mat):
    """Union of puffs -> voxel remesh -> light smoothing keeps soft creases
    between the lobes, like the art."""
    puffs = [ellipsoid("puff", c, r, mat, 48, 32) for c, r in BODY_PUFFS]
    body = join("body", puffs)
    rm = body.modifiers.new("remesh", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = 0.018
    sm = body.modifiers.new("smooth", "CORRECTIVE_SMOOTH")
    sm.factor, sm.iterations = 0.6, 8
    sm.smooth_type = "LENGTH_WEIGHTED"
    sm.use_only_smooth = True
    sm2 = body.modifiers.new("smooth2", "SMOOTH")
    sm2.factor, sm2.iterations = 0.5, 3
    d = body.modifiers.new("dec", "DECIMATE")
    d.ratio = 0.22
    body = apply_mods(body)
    body.data.materials.clear()
    body.data.materials.append(mat)
    # warm golden underside / edges (COLOR_0 in glTF)
    me = body.data
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    zmin = min(v.co.z for v in me.vertices)
    zmax = max(v.co.z for v in me.vertices)
    for li, loop in enumerate(me.loops):
        v = me.vertices[loop.vertex_index]
        t = (v.co.z - zmin) / (zmax - zmin)
        warm = max(0.0, min(1.0, (0.3 - t) / 0.3)) ** 1.4
        side = max(0.0, abs(v.normal.x) - 0.55) * 0.7
        w = min(1.0, warm + side)
        cool = max(0.0, v.normal.z - 0.35) * 0.9 * (1 - w)
        base = [FUR[i] * (1 - cool) + (0.86, 0.87, 0.98)[i] * cool for i in range(3)]
        c = [base[i] * (1 - w) + FUR_WARM[i] * w for i in range(3)]
        col.data[li].color = (*c, 1)
    return body


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    name = ob.name
    bpy.data.objects.remove(ob)
    out = link(bpy.data.objects.new(name, me))
    for f in me.polygons:
        f.use_smooth = True
    return out


class Surface:
    """Ray casts onto the body from the front, to place face parts on it."""

    def __init__(self, ob):
        self.bvh = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())

    def hit(self, x, z, offset=0.0):
        loc, nrm, _, _ = self.bvh.ray_cast(Vector((x, -5.0, z)), Vector((0, 1, 0)))
        if loc is None:
            raise RuntimeError(f"no body surface at x={x} z={z}")
        return loc + nrm * offset, nrm


# --------------------------------------------------------------------------
# gold circuit crest on the crown dome
def crest_outline(n=120):
    """Cloud-shaped outline (three lobes) in the x/z plane, as in the art."""
    lobes = [(-0.40, 0.39, 0.21), (0.0, 0.53, 0.34), (0.40, 0.39, 0.21)]
    base = (0.0, 0.27, 0.52, 0.12)  # ellipse: cx, cz, rx, rz

    def inside(x, z):
        if any((x - cx) ** 2 + (z - cz) ** 2 <= r * r for cx, cz, r in lobes):
            return True
        bx, bz, rx, rz = base
        return ((x - bx) / rx) ** 2 + ((z - bz) / rz) ** 2 <= 1

    c = Vector((0.0, 0.30))
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        d = Vector((math.cos(a), math.sin(a)))
        t = 0.0
        while inside(*(c + d * (t + 0.004))):
            t += 0.004
        pts.append(c + d * t)
    return pts, inside


CREST_TRACES = [
    # end x, end z, bend z  (each trace leaves the stem and climbs to a dot)
    (-0.38, 0.42, 0.29),
    (-0.26, 0.57, 0.34),
    (-0.13, 0.70, 0.38),
    (0.00, 0.78, 0.40),
    (0.13, 0.70, 0.38),
    (0.26, 0.57, 0.34),
    (0.38, 0.42, 0.29),
]


CREST_SX, CREST_SZ, CREST_Z0 = 1.24, 1.0, 0.15


def build_crest(surf, mat_gold, mat_plate, mat_dot):
    outline, inside = crest_outline()

    def hitm(x, z, off):
        """Emblem design space -> head: wide, and its lobes run just inside the
        crown's silhouette like the art, with the base right above the eyes."""
        return surf.hit(x * CREST_SX, CREST_Z0 + (z - 0.15) * CREST_SZ, off)
    parts = []
    # warm glowing plate following the dome, inside the outline
    me = bpy.data.meshes.new("crestPlate")
    bm = bmesh.new()
    step = 0.022
    grid = {}
    xs = [i * step - 0.62 for i in range(int(1.24 / step) + 1)]
    zs = [i * step + 0.1 for i in range(int(0.8 / step) + 1)]
    for ix, x in enumerate(xs):
        for iz, z in enumerate(zs):
            if inside(x, z):
                p, _ = hitm(x, z, 0.006)
                grid[(ix, iz)] = bm.verts.new(p)
    for (ix, iz), v in grid.items():
        q = [(ix, iz), (ix + 1, iz), (ix + 1, iz + 1), (ix, iz + 1)]
        if all(k in grid for k in q):
            bm.faces.new([grid[k] for k in q])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat_plate)
    for f in me.polygons:
        f.use_smooth = True
    parts.append(link(bpy.data.objects.new("crestPlate", me)))

    # outline rim
    rim = [hitm(p.x, p.y, 0.018)[0] for p in outline]
    parts.append(tube("crestRim", rim, 0.03, mat_gold, closed=True))

    # traces: stem from between the eyes, fanning out to dots
    stem_bottom = 0.16
    for ex, ez, bz in CREST_TRACES:
        # trunk: parallel vertical lines that split off with a 45-degree bend
        x0 = ex * 0.24
        bend = max(stem_bottom + 0.05, ez - 0.06 - abs(ex - x0))
        path2d = [(x0, stem_bottom), (x0, bend), (ex, ez - 0.06), (ex, ez)]
        pts = []
        for (ax, az), (bx, bz2) in zip(path2d, path2d[1:]):
            for k in range(8):
                t = k / 8
                pts.append((ax + (bx - ax) * t, az + (bz2 - az) * t))
        pts.append(path2d[-1])
        p3 = [hitm(x, z, 0.016)[0] for x, z in pts]
        parts.append(tube("trace", p3, 0.011, mat_gold, res=2))
        dot, n = hitm(ex, ez, 0.022)
        d = ellipsoid("dot", (0, 0, 0), (0.056, 0.026, 0.056), mat_dot, 20, 12)
        d.matrix_world = Matrix.Translation(dot) @ track(n)
        parts.append(d)
    return join("emblem", parts)


# --------------------------------------------------------------------------
# face
EYE_X, EYE_Z = 0.3, -0.14
EYE_R = (0.128, 0.06, 0.145)
EYE_SCALE = 1.75


def dome_y(x, z, r=EYE_R):
    k = 1 - (x / r[0]) ** 2 - (z / r[2]) ** 2
    return -r[1] * math.sqrt(max(0.0, k))


def build_eye(name, side, surf, mats):
    """One eye in its own local frame; shape keys: close, wide, half,
    lid_happy, lid_closed, look_l, look_r."""
    parts = []
    parts.append(ellipsoid("eyeBase", (0, 0, 0), EYE_R, mats["eye"], 48, 28))
    n_base = len(parts[0].data.vertices)
    parts.append(ellipsoid("iris", (0, -0.004, -0.022), (0.104, 0.06, 0.112), mats["iris"], 40, 24))
    parts.append(ellipsoid("pupil", (0, -0.009, 0.026), (0.09, 0.06, 0.094), mats["eye"], 40, 24))
    # glossy highlights (art: big one upper-left, small one lower-right)
    hx, hz = -0.042, 0.052
    hl = [(hx, hz, 0.05), (-hx * 1.05, -0.06, 0.022), (hx + 0.058, hz + 0.022, 0.014)]
    for x, z, r in hl:
        y = dome_y(x, z) - 0.014
        parts.append(ellipsoid("hl", (x, y, z), (r, r * 0.35, r), mats["hl"], 20, 12))
    # little lash flicks at the outer corner
    ox = EYE_R[0] * side
    for k, (a, l) in enumerate([(0.75, 0.05), (0.45, 0.055), (0.15, 0.045)]):
        base = Vector((ox * 0.86, dome_y(ox * 0.86, 0.09) - 0.004, 0.1 - k * 0.035))
        tip = base + Vector((side * l * math.cos(a), -0.01, l * math.sin(a)))
        parts.append(tube("lash", [base, (base + tip) / 2 + Vector((0, 0, 0.004)), tip], 0.011, mats["lash"],
                          res=2, taper=lambda t: 1 - 0.8 * t))
    eye_count = sum(len(p.data.vertices) for p in parts)

    # closed-eye arcs: happy (^) and sleepy/blink (u)
    def arc(kind):
        pts = []
        for i in range(17):
            t = i / 16 * 2 - 1
            x = t * 0.125
            z = (0.05 - 0.075 * t * t) if kind == "happy" else (-0.02 + 0.035 * t * t - 0.035)
            pts.append((x, -0.072 - 0.022 * (1 - t * t), z))
        # outer-corner lash tick
        pts.append((side * 0.15, -0.035, pts[-1 if side > 0 else 0][2] + 0.02))
        if side < 0:
            pts = pts[::-1]
        return tube("arc_" + kind, [p for p in pts], 0.02, mats["lash"], res=3,
                    taper=lambda t: 0.55 + 0.45 * math.sin(math.pi * min(1, t * 1.05)))

    a_h = arc("happy")
    a_c = arc("closed")
    n_h = len(a_h.data.vertices)
    ob = join(name, parts + [a_h, a_c])
    me = ob.data
    verts = me.vertices
    n_eye = eye_count
    rest = [v.co.copy() for v in verts]
    # basis: arcs collapsed to a point (invisible)
    def centroid(rng):
        c = Vector()
        for i in rng:
            c += rest[i]
        return c / len(rng)

    rng_h = range(n_eye, n_eye + n_h)
    rng_c = range(n_eye + n_h, len(verts))
    ch, cc = centroid(rng_h), centroid(rng_c)
    for i in rng_h:
        verts[i].co = ch + (rest[i] - ch) * 0.001
    for i in rng_c:
        verts[i].co = cc + (rest[i] - cc) * 0.001
    ob.shape_key_add(name="Basis")

    def key(kname, fn):
        k = ob.shape_key_add(name=kname, from_mix=False)
        for i in range(len(verts)):
            k.data[i].co = fn(i, verts[i].co.copy())

    eye_rng = range(n_eye)
    key("close", lambda i, c: Vector((c.x, c.y * 0.4, c.z * 0.05 - 0.01)) if i in eye_rng else c)
    key("wide", lambda i, c: Vector((c.x * 1.1, c.y * 1.05, c.z * 1.12 + 0.006)) if i in eye_rng else c)
    key("half", lambda i, c: Vector((c.x, c.y, min(c.z, 0.035 + c.z * 0.25) if c.z > 0 else c.z * 0.9)) if i in eye_rng else c)
    key("lid_happy", lambda i, c: rest[i] if i in rng_h else c)
    key("lid_closed", lambda i, c: rest[i] if i in rng_c else c)
    # pupils/highlights glance sideways (iris+pupil+hl move, base stays)
    look = range(n_base, eye_count)
    key("look_l", lambda i, c: c + Vector((-0.03, 0, 0)) if i in look else c)
    key("look_r", lambda i, c: c + Vector((0.03, 0, 0)) if i in look else c)

    p, n = surf.hit(EYE_X * side, EYE_Z, 0.004)
    # face mostly forward (like the art) instead of following the cheek's curve,
    # and keep the eyes shallow so they sit in the face instead of popping out
    n = (n + Vector((0, -2.5, 0))).normalized()
    sc = Matrix.Diagonal((EYE_SCALE, EYE_SCALE * 0.55, EYE_SCALE, 1))
    ob.matrix_world = Matrix.Translation(p) @ track(n) @ sc
    return ob


def mouth_shape(kind, t):
    """Upper/lower lip z for parameter t in [-1, 1] (x = t*w)."""
    if kind == "smile":
        w = 0.05
        u = 0.016 * t * t
        lo = u - 0.014 * (1 - t * t)
    elif kind == "open":
        w = 0.07
        u = 0.022 * t * t - 0.004
        lo = u - 0.075 * (1 - t * t) ** 0.75
    elif kind == "pout":
        w = 0.04
        u = -0.016 * t * t + 0.008
        lo = u - 0.009 * (1 - t * t)
    elif kind == "wobble":
        w = 0.048
        u = 0.007 * math.sin(math.pi * (t + 1) * 1.5) - 0.004 * t * t
        lo = u - 0.009 * (1 - t * t)
    elif kind == "o":
        w = 0.034
        u = 0.03 * math.sqrt(max(0, 1 - t * t))
        lo = -u
    else:
        raise ValueError(kind)
    return w, u, lo


def build_mouth(surf, mats):
    n = 24
    kinds = ["smile", "open", "pout", "wobble", "o"]

    def contour(kind):
        pts = []
        for i in range(n + 1):
            t = -1 + 2 * i / n
            w, u, _ = mouth_shape(kind, t)
            pts.append(Vector((t * w, 0, u)))
        for i in range(n - 1, 0, -1):
            t = -1 + 2 * i / n
            w, _, lo = mouth_shape(kind, t)
            pts.append(Vector((t * w, 0, lo)))
        return pts

    base = contour("smile")
    me = bpy.data.meshes.new("mouth")
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in base]
    c = bm.verts.new(sum(base, Vector()) / len(base))
    for i in range(len(vs)):
        bm.faces.new([c, vs[i], vs[(i + 1) % len(vs)]])
    # tongue: small disc in the lower part, collapsed unless the mouth opens
    tv = []
    for i in range(16):
        a = 2 * math.pi * i / 16
        tv.append(bm.verts.new((0.03 * math.cos(a), -0.002, -0.055 + 0.016 * math.sin(a))))
    tc = bm.verts.new((0, -0.002, -0.055))
    for i in range(16):
        f = bm.faces.new([tc, tv[i], tv[(i + 1) % 16]])
        f.material_index = 1
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mats["mouth"])
    me.materials.append(mats["tongue"])
    ob = link(bpy.data.objects.new("mouth", me))
    nm = len(base) + 1
    rest = [v.co.copy() for v in me.vertices]
    tongue_c = rest[-1]
    for i in range(nm, len(rest)):
        me.vertices[i].co = tongue_c + (rest[i] - tongue_c) * 0.001 + Vector((0, 0, 0.04))
    ob.shape_key_add(name="Basis")
    for kind in kinds[1:]:
        k = ob.shape_key_add(name=kind, from_mix=False)
        pts = contour(kind)
        cen = sum(pts, Vector()) / len(pts)
        for i, p in enumerate(pts):
            k.data[i].co = p
        k.data[len(pts)].co = cen
        if kind == "open":
            for i in range(nm, len(rest)):
                k.data[i].co = rest[i]
    p, nrm = surf.hit(0, -0.29, 0.018)
    ob.matrix_world = Matrix.Translation(p) @ track(nrm) @ Matrix.Scale(2.1, 4)
    return ob


def build_brows(surf, mat):
    """Two short strokes; keys: angry (inner ends down), worried (inner up), raise."""
    objs = []
    for side in (-1, 1):
        pts = []
        for i in range(9):
            t = i / 8
            x = side * (0.24 + 0.1 * t)
            z = 0.085 + 0.02 * math.sin(math.pi * t)
            pts.append((x, z))
        p3 = [surf.hit(x, z, 0.006)[0] for x, z in pts]
        objs.append(tube("brow", p3, 0.013, mat, res=3, taper=lambda t: 0.45 + 0.55 * math.sin(math.pi * t)))
    ob = join("brows", objs)
    me = ob.data
    rest = [v.co.copy() for v in me.vertices]
    ob.shape_key_add(name="Basis")

    def key(name, fn):
        k = ob.shape_key_add(name=name, from_mix=False)
        for i, c in enumerate(rest):
            k.data[i].co = fn(c)

    def inner(c):  # 1 at the inner end, 0 at the outer end
        return max(0.0, min(1.0, (0.43 - abs(c.x)) / 0.14))

    key("angry", lambda c: c + Vector((0, 0, -0.05 * inner(c) + 0.012)))
    key("worried", lambda c: c + Vector((0, 0, 0.045 * inner(c) - 0.01)))
    key("raise", lambda c: c + Vector((0, 0, 0.035)))
    return ob


def blush_image():
    """Soft blush with the three little light hatch strokes seen in the art."""
    size = 128
    img = bpy.data.images.new("blush", size, size, alpha=True)
    px = []
    for y in range(size):
        for x in range(size):
            dx = (x + 0.5) / size * 2 - 1
            dy = (y + 0.5) / size * 2 - 1
            d = min(1.0, math.sqrt(dx * dx + dy * dy))
            a = (1 - d) ** 1.25
            c = 1.0
            for k in (-0.32, 0.0, 0.32):  # diagonal hatch strokes, lighter
                u = dx - k - dy * 0.55
                if abs(u) < 0.045 and abs(dy) < 0.3:
                    c = 0.0
                    a = max(a, 0.9)
            # colour channel: 1 = blush, 0 = light stroke (mixed in the shader)
            px += [1.0, 0.55 + 0.45 * c, 0.6 + 0.4 * c, a * 0.95]
    img.pixels = px
    img.pack()
    return img


def build_blush(surf, mat, side):
    me = bpy.data.meshes.new("blush")
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    n = 12
    grid = {}
    cx, cz, rx, rz = side * 0.56, -0.3, 0.19, 0.11
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, j / n
            x, z = cx + (u * 2 - 1) * rx, cz + (v * 2 - 1) * rz
            p, _ = surf.hit(x, z, 0.004)
            grid[(i, j)] = (bm.verts.new(p), (u, v))
    for i in range(n):
        for j in range(n):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            f = bm.faces.new([grid[k][0] for k in q])
            for loop, k in zip(f.loops, q):
                loop[uv].uv = grid[k][1]
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new("blushL" if side < 0 else "blushR", me))
    for f in me.polygons:
        f.use_smooth = True
    return ob


def build_hand(name, center, mat):
    """Soft mitten paw: palm, three finger bumps along the top (the creases make
    it read as a hand, not a chin) and a thumb on the inner side."""
    cx, cy, cz = center
    inward = -math.copysign(1.0, cx)  # thumb points toward the middle
    parts = [ellipsoid(name, center, (0.145, 0.125, 0.13), mat, 32, 20)]
    for i, dx in enumerate((-0.07, 0.0, 0.07)):
        parts.append(ellipsoid(name + "F", (cx + dx, cy - 0.035, cz + 0.085 - abs(dx) * 0.35),
                               (0.052, 0.06, 0.058), mat, 20, 12))
    parts.append(ellipsoid(name + "T", (cx + inward * 0.12, cy - 0.03, cz + 0.02),
                           (0.05, 0.055, 0.06), mat, 20, 12))
    return join(name, parts)


# --------------------------------------------------------------------------
# headphones
def build_headphones(body, mats):
    xs = [v.co.x for v in body.data.vertices]
    zs = [v.co.z for v in body.data.vertices]
    half_w = max(xs)
    top = max(zs)
    cup_x = half_w * 0.9
    cup_z = -0.04
    parts = []
    CUP_TURN = math.radians(28)  # cups turned toward the viewer so the logo face reads, like the art
    for side in (-1, 1):
        cx = side * cup_x
        cp = []
        cp.append(cylinder_x("cup", (cx + side * 0.06, 0.06, cup_z), 0.42, 0.24, mats["cup"]))
        # thin gold rim on the outer face + soft warm ring where the cup meets the fur
        cp.append(torus_x("rim", (cx + side * 0.18, 0.06, cup_z), 0.37, 0.045, mats["goldMetal"]))
        cp.append(torus_x("glow", (cx - side * 0.055, 0.06, cup_z), 0.41, 0.02, mats["glow"]))
        cp += cup_logo((cx + side * 0.19, 0.06, cup_z), side, mats["gold"])
        piv = Matrix.Translation((cx, 0.06, cup_z))
        rot = piv @ Matrix.Rotation(-side * CUP_TURN, 4, "Z") @ piv.inverted()
        for ob in cp:
            ob.data.transform(rot)
        parts += cp
    # band: a wide, flat gunmetal strap high over the crown (like the art),
    # bright beveled edges, a dark padded underside and chunky sliders into the cups
    pts = []
    rx, rz = cup_x + 0.02, (top + 0.07) - (cup_z + 0.5)
    for i in range(61):
        a = math.pi * i / 60
        pts.append((-math.cos(a) * rx, 0.1, cup_z + 0.5 + math.sin(a) * rz))
    parts.append(strap("band", pts, 0.17, 0.16, mats["bandMetal"]))
    parts.append(strap("bandPad", [(x * 0.97, y, cup_z + 0.5 + (z - cup_z - 0.5) * 0.93) for x, y, z in pts[6:-6]],
                       0.11, 0.06, mats["cup"]))
    for side in (-1, 1):
        cx = side * (cup_x + 0.02)
        parts.append(strap("slider", [(cx, 0.1, cup_z + 0.36), (cx, 0.1, cup_z + 0.56)], 0.13, 0.08, mats["chrome"]))
    return join("headphones", parts)


def strap(name, pts, width, thick, mat):
    """Sweep a rounded rectangle (width along Y, thickness across the path) along pts."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    Y = Vector((0, 1, 0))
    for i, p in enumerate(pts):
        p = Vector(p)
        a = Vector(pts[max(i - 1, 0)]); b = Vector(pts[min(i + 1, len(pts) - 1)])
        T = (b - a).normalized()
        Nn = T.cross(Y).normalized()
        ring = []
        for k in range(16):
            ang = 2 * math.pi * k / 16
            cy, cn = math.cos(ang), math.sin(ang)
            # superellipse -> flat strap with rounded edges
            sy = math.copysign(abs(cy) ** 0.35, cy) * width / 2
            sn = math.copysign(abs(cn) ** 0.35, cn) * thick / 2
            ring.append(bm.verts.new(p + Y * sy + Nn * sn))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(16):
            bm.faces.new([r0[k], r1[k], r1[(k + 1) % 16], r0[(k + 1) % 16]])
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    for f in me.polygons:
        f.use_smooth = True
    return ob


def cylinder_x(name, center, r, depth, mat):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=r, radius2=r * 0.94, depth=depth)
    bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2 * (1 if center[0] > 0 else -1), 3, "Y"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(center))
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    b = ob.modifiers.new("bev", "BEVEL")
    b.width, b.segments = 0.04, 4
    b.limit_method = "ANGLE"
    return apply_mods(ob)


def torus_x(name, center, R, r, mat):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    segs, rs = 64, 12
    rings = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ring = []
        for j in range(rs):
            b = 2 * math.pi * j / rs
            rr = R + r * math.cos(b)
            ring.append(bm.verts.new((center[0] + r * math.sin(b), center[1] + rr * math.cos(a), center[2] + rr * math.sin(a))))
        rings.append(ring)
    for i in range(segs):
        for j in range(rs):
            bm.faces.new([rings[i][j], rings[(i + 1) % segs][j], rings[(i + 1) % segs][(j + 1) % rs], rings[i][(j + 1) % rs]])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    for f in me.polygons:
        f.use_smooth = True
    return ob


def cup_logo(center, side, mat):
    """Mini Cloudisoft cloud-circuit logo on the outer face of a cup."""
    outline, _ = crest_outline(72)
    s = 0.42
    cx, cy, cz = center

    def P(x, z):  # logo plane: faces +-X; local x -> world y, z -> z
        return (cx + side * 0.004, cy - side * (x * s) * -1, cz + (z - 0.5) * s)

    parts = [tube("logoRim", [P(p.x, p.y) for p in outline], 0.011, mat, res=3, closed=True)]
    for ex, ez, bz in CREST_TRACES:
        x0 = ex * 0.08
        pts = [(0.0, 0.12), (x0, bz), (ex, min(bz + abs(ex - x0) * 0.9, ez - 0.05)), (ex, ez)]
        parts.append(tube("logoTrace", [P(x, z) for x, z in pts], 0.0065, mat, res=2))
        parts.append(ellipsoid("logoDot", P(ex, ez), (0.017, 0.017, 0.017), mat, 12, 8))
    return parts


def build_heart(mat):
    pts = []
    for i in range(64):
        t = 2 * math.pi * i / 64
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x / 75, 0, z / 75))
    cu = bpy.data.curves.new("heart", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = 0.05
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, (x, _, z) in enumerate(pts):
        sp.points[i].co = (x, z, 0, 1)
    sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new("heart", cu))
    cu.materials.append(mat)
    ob = to_mesh(ob)
    ob.matrix_world = Matrix.Identity(4)
    ob.data.transform(Matrix.Translation(HEART_AT) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    return ob


# --------------------------------------------------------------------------
# rig + animation
BONES = {
    # name: (head, tail, parent)
    "root": ((0, 0, -0.9), (0, 0, -0.7), None),
    "body": ((0, 0, -0.7), (0, 0, 0.1), "root"),
    "headset": ((0, 0, 0.1), (0, 0, 0.4), "body"),
    "handL": ((-0.55, -0.12, -0.3), (-0.55, -0.12, -0.15), "body"),   # tucked in at rest
    "handR": ((0.55, -0.12, -0.3), (0.55, -0.12, -0.15), "body"),
    "prop": ((0, -0.7, -0.62), (0, -0.7, -0.47), "body"),
}


def build_rig():
    arm_data = bpy.data.armatures.new("CloudiRig")
    arm = link(bpy.data.objects.new("CloudiRig", arm_data))
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (h, t, parent) in BONES.items():
        b = arm_data.edit_bones.new(name)
        b.head, b.tail = h, t
        if parent:
            b.parent = arm_data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
    return arm


def parent_to_bone(ob, arm, bone):
    mw = ob.matrix_world.copy()
    ob.parent = arm
    ob.parent_type = "BONE"
    ob.parent_bone = bone
    bpy.context.view_layer.update()
    ob.matrix_world = mw


def W(dx=0.0, dy=0.0, dz=0.0):
    """World offset -> pose-bone local location for our upright bones."""
    return (dx, dz, -dy)


# Hand targets: ("s", x, z, out) = on the body surface at x/z, `out` in front
# of it; ("w", x, y, z) = absolute world position. Resolved in resolve_hands().
HAND_TARGETS = {
    "rest": (None, None),
    "cheeks": (("s", -0.08, -0.4, 0.17), ("s", 0.07, -0.45, 0.22)),    # hehe: paws clasped under the mouth
    "pray": (("s", -0.055, -0.52, 0.18), ("s", 0.055, -0.52, 0.18)),     # thank you
    "heart": (("s", -0.24, -0.48, 0.2), ("s", 0.24, -0.48, 0.2)),        # love you
    "sides": (("w", -1.14, -0.3, -0.33), ("w", 1.14, -0.3, -0.33)),      # sorry
    "wave": (None, ("w", 1.32, -0.18, 0.06)),                            # good morning
}
HAND_POSES: dict = {}
HEART_AT = (0, -0.7, -0.45)


def resolve_hands(surf):
    for name, pair in HAND_TARGETS.items():
        offs = []
        for bone, t in zip(("handL", "handR"), pair):
            rest = Vector(BONES[bone][0])
            if t is None:
                offs.append((0.0, 0.0, 0.0))
                continue
            if t[0] == "s":
                p, _ = surf.hit(t[1], t[2], t[3])
            else:
                p = Vector(t[1:])
            offs.append(tuple(round(c, 4) for c in (p - rest)))
        HAND_POSES[name] = tuple(offs)


def pose_hands(arm, name):
    l, r = HAND_POSES[name]
    arm.pose.bones["handL"].location = W(*l)
    arm.pose.bones["handR"].location = W(*r)


def keyframes(arm, action_name, frames, fn):
    """fn(frame) -> {bone: {"loc": (...), "rot": (...), "scale": (...)}}."""
    act = bpy.data.actions.new(action_name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    for f in frames:
        pose = fn(f)
        for bone, ch in pose.items():
            pb = arm.pose.bones[bone]
            if "loc" in ch:
                pb.location = ch["loc"]
                pb.keyframe_insert("location", frame=f)
            if "rot" in ch:
                pb.rotation_euler = ch["rot"]
                pb.keyframe_insert("rotation_euler", frame=f)
            if "scale" in ch:
                pb.scale = ch["scale"]
                pb.keyframe_insert("scale", frame=f)
    return act


def build_actions(arm):
    L = 72  # 3 s at 24 fps
    ph = lambda f, n=L: 2 * math.pi * f / n
    acts = []

    def idle(f):
        s = math.sin(ph(f))
        return {
            "body": {"loc": W(dz=0.045 * s), "scale": (1 + 0.012 * s, 1 - 0.015 * s, 1 + 0.012 * s), "rot": (0, 0, 0)},
            "handL": {"loc": W(dz=0.02 * math.sin(ph(f) - 0.8))},
            "handR": {"loc": W(dz=0.02 * math.sin(ph(f) - 1.1))},
            "headset": {"rot": (0, 0.0, 0)},
        }
    acts.append(keyframes(arm, "idle", range(0, L + 1, 6), idle))

    def wave_pose(f, n=48, hop=0.0):
        t = f / n
        up = min(1, t * 4) * min(1, (1 - t) * 4)
        sway = math.sin(ph(f, n / 3))
        return {
            "body": {"loc": W(dz=hop * math.sin(math.pi * min(1, t * 2)) + 0.02 * math.sin(ph(f, n))),
                     "rot": (0, 0.06 * up * sway, 0), "scale": (1, 1, 1)},
            "handR": {"loc": W(*(Vector(HAND_POSES["wave"][1]) * up + Vector((0.05 * sway * up, 0, 0.04 * sway * up))))},
            "handL": {"loc": W(dz=0.02 * math.sin(ph(f, n)))},
        }
    acts.append(keyframes(arm, "wave", range(0, 49, 3), lambda f: wave_pose(f)))
    acts.append(keyframes(arm, "greet", range(0, 49, 3), lambda f: wave_pose(f, hop=0.12)))

    def bye(f, n=48):
        p = wave_pose(f, n)
        t = f / n
        p["body"]["scale"] = (1 - 0.06 * t, 1 - 0.06 * t, 1 - 0.06 * t)
        return p
    acts.append(keyframes(arm, "bye", range(0, 49, 3), bye))

    def talk(f, n=24):
        s = abs(math.sin(ph(f, n)))
        return {"body": {"loc": W(dz=0.02 * s), "scale": (1 + 0.02 * s, 1, 1 - 0.02 * s), "rot": (0, 0, 0)}}
    acts.append(keyframes(arm, "talk", range(0, 25, 2), talk))

    def listen(f, n=72):
        s = math.sin(ph(f, n))
        return {"body": {"rot": (0, 0.09 + 0.02 * s, 0), "loc": W(dz=0.015 * s)}}
    acts.append(keyframes(arm, "listen", range(0, 73, 6), listen))

    def happy(f, n=24):
        s = abs(math.sin(ph(f, n * 2)))
        return {"body": {"loc": W(dz=0.1 * s), "scale": (1 - 0.03 * s, 1, 1 + 0.03 * s)},
                "handL": {"loc": W(*HAND_POSES["cheeks"][0])}, "handR": {"loc": W(*HAND_POSES["cheeks"][1])}}
    acts.append(keyframes(arm, "happy", range(0, 25, 2), happy))

    def sad(f, n=96):
        s = math.sin(ph(f, n))
        return {"body": {"loc": W(dz=-0.06 + 0.015 * s), "scale": (1.02, 1, 0.97), "rot": (0, 0, 0)},
                "handL": {"loc": W(*HAND_POSES["sides"][0])}, "handR": {"loc": W(*HAND_POSES["sides"][1])}}
    acts.append(keyframes(arm, "sad", range(0, 97, 8), sad))

    def sleep(f, n=120):
        s = math.sin(ph(f, n))
        return {"body": {"loc": W(dz=-0.08), "scale": (1 + 0.025 * s, 1, 1 - 0.025 * s), "rot": (0, 0.12, 0)}}
    acts.append(keyframes(arm, "sleep", range(0, 121, 10), sleep))

    def angry(f, n=12):
        s = math.sin(ph(f, n))
        return {"body": {"loc": W(dx=0.012 * s), "rot": (0, 0, 0.05)}}
    acts.append(keyframes(arm, "angry", range(0, 13, 1), angry))

    arm.animation_data.action = None
    # one NLA track per action so the exporter writes them all
    for act in acts:
        tr = arm.animation_data.nla_tracks.new()
        tr.name = act.name
        tr.strips.new(act.name, 0, act)
        tr.mute = True
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    return [a.name for a in acts]


# --------------------------------------------------------------------------
# expressions: morph weights per mesh, hand pose, prop
EXPRESSIONS = {
    "neutral": {"morph": {}, "hands": "rest"},
    "hmph": {"morph": {"eye": {"half": 0.35, "look_l": 0.7}, "brows": {"angry": 1}, "mouth": {"pout": 1}}, "hands": "rest", "action": "angry"},
    "hehe": {"morph": {"eye": {"close": 1, "lid_happy": 1}, "mouth": {"open": 1}, "brows": {"raise": 0.5}}, "hands": "cheeks", "action": "happy"},
    "love": {"morph": {"eye": {"close": 1, "lid_happy": 1}, "mouth": {"open": 0.8}}, "hands": "heart", "prop": "heart"},
    "sorry": {"morph": {"eye": {"wide": 1}, "brows": {"worried": 1}, "mouth": {"wobble": 1}}, "hands": "sides", "action": "sad"},
    "thanks": {"morph": {"eye": {"close": 1, "lid_happy": 1}, "mouth": {"open": 1}}, "hands": "pray"},
    "morning": {"morph": {"eye": {"wide": 0.3}, "mouth": {"open": 0.9}, "brows": {"raise": 0.6}}, "hands": "wave", "action": "wave"},
    "tired": {"morph": {"eye": {"half": 1}, "mouth": {"o": 0.5}, "brows": {"worried": 0.4}}, "hands": "rest", "action": "sleep"},
    "sleep": {"morph": {"eye": {"close": 1, "lid_closed": 1}, "mouth": {"o": 0.3}}, "hands": "rest", "action": "sleep"},
    "talk": {"morph": {"mouth": {"o": 0.7}}, "hands": "rest", "action": "talk"},
}


def apply_expression(scene_objs, arm, name):
    e = EXPRESSIONS[name]
    for ob in scene_objs:
        if ob.data and getattr(ob.data, "shape_keys", None):
            for kb in ob.data.shape_keys.key_blocks[1:]:
                kb.value = 0
    for target, weights in e["morph"].items():
        names = ["eyeL", "eyeR"] if target == "eye" else [target]
        for n in names:
            ob = bpy.data.objects[n]
            for k, v in weights.items():
                ob.data.shape_keys.key_blocks[k].value = v
    pose_hands(arm, e.get("hands", "rest"))
    heart = bpy.data.objects.get("heart")
    if heart:
        heart.hide_render = e.get("prop") != "heart"


# --------------------------------------------------------------------------
def build():
    reset()
    mats = {
        "fur": material("fur", FUR, rough=0.9, sheen=1.0, vcol=True),
        "plate": material("crestPlate", (0.8, 0.6, 0.5, 1), rough=0.85, sheen=1.0, emit=(1.0, 0.4, 0.1, 1), emit_strength=0.04),
        "gold": material("goldGlow", (1.0, 0.36, 0.03, 1), rough=0.3, metal=0.2, emit=(1.0, 0.3, 0.015, 1), emit_strength=1.0),
        "dot": material("goldDot", (1.0, 0.78, 0.35, 1), rough=0.3, emit=(1.0, 0.78, 0.4, 1), emit_strength=3.2),
        "goldMetal": material("goldMetal", (1.0, 0.66, 0.3, 1), rough=0.25, metal=1.0, emit=(1.0, 0.45, 0.1, 1), emit_strength=0.25),
        "chrome": material("chrome", (0.7, 0.66, 0.62, 1), rough=0.3, metal=1.0),
        "bandMetal": material("bandMetal", (0.62, 0.52, 0.46, 1), rough=0.38, metal=1.0, coat=0.5),
        "cup": material("cupBlack", CUP, rough=0.42, coat=0.25),
        "glow": material("cupGlow", GOLD, rough=0.3, emit=(1.0, 0.3, 0.01, 1), emit_strength=0.9),
        "eye": material("eyeDark", EYE_DARK, rough=0.05, coat=1.0),
        "iris": material("iris", IRIS, rough=0.1, emit=(1.0, 0.4, 0.05, 1), emit_strength=0.45, coat=1.0),
        "hl": material("eyeShine", (1, 1, 1, 1), rough=0.1, emit=(1, 1, 1, 1), emit_strength=2.5),
        "lash": material("lash", LASH, rough=0.6),
        "brow": material("brow", (0.62, 0.25, 0.05, 1), rough=0.6, emit=(1.0, 0.4, 0.08, 1), emit_strength=0.35),
        "mouth": material("mouth", MOUTH, rough=0.5),
        "tongue": material("tongue", TONGUE, rough=0.5),
        "heart": material("heart", HEART, rough=0.25, coat=0.8, emit=(1, 0.05, 0.08, 1), emit_strength=0.4),
    }
    mats["blush"] = material("blush", BLUSH, rough=0.8, emit=BLUSH, emit_strength=0.5, alpha_tex=blush_image(), vtex=True)

    body = build_body(mats["fur"])
    surf = Surface(body)
    resolve_hands(surf)
    emblem = build_crest(surf, mats["gold"], mats["plate"], mats["dot"])
    eyeL = build_eye("eyeL", -1, surf, mats)
    eyeR = build_eye("eyeR", 1, surf, mats)
    brows = build_brows(surf, mats["brow"])
    mouth = build_mouth(surf, mats)
    blushL = build_blush(surf, mats["blush"], -1)
    blushR = build_blush(surf, mats["blush"], 1)
    hp = build_headphones(body, mats)
    handL = build_hand("handL", BONES["handL"][0], mats["fur"])
    handR = build_hand("handR", BONES["handR"][0], mats["fur"])
    global HEART_AT
    hp_, _ = surf.hit(0, -0.44, 0.24)
    HEART_AT = tuple(hp_)
    heart = build_heart(mats["heart"])
    for h in (handL, handR):  # hands share the fur look
        col = h.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        for d in col.data:
            d.color = FUR

    arm = build_rig()
    for ob in (body, emblem, eyeL, eyeR, brows, mouth, blushL, blushR):
        parent_to_bone(ob, arm, "body")
    parent_to_bone(hp, arm, "headset")
    parent_to_bone(handL, arm, "handL")
    parent_to_bone(handR, arm, "handR")
    parent_to_bone(heart, arm, "prop")
    actions = build_actions(arm)
    return {"arm": arm, "actions": actions, "mats": mats}


def export(ctx):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    arm = ctx["arm"]
    for ob in bpy.data.objects:
        if ob.data and getattr(ob.data, "shape_keys", None):
            for kb in ob.data.shape_keys.key_blocks[1:]:
                kb.value = 0
    pose_hands(arm, "rest")
    raw = OUT_DIR / "cloudi.raw.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(raw),
        export_format="GLB",
        export_apply=False,
        export_yup=True,
        export_morph=True,
        export_morph_normal=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=True,
        export_frame_step=1,
        export_extras=True,
        export_lights=False,
        export_cameras=False,
        export_vertex_color="MATERIAL",
    )
    manifest = {
        "model": "/cloudi/cloudi.glb",
        "actions": ctx["actions"],
        "morphs": {
            ob.name: [kb.name for kb in ob.data.shape_keys.key_blocks[1:]]
            for ob in bpy.data.objects
            if ob.type == "MESH" and ob.data.shape_keys
        },
        "expressions": EXPRESSIONS,
        "hands": {k: {"handL": v[0], "handR": v[1]} for k, v in HAND_POSES.items()},
        "note": "Hand offsets are Blender world units (x right, y back, z up). Generated by blender/cloudi/build_cloudi.py.",
    }
    (OUT_DIR / "cloudi.json").write_text(json.dumps(manifest, indent=2))
    return raw


if __name__ == "__main__":
    ctx = build()
    raw = export(ctx)
    print("exported", raw, os.path.getsize(raw))
    if "--blend" in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "cloudi.blend"))
