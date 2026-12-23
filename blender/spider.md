# Jumping spider

The spider is an original model made in Blender 4.5.3 LTS. Open `spider.blend` to edit it. The mesh uses a point color attribute named `Paint`. Each leg has three articulated parts with a toe marker. Preserve the object names and origins, parent relationships, and identity rest rotations and scales. Blender uses +Y forward and +Z up here. The glTF exporter converts those to −Z forward and +Y up for Three.js.

To export manual edits, choose **File → Export → glTF 2.0**, choose **glTF Binary (.glb)**, export all objects with **+Y Up**, materials, normals and active vertex colors enabled, and turn off animation and compression. Save to `public/models/spider.glb`.

To regenerate both the Blender source and binary from the original procedural design, run this from the repository root with Blender 4.5 installed. Save a copy first if you have manual edits.

```sh
blender --background --python blender/spider.py
```

The same script runs with the `bpy==4.5.3` Python module. The procedural animation lives in `src/spider.js`. It computes the knee bend from each pair of segment lengths and the target ankle position. Opposite feet alternate support, and the spider folds into distinct jump, swing and zip poses. The feet follow the body's current contact plane, so a foot may extend beyond a ledge or intersect a neighboring surface near a corner. Collision is handled at the body.
