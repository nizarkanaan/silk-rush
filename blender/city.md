# City kit

The eight Blender modules in `city.blend` are original to this project. They include a rooftop reservoir, double-fan chiller, stairwell enclosure, analog clock, stepped beacon tower, taxi, tree and streetlamp. Module roots are spread out for convenient editing. The Three.js loader resets their translations, groups lit surfaces and luminous parts separately and instances the results. Use constant Principled BSDF colors, roughness and metallic values. The loader packs surface finishes into vertex attributes when merging the meshes. One Blender unit equals one game unit. Blender +Z maps to browser +Y, and -Y faces +Z.

To edit the existing meshes, retain the root names and local pivots, then export all modules as glTF Binary with +Y up and materials enabled to `public/models/city.glb`. No animation or texture files are required. The game flattens the clock against the tower facade at load time. Update the collision dimensions in `cityLayout()` in `src/world.js` if changing the other silhouettes.

To regenerate both the editable scene and its GLB from the original model recipe, run `blender --background --factory-startup --python blender/city.py` from the project root, or use `python blender/city.py` with Blender's `bpy==4.5.3` wheel on Python 3.11. Regeneration overwrites both city files, so save manual edits separately.

Street blocks, alleys, roofs, bridges, window patterns, sidewalk markings and shopfronts are generated deterministically in `src/world.js`. Physics uses flat walls and axis-aligned volumes for the modules. Decorative trim, clock details, foliage and rounded tank lids approximate those surfaces. Distant birds are scenery.
