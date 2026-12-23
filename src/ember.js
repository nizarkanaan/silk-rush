import * as T from 'three'

export const emberSpot = {
  name: 'Ember Works',
  area: 'West',
  description: 'Dive the crane gates and launch from the striped stacks.',
  xyz: [-285, 63.3, 15],
  dir: [-0.89, 0, 1],
  pitch: 0.19,
}

export const emberMoths = [
  [-291, 64.5, 21, 2, 2, 1.35],
  [-315, 25, -98, 0, 16, 3],
  [-315, 14, 160, 0, 12, 2],
  [-240, 1.6, 104, 0, 12, 1.25],
  [-360, 37, 0, 0, 12, 1.3],
  [-315, 109.5, -45, 6, 0, 1.5],
]

const iron = 0x303147,
  slate = 0x504961,
  rust = 0xb54239,
  fire = 0xe04b34
const brass = 0xe08a25,
  lime = 0xc9ffd7,
  amber = 0xffb633,
  ivory = 0xf7e3ca
const canal = -315
// Southbound flight line under the six hoists. Cargo alternates banks
// without obstructing the middle twelve metres of the canal.
const gates = [
  [-165, 39, -1, 10],
  [-105, 62, 1, 21],
  [-45, 108, -1, 35],
  [45, 74, 1, 29],
  [105, 50, -1, 20],
  [165, 32, 1, 11],
]
const rows = [
  [31, 58, 26, 88, 21, 49, 16, 17, 21, 24, 35, 69, 43, 25],
  [16, 22, 34, 47, 60, 78, 93, 116, 83, 66, 48, 37, 23, 15],
  [29, 36, 15, 31, 22, 60, 16, 24, 44, 17, 29, 21, 36, 51],
  [17, 25, 34, 41, 58, 64, 48, 63, 39, 24, 16, 26, 14, 21],
  [48, 35, 28, 19, 54, 87, 23, 27, 21, 87, 46, 26, 49, 36],
  [23, 57, 19, 31, 32, 15, 42, 17, 35, 49, 67, 86, 41, 26],
]
const mills = []
rows.forEach((row, col) =>
  row.forEach((h, j) => {
    const x = -405 + 30 * col + (col >= 3 ? 30 : 0)
    const z = j * 30 - 195
    const stack =
      (col === 1 && j % 3 === 1) ||
      (col === 4 && (j === 5 || j === 9)) ||
      (col === 2 && (j === 4 || j === 11))
    mills.push({ x, z, h, stack: stack ? (h > 40 ? 87 : 56) : 0, style: (col + j * 2) % 6 })
  }),
)

// All traversable structures use the same bottom-centred boxes for rendering,
// anchors and collision. Only trim, crane cables and vapour are decorative.
function structure(box) {
  box(slate, -204.5, -1.5, 0, 11, 3, 12)
  for (const [z, h, side, load] of gates) {
    for (const s of [-1, 1]) {
      const x = canal + 17.5 * s
      box(rust, x, 0, z, 5, h - 6, 7)
      box(iron, x, h, z, 5, 4, 5)
    }
    box(brass, canal, h - 6, z, 44, 6, 7)
    box(iron, canal + 10 * side, load - 4, z, 7, 4, 5)
  }
  for (const { x, z, h, stack, style } of mills) {
    if (stack) {
      box(slate, x, h, z, 14, 8, 14)
      box(fire, x, h + 8, z, 8, stack - 8, 8)
    } else if (x === -375 || x === -405 || x === -255) {
      box(slate, x, h, z, 14, 4, 16)
      box(style % 2 ? rust : iron, x, h + 4, z, 8, 4, 12)
    }
  }
  // Service walkways join the middle ring road to the open canal.
  for (const z of [-120, 0, 120]) box(iron, canal, 0, z, 30, 1.5, 6)
  for (const z of [-180, -120, -60, 0, 60, 120, 180]) {
    box(rust, -375, 11, z, 5, 2, 10)
    box(slate, -255, 9, z, 5, 2, 10)
  }
}

export function emberLayout({ solid, building, place, land }) {
  land(-375, 0, 90, 420)
  land(-255, 0, 90, 420)
  for (const { x, z, h, stack, style } of mills) {
    building(x, z, 20, 20, h, style)
    if (!stack && (x === -225 || x === -285 || x === -345))
      place(style % 2 ? 'Reservoir' : 'Chiller', x + 6, h, z - 6)
    place('Lamp', x - 6, 0, z + 11.6)
  }
  structure((_, ...args) => solid(...args))
}

export function emberScene(scene) {
  const parts = [],
    lights = []
  function box(color, x, y, z, w, h, d, turn = 0) {
    const matrix = new T.Matrix4().makeRotationZ(turn)
    matrix.scale(new T.Vector3(w, h, d)).setPosition(x, y + h / 2, z)
    const batch = color === amber || color === lime ? lights : parts
    batch.push([matrix, color])
  }
  structure(box)

  for (const [z, h, side, load] of gates) {
    const x = canal + 10 * side
    for (const s of [-1, 1]) {
      const leg = canal + s * 17.5
      // Ladder rails, lit inside edges and warning beacons.
      for (const edge of [-2.1, 2.1]) box(brass, leg + edge, 0, z, 0.7, h - 6, 7.12)
      box(amber, leg - s * 2.5, 0, z, 0.1, h - 6, 0.5)
      box(amber, leg, h + 3.2, z, 5.14, 0.5, 5.14)
      box(iron, leg, 0, z, 5.1, 5, 7.1)
      const face = z + s * 3.54
      box(iron, canal, h - 5.45, face, 44, 4.9, 0.12)
      for (let i = 0; i < 10; i++) {
        box(brass, canal - 19.8 + 4.4 * i, h - 6, face + s * 0.08, 0.58, 6, 0.15, i % 2 ? 0.74 : -0.74)
      }
      box(amber, canal, h - 5.92, face, 44, 0.35, 0.15)
      box(amber, canal, h - 0.44, face, 44, 0.35, 0.15)
      box(brass, x + s * 2.7, load - 4, z, 0.48, 3.99, 5.1)
      for (const a of [-1, 1]) {
        box(iron, x + a * 2.7, load, z + s * 2, 0.12, h - 6 - load, 0.12)
      }
      box(lime, x, load - 3.7, z + s * 2.54, 6.9, 0.3, 0.08)
      for (let i = -2; i <= 2; i++) box(brass, x + i * 0.8, load - 3.35, z + s * 2.54, 0.28, 2.9, 0.08, -0.4)
    }
  }
  for (const z of [-120, 0, 120]) box(lime, canal, 0.65, z, 30, 0.3, 6.1)
  for (const s of [-1, 1]) box(amber, -204.5, 0.7, s * 6, 11, 0.24, 0.15)
  for (const { x, z, h, stack, style } of mills) {
    box(iron, x, h - 2, z, 20.08, 1.8, 20.08)
    box(style % 3 ? amber : lime, x, h - 1.46, z, 20.15, 0.24, 20.15)
    if (stack) {
      for (let i = 1; i < 7; i += 2) {
        const height = (stack - 8) / 7
        const y = h + 8 + i * height
        box(ivory, x, y, z, 8.05, height, 8.05)
        box(iron, x, y - 0.35, z, 8.2, 0.65, 8.2)
      }
      box(iron, x, h + stack - 3, z, 8.16, 2.99, 8.16)
      box(amber, x, h + stack - 1.2, z, 8.22, 0.7, 8.22)
      box(iron, x, h + stack, z, 6, 0.04, 6)
    } else if (x === -375 || x === -405 || x === -255) {
      for (const s of [-1, 1]) box(brass, x + 3 * s, h + 4, z, 0.75, 3.99, 12.14)
      box(lime, x, h + 2.1, z, 14.08, 0.24, 16.08)
    }
    // Vertical service pipes and metal retaining straps.
    if (style % 2 || stack) {
      for (const offset of [-1, 0, 1]) box(offset ? rust : brass, x + 7 + offset, 0, z, 0.85, h - 0.05, 20.28)
      for (let y = 2; y < h; y += 9) box(iron, x + 7, y, z, 3.4, 0.38, 20.34)
    }
  }
  function mount(batch, material) {
    const mesh = new T.InstancedMesh(cube, material, batch.length)
    const tint = new T.Color()
    batch.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, tint.set(color).multiplyScalar(batch === lights ? 1.4 : 1))
    })
    mesh.receiveShadow = mesh.castShadow = batch === parts
    mesh.name = 'Ember Works'
    scene.add(mesh)
  }
  const cube = new T.BoxGeometry()
  mount(parts, new T.MeshLambertMaterial())
  mount(lights, new T.MeshBasicMaterial())
  // A single draw for the drifting steam. Taper each puff on both ends
  // of the loop to keep the tops of the stacks visible for landings.
  const chimneys = mills.filter((m) => m.stack)
  const count = 10
  const steam = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffe3cd, transparent: true, opacity: 0.17, depthWrite: false }),
    count * chimneys.length,
  )
  steam.name = 'Chimney steam'
  steam.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix = new T.Matrix4()
  let clock = 0
  function update(dt) {
    clock += dt
    for (let i = 0; i < steam.count; i++) {
      const { x, z, h, stack } = chimneys[Math.floor(i / count)]
      const t = (clock * 0.12 + i / count + Math.floor(i / count) * 0.13) % 1
      const scale = 6.4 * Math.sin(t * Math.PI)
      matrix.makeScale(scale, scale * 0.85, scale)
      matrix.setPosition(
        x + t * t * 26 + Math.cos(i) * 2,
        h + stack + 2 + t * 32,
        z + 3 * Math.sin(t * 7 + i),
      )
      steam.setMatrixAt(i, matrix)
    }
    steam.instanceMatrix.needsUpdate = true
  }
  update(0)
  scene.add(steam)
  return update
}
