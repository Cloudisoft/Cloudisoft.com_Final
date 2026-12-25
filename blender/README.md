# Blender pipeline

3D assets for cloudisoft.com are built **from code** in Blender, so they can be
reviewed, versioned and regenerated like the rest of the site.

| Asset | Script | Output |
|---|---|---|
| Cloudi (mascot) | `blender/cloudi/build_cloudi.py` | `public/cloudi/cloudi.glb`, `public/cloudi/cloudi.json` |
| Cloudi previews | `blender/cloudi/render_previews.py` | `blender/cloudi/previews/*.png` |

## Setup (once)

Blender runs headless as the official `bpy` Python module (Blender 5.3; it
needs Python 3.13):

```bash
python3.13 -m venv .venv-blender
.venv-blender/bin/pip install -r blender/requirements.txt
```

If you'd rather use an installed Blender instead, run its bundled Python and
set the path to it:

```bash
BLENDER_PYTHON=/path/to/blender/5.3/python/bin/python3.13 npm run cloudi:build
```

## Build

```bash
npm run cloudi:build                     # model -> public/cloudi/cloudi.glb (Draco-compressed)
npm run cloudi:build -- --blend          # also save blender/cloudi/cloudi.blend to open in Blender
npm run cloudi:previews                  # Cycles renders of the six reference expressions
npm run cloudi:previews -- hehe sorry --samples 64 --size 1024
```

Draco compression is done by `gltf-transform` after export, because the `bpy`
wheel ships without Blender's Draco bridge.

## What's in the model

* **Meshes:** `body` (fur, vertex colour = warm underside), `emblem` (gold circuit crest),
  `eyeL`/`eyeR`, `brows`, `mouth`, `blushL`/`blushR`, `handL`/`handR`, `headphones`,
  `heart` (a prop the runtime shows only for *love*).
* **Blendshapes (morph targets):**
  * eyes: `close`, `wide`, `half`, `lid_happy`, `lid_closed`, `look_l`, `look_r`
  * mouth: `open`, `pout`, `wobble`, `o`
  * brows: `angry`, `worried`, `raise`
* **Rig:** `root > body > headset, handL, handR, prop`.
* **Animations:** `idle`, `wave`, `greet`, `bye`, `talk`, `listen`, `happy`, `sad`,
  `sleep`, `angry`.
* **Expressions:** `cloudi.json` maps `neutral, hmph, hehe, love, sorry, thanks, morning,
  tired, sleep, talk` to morph weights, a hand pose and an animation, so the web
  runtime can switch between them without hard-coding anything.

The fur in the previews is real geometry (geometry nodes) for Cycles only. On
the web, fuzz comes from a shell/fresnel shader, which is far cheaper than
strands.

## Driving your own Blender from Claude Code (optional)

The scripts above need no Blender window. If you also want Claude to work in the
Blender app on your own computer (live viewport, manual sculpting), install the
open-source Blender MCP add-on there and add it to Claude Code on that machine.
That runs locally and isn't part of the build.
