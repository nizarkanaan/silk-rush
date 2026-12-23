import * as T from 'three'

// Rows run north to south. The two low center courtyards under the
// exchanges at -135 and 105 form flight lanes through the high rises.
const heights = [
  [43, 65, 94, 64, 115, 80, 132, 126, 95, 58, 105, 87, 79, 32],
  [68, 86, 132, 99, 76, 169, 228, 161, 121, 112, 108, 142, 113, 63],
  [46, 128, 84, 115, 162, 136, 252, 177, 98, 124, 49, 69, 116, 85],
  [79, 173, 59, 173, 92, 192, 103, 205, 137, 216, 32, 216, 125, 103],
  [58, 110, 72, 86, 112, 82, 126, 140, 102, 84, 76, 124, 88, 58],
  [34, 45, 53, 126, 57, 78, 69, 76, 61, 93, 47, 79, 101, 63],
  [48, 50, 52, 54, 56, 58, 60, 65, 28, 39, 24, 56, 54, 30],
]

const gold = 0xffc052,
  mint = 0x5ef6ff,
  orchid = 0xff71be,
  ivory = 0xffefb3
const blue = 0x193756,
  steel = 0x596785,
  brass = 0xba7644
const sides = [-1, 1]
const blocks = []
heights.forEach((row, r) =>
  row.forEach((h, c) => {
    const x = c * 30 - 195,
      z = r * 30 - 405
    const style = h > 135 ? 2 + ((r + c) % 3) : (c * 7 + r * 5 + Math.floor(h / 10)) % 6
    blocks.push({ x, z, h, style, w: Math.abs(x) === 15 ? 18 : 20 })
  }),
)

// x, z, base level, width, height, depth, edge lights. Every projection
// is climbable and shares its exact shape with the render batches below.
const tiers = [
  [-15, -375, 228, 16, 16, 16, gold],
  [-15, -375, 244, 13, 13, 13, gold],
  [-15, -375, 257, 10, 11, 10, gold],
]
for (const [x, z, h] of [
  [-75, -345, 162],
  [-45, -315, 192],
  [15, -315, 205],
  [135, -375, 142],
]) {
  for (let i = 0; i < 5; i++) {
    // Tapered spires stand opposite the flat gilded launch pad.
    const span = 14 - i * 3
    tiers.push([x, z, h + 6 * i, span, 6, span, i % 2 ? ivory : gold])
  }
}

const walks = [
  // x, z, roof, span, depth, thickness, trim
  [-135, -315, 173, 40, 7, 2, orchid],
  [-135, -315, 97, 40, 5, 1, orchid],
  [105, -315, 216, 40, 14, 10, mint],
  [105, -315, 110, 40, 5, 1.5, mint],
  [-90, -345, 115, 10, 5, 1, gold],
  [45, -330, 98, 5, 10, 1, mint],
  [150, -255, 79, 10, 5, 1, orchid],
  [-195, -240, 34, 6, 10, 1, gold],
]

// Twin vertical fins sweep up on either side of the high rooftop arches.
const fins = []
for (const [x, z, y, light] of [
  [-15, -345, 252, mint],
  [-165, -315, 173, orchid],
  [-105, -315, 173, orchid],
  [75, -315, 216, mint],
  [135, -315, 216, mint],
]) {
  for (const side of sides) {
    const dx = x === -15 ? side * 7 : Math.sign(x - (x > 0 ? 105 : -135)) * 8
    const dz = x === -15 ? 0 : side * 8
    fins.push([x + dx, y, z + dz, x === -15 ? 10 : 20, light])
  }
}

export const zenithSpot = {
  name: 'Zenith Row',
  area: 'North',
  description: 'Glide from the 268 m gold crown through the tower canyons.',
  xyz: [-10.35, 268.3, -370.35],
  dir: [1, 0, 1],
  pitch: -0.58,
}
export const zenithMoths = [
  [-1, 264, -361, 3, 3, 1.15],
  [-135, 174.4, -315, 11, 0, 1.5],
  [105, 111.4, -315, 13, 0, 1.55],
  [105, 164, -315, 0, 10, 3],
  [-121, 55.45, -225, 8, 0, 1.8],
  [0, 8, -301, 0, 29, 1.8],
]

export function zenithLayout({ solid, building, place }) {
  for (const { x, z, w, h, style } of blocks) {
    building(x, z, w, 20, h, style)
    const key = Math.abs(3 * x + 7 * z) / 30
    if (h < 125 && !(z === -225 && x < 0)) {
      if (key % 3 === 0) place('Chiller', x + 5, h, z - 6)
      if (key % 5 === 1) place('Reservoir', x - 5, h, z + 6)
      if (key % 4 === 0) place('Access', x - 5, h, z - 6)
    }
    // Keep the ten metre north-south canyon open from curb to sky.
    if (key % 2 === 0) place('Lamp', x + 6, 0, z - 11.3)
    if (key % 3 === 0) place('Laurel', x - 6, 0, z + 11.4)
    if (key % 4 === 2 && x !== -15) place('Taxi', x + 12.65, 0, z + 4, key % 8 === 2 ? Math.PI : 0)
  }
  for (const [x, z, y, w, h, d] of tiers) solid(x, y, z, w, h, d)
  for (const [x, z, y, w, d, h] of walks) solid(x, y - h, z, w, h, d)
  for (const [x, y, z, h] of fins) solid(x, y, z, 2, h, 2)
}

export function zenithScene(scene) {
  const panels = [],
    lights = []
  const part = (...piece) => panels.push(piece)
  const light = (...piece) => lights.push(piece)

  for (const { x, z, w, h } of blocks) {
    // A line of seven gold takeoff marks on the step-up parkour route.
    if (z === -225 && x < 0) {
      for (const s of sides)
        for (const dx of [3, 2, 1]) light(gold, x + s * (w / 2 - dx), h + 0.025, z, 0.28, 0.035, 5)
    }
    if (h < 125) continue
    const trim = x < -90 ? orchid : x > 40 || z === -345 ? mint : gold
    light(trim, x, h - 1.2, z, w + 0.12, 0.3, 20.12)
    for (const s of sides) {
      // Flush vertical mullions and split chevrons. Keep street-level
      // shopfronts exposed so each lit entrance stays easy to find.
      part(blue, x + s * (w / 2 - 1.05), h / 2 + 2, z, 1.5, h - 6, 20.07)
      part(blue, x, h / 2 + 2, z + s * 8.92, w + 0.07, h - 6, 1.5)
      light(trim, x + s * (w / 2 - 1.04), h / 2 + 4, z, 0.18, h - 12, 20.13)
      light(trim, x, h / 2 + 4, z + s * 8.95, w + 0.13, h - 12, 0.18)
      for (let j = 0; j < 3; j++) light(trim, x + s * 2.72, h - 6 - j * 2.4, z, 6.5, 0.45, 20.1, -0.57 * s)
    }
  }
  for (const [x, z, y, w, h, d, tint] of tiers) {
    part(blue, x, y + h / 2, z, w, h, d)
    part(brass, x, y + h - 0.85, z, w + 0.05, 1, d + 0.05)
    light(tint, x, y + h - 0.5, z, w + 0.09, 0.3, d + 0.09)
    for (let i = 1; i < w; i += 2) {
      light(tint, x - w / 2 + i, y + h / 2 - 0.5, z, 0.27, h - 2, d + 0.04)
      light(tint, x, y + h / 2 - 0.5, z - d / 2 + i, w + 0.04, h - 2, 0.27)
    }
  }
  // Inlaid gold runway and ice blue landing marks on the launch pair.
  for (const s of sides) {
    light(ivory, -15 + s, 268.024, -375 - s, 0.15, 0.03, 10.8, 0, Math.PI / 4)
    // Art Deco edging points down the diagonal launch path. All strips
    // go into the existing two batches, flush with the playable surfaces.
    for (const [d, span] of [
      [4.92, 0.12],
      [4.7, 0.04],
      [4.59, 0.04],
    ]) {
      part(brass, -15 + s * d, 268.009, -375, span, 0.014, 9.9)
      part(brass, -15, 268.009, -375 + s * d, 9.9, 0.014, span)
    }
    light(mint, -15 + s * 4, 252.04, -345, 0.24, 0.04, 19)
  }
  for (const d of [3.25, 3.64, 4.03]) {
    const length = 1.5 - (d - 3.25)
    part(steel, -15 + d - length / 2, 268.01, -375 + d, length, 0.014, 0.15)
    part(steel, -15 + d, 268.01, -375 + d - length / 2, 0.15, 0.014, length)
    light(gold, -15 + d, 268.025, -375 + d, 0.14, 0.018, 0.14, 0, Math.PI / 4)
  }
  for (let j = 0; j < 3; j++)
    light(gold, -14 + j, 268.025, -374 + j, 2.5 - j * 0.55, 0.035, 0.25, 0, Math.PI / 4)
  for (let j = 0; j < 4; j++) light(mint, -15, 252.035, -353 + j, 6 - j, 0.04, 0.22)

  for (const [x, z, y, w, d, h, tint] of walks) {
    part(blue, x, y - h / 2, z, w, h, d)
    part(steel, x, y - 0.055, z, w, 0.11, d)
    for (const s of sides) {
      const across = w > d
      light(
        tint,
        x + (across ? 0 : s * (w / 2 - 0.1)),
        y - 0.12,
        z + (across ? s * (d / 2 - 0.1) : 0),
        across ? w : 0.25,
        0.29,
        across ? 0.25 : d,
      )
    }
    light(tint, x, y - h + 0.16, z, w + 0.03, 0.24, d + 0.03)
    if (h >= 2) {
      // A luminous diamond lattice spans each side of the exchange.
      const gap = h < 4 ? 2 : 8
      for (let dx = -20 + gap / 2; dx < 20; dx += gap) {
        for (const s of sides) light(tint, x + dx, y - h / 2, z, gap * 1.24, 0.18, d + 0.06, s * 0.75)
      }
    }
  }
  for (const [x, y, z, h, tint] of fins) {
    part(blue, x, y + h / 2, z, 2, h, 2)
    light(tint, x, y + h / 2, z, 2.04, h - 1, 0.36)
    light(tint, x, y + h / 2, z, 0.36, h - 1, 2.04)
    part(brass, x, y + h - 0.75, z, 2.06, 1.35, 2.06)
    light(ivory, x, y + h - 0.4, z, 2.08, 0.38, 2.08)
  }

  const unit = new T.BoxGeometry()
  const object = new T.Object3D()
  for (const parts of [panels, lights]) {
    const lit = parts === lights
    const mesh = new T.InstancedMesh(
      unit,
      lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial(),
      parts.length,
    )
    mesh.name = lit ? 'Zenith Row • Inlays' : 'Zenith Row • Crowns and exchanges'
    mesh.castShadow = mesh.receiveShadow = !lit
    parts.forEach(([tint, x, y, z, w, h, d, roll = 0, yaw = 0], i) => {
      object.position.set(x, y, z)
      object.scale.set(w, h, d)
      object.rotation.set(0, yaw, roll)
      object.updateMatrix()
      mesh.setMatrixAt(i, object.matrix)
      mesh.setColorAt(i, new T.Color(tint).multiplyScalar(lit ? 1.45 : 1))
    })
    scene.add(mesh)
  }
}
