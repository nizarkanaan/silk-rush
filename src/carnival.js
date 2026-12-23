import { midway, marquees } from './midway.js'
import { platforms } from './rides.js'
import { drawRides } from './rideArt.js'
import * as T from 'three'

export const carnivalSpot = {
  name: 'Carnival Pier',
  area: 'South',
  description: 'Web onto a gondola or hop aboard the coaster.',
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

function structure(add) {
  for (const x of [-105, 80]) {
    for (const s of [-1, 1]) add(ink, x + s * 6, 0, 363, 1.4, 6, 1.4)
    add(ink, x, 6, 363, 14, 3.5, 1.6)
  }
  for (const z of [378, 392]) {
    add(steel, 80, 0, z, 6, 54, 5)
    add(ink, 80, 52, z, 10, 7, 6)
    for (const x of [55, 105]) add(steel, x, 0, z, 8, 5, 6)
  }
  add(steel, 80, 54, 385, 7, 6, 8)
  for (const [x, y, z] of platforms) {
    add(steel, x, 0, z, 3.5, Math.min(y - 2, 1.5), 3.5)
    add(ink, x, 1.5, z, 1.34, y - 2.65, 1.34)
  }
  for (const x of [133, 148, 163, 178, 193]) {
    add(null, x, 0, 372, 10, 6, 6)
    add(null, x, 0, 391, 10, 9, 6)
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
  for (let i = 0; i <= 10; i++) place('Lamp', -190 + 17 * i, 0, 406)
  for (let i = 0; i <= 5; i++) place('Lamp', 40 + 16 * i, 0, 407)
  for (const x of [-189, -163, -135, -117, -93, -69, -43, -21, 40, 55, 68, 92, 105, 120])
    place('Lamp', x, 0, 362)
  for (const { x, z, h, style } of hotels) {
    building(x, z, 20, 20, h, style)
    if (h > 12 && h < 80 && !(x === 45 && z === 345))
      place(style % 2 ? 'Chiller' : 'Reservoir', x - 6, h, z - 6)
    place(style % 2 ? 'Lamp' : 'Laurel', x + (z === 345 && (x === 75 || x === -105) ? -7 : 6), 0, z + 11.6)
    if (style === 1) place('Taxi', x + 12.7, 0, z)
  }
  structure((_, ...box) => solid(...box))
}

// Batch the fixed architecture separately from the rides.
export function carnivalScene(scene, rides, kit) {
  const cube = new T.BoxGeometry()
  const metal = new T.MeshLambertMaterial(),
    neon = new T.MeshBasicMaterial()
  const piece = new T.Object3D()
  function batch(parent, material) {
    const parts = []
    function box(color, x, y, z, w, h, d, turn = 0) {
      piece.rotation.set(0, 0, turn)
      piece.position.set(x, y, z)
      piece.scale.set(w, h, d)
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
    return { box, finish }
  }
  const base = batch(scene, metal),
    glow = batch(scene, neon)
  const lamp = glow.box,
    block = base.box
  structure((color, x, y, z, w, h, d) => color && block(color, x, y + h / 2, z, w, h, d))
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
  midway(scene)
  marquees(scene)
  for (const x of [-105, 80]) {
    const trim = x > 0 ? 0x077c82 : coral
    for (const s of [-1, 1]) {
      const post = x + s * 6
      block(trim, post, 3, 363, 1.16, 6, 1.46)
      lamp(cream, post, 3, 363, 0.14, 6, 1.5)
      for (const y of [0.4, 1, 5, 5.75]) {
        block(steel, post, y, 363, 1.49, 0.42, 1.52)
        lamp(gold, post, y + 0.12, 363, 1.51, 0.07, 1.55)
      }
      for (const y of [6.13, 9.37]) {
        block(trim, x, y, 363, 14.1, 0.28, 1.71)
        for (let i = -14; i <= 14; i++)
          lamp(cream, x + i * 0.48, y, 363 + s * 0.86, 0.13, 0.13, 0.08, Math.PI / 4)
      }
      block(trim, x + 6.91 * s, 7.75, 363, 0.16, 3.5, 1.66)
      block(ink, x + 4.42 * s, 0.012, 373, 0.32, 0.02, 23)
      block(cream, x + 4.42 * s, 0.026, 373, 0.11, 0.01, 23)
      for (let k = 0; k < 9; k++)
        block(cream, x + 4.04 * s, 0.018, 362 + 2.65 * k, 0.32, 0.02, 0.32, Math.PI / 4)
    }
  }
  for (let j = 0; j < 18; j++) {
    const [x, y, z] = platforms[j]
    const color = j % 3 === 0 ? cream : mint
    block(ink, x, 1.19, z, 3.54, 0.28, 3.54)
    lamp(gold, x, 0.97, z, 3.51, 0.12, 3.51)
    for (const s of [-1, 1]) {
      block(coral, x + 0.52 * s, y / 2, z, 0.3, y - 2.3, 1.354)
      block(coral, x, y / 2, z + 0.52 * s, 1.36, y - 2.3, 0.3)
      lamp(color, x, y / 2, z + 0.68 * s, 0.12, y - 2.3, 0.06)
      lamp(gold, x + 0.68 * s, y / 2, z, 0.06, y - 2.3, 0.12)
    }
    for (let k = 2; k < y - 1.6; k += 4) {
      block(steel, x, k, z, 1.52, 0.58, 1.52)
      block(ink, x, k + 0.2, z, 1.56, 0.16, 1.56)
      lamp(cream, x, k - 0.25, z, 1.55, 0.055, 1.55)
    }
  }
  for (const z of [378, 392]) {
    for (const side of [-1, 1]) {
      lamp(gold, 80 + 2 * side, 27, z, 0.24, 50, 5.12)
      block(ink, 80 + 2.62 * side, 26, z, 0.64, 52, 5.08)
      block(ink, 80 + 25 * side, 4.3, z, 8.04, 0.4, 6.08)
      lamp(cream, 80 + 25 * side, 3.9, z, 8.02, 0.15, 6.04)
    }
    for (const s of [-1, 1]) {
      const front = z + 3 * s
      for (const f of [-1, 1]) {
        block(coral, 80 + f * 3.93, 55.5, front, 2.05, 6.99, 0.05)
        for (let i = 0; i < 3; i++)
          lamp(
            i % 2 ? cream : gold,
            80 + f * (4.46 - i * 0.41),
            55.5,
            front + 0.04 * s,
            0.18,
            4.3 - i * 0.92,
            0.05,
          )
        block(steel, 80, 55.5 + 3.33 * f, front, 10, 0.31, 0.08)
        lamp(cream, 80, 55.5 + 3.31 * f, front + 0.06 * s, 9.95, 0.1, 0.04)
      }
    }
    for (const y of [2, 9, 16, 23, 30, 37, 44, 51]) block(grape, 80, y, z, 6.05, 0.66, 5.16)
  }
  base.finish()
  glow.finish()
  return drawRides(scene, rides, kit)
}
