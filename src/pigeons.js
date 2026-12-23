import * as T from 'three'

// Pairs perch on the lip of each roof. Local +Z leads out over the street.
export function rooftopPigeons(scene) {
  const birds = []
  function pair(x, roof, z, yaw) {
    for (const s of [-1, 1]) {
      const home = new T.Vector3(x + s * 0.64 * Math.cos(yaw), roof + 0.064, z - s * 0.64 * Math.sin(yaw))
      birds.push({ home, yaw, s, lift: 0, flying: false, pos: home.clone(), bearing: yaw + s * 1.2 })
    }
  }
  pair(5.16, 18, 6.9, -Math.PI / 2)
  pair(16.2, 44, -5.16, 0)
  pair(46.5, 28, 24.84, 0)
  pair(35.16, 22, 44, -Math.PI / 2)
  pair(-5.16, 20, 46, Math.PI / 2)
  pair(-16.4, 13, 5.16, Math.PI)
  pair(-13.5, 26, -24.84, Math.PI)

  // All body parts, wings and contact shadows share one instanced draw.
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial(),
    14 * birds.length,
  )
  mesh.name = 'Rooftop pigeons'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  scene.add(mesh)
  const root = new T.Object3D()
  const shape = new T.Object3D()
  const next = new T.Vector3()
  const color = new T.Color()
  let cursor = 0,
    clock = 0

  function part(tint, x, y, z, w, h, d, tilt = 0) {
    shape.position.set(x, y, z)
    shape.scale.set(w, h, d)
    shape.rotation.z = tilt
    shape.updateMatrix()
    shape.matrix.premultiply(root.matrix)
    if (!mesh.count) mesh.setColorAt(cursor, color.setHex(tint))
    mesh.setMatrixAt(cursor++, shape.matrix)
  }

  mesh.count = 0
  return (dt, player) => {
    clock += dt
    cursor = 0
    for (const [i, bird] of birds.entries()) {
      const { home, s, yaw, pos } = bird
      const distance = player?.distanceTo(home) ?? Infinity
      if (distance < 5.45 + 0.12 * s) bird.flying = true
      if (distance > 5.8 && bird.lift === 1) bird.flying = false
      bird.lift = T.MathUtils.clamp(bird.lift + dt * (bird.flying ? 1.35 : -0.7), 0, 1)
      const f = bird.lift,
        phase = clock * 2.6 + i * 0.7
      const side = f * (s * 1.5 + 2.4 * Math.sin(phase))
      const out = f * (4.7 + 2.4 * Math.cos(phase))
      next.set(
        home.x + side * Math.cos(yaw) + out * Math.sin(yaw),
        home.y + f * (5.4 + s * 0.65 + 0.22 * Math.cos(phase * 2)),
        home.z + out * Math.cos(yaw) - side * Math.sin(yaw),
      )
      const heading = f ? Math.atan2(next.x - pos.x, next.z - pos.z) : yaw + s * 1.2
      const turn = heading - bird.bearing
      bird.bearing += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12)
      pos.copy(next)
      root.position.copy(home)
      root.rotation.y = yaw
      root.updateMatrix()
      const shade = Math.max(0.001, 1 - f * 5)
      part(0x38374d, 0, 0, 0, 0.24 * shade, 0.008, 0.15 * shade)

      root.position.copy(pos)
      root.rotation.y = bird.bearing
      root.updateMatrix()
      const spread = Math.min(1, 5 * f)
      const bob = Math.pow(Math.max(0, Math.sin(phase * 1.3)), 6) * (1 - spread)
      const y = 0.52 - 0.1 * spread - 0.09 * bob
      const z = 0.19 + 0.09 * spread + 0.06 * bob
      part(0xc1c8da, 0, 0.286, 0, 0.208, 0.2, 0.34)
      part(0x444968, 0, 0.26, -0.32, 0.145, 0.055, 0.22)
      part(0x358c90, 0, y - 0.1, z - 0.038, 0.142, 0.136, 0.133)
      part(0x646987, 0, y, z, 0.135, 0.145, 0.138)
      part(0xffad54, 0, y - 0.016, z + 0.143, 0.054, 0.038, 0.093)
      const flap = spread * Math.sin(clock * 28 + i) * 0.95
      for (const wing of [-1, 1]) {
        part(0x1a1227, wing * 0.108, y + 0.022, z + 0.046, 0.026, 0.031, 0.031)
        part(0xfb935e, wing * 0.079, 0.075, 0, 0.023, 0.093, 0.031)
        const reach = 0.28 * spread
        const x = wing * (0.161 + reach * Math.cos(flap)),
          h = reach * Math.sin(flap)
        part(
          0x8993b5,
          x,
          0.32 + h,
          -0.067,
          0.079 + reach,
          0.14 - 0.08 * spread,
          0.31 - 0.12 * spread,
          wing * flap,
        )
        part(
          0x484c70,
          1.6 * x - wing * 0.08,
          0.31 + 1.97 * h,
          -0.23 + 0.1 * spread,
          0.043 + reach * 0.67,
          0.093 - 0.062 * spread,
          0.143,
          wing * flap,
        )
      }
    }
    mesh.count = cursor
    mesh.instanceMatrix.needsUpdate = true
  }
}
