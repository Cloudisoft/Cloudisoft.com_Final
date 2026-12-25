"""Render Cloudi's expressions in Cycles, styled like the reference art.

    python blender/cloudi/render_previews.py [expr ...] [--out DIR] [--samples N]

Adds real hair fur, warm rim lights and a little bloom, then composites each
render over a navy bokeh background (needs Pillow). Defaults to the six
reference expressions. Output: blender/cloudi/previews/<expr>.png
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_cloudi as bc  # noqa: E402

args = [a for a in sys.argv[1:]]
out_dir = Path(__file__).resolve().parent / "previews"
samples = 48
size = 640
if "--out" in args:
    i = args.index("--out"); out_dir = Path(args[i + 1]); del args[i:i + 2]
if "--samples" in args:
    i = args.index("--samples"); samples = int(args[i + 1]); del args[i:i + 2]
if "--size" in args:
    i = args.index("--size"); size = int(args[i + 1]); del args[i:i + 2]
yaw = 30.0
if "--yaw" in args:
    i = args.index("--yaw"); yaw = float(args[i + 1]); del args[i:i + 2]
nofur = "--nofur" in args
rawonly = "--raw" in args
args = [a for a in args if a not in ("--nofur", "--raw")]
exprs = args or ["hmph", "hehe", "love", "sorry", "thanks", "morning"]
out_dir.mkdir(parents=True, exist_ok=True)

ctx = bc.build()
arm = ctx["arm"]
scene = bpy.context.scene
body = bpy.data.objects["body"]

# ---- preview-only look: warm emissive underside driven by the vertex colour
fur = bpy.data.materials["fur"]
nt = fur.node_tree
p = nt.nodes["Principled BSDF"]
vc = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeVertexColor")
sep = nt.nodes.new("ShaderNodeSeparateColor")
nt.links.new(vc.outputs["Color"], sep.inputs["Color"])
mth = nt.nodes.new("ShaderNodeMath"); mth.operation = "SUBTRACT"
mth.inputs[0].default_value = 0.88
mth.use_clamp = True
nt.links.new(sep.outputs["Blue"], mth.inputs[1])
mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 2.0
mul.use_clamp = False
nt.links.new(mth.outputs[0], mul.inputs[0])
nt.links.new(vc.outputs["Color"], p.inputs["Emission Color"])
nt.links.new(mul.outputs[0], p.inputs["Emission Strength"])

# ---- fur: hair particles on the body and hands
hair_mat = bc.material("hair", (1.0, 0.98, 0.96, 1), rough=0.6, sheen=1.0)
hm = hair_mat.node_tree
hp = hm.nodes["Principled BSDF"]
info = hm.nodes.new("ShaderNodeHairInfo")
ramp = hm.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.92, 0.88, 0.84, 1)
ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1)
hm.links.new(info.outputs["Intercept"], ramp.inputs["Fac"])
hm.links.new(ramp.outputs["Color"], hp.inputs["Base Color"])
# fur glows warm toward the bottom edge and stays white on top, like the art
tc = hm.nodes.new("ShaderNodeTexCoord")
sz = hm.nodes.new("ShaderNodeSeparateXYZ")
hm.links.new(tc.outputs["Object"], sz.inputs["Vector"])
zr = hm.nodes.new("ShaderNodeMapRange")
zr.inputs["From Min"].default_value = -0.62; zr.inputs["From Max"].default_value = -0.18
zr.inputs["To Min"].default_value = 1.0; zr.inputs["To Max"].default_value = 0.0
hm.links.new(sz.outputs["Z"], zr.inputs["Value"])
wr = hm.nodes.new("ShaderNodeValToRGB")
wr.color_ramp.elements[0].color = (1.0, 0.97, 0.95, 1)
wr.color_ramp.elements[1].color = (1.0, 0.62, 0.22, 1)
hm.links.new(zr.outputs["Result"], wr.inputs["Fac"])
hm.links.new(wr.outputs["Color"], hp.inputs["Emission Color"])
em = hm.nodes.new("ShaderNodeMath"); em.operation = "MULTIPLY_ADD"
em.inputs[1].default_value = 1.5; em.inputs[2].default_value = 0.32
hm.links.new(zr.outputs["Result"], em.inputs[0])
hm.links.new(em.outputs[0], hp.inputs["Emission Strength"])


def out(node, name="Value"):
    return next(o for o in node.outputs if o.name == name and o.enabled)


def add_fur(ob, density, length, radius=0.0026):
    """Geometry-nodes fur: short curve strands along the normals (Cycles renders
    curves natively). Density is per square metre, scaled by `fur_density`."""
    ob.data.materials.append(hair_mat)
    ng = bpy.data.node_groups.new("fur_" + ob.name, "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes
    L = ng.links.new
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    attr = N.new("GeometryNodeInputNamedAttribute"); attr.data_type = "FLOAT"
    attr.inputs["Name"].default_value = "fur_density"
    dens = N.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; dens.inputs[1].default_value = density
    L(attr.outputs["Attribute"], dens.inputs[0])
    dist = N.new("GeometryNodeDistributePointsOnFaces")
    L(gi.outputs[0], dist.inputs["Mesh"])
    L(dens.outputs[0], dist.inputs["Density"])
    line = N.new("GeometryNodeCurvePrimitiveLine")
    line.inputs["End"].default_value = (0, 0, length)
    res = N.new("GeometryNodeResampleCurve"); res.inputs["Count"].default_value = 4
    L(line.outputs[0], res.inputs["Curve"])
    rnd = N.new("FunctionNodeRandomValue"); rnd.data_type = "FLOAT_VECTOR"
    rnd.inputs["Min"].default_value = (-0.35, -0.35, -0.35)
    rnd.inputs["Max"].default_value = (0.35, 0.35, 0.35)
    nrm = N.new("ShaderNodeVectorMath"); nrm.operation = "ADD"
    L(dist.outputs["Normal"], nrm.inputs[0]); L(out(rnd), nrm.inputs[1])
    align = N.new("FunctionNodeAlignRotationToVector"); align.axis = "Z"
    L(nrm.outputs[0], align.inputs["Vector"])
    sc = N.new("FunctionNodeRandomValue"); sc.data_type = "FLOAT"
    sc.inputs["Min"].default_value = 0.55; sc.inputs["Max"].default_value = 1.25
    inst = N.new("GeometryNodeInstanceOnPoints")
    L(dist.outputs["Points"], inst.inputs["Points"])
    L(res.outputs[0], inst.inputs["Instance"])
    L(align.outputs[0], inst.inputs["Rotation"])
    L(out(sc), inst.inputs["Scale"])
    real = N.new("GeometryNodeRealizeInstances")
    L(inst.outputs[0], real.inputs[0])
    par = N.new("GeometryNodeSplineParameter")
    taper = N.new("ShaderNodeMapRange")
    taper.inputs["To Min"].default_value = radius
    taper.inputs["To Max"].default_value = radius * 0.1
    L(par.outputs["Factor"], taper.inputs["Value"])
    rad = N.new("GeometryNodeSetCurveRadius")
    L(real.outputs[0], rad.inputs["Curve"]); L(taper.outputs["Result"], rad.inputs["Radius"])
    # strands as thin triangular tubes (curve rendering isn't available in every build)
    prof = N.new("GeometryNodeCurvePrimitiveCircle"); prof.inputs["Resolution"].default_value = 3
    c2m = N.new("GeometryNodeCurveToMesh")
    L(rad.outputs[0], c2m.inputs["Curve"]); L(prof.outputs["Curve"], c2m.inputs["Profile Curve"])
    if "Scale" in c2m.inputs:  # newer Blender: radius no longer scales the profile by itself
        prof.inputs["Radius"].default_value = 1.0
        L(taper.outputs["Result"], c2m.inputs["Scale"])
    else:
        prof.inputs["Radius"].default_value = 1.0
    smat = N.new("GeometryNodeSetMaterial"); smat.inputs["Material"].default_value = hair_mat
    L(c2m.outputs[0], smat.inputs["Geometry"])
    join = N.new("GeometryNodeJoinGeometry")
    L(gi.outputs[0], join.inputs[0]); L(smat.outputs[0], join.inputs[0])
    L(join.outputs[0], go.inputs[0])
    mod = ob.modifiers.new("fur", "NODES")
    mod.node_group = ng


# keep the face readable: thin fur on the eye/mouth/crest area
for ob in (body, bpy.data.objects["handL"], bpy.data.objects["handR"]):
    vg = ob.vertex_groups.new(name="fur_density")
    for v in ob.data.vertices:
        co = v.co
        w = 1.0
        if ob is body:
            face = co.y < -0.15 and abs(co.x) < 0.8 and -0.4 < co.z < 0.92
            w = 0.04 if face else 1.0
            # keep strands from poking through the headphone cups
            if abs(co.x) > 0.72 and -0.5 < co.z < 0.42:
                w = min(w, 0.15)
        vg.add([v.index], w, "REPLACE")

if not nofur:
    add_fur(body, float(__import__("os").environ.get("FURD", "4000")), float(__import__("os").environ.get("FURL", "0.065")), float(__import__("os").environ.get("FURR", "0.0042")))
    for h in ("handL", "handR"):
        add_fur(bpy.data.objects[h], 5000, 0.035, 0.0035)

# ---- camera, lights, world
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = size
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = float(__import__("os").environ.get("EXPO", "-1.75"))

cam = bc.link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
cam.data.lens = 70
a = math.radians(yaw)
target = Vector((0, 0, 0.1))
cam.location = target + Vector((-math.sin(a) * 6.4, -math.cos(a) * 6.4, 0.9))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.05, 0.06, 0.16, 1)
bg.inputs[1].default_value = 0.5


def area(name, loc, energy, color, size_):
    l = bc.link(bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA")))
    l.data.energy = energy
    l.data.color = color
    l.data.size = size_
    l.location = loc
    l.rotation_euler = (target - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return l


area("key", (-2.2, -4.0, 3.2), 230, (1.0, 0.97, 0.95), 2.2)
area("fill", (3.5, -3.0, 0.6), 40, (0.7, 0.75, 1.0), 4.0)
area("rimL", (-2.6, 2.5, -0.8), 520, (1.0, 0.55, 0.18), 1.6)
area("rimR", (2.6, 2.5, -0.8), 520, (1.0, 0.55, 0.18), 1.6)
area("under", (0.0, -1.4, -2.4), 160, (1.0, 0.6, 0.25), 2.5)
area("top", (0.6, 0.5, 3.6), 300, (0.72, 0.76, 1.0), 2.5)


# ---- 2D composite (background, bloom) with Pillow
def composite(src: Path, dst: Path):
    from PIL import Image, ImageDraw, ImageFilter, ImageChops
    fg = Image.open(src).convert("RGBA")
    w, h = fg.size
    bgim = Image.new("RGB", (w, h), (11, 15, 42))
    d = ImageDraw.Draw(bgim)
    for r in range(int(w * 0.75), 0, -4):  # radial warm/navy glow
        t = r / (w * 0.75)
        c = (int(9 + (78 - 9) * (1 - t) ** 1.8), int(20 + (46 - 20) * (1 - t) ** 1.8), int(48 + (44 - 48) * (1 - t) ** 1.8))
        d.ellipse([w / 2 - r, h * 0.52 - r, w / 2 + r, h * 0.52 + r], fill=c)
    bok = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bok)
    rnd = random.Random(7)
    for _ in range(26):
        x, y, r = rnd.uniform(0, w), rnd.uniform(0, h), rnd.uniform(w * 0.008, w * 0.03)
        bd.ellipse([x - r, y - r, x + r, y + r], fill=(255, 170, 110, rnd.randint(25, 70)))
    bok = bok.filter(ImageFilter.GaussianBlur(w * 0.004))
    bgim = Image.alpha_composite(bgim.convert("RGBA"), bok)
    out = Image.alpha_composite(bgim, fg)
    # bloom from the bright, saturated parts (gold glow, highlights)
    rgb = fg.convert("RGB")
    hsv = rgb.convert("HSV")
    _, sat, val = hsv.split()
    # only saturated, bright pixels bloom (gold glow), not the white fur
    m = ImageChops.multiply(sat.point(lambda v: 0 if v < 70 else min(255, (v - 70) * 3)),
                            val.point(lambda v: 0 if v < 120 else min(255, (v - 120) * 2.5)))
    glow = Image.composite(rgb, Image.new("RGB", (w, h)), m)
    for rad, k in ((w * 0.006, 0.55), (w * 0.02, 0.35), (w * 0.06, 0.2)):
        out = ImageChops.add(out.convert("RGB"), glow.filter(ImageFilter.GaussianBlur(rad)).point(lambda v: int(v * k))).convert("RGBA")
    out.convert("RGB").save(dst)


objs = list(bpy.data.objects)
for name in exprs:
    bc.apply_expression(objs, arm, name)
    bpy.context.view_layer.update()
    raw = out_dir / f"_{name}.png"
    scene.render.filepath = str(raw)
    bpy.ops.render.render(write_still=True)
    if rawonly:
        raw.rename(out_dir / f"{name}.png")
    else:
        composite(raw, out_dir / f"{name}.png")
        raw.unlink()
    print("rendered", name)
