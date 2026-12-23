import * as T from 'three'

// District IDs match the map. Give the headlands the character of the
// adjoining waterfront, with the high-rise and resort belts at the ends.
export function districtAt(x, z) {
  if (Math.abs(x) > 210 && Math.abs(x) > Math.abs(z)) return x > 0 ? 6 : 8
  if (Math.abs(z) > 210) return z < 0 ? 5 : 7
  if (x <= -105 && Math.abs(z) < 146) return 1
  if (x >= 105 && Math.abs(z) < 146) return 2
  if (z <= -120) return 3
  if (z >= 120) return 4
  return 0
}

// Hand-placed landmarks preserve launch and race sightlines. Dimensions
// are stacked collision tiers around the matching Blender mesh.
export const crowns = [
  [
    'CopperClock',
    [
      [6, 6, 5],
      [5, 5, 3],
      [1, 1, 2],
    ],
    [
      [-45, -45],
      [75, 45],
      [-75, 15],
    ],
  ],
  [
    'SunriseLight',
    [
      [7, 7, 7],
      [4, 4, 4],
      [1, 1, 2],
    ],
    [
      [-195, -105],
      [-195, 105],
      [-105, -45],
      [-105, 75],
    ],
  ],
  [
    'PilotHouse',
    [
      [8, 6, 6],
      [3, 3, 3],
      [1, 1, 2],
    ],
    [
      [135, -75],
      [135, 15],
      [195, 105],
      [165, -135],
    ],
  ],
  [
    'Aureate',
    [
      [8, 8, 7],
      [5, 5, 5],
      [2, 2, 4],
      [0.7, 0.7, 4],
    ],
    [
      [-165, -165],
      [-75, -195],
      [75, -135],
      [105, -195],
      [195, -195],
    ],
  ],
  [
    'LanternTemple',
    [
      [8, 8, 4],
      [6, 6, 4],
      [4, 4, 3],
      [1, 1, 2],
    ],
    [
      [-135, 165],
      [-75, 195],
      [-15, 135],
      [45, 195],
      [105, 165],
      [195, 165],
    ],
  ],
  [
    'Prism',
    [
      [8, 8, 5],
      [5, 5, 8],
      [3, 3, 6],
      [1, 1, 5],
    ],
    [
      [-165, -345],
      [-45, -375],
      [15, -285],
      [75, -345],
      [165, -315],
      [225, -345],
      [-255, -315],
    ],
  ],
  [
    'LotusDome',
    [
      [8, 8, 4],
      [6, 6, 4],
      [2, 2, 2],
    ],
    [
      [315, -135],
      [375, -45],
      [345, 15],
      [315, 45],
      [375, 105],
      [285, 195],
      [345, 225],
      [375, -255],
    ],
  ],
  [
    'BigTop',
    [
      [9, 9, 4],
      [6, 6, 2],
      [3, 3, 2],
      [0.5, 0.5, 2],
    ],
    [
      [-135, 285],
      [-45, 255],
      [-15, 345],
      [75, 285],
      [135, 255],
      [165, 315],
      [-255, 315],
      [225, 315],
    ],
  ],
  [
    'Kiln',
    [
      [8, 8, 6],
      [4, 4, 6],
      [3, 3, 2],
    ],
    [
      [-225, -165],
      [-345, -45],
      [-285, -75],
      [-225, 75],
      [-345, 165],
      [-285, 255],
      [-315, -255],
    ],
  ],
]

export function dressBlocks(buildings, boxes, solid) {
  const modules = {}
  const additions = []
  for (const block of buildings) {
    const { x, z, h, w, d } = block
    const district = (block.district = districtAt(x, z))
    const seed = Math.abs(Math.round(x * 113 + z * 61 + h * 37))
    block.variant = (seed >> 2) % 2
    if (w < 18 || d < 18) continue
    const [name, tiers, sites] = crowns[district]
    // Keep a lane to walk around both the rooftop kit and each landmark.
    function clear(dx, dz, width, depth, height) {
      return !boxes.some(
        (b) =>
          b.max.y > h &&
          b.min.y < h + height &&
          b.min.x < x + dx + width / 2 + 0.72 &&
          b.max.x > x + dx - width / 2 - 0.72 &&
          b.min.z < z + dz + depth / 2 + 0.72 &&
          b.max.z > z + dz - depth / 2 - 0.72,
      )
    }
    if (sites.some(([a, b]) => a === x && b === z)) {
      // Copper Run follows the middle of the port roofs.
      const offset =
        district === 2 && x === 135
          ? [-5, 0]
          : [
              [0, 0],
              [0, -2],
              [0, 2],
              [-2, 0],
              [2, 0],
              [-2, -2],
              [-2, 2],
              [2, -2],
              [2, 2],
            ].find(([dx, dz]) => clear(dx, dz, tiers[0][0], tiers[0][1], 26))
      if (!offset) continue
      const [dx, dz] = offset
      ;(modules[name] ??= []).push({ x: x + dx, y: h, z: z + dz, rotation: 0 })
      let y = h
      for (const [width, depth, height] of tiers) {
        solid(x + dx, y, z + dz, width, height, depth)
        y += height
      }
      block.peak = y
      continue
    }
    // Setbacks create crossable roofs of different widths. Leave the
    // launch corridors, garden paths, crane district and skywalks clear.
    if (district < 5 || district === 8 || seed % 3 === 0 || Math.abs(z) === 225) continue
    if (district === 5 && (h >= 150 || z === -315 || x === -15 || x === 15)) continue
    if (district === 6 && (Math.abs(z) < 46 || x === 285)) continue
    if (district === 7 && (h < 24 || z === 345 || z === 315)) continue
    const width = district === 5 ? 11 : 8
    const depth = block.variant ? 8 : 11
    const height = district === 5 ? 12 + 4 * (seed % 4) : district === 6 ? 7 : 5
    const dx = (seed % 2 ? 1 : -1) * (district === 5 ? 1.5 : 2.8)
    if (!clear(dx, 0, width, depth, height)) continue
    const add = (w, d, h, y) => {
      solid(x + dx, y, z, w, h, d)
      additions.push({ ...block, x: x + dx, h, w, d, y })
      block.peak = y + h
    }
    add(width, depth, height, h)
    if (district === 5 && block.variant) add(6, 5, 7, h + height)
  }
  return { modules, additions }
}

// Trim is shallow enough for continuous wall runs. Two instanced batches
// combine all the district metalwork, cornices and lights.
const trim = [
  [0x48516a, 0xc37748, 0xffbc73],
  [0xffefd5, 0x238eac, 0xffca4e],
  [0x316074, 0xcc5f34, 0x75f7ff],
  [0x402842, 0xd69543, 0xffe083],
  [0x233643, 0xc94528, 0xff9644],
  [0x224365, 0x5c87a4, 0x6bedff],
  [0xf3dfb7, 0x268a72, 0x91ffae],
  [0xffd5b3, 0xf45087, 0x65fff5],
  [0x452f36, 0xb74625, 0xffaa35],
]
export function structuralDetails(scene, buildings) {
  const steel = [],
    lights = []
  const matrix = new T.Matrix4()
  for (const { x, z, w, d, h, y = 0, district, variant } of buildings) {
    const [base, accent, light] = trim[district]
    const strip = (c, a, b, u, v, l, r) => (c === light ? lights : steel).push([c, a, b, u, v, l, r])
    const lip = (color, down, height, extra = 0.12) =>
      strip(color, x, y + h - down, z, w + extra * 2, height, d + extra * 2)
    const piers = (color, width, start, end, inset = 0) => {
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const bx = x + i * (w / 2 + 0.1 - width / 2),
            bz = z + j * (d / 2 + 0.1 - width / 2)
          if (!inset) strip(color, bx, y + (start + end) / 2, bz, width, end - start, width)
          else {
            strip(color, bx - i * inset, y + (start + end) / 2, bz, width, end - start, width)
            strip(color, bx, y + (start + end) / 2, bz - j * inset, width, end - start, width)
          }
        }
    }
    switch (district) {
      case 0:
        if (w > 12 && h > 24 && x !== 15) {
          lip(accent, 0.69, 0.22)
          piers(base, 0.52, 0, h - 0.65)
        }
        break
      case 1:
        lip(base, 0.7, 0.5, 0.16)
        lip(accent, 1.17, 0.32)
        lip(light, 1.46, 0.085)
        piers(base, 0.85, 0, h - 0.8)
        break
      case 2:
        lip(accent, 0.67, 0.53)
        piers(base, 0.57, 0, h - 0.6)
        piers(accent, 0.19, 0, h - 0.64, 1.2)
        break
      case 3:
        lip(accent, 0.64, 0.28)
        lip(light, 1.12, 0.1)
        piers(base, 0.85, 0, h - 0.6)
        piers(accent, 0.34, 0, h - 0.85, 1.2)
        piers(light, 0.105, h * 0.4, h - 1.25, 1.67)
        break
      case 4:
        piers(accent, 0.37, 0, h - 0.65)
        lip(base, 0.77, 0.72, 0.18)
        lip(light, 1.17, 0.11)
        for (let j = 6; j < h - 3.9; j += 6) lip(base, j, 0.5, 0.17)
        break
      case 5:
        lip(base, 0.84, 0.89)
        lip(variant ? light : accent, 1.45, 0.15)
        if (!y && h > 35 && h < 125) {
          piers(base, 0.65, 0, h - 0.6)
          piers(light, 0.115, variant ? h * 0.45 : 5, h - 1.46, 0.8)
        }
        break
      case 6:
        lip(accent, 0.85, 0.5)
        lip(base, 1.36, 0.56)
        if (!y) {
          for (let j = 8; j < h - 3.9; j += variant ? 12 : 9) {
            lip(base, j, 0.46, 0.095)
            lip(accent, j + 0.4, 0.35)
          }
        }
        break
      case 7:
        lip(base, 0.7, 0.58)
        lip(accent, 1.25, 0.37)
        lip(light, 1.65, 0.17)
        if (h > 18) for (let j = 7; j < h - 3.9; j += 12) lip(variant ? base : accent, j, 0.35)
        break
      case 8:
        lip(accent, 0.65, 0.52)
        piers(base, 0.55, 0, h - 0.5)
        for (let j = 8; j < h - 3.9; j += 12) lip(base, j, 0.37)
        break
    }
  }
  const geometry = new T.BoxGeometry()
  for (const list of [steel, lights]) {
    const lit = list === lights
    const mesh = new T.InstancedMesh(
      geometry,
      lit ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial(),
      list.length,
    )
    const tint = new T.Color()
    list.forEach(([c, x, y, z, w, h, d], i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, tint.set(c).multiplyScalar(lit ? 1.45 : 1))
    })
    mesh.receiveShadow = !lit
    mesh.name = lit ? 'District edge lights' : 'District cornices'
    scene.add(mesh)
  }
}
