import * as T from 'three'

export const carnivalSpot = {
  name: 'Carnival Pier',
  area: 'South',
  description: 'Swing to the wheel hub or jump the coaster pylons.',
  xyz: [20.8, 46.3, 323.6],
  dir: [1, 0, 1],
  pitch: 0.078,
}

export const carnivalMoths = [
  [27, 48.2, 330, 3, 3, 1.3],
  [80, 60.2, 392, 3.3, 0, 1],
  [163, 7.2, 372, 4, 0, 1],
  [-120, 1.65, 310, 0, 17, 1.8],
  [-75, 125.2, 315, 1.4, 0, 1],
  [-145, 34.3, 398.7, 4, 0, 1.4],
]

const ink = 0x222346,
  grape = 0x683a75,
  steel = 0x465174,
  coral = 0xcc415d
const cream = 0xffe7a9,
  pink = 0xff5383,
  mint = 0x68ffe5,
  gold = 0xffaf2e
const colors = [pink, gold, mint, 0xb69aff]
const tau = Math.PI * 2

// A clear boulevard down the middle, hotels stepping down to the water.
// The two corner landmarks stay tall right out to the boardwalk.
const rows = [
  [32, 55, 84, 39, 25, 52, 30, 38, 61, 43, 24, 36, 84, 48],
  [61, 92, 31, 52, 45, 74, 42, 55, 35, 26, 58, 71, 46, 25],
  [24, 52, 77, 92, 31, 54, 25, 31, 72, 86, 42, 114, 28, 49],
  [38, 65, 46, 12, 101, 37, 28, 46, 29, 14, 18, 33, 63, 33],
  [15, 24, 7, 10, 7, 19, 54, 8, 50, 8, 6, 11, 16, 83],
]
const hotels = []
for (const [i, row] of rows.entries()) {
  row.forEach((h, j) =>
    hotels.push({
      x: 30 * j - 195,
      z: 225 + i * 30,
      h,
      tint: colors[(i + j) % 4],
      style: (i * 3 + j * 5) % 6,
    }),
  )
}

// The train circles a continuous rail. Every main support is a separate,
// solid parkour landing with a clear takeoff strip on either side.
function rail(t) {
  return [-105 + 80 * Math.cos(t), 23 + 12 * Math.cos(3 * t) + 6 * Math.sin(5 * t), 384 + 17 * Math.sin(t)]
}
const platforms = Array.from({ length: 18 }, (_, i) => rail((i * tau) / 18))

// The central posts and axle are fixed. The outer wheel and cars pass freely.
function structure(add) {
  for (const z of [378, 392]) {
    add(steel, 80, 0, z, 6, 54, 5)
    add(coral, 80, 52, z, 10, 7, 6)
    for (const x of [55, 105]) add(steel, x, 0, z, 8, 5, 6)
  }
  add(steel, 80, 54, 385, 7, 6, 8)
  for (const [x, y, z] of platforms) add(grape, x, 0, z, 4.2, y - 1.2, 5)
  for (const x of [133, 148, 163, 178, 193]) {
    add(coral, x, 0, 372, 10, 6, 6)
    add(grape, x, 0, 391, 10, 9, 6)
  }
  for (const x of [-165, -75, 135, 195]) {
    const { h, z } = hotels.find((b) => b.x === x && b.h >= 80)
    add(steel, x, h, z, 13, 6, 13)
    add(grape, x, h + 6, z, 8, 5, 8)
    add(ink, x, h + 11, z, 3, 12, 3)
  }
  for (const [x, y, z] of [
    [-150, 29, 255],
    [-90, 29, 285],
    [90, 32, 285],
    [165, 26, 300],
  ]) {
    const across = z !== 300
    add(grape, x, y - 1.5, z, across ? 10 : 5, 1.5, across ? 5 : 10)
  }
}

export function carnivalLayout({ solid, building, place, land }) {
  land(-105, 384, 178, 48, true)
  land(80, 385, 88, 50, true)
  land(164, 380, 80, 40, true)
  for (const { x, z, h, style } of hotels) {
    building(x, z, 20, 20, h, style)
    if (h > 12 && h < 80 && !(x === 45 && z === 345))
      place(style % 2 ? 'Chiller' : 'Reservoir', x - 6, h, z - 6)
    place(style % 2 ? 'Lamp' : 'Laurel', x + 6, 0, z + 11.6)
    if (style === 1) place('Taxi', x + 12.7, 0, z)
  }
  structure((_, ...box) => solid(...box))
}

// The whole district uses two static batches, two spinning wheel batches
// and one group of moving cars. Draws share one unit box.
export function carnivalScene(scene) {
  const cube = new T.BoxGeometry()
  const metal = new T.MeshLambertMaterial(),
    neon = new T.MeshBasicMaterial()
  const piece = new T.Object3D(),
    axis = new T.Vector3(0, 1, 0)
  const dir = new T.Vector3()
  function batch(parent, material) {
    const parts = []
    function box(color, x, y, z, w, h, d, turn = 0) {
      piece.rotation.set(0, 0, turn)
      piece.position.set(x, y, z)
      piece.scale.set(w, h, d)
      piece.updateMatrix()
      parts.push([piece.matrix.clone(), color])
    }
    function beam(color, from, to, size) {
      piece.position.fromArray(from)
      dir.fromArray(to).sub(piece.position)
      piece.position.addScaledVector(dir, 0.5)
      piece.scale.set(size, dir.length() + 0.02, size)
      piece.quaternion.setFromUnitVectors(axis, dir.normalize())
      piece.updateMatrix()
      parts.push([piece.matrix.clone(), color])
    }
    function finish() {
      const mesh = new T.InstancedMesh(cube, material, parts.length)
      const tint = new T.Color()
      parts.forEach(([mat, c], i) => {
        mesh.setColorAt(i, tint.set(c).multiplyScalar(material === neon ? 1.32 : 1))
        mesh.setMatrixAt(i, mat)
      })
      mesh.receiveShadow = mesh.castShadow = material === metal && parent === scene
      mesh.name = 'Carnival Pier'
      parent.add(mesh)
    }
    return { box, beam, finish }
  }
  const base = batch(scene, metal),
    glow = batch(scene, neon)
  const lamp = glow.box,
    block = base.box
  structure((color, x, y, z, w, h, d) => block(color, x, y + h / 2, z, w, h, d))
  for (const { x, z, h, tint } of hotels) {
    // Striped canopies for the short arcades, scalloped crowns for the hotels.
    if (h <= 12) {
      for (let i = -5; i <= 5; i++) block(i % 2 ? cream : coral, x + i * 1.64, h - 0.64, z, 1.64, 1.2, 20.09)
      lamp(tint, x, h - 1.32, z, 20.2, 0.18, 20.2)
    } else {
      for (const down of [1.1, 1.9, 3.2]) lamp(tint, x, h - down, z, 20.12, 0.24, 20.12)
      for (const sign of [-1, 1]) {
        block(ink, x + sign * 9, h / 2, z, 0.8, h - 0.5, 20.1)
        lamp(tint, x + sign * 9, h / 2, z, 0.28, h - 0.8, 20.16)
      }
    }
    if (h >= 80) {
      for (const sign of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const y = h - 6 - k * 1.36
          lamp(tint, x - 3, y, z + sign * 10.13, 0.35, 7, 0.12, Math.PI * 0.33)
          lamp(tint, x + 3, y, z + sign * 10.13, 0.35, 7, 0.12, -Math.PI * 0.33)
        }
      }
    }
  }
  for (const x of [-165, -75, 135, 195]) {
    const { h, z, tint } = hotels.find((b) => b.x === x && b.h >= 80)
    for (const [d, w] of [
      [5, 13.05],
      [10, 8.05],
      [19, 3.1],
      [22, 3.1],
    ])
      lamp(tint, x, h + d, z, w, 0.8, w)
  }
  // Alternating bands on the playable stalls guide rooftop jumps.
  for (const x of [133, 148, 163, 178, 193])
    for (const [z, h] of [
      [372, 6],
      [391, 9],
    ]) {
      for (let j = 0; j < 10; j++) block(j % 2 ? cream : coral, x - 4.5 + j, h - 0.18, z, 0.98, 0.38, 6.08)
      for (const s of [-1, 1]) {
        block(ink, x, h * 0.5, z + s * 3, 8, h - 2, 0.08)
        for (let i = -4; i <= 4; i++)
          lamp(i % 2 ? cream : gold, x + i, h - 0.85, z + s * 3.1, 0.35, 0.35, 0.15)
      }
    }

  for (let j = 0; j < 18; j++) {
    const [x, y, z] = platforms[j]
    const color = colors[j % 4]
    lamp(color, x, y - 1.65, z, 4.24, 0.33, 5.04)
    for (const sign of [-1, 1]) lamp(color, x + sign * 1.4, y / 2 - 1, z, 0.24, y - 3, 5.05)
    for (let k = 0; k < 7; k++) {
      const t = (tau * (j + k / 7)) / 18
      const a = rail(t),
        b = rail(t + tau / 126)
      // An enclosed ribbon lit along the crest of the three drops.
      base.beam(coral, [a[0], a[1] - 0.77, a[2]], [b[0], b[1] - 0.77, b[2]], 1)
      glow.beam(j % 2 ? gold : pink, a, b, 0.38)
    }
  }
  for (const z of [378, 392]) {
    const side = Math.sign(z - 385)
    for (const s of [-1, 1]) {
      base.beam(coral, [80 + 25 * s, 5, z], [80, 56, z], 2.9)
      glow.beam(cream, [80 + 25 * s, 5, z + 1.5 * side], [80, 56, z + 1.5 * side], 0.38)
      lamp(gold, 80 + 2 * s, 27, z, 0.24, 50, 5.12)
    }
    lamp(mint, 80, 58.25, z, 10.1, 0.38, 6.1)
    for (let j = 0; j < 12; j++) {
      const t = (j * tau) / 12
      lamp(
        j % 2 ? pink : cream,
        80 + 2.4 * Math.sin(t),
        55.4 + 2.4 * Math.cos(t),
        z + 3.1 * side,
        0.56,
        1.55,
        0.12,
        -t,
      )
    }
  }
  base.finish()
  glow.finish()

  const wheel = new T.Group()
  wheel.position.set(80, 57, 385)
  scene.add(wheel)
  const frame = batch(wheel, metal),
    bulbs = batch(wheel, neon)
  const rim = (t, r, z) => [Math.sin(t) * r, Math.cos(t) * r, z]
  const count = 18
  for (let i = 0; i < count; i++) {
    const t = (tau * i) / count
    for (const s of [-1, 1]) {
      const z = 2.35 * s
      frame.beam(steel, rim(t, 0, z), rim(t, 45, z), 0.56)
      bulbs.beam(colors[i % 4], rim(t, 8, z * 1.12), rim(t, 43, z * 1.12), 0.21)
      for (let j = 0; j < 4; j++) {
        const a = t + (j * tau) / (count * 4),
          b = a + tau / (count * 4)
        frame.beam(coral, rim(a, 45, z), rim(b, 45, z), 0.88)
        bulbs.beam(cream, rim(a, 45, z * 1.21), rim(b, 45, z * 1.21), 0.4)
        bulbs.beam(i % 2 ? pink : mint, rim(a, 41, z), rim(b, 41, z), 0.45)
        bulbs.beam(i % 2 ? cream : gold, rim(a, 15, z), rim(b, 15, z), 0.62)
        frame.beam(steel, rim(a, 41, z), rim(b, 45, z), 0.42)
      }
    }
    frame.beam(steel, rim(t, 43, -2.4), rim(t, 43, 2.4), 0.66)
  }
  frame.finish()
  bulbs.finish()
  // Space train cars by arc length, including around the tight turns.
  const path = new T.CatmullRomCurve3(
    Array.from({ length: 126 }, (_, i) => new T.Vector3(...rail((tau * i) / 126))),
    true,
  )
  const trackLength = path.getLength()
  const carPosition = new T.Vector3(),
    forward = new T.Vector3(0, 0, 1)
  const cars = new T.InstancedMesh(cube, neon, count * 5 + 12)
  cars.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cars.boundingSphere = new T.Sphere(new T.Vector3(0, 52, 360), 232)
  cars.name = 'Gondolas and train'
  const tint = new T.Color()
  let time = 0,
    n = 0
  const car = (color, x, y, z, w, h, d) => {
    piece.position.set(x, y, z)
    piece.scale.set(w, h, d)
    piece.updateMatrix()
    if (!cars.parent) cars.setColorAt(n, tint.set(color))
    cars.setMatrixAt(n++, piece.matrix)
  }
  function animate(dt, player) {
    time += dt
    if (player && player.z < 110) return
    wheel.rotation.z = -time * 0.115
    n = 0
    piece.rotation.set(0, 0, 0)
    for (let j = 0; j < count; j++) {
      const a = (tau * j) / count - wheel.rotation.z
      const x = 80 + 43 * Math.sin(a),
        y = 57 + 43 * Math.cos(a)
      const color = colors[j % 4]
      car(ink, x, y - 0.8, 385, 0.6, 1.6, 0.6)
      car(color, x, y - 1.55, 385, 4.9, 0.63, 3.85)
      car(ink, x, y - 2.86, 385, 4.7, 2.1, 3.63)
      car(cream, x, y - 2.76, 385, 3.88, 1.36, 3.67)
      car(color, x, y - 4, 385, 4.55, 1.09, 3.6)
    }
    for (let j = 0; j < 6; j++) {
      const t = (1 + (25 * time - 3.35 * j) / trackLength) % 1
      const { x, y, z } = path.getPointAt(t, carPosition)
      piece.quaternion.setFromUnitVectors(forward, path.getTangentAt(t, dir))
      car(ink, x, y + 0.94, z, 2.55, 1.6, 2.86)
      car(j % 2 ? pink : gold, x, y + 1.1, z, 2.64, 0.9, 2.94)
    }
    cars.instanceMatrix.needsUpdate = true
  }
  animate(0)
  scene.add(cars)
  return animate
}
