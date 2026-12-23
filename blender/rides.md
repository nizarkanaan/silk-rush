# Carnival Pier ride miniatures

The kit contains three original, texture-free models. Open `blender/rides.blend` in Blender 4.5 and switch to Material Preview to inspect the painted surfaces. Each empty groups the mesh layers of one model. These layers share a pivot and each uses one Principled BSDF material.

| Empty | Dimensions in Three.js (width × height × depth) | Triangles | Detail |
| --- | --- | ---: | --- |
| `Cabin` | 4.80 × 3.40 × 3.75 plus suspension | 1,580 | The Lantern has a stepped roof, opaque reflected window panes and brass door furniture. The eye center sits 2.64 units above the body pivot and its top reaches 2.90. |
| `Coaster` | 2.60 × 1.95 × 3.10 | 1,706 | Peregrine faces +Z. The tub, twin lap bars, padded seats, wheel assemblies and lights move together. |
| `Hub` | 9.00 × 9.00 × 1.10 | 2,020 | Sunwatch has twelve folded rays around a central compass. Its decorative face looks toward +Z. Rotate a second copy 180° about Y for the opposite side of a wheel. |

## Rebuild and export

From the repository root, run `blender --background --python blender/rides.py` or use `python blender/rides.py` with the Blender 4.5 `bpy` package installed. This regenerates **both** the editable file and `public/models/rides.glb`. Save any manual edits separately first.

For hand edits, select the mesh layer and work in Edit Mode to keep the common pivot. Export the whole scene using **File → Export → glTF 2.0**, choosing GLB, +Y Up and materials enabled. Leave animation and mesh compression off. Export to `public/models/rides.glb`. Check the result in the game, particularly roof and wheel clearance after changing dimensions.

The left and right empties are offset along X for the Blender gallery. Use their children's local geometry directly when placing instances. Keep the names of the empties and the `Enamel` material stable for the cabin paint variants. The emission channels of `Sky`, `Glass`, `Glint`, `Marquee` and `Pearl` separate reflected panes and lamps from unlit trim.
