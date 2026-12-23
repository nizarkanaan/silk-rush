# District skyline kit

The nine original rooftop models in `crowns.blend` share one 284 KiB GLB with 4,456 triangles. Each named empty marks the bottom centre of a model. The scene spaces them apart for editing. The game recentres each root, then instances its lit and unlit parts separately.

| District | Root | Silhouette | Height | Triangles |
| --- | --- | --- | ---: | ---: |
| Downtown | CopperClock | Four clock faces and a verdigris cupola | 10 m | 556 |
| Sunburst Bridge | SunriseLight | Striped lighthouse with a golden lantern | 13 m | 448 |
| Copper Quay | PilotHouse | Glazed wheelhouse and radar bar | 11 m | 500 |
| Crown Heights | Aureate | Fluted brass spire with glowing chevrons | 20 m | 460 |
| Lantern Park | LanternTemple | Three coral roofs with upturned eaves | 13 m | 554 |
| Zenith Row | Prism | Blue crystal and four gold outriggers | 24 m | 492 |
| Cloud Gardens | LotusDome | Conservatory with a luminous lotus bud | 10 m | 572 |
| Carnival Pier | BigTop | Striped canvas, scalloped valance and pennant | 10 m | 418 |
| Ember Works | Kiln | Banded furnace with four external gas returns | 14 m | 456 |

## Edit and export

Open `blender/crowns.blend` in Blender 4.5. Keep the named empties, their child meshes and the bottom-centre pivots. One Blender unit is one metre. Each mesh has a single Principled BSDF material. Use Base Color for shaded parts or Emission Color with strength 1 for luminous details.

Export the entire scene to `public/models/crowns.glb` using glTF Binary with materials and +Y up enabled, animations disabled. Blender +Z maps to game +Y. No textures are required. Update the stacked collision boxes in `src/architecture.js` if you resize a model. These boxes approximate the curved roofs, antennas, petals and trim.

To regenerate both files from the original recipe, run the following from the repository root. Save any manual edits separately first, as regeneration overwrites the Blender and GLB files.

```sh
blender --background --factory-startup --python blender/crowns.py
```

With Python 3.11 and `bpy==4.5.3`, the equivalent command is `python blender/crowns.py`.
