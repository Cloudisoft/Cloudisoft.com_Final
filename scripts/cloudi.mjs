// Build Cloudi with Blender (bpy) and compress the GLB for the web.
//   node scripts/cloudi.mjs           build public/cloudi/cloudi.glb
//   node scripts/cloudi.mjs previews  render blender/cloudi/previews/*.png
// Uses .venv-blender/bin/python when present (see blender/README.md),
// otherwise $BLENDER_PYTHON or python3.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const venv = join(root, ".venv-blender", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const py = process.env.BLENDER_PYTHON || (existsSync(venv) ? venv : "python3");
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit", cwd: root });
const bin = (name) => join(root, "node_modules", ".bin", name);

if (process.argv[2] === "previews") {
  run(py, ["blender/cloudi/render_previews.py", ...process.argv.slice(3)]);
} else {
  run(py, ["blender/cloudi/build_cloudi.py", ...process.argv.slice(2)]);
  const raw = join(root, "public/cloudi/cloudi.raw.glb");
  const out = join(root, "public/cloudi/cloudi.glb");
  // resample: drop redundant keyframes; draco: compress all meshes (incl. morph targets)
  run(bin("gltf-transform"), ["resample", raw, out]);
  run(bin("gltf-transform"), ["draco", out, out, "--method", "edgebreaker"]);
  rmSync(raw);
  console.log(`cloudi.glb ${(statSync(out).size / 1024).toFixed(0)} KB`);
}
