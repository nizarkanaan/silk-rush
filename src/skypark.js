import * as T from 'three'

const teal = 0x77f4df,
  amber = 0xffbc61,
  steel = 0x253653,
  copper = 0xc88053
const towers = [
  // x, z, roof height, facade style
  [-45, -195, 48, 1],
  [-15, -195, 64, 2],
  [15, -195, 64, 2],
  [45, -195, 44, 4],
  [-45, -165, 48, 4],
  [-15, -165, 44, 3],
  [15, -165, 20, 5],
  [45, -165, 44, 0],
  [-45, -135, 34, 2],
  [-15, -135, 30, 0],
  [15, -135, 26, 4],
  [45, -135, 44, 3],
]
const walks = [
  // x, deck height, z, width, depth, light
  [45, 44, -150, 5, 10, teal],
  [45, 44, -180, 5, 10, teal],
  [15, 44, -165, 40, 5, teal],
  [-45, 48, -180, 5, 10, amber],
  [-30, 44, -165, 10, 5, amber],
  [0, 64, -195, 10, 6, amber],
  [0, 26, -135, 10, 4, teal],
]
const gardens = [
  // All planters sit clear of the roof center lines.
  [52, 44, -135],
  [38, 44, -135],
  [52, 44, -165],
  [52, 44, -195],
  [-22, 44, -165],
  [-8, 44, -165],
  [8, 20, -165],
  [22, 20, -165],
  [-52, 48, -195],
  [-52, 48, -165],
  [-8, 30, -135],
  [22, 26, -135],
]
const twins = [
  [-15, teal],
  [15, amber],
]
const crown = [
  [64, 13, 5],
  [69, 10, 5],
  [74, 7, 4],
  [78, 3.5, 4],
  [82, 0.8, 4],
]

export function skyparkLayout({ solid, building, place }) {
  for (const [x, z, h, style] of towers) building(x, z, 20, 20, h, style)
  for (const [x, y, z, w, d] of walks) solid(x, y - 1, z, w, 1, d)
  for (const [x] of twins) for (const [y, span, h] of crown) solid(x, y, -195, span, h, span)
  for (const [x, y, z] of gardens) for (const dz of [-3.5, 3.5]) place('Laurel', x, y, z + dz)
  place('Reservoir', -51, 34, -130)
  place('Chiller', -39, 34, -141)
  for (const x of [-45, -15, 15, 45]) {
    place('Lamp', x + 7, 0, -123.9)
    place('Laurel', x - 6, 0, -146.1)
    place('Laurel', x + 6, 0, -183.9)
  }
}

// Two instanced draws for the entire district, separating lit trim from solids.
export function skyparkScene(scene) {
  const solids = [],
    lights = []
  const block = (...part) => solids.push(part)
  const glow = (...part) => lights.push(part)
  for (const [x, y, z, w, d, light] of walks) {
    block(steel, x, y - 0.5, z, w, 1, d)
    const across = w > d
    const length = Math.max(w, d),
      width = Math.min(w, d)
    function stripe(draw, color, u, v, level, l, b, h) {
      draw(color, x + (across ? u : v), y + level, z + (across ? v : u), across ? l : b, h, across ? b : l)
    }
    stripe(block, 0x8e99ad, 0, 0, 0, length, width - 0.75, 0.018)
    for (const s of [-1, 1]) {
      stripe(glow, light, 0, s * (width / 2 - 0.16), -0.19, length, 0.38, 0.44)
      stripe(block, copper, 0, s * (width / 2 - 0.3), -0.93, length, 0.64, 0.18)
    }
    for (let u = 1 - length / 2; u < length / 2; u += 2) {
      stripe(block, steel, u, 0, 0.01, 0.07, width - 0.75, 0.012)
      stripe(glow, light, u, 0, -1, 0.13, width - 1.2, 0.02)
    }
  }
  for (const [x, y, z] of gardens) {
    block(0x284454, x, y, z, 3.5, 0.055, 12)
    block(0x519882, x, y + 0.024, z, 3.1, 0.03, 11.6)
    for (const s of [-1, 1]) glow(amber, x + 1.64 * s, y + 0.03, z, 0.06, 0.012, 11.6)
  }
  for (const [x, light] of twins) {
    // Sun Gate's stepped lantern crowns, with a gilded cornice on each tier.
    for (const [y, span, h] of crown) {
      block(steel, x, y + h / 2, -195, span, h, span)
      block(copper, x, y + h - 0.48, -195, span + 0.12, 0.5, span + 0.12)
      glow(light, x, y + h - 0.3, -195, span + 0.15, 0.12, span + 0.15)
      for (let i = -Math.floor(span / 2); i <= span / 2; i++) {
        glow(light, x + i, y + h / 2, -195, 0.21, h - 1.6, span + 0.03)
        glow(light, x, y + h / 2, -195 + i, span + 0.03, h - 1.6, 0.21)
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const offset = s * (9.3 - 0.62 * i),
          h = 59 - 4 * i
        block(steel, x + offset, h / 2 + 4, -195, 0.58, h, 20.05)
        glow(light, x + offset, h / 2 + 4, -195, 0.19, h, 20.08)
        block(steel, x, h / 2 + 4, -195 + offset, 20.05, h, 0.58)
        glow(light, x, h / 2 + 4, -195 + offset, 20.08, h, 0.19)
      }
    }
    // Fan-shaped sunrise inlay on the south-facing facade.
    block(steel, x, 57, -185, 14, 10, 0.06)
    for (let i = -7; i <= 7; i++) {
      const a = (i * Math.PI) / 16
      glow(light, x - 3.9 * Math.sin(a), 54 + 3.9 * Math.cos(a), -184.95, 0.22, i % 2 ? 4 : 5.4, 0.04, a)
    }
    for (const dy of [0, 0.65, 1.3]) glow(light, x, 54 - dy, -184.95, 13 - 5 * dy, 0.23, 0.04)
  }
  const cube = new T.BoxGeometry()
  for (const parts of [solids, lights]) {
    const lit = parts === lights
    const mesh = new T.InstancedMesh(
      cube,
      lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial(),
      parts.length,
    )
    mesh.castShadow = mesh.receiveShadow = !lit
    mesh.name = lit ? 'Crown Heights lights' : 'Crown Heights'
    const piece = new T.Object3D()
    parts.forEach(([color, x, y, z, w, h, d, angle = 0], i) => {
      piece.position.set(x, y, z)
      piece.scale.set(w, h, d)
      piece.rotation.z = angle
      piece.updateMatrix()
      mesh.setColorAt(i, new T.Color(color))
      mesh.setMatrixAt(i, piece.matrix)
    })
    scene.add(mesh)
  }
}
