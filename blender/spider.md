# Jumping spider

The spider is an original model made in Blender 4.5.3 LTS. Open `spider.blend` to edit it. The mesh uses a point color attribute named `Paint`. Each leg has three articulated parts with a toe marker. Preserve the object names and origins, parent relationships, and identity rest rotations and scales. Blender uses +Y forward and +Z up here. The glTF exporter converts those to −Z forward and +Y up for Three.js.

The striped `Abdomen` pivots at the waist under `Mantle`. Its child `SilkOrigin` is an empty marker between the two spinneret tips on the rear underside. If you reshape the spinnerets, move the marker with them. Include empties when exporting so the web follows the animated tip. In Three.js the rest position of `SilkOrigin` is (0, −0.085, 0.532) relative to the waist and (0, 0.160, 0.480) relative to the spider root.

To export manual edits, choose **File → Export → glTF 2.0**, choose **glTF Binary (.glb)**, export all objects with **+Y Up**, materials, normals and active vertex colors enabled, and turn off animation and compression. Save to `public/models/spider.glb`.

To regenerate both the Blender source and binary from the original procedural design, run this from the repository root with Blender 4.5 installed. Save a copy first if you have manual edits.

```sh
blender --background --python blender/spider.py
```

The same script runs with the `bpy==4.5.3` Python module. The procedural animation lives in `src/spider.js`. It computes the knee bend from each pair of segment lengths and the target ankle position. Opposite feet alternate support, and the spider folds into distinct jump, swing and zip poses. The feet follow the body's current contact plane, so a foot may extend beyond a ledge or intersect a neighboring surface near a corner. Collision is handled at the body.
