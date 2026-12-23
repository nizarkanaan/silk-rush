import * as T from 'three'

// Sunburst Bridge. All positions use world coordinates and bottom-center origins.
const center = -165
const sides = [-1, 1]
const towers = [-45, 45]
const lamps = [-81, -65, -30, -13, 13, 30, 65, 81]
const pontoons = [
  [-190, -24],
  [-194, 0],
  [-190, 24],
]
const coral = 0xc84f3e,
  copper = 0xf18155,
  wine = 0x78374a
const slate = 0x343951,
  iron = 0x202942,
  stone = 0x8694a5,
  jade = 0x347278
const amber = 0xffbd56,
  ivory = 0xffefb0,
  mint = 0x88fff3

// Reuse the exact same dimensions for web targets and visible structures.
function structure(box) {
  box(slate, center, 11.5, 0, 16, 2.5, 180)
  for (const z of towers) {
    for (const side of sides) {
      const x = center + 9 * side
      box(stone, x, -2, z, 7, 7, 10)
      box(coral, x, 5, z, 4.5, 49, 6)
      box(wine, x, 54, z, 3.4, 3.5, 4.7)
      box(copper, x, 57.5, z, 1.8, 2.5, 3.2)
    }
    box(wine, center, 9.5, z, 13.5, 2, 5)
    box(coral, center, 31.5, z, 13.5, 2.5, 4)
    box(coral, center, 42, z, 13.5, 6, 5)
  }
  for (const z of lamps) for (const s of sides) box(iron, center + s * 6.15, 14, z, 0.33, 4.6, 0.33)
  for (const s of sides) for (const end of sides) box(wine, center + 9 * s, 11.5, end * 88, 3, 5, 4)

  // East approach. Street-level dock, a climb up the gatehouse, then a level spur.
  box(jade, -129, -2, 0, 18, 2, 12)
  box(jade, -143, -2, 0, 10, 16, 12)
  box(slate, -152.5, 12.5, 0, 9, 1.5, 7)
  for (const s of sides) box(slate, -134, 0, s * 4.8, 2, 2, 1.8)
  for (const [x, z] of pontoons) box(jade, x, -1.5, z, 10, 3, 14)
  box(coral, -197, 1.5, 0, 2, 9, 2)
}

export function viaductLayout(solid) {
  structure((color, ...args) => solid(...args))
}

export function viaductScene(scene) {
  const steel = [],
    bulbs = []
  function box(color, x, y, z, w, h, d, tilt = 0, roll = 0) {
    const batch = color === amber || color === ivory || color === mint ? bulbs : steel
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt, 0, roll))
    matrix.scale(new T.Vector3(w, h, d)).setPosition(x, y + h / 2, z)
    batch.push([matrix, color])
  }
  structure(box)

  // A sunrise mosaic set into the upper crossbar, readable from either shore.
  function sunrise(z, facing) {
    const front = z + facing * 2.53
    box(iron, center, 42.2, front, 12.9, 5.6, 0.08)
    for (let i = -6; i <= 6; i++) {
      const a = (i * Math.PI) / 13
      const r = i % 2 ? 3.75 : 3.4
      const h = 2 * (r - 2.6)
      box(
        amber,
        center + r * Math.sin(a),
        42.54 + r * Math.cos(a) - h / 2,
        front + facing * 0.06,
        0.22,
        h,
        0.07,
        0,
        -a,
      )
    }
    for (let i = -10; i <= 10; i++) {
      const a = (i * Math.PI) / 21
      box(
        ivory,
        center + 2 * Math.sin(a),
        42.54 + 2 * Math.cos(a) - 0.15,
        front + facing * 0.06,
        0.32,
        0.3,
        0.07,
        0,
        -a,
      )
    }
    box(amber, center, 42.42, front + facing * 0.07, 11.5, 0.15, 0.08)
  }
  for (const z of towers) {
    for (const face of sides) {
      sunrise(z, face)
      for (const [y, h, d] of [
        [31.5, 2.5, 4],
        [42, 6, 5],
      ]) {
        box(wine, center, y, z + (face * d) / 2, 13.5, 0.28, 0.15)
        box(copper, center, y + h - 0.25, z + (face * d) / 2, 13.5, 0.22, 0.15)
        box(amber, center, y + 0.35, z + face * (d / 2 + 0.03), 13.5, 0.1, 0.09)
      }
    }
    for (const s of sides) {
      const x = center + s * 9
      for (const y of [5, 14, 31.5, 47.6, 53.5]) {
        box(wine, x, y, z, 4.74, 0.42, 6.24)
        box(copper, x, y + 0.42, z, 4.78, 0.08, 6.28)
      }
      box(amber, x, 59.25, z, 1.88, 0.5, 3.28)
      box(iron, x, 3, z, 7.1, 0.6, 10.1)
      for (const face of sides) {
        // Recessed fluting and the staggered gold bars of the tower crown.
        box(wine, x + face * 2.26, 5.55, z, 0.06, 47.8, 3.6)
        box(copper, x + face * 2.3, 5.55, z, 0.06, 47.8, 1)
        box(wine, x, 14.55, z + face * 3.02, 2.75, 38.8, 0.07)
        for (const offset of [-1, 0, 1]) {
          box(copper, x + offset * 1.65, 5.55, z + face * 3.055, 0.34, 47.8, 0.11)
          box(
            amber,
            x + offset * 0.72,
            17 + 3 * Math.abs(offset),
            z + face * 3.09,
            0.14,
            35 - 6 * Math.abs(offset),
            0.07,
          )
          box(ivory, x + offset * 0.78, 54.18, z + face * 2.37, 0.25, 3, 0.08)
        }
      }
    }
  }

  // Thin rigging, face trim, lane markings and light caps are decorative.
  // Keep the hangers outside the roadway and the middle of the spur clear.
  function cableHeight(z) {
    const t = Math.abs(z) / 45
    return t <= 1 ? 22 + (33 * (Math.cosh(t * 1.2) - 1)) / (Math.cosh(1.2) - 1) : 15 + 40 * (2 - t) ** 1.55
  }
  for (const s of sides) {
    const x = center + 9 * s
    for (let z = -90; z < 90; z += 3) {
      const y = cableHeight(z),
        dy = cableHeight(z + 3) - y
      const inset = z === -90 || z === 87 ? -0.4 : 0.15
      box(iron, x, y + dy / 2 - 0.2, z + 1.5, 0.39, 0.4, Math.hypot(dy, 3) + inset, -Math.atan2(dy, 3))
      if (z > -90) box(amber, x, y + 0.1, z, 0.45, 0.22, 0.27)
      if (z % 6 || !z || Math.abs(z) === 90 || Math.abs(Math.abs(z) - 45) <= 3) continue
      box(wine, x, 13.1, z, 0.11, y - 13.1, 0.11)
      box(coral, x - s * 0.67, 12.5, z, 1.65, 0.7, 0.5)
      box(ivory, x, 13.2, z, 0.24, 0.5, 0.24)
    }
    const edge = center + s * 8
    box(coral, edge, 11.55, 0, 0.15, 2.4, 180)
    box(wine, edge, 11.8, 0, 0.17, 1.75, 180)
    box(amber, edge, 13.65, 0, 0.2, 0.11, 180)
    for (let z = -88.5; z < 90; z += 3)
      box(copper, edge, 12.56, z, 0.21, 0.18, 3.35, (z + 88.5) % 6 ? 0.52 : -0.52)
    box(stone, center + s * 6.1, 14, 0, 3.5, 0.035, 180)
    box(iron, center + s * 4.4, 14.035, 0, 0.15, 0.035, 180)
    box(amber, center + s * 0.12, 14, 0, 0.07, 0.02, 180)
    for (let z = -87.5; z < 90; z += 5) box(0xe6d6b6, center + s * 3.9, 14, z, 0.12, 0.02, 2)
    for (let z = -87; z < 90; z += 3) box(slate, center + s * 6.1, 14.033, z, 3.45, 0.006, 0.035)
    for (const z of lamps) {
      const lamp = center + s * 6.15
      box(iron, lamp, 14, z, 0.58, 0.7, 0.58)
      box(ivory, lamp, 17.5, z, 0.5, 1, 0.5)
      box(wine, lamp, 18.5, z, 0.64, 0.16, 0.64)
    }
    box(mint, -143, 12.9, s * 6, 10, 0.2, 0.09)
    box(iron, -143, 9, s * 6, 7.4, 3, 0.09)
    for (let x = -146; x <= -140; x += 1.5) box(amber, x, 9.5, s * 6, 1.22, 2, 0.13)
    box(copper, -152.5, 13.2, s * 3.5, 9, 0.5, 0.08)
    box(copper, -134, 1.35, s * 4.8, 2.06, 0.3, 1.86)
    for (const x of [-147, -138.96]) box(copper, x, 0, s * 6, 1, 14, 0.13)
    for (const z of [2.5, 4.5]) {
      box(iron, -138, 0, s * z, 0.11, 13.92, 0.8)
      box(mint, -137.94, 1, s * z, 0.08, 11, 0.19)
    }
    for (const y of [4, 6, 8]) box(amber, -138, y, s * 0.75, 0.08, 0.24, 1.8, s * 0.54)
  }
  for (let x = -137; x < -120; x++) box(stone, x, 0, 0, 0.96, 0.025, 12)
  for (const [x, z] of pontoons) {
    box(iron, x, 0, z, 10.1, 0.65, 14.1)
    for (const s of sides) {
      box(mint, x + s * 4.9, 1.5, z, 0.15, 0.045, 14)
      box(copper, x, 1.5, z + s * 6.2, 9.6, 0.04, 0.4)
    }
  }
  for (const y of [3, 6, 9]) box(ivory, -197, y, 0, 2.06, 0.85, 2.06)

  // Two instanced draws, irrespective of cable and lamp density.
  const cube = new T.BoxGeometry()
  for (const parts of [steel, bulbs]) {
    const lit = parts === bulbs
    const mesh = new T.InstancedMesh(
      cube,
      lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial(),
      parts.length,
    )
    parts.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new T.Color(color))
    })
    mesh.name = lit ? 'Sunburst lights' : 'Sunburst Bridge'
    mesh.castShadow = mesh.receiveShadow = !lit
    scene.add(mesh)
  }
}
