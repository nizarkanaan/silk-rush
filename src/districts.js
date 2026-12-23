import * as T from 'three'

// Copper Quay. The cranes, spreaders and containers share the Blender kit's
// bottom-center origins. The suspended boxes are landings over open water.
export function quayLayout({ solid, building, land, harbor }) {
  function module(name, x, y, z) {
    ;(harbor[name] ??= []).push({ x, y, z, rotation: 0 })
  }
  let color = 0
  function stack(x, z, count, y = 0) {
    for (let i = 0; i < count; i++) {
      module(['CargoTeal', 'CargoGold', 'CargoRed'][color++ % 3], x, y + 4 * i, z)
    }
    solid(x, y, z, 10, 4 * count, 4)
  }
  land(150, 0, 60, 180, true)
  for (const z of [-52, 0, 52]) {
    land(193, z, 26, 16, true)
    stack(188, z - 4, 1)
    stack(200, z + 4, 2)
  }
  for (const side of [-1, 1]) {
    const z = 28 * side,
      x = 167
    module('QuayCrane', x, 0, z)
    solid(x, 0, z, 6, 24, 6)
    solid(x, 24, z, 9, 5, 8)
    solid(x + 7.5, 29, z, 35, 3, 6)
    for (const sign of [-1, 1]) solid(x, 32, z + sign * 2.55, 1.8, 8, 0.9)
    solid(x, 40, z, 2, 1, 6)
    solid(x + 18, 16, z, 10, 1, 4)
    stack(x + 18, z, 1, 12)
    building(135, side * 75, 20, 20, 14, 2)
    building(135, side * 45, 20, 20, 18, 4)
    building(135, side * 15, 20, 20, 10, 0)
    for (const [i, h] of [1, 2, 3, 4, 3, 2, 1].entries()) stack(152, side * (8 + i * 12), h)
    for (const [i, h] of [2, 1, 3, 2, 1].entries()) stack(169, side * [10, 42, 50, 68, 76][i], h)
  }
}

// Lantern Park follows six terraces, each higher than the previous one.
// A clear east-west route passes through the center of the arches.
const roofs = [8, 10, 12, 14, 16, 18].map((y, i) => ({ x: -75 + i * 30, y }))
export function parkLayout({ solid, building, place }) {
  for (const { x, y } of roofs) {
    building(x, 165, 22, 22, y, 4)
    for (const side of [-1, 1]) {
      solid(x + 5, y, 165 + side * 4, 0.7, 6, 0.7)
      solid(x - 5, y, 165 + side * 7, 0.68, 3.1, 0.68)
      solid(x - 5, y + 3.1, 165 + side * 7, 4.5, 2.7, 4.2)
      place('Laurel', x + 8, y, 165 + side * 8)
    }
    solid(x + 5, y + 6, 165, 1.8, 0.7, 11)
  }
}

export function parkScene(scene) {
  const wooden = [],
    blossoms = [],
    lights = []
  for (const { x, y } of roofs) {
    wooden.push([0x395269, x, y + 0.018, 165, 21.7, 0.036, 21.7], [0xb96546, x, y + 0.042, 165, 22, 0.014, 5])
    for (let i = -10; i <= 10; i++) wooden.push([0x884459, x + i, y + 0.05, 165, 0.035, 0.005, 5])
    if (x < 75)
      for (let i = 0; i < 3; i++)
        lights.push([0xffcd65, x + 8.6 + i * 0.55, y + 0.055, 165, 0.16, 0.008, 3.7 - i * 0.8])
    for (const side of [-1, 1]) {
      const z = 165 + side * 7
      wooden.push(
        [0x70354c, x + 5, y + 3, 165 + 4 * side, 0.7, 6, 0.7],
        [0x6c4148, x - 5, y + 1.7, z, 0.68, 3.4, 0.68],
      )
      lights.push([0xffc677, x, y + 0.07, 165 + side * 2.46, 22, 0.02, 0.08])
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4
        blossoms.push([
          i % 2 ? 0xee7491 : 0xffb18a,
          x - 5 + 1.36 * Math.cos(a),
          y + 4 + (1.2 * i) / 7,
          z + 1.14 * Math.sin(a),
          1.52,
          1.15,
          1.45,
        ])
      }
    }
    wooden.push([0x343053, x + 5, y + 6.34, 165, 1.8, 0.7, 11])
    lights.push([0xffac58, x + 5, y + 6.1, 165, 1.84, 0.12, 11])
    for (let i = -3; i <= 3; i++) {
      const drop = 1.18 - 0.08 * i * i
      wooden.push([0x4b2836, x + 5, y + 6 - drop / 2, 165 + i, 0.045, drop, 0.045])
      lights.push([i % 2 ? 0xff7045 : 0xffdb6b, x + 5, y + 6 - drop, 165 + i, 0.5, 0.61, 0.49])
    }
  }
  function batch(parts, geo, material) {
    const mesh = new T.InstancedMesh(geo, material, parts.length)
    if (parts === blossoms) mesh.name = 'Blossoms'
    const m = new T.Matrix4(),
      color = new T.Color()
    parts.forEach(([tint, x, y, z, w, h, d], i) => {
      mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, color.setHex(tint))
    })
    mesh.castShadow = mesh.receiveShadow = !material.isMeshBasicMaterial
    scene.add(mesh)
  }
  batch(wooden, new T.BoxGeometry(), new T.MeshLambertMaterial())
  batch(blossoms, new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ flatShading: true }))
  batch(lights, new T.BoxGeometry(), new T.MeshBasicMaterial())
}
