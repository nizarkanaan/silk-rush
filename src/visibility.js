import { Frustum, Matrix4, Sphere, Vector3 } from 'three'

// One draw for each repeated Blender part. Submit only the instances the
// camera (or its reflection across the bay at y=-1) could see. Keep the
// whole kit in the initial sunlight bake and leave the physics untouched.
export function kitVisibility(batches) {
  const frustum = new Frustum(),
    clip = new Matrix4(),
    bounds = new Sphere(),
    matrix = new Matrix4()
  const groups = batches
    .filter((mesh) => mesh.count >= 48)
    .map((mesh) => {
      mesh.computeBoundingSphere()
      mesh.geometry.computeBoundingSphere()
      const source = mesh.instanceMatrix.array.slice()
      const sphere = mesh.geometry.boundingSphere
      const positions = Array.from({ length: mesh.count }, (_, i) => {
        mesh.getMatrixAt(i, matrix)
        return new Vector3().copy(sphere.center).applyMatrix4(matrix)
      })
      const order = Int32Array.from(positions, (_, i) => i)
      return { mesh, source, positions, order, radius: sphere.radius + 0.35 }
    })
  return (camera, mirror) => {
    if (camera)
      frustum.setFromProjectionMatrix(
        clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
    for (const { mesh, source, positions, order, radius } of groups) {
      bounds.radius = radius
      let kept = 0,
        changed = false
      const { instanceMatrix } = mesh
      for (let i = 0; i < positions.length; i++) {
        if (camera) {
          bounds.center.copy(positions[i])
          if (!frustum.intersectsSphere(bounds)) {
            if (!mirror) continue
            bounds.center.y = -2 - bounds.center.y
            if (!frustum.intersectsSphere(bounds)) continue
          }
        }
        if (order[kept] !== i) {
          instanceMatrix.array.set(source.subarray(i * 16, i * 16 + 16), kept * 16)
          order[kept] = i
          changed = true
        }
        kept++
      }
      mesh.count = kept
      mesh.visible = kept > 0
      if (changed) instanceMatrix.needsUpdate = true
    }
  }
}
