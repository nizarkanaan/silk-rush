import * as T from 'three'

// Architectural relief occupies the same shallow shell as the cornices.
// Wall coordinates are metres along the face, height and outward depth.
// Leave climbing lanes, shop windows and the six mural designs intact.
const iron = 0x273044,
  bronze = 0xb67547,
  brass = 0xfac573,
  stone = 0xefe3cd
const sides = [-1, 1]
const greens = [0x1b7056, 0x5e9d44, 0x8ab847, 0x33836d]
const petals = [0xff8c81, 0xffcd51, 0xf54e73, 0xfdeadd]
const cells = 90

function fireEscape(part, u, step, base, levels, trim) {
  for (let i = 0; i <= levels; i++) {
    const y = base + i * step
    part(iron, u, y, 4.8, 0.15, 0.19)
    part(trim, u, y + 0.1, 4.78, 0.055, 0.2)
    part(iron, u, y + 0.93, 4.8, 0.084, 0.21)
    for (const s of sides) {
      part(iron, u + s * 2.1, y + 0.47, 0.08, 0.94, 0.21)
      part(iron, u + s * 1.85, y - 0.32, 0.95, 0.09, 0.11, s * 0.65)
      for (let j = 0; j < 3; j++) part(trim, u + s * (1.4 + j * 0.38), y + 0.5, 0.046, 0.82, 0.17)
    }
    if (i === levels) break
    // Alternating steel stair flights, with a handrail above every tread.
    const span = 3.55,
      dir = i % 2 ? -1 : 1
    for (const offset of [0, 0.88])
      part(
        iron,
        u,
        y + step / 2 + offset,
        Math.hypot(span, step),
        offset ? 0.08 : 0.16,
        0.13,
        dir * Math.atan2(step, span),
      )
    for (let j = 1; j < 10; j++) {
      const dx = dir * (j / 10 - 0.5) * span
      part(trim, u + dx, y + (j * step) / 10, 0.4, 0.065, 0.165)
    }
  }
}

function louvre(part, u, y, width) {
  part(iron, u, y, width, 1.22, 0.127)
  for (let j = 0; j < 6; j++)
    part(j === 5 ? 0xc4c6b9 : 0x728193, u, y + j * 0.18 - 0.41, width - 0.25, 0.08, 0.175)
}

function balcony(part, u, y, width, trim, rail) {
  part(iron, u, y - 0.075, width, 0.16, 0.164)
  part(trim, u, y, width, 0.094, 0.205)
  part(rail, u, y + 0.77, width, 0.08, 0.205)
  part(rail, u, y + 0.59, width, 0.04, 0.173)
  for (let j = -3; j <= 3; j++) part(rail, u + (j * (width - 0.1)) / 6, y + 0.39, 0.064, 0.76, 0.164)
}

function flowers(foliage, u, y, depth, length, seed, roof) {
  const count = Math.floor(length / 0.31)
  for (let i = 0; i < count; i++) {
    const k = seed + i * 17
    const dx = u + length * ((i + 0.5) / count - 0.5)
    foliage(
      greens[k % 4],
      dx,
      y,
      0.68,
      (roof ? 0.19 : 0.26) + 0.045 * (k % 3),
      roof ? 0.46 : 0.15,
      Math.sin(k) * 0.39,
      depth,
    )
    if (k % 3)
      foliage(
        petals[(k >>> 2) % 4],
        dx + 0.085,
        y + (roof ? 0.089 : 0.132),
        0.172,
        0.154,
        0.1,
        k % 7,
        depth + 0.051,
      )
  }
}

// The same rounded floor count and six-bay spacing used by the wall UVs
// keep ornament directly beneath its glass, even on nonstandard heights.
function decorate(building, part, foliage, side, seed) {
  const { x, z, w, d, h, style, district, variant } = building
  const width = side % 2 ? d : w
  const floors = Math.max(1, Math.round(h / 3))
  const step = h / floors
  const home = x === 15 && z === 15
  const hotel = x === -15 && z === -15
  const chime = x === 15 && z === -15
  const block = seed + side * 7
  if (width < 16 || floors < 4) return
  const edge = width / 2
  const garden = district === 6 || district === 4 || district === 1
  const rooftop =
    (home && side === 2) || (hotel && side === 0) || (!home && !chime && block % (garden ? 4 : 10) === 0)
  if (rooftop) {
    // Low sedum trays sit flush with the roof edge. The blooms and trailing
    // leaves are ankle high so a running spider can step over them.
    const u = home ? 7.85 : (seed % 2 ? 1 : -1) * 4
    const length = home ? 2.6 : 4.8
    part(iron, u, h + 0.054, length, 0.102, 0.71, 0, -0.77)
    for (const offset of [-1.09, -0.45]) part(bronze, u, h + 0.086, length, 0.105, 0.067, 0, offset)
    flowers(foliage, u, h + 0.108, -0.78, length, block, true)
    if (garden || home) flowers(foliage, u, h + 0.108, -0.52, length * 0.89, block + 3, true)
  }
  if (home) return
  // Keep the beacon arrows and skypark sunbursts legible.
  if (district === 3 && ((x === -105 && z === -165) || (side === 0 && Math.abs(x) < 60))) return
  if (chime && side === 0) {
    for (const s of sides) {
      const a = s * 8.04
      part(iron, a, h / 2, 0.61, h - 0.94, 0.126)
      part(bronze, a, h / 2, 0.37, h - 0.94, 0.164)
      part(brass, a, h / 2, 0.13, h - 0.94, 0.19)
      for (let i = 2; i < floors - 1; i += 2) {
        const y = step * i
        part(brass, a, y, 0.55, 0.55, 0.21, Math.PI / 4)
        part(iron, a, y, 0.32, 0.32, 0.221, Math.PI / 4)
        part(stone, s * 8.65, y + 0.21, 1.83, 0.132, 0.169)
      }
    }
    return
  }
  const sign = Math.abs(x * 47 + z * 13 + Math.round(h) * 17)
  if (!hotel && h >= 20 && sign % 5 === 0 && side === (sign % 2 ? 1 : 0) + (sign % 3 ? 0 : 2)) return
  if (hotel && side === 0) {
    fireEscape(part, 0.15, step, 3 * step, 5, bronze)
    return
  }
  if (hotel && side === 1) {
    // Eastern mural is off centre, leaving two bays for planted balconies.
    for (let i = 0; i < 3; i++) {
      const y = (5.14 + i) * step
      balcony(part, -4.85, y, 3.14, bronze, iron)
      flowers(foliage, -4.85, y + 0.81, 0.132, 2.95, block + i, false)
    }
    return
  }
  if (chime && side === 3) {
    // Fluted pilasters and stepped capital on Chime Tower's sunrise face.
    for (let j = 1; j < 6; j++) {
      const u = width * (j / 6 - 0.5) - 0.13
      part(iron, u, h / 2, 0.56, h - 0.7, 0.126)
      part(bronze, u, h / 2, 0.32, h - 0.85, 0.158)
      for (const s of sides) part(brass, u + s * 0.156, h / 2, 0.044, h - 0.9, 0.197)
      for (const y of [step * 4, step * 8, step * 12]) {
        part(brass, u, y, 0.67, 0.67, 0.21, Math.PI / 4)
        part(iron, u, y, 0.36, 0.36, 0.22, Math.PI / 4)
      }
    }
    for (const i of [3, 5, 7, 9, 11])
      for (let j = 0; j < 6; j++)
        part(stone, ((j - 2.5) * width) / 6 + 0.26, i * step + 0.26, 2.08, 0.14, 0.178)
    return
  }
  const chosen = seed % 4
  const primary = side === chosen
  if (!primary && (district >= 5 || side !== (chosen + 1) % 4)) return
  const bay = width / 6
  const mirror = seed % 2 ? 1 : -1
  const u = mirror * bay * 1.5
  const first = 2 + ((seed >>> 4) % Math.max(1, floors - 5))
  const rows = Math.min(floors - 1 - first, 3)
  if (rows < 1) return
  switch (district) {
    case 0:
      if (primary && floors >= 6) {
        fireEscape(part, u, step, 2.24 * step, Math.min(floors - 4, 5), style === 1 ? 0x93a4ab : bronze)
      } else {
        const vertical = style === 0 || style === 4
        const offset = vertical ? 0.26 : 0
        const glass = ([71, 74, 118, 91, 79, 87][style] * bay) / 128
        for (let i = 0; i < rows; i++)
          for (let j = 1; j < 5; j++) {
            const a = (j - 2.5) * bay + offset,
              y = step * (first + i + (vertical ? 0.1 : 0.174))
            part(0x20263e, a, y - 0.103, glass + 0.37, 0.12, 0.11)
            part(0xaebccc, a, y, glass + 0.28, 0.138, 0.188)
            for (const s of sides)
              part(iron, a + s * (glass / 2 + 0.057), y + step * 0.35, 0.096, step * 0.7, 0.122)
          }
      }
      break
    case 1:
    case 7: {
      const pitch = width / (district === 7 || variant ? 4 : 6)
      const center = mirror * 1.5 * pitch + (district === 7 ? 0.62 : 0)
      const trim = district === 7 ? 0xde5f74 : 0x248991
      for (let i = 0; i < rows; i++) {
        const y = (first + i + 0.175) * step
        balcony(part, center, y, pitch * 0.76, stone, trim)
        if (i % 2 === 0) {
          for (let j = -3; j < 4; j++)
            part(j % 2 ? stone : trim, center + j * pitch * 0.102, y + 2.15, pitch * 0.103, 0.22, 0.21)
        }
      }
      break
    }
    case 2:
    case 8:
      if (primary && district === 8 && floors > 7) {
        fireEscape(part, u, step, (Math.min(first, floors - 6) + 0.17) * step, 4, 0xce6433)
      } else {
        const a = edge - 2.14
        for (let j = 0; j < 2; j++) part(j ? bronze : iron, a + j * 0.26, h / 2, 0.18, h - 0.2, 0.17)
        for (let i = 0; i < rows; i++) {
          const y = (first + i + 0.5) * step
          louvre(part, u, y, 2.42)
          part(brass, a + 0.125, y, 0.58, 0.12, 0.204)
        }
      }
      break
    case 3: {
      const span = width / (variant ? 4 : 6)
      for (let j = -1; j <= 1; j++) {
        const a = j * span
        const cap = h - 1.3 - Math.abs(j) * step
        for (let k = -1; k <= 1; k++) {
          const y = cap - 0.56 * Math.abs(k)
          part(0x52263a, a + k * 0.24, (y + 4) / 2, 0.24, y - 4, 0.162)
          part(0xfdb450, a + k * 0.24, (y + 4) / 2, 0.105, y - 4, 0.201)
        }
        part(brass, a, cap, 0.67, 0.67, 0.19, Math.PI / 4)
      }
      break
    }
    case 4:
    case 6: {
      const beam = district === 4 ? 0x9e321c : 0x187053
      const a = variant || district === 4 ? u : (mirror * width) / 8
      for (let i = 0; i < rows; i++) {
        const y = (first + i + 0.12) * step
        part(iron, a, y - 0.067, bay + 0.47, 0.23, 0.136)
        part(beam, a, y, bay + 0.4, 0.12, 0.178)
        if (district === 6) flowers(foliage, a, y + 0.064, 0.133, bay + 0.33, block + i, false)
        else
          for (const s of sides) {
            part(0xda7030, a + s * 1.18, y + 0.42, 0.09, 0.84, 0.17)
            part(0xc6441d, a + s * 1.18, y + 0.59, 0.34, 0.43, 0.186)
            part(0xffcf70, a + s * 1.18, y + 0.59, 0.22, 0.36, 0.2)
          }
      }
      break
    }
    case 5:
      for (let j = 0; j < 3; j++) {
        const a = ((j - 1) * width) / 4
        const start = Math.max(4, h * 0.16 + step * 2 * Math.abs(j - 1))
        part(0x193656, a, (h + start) / 2, 0.68, h - start, 0.14)
        part(0x7cb9d5, a, (h + start) / 2, 0.39, h - start, 0.18)
        for (let i = 0; i < 3; i++)
          part(variant ? 0xecafff : 0x79fefb, a, start + 1 + i * 0.71, 0.6, 0.39, 0.206, 0.26 * mirror)
      }
      break
  }
}

export function architectureArt(scene, { buildings }) {
  const groups = new Map()
  const local = new T.Object3D(),
    transform = new T.Matrix4()
  const material = new T.MeshLambertMaterial()
  // Taper fine details below pixel size before retiring a whole block. Only
  // the shader changes with eye distance, instance matrices remain static.
  const range = { value: new T.Vector2() }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.detailRange = range
    shader.vertexShader =
      'uniform vec2 detailRange;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 toEye = cameraPosition - instanceMatrix[3].xyz;
      transformed *= 1.-smoothstep(detailRange.x,detailRange.y,dot(toEye,toEye));`,
      )
  }
  const cuboid = new T.BoxGeometry()
  const leaf = new T.OctahedronGeometry(0.5)
  for (const block of buildings) {
    const { x, z, w, d, h } = block
    const seed = Math.imul(Math.round(x * 113 + z * 61 + h * 37), 2246822519) >>> 0
    const ix = Math.floor(x / cells),
      iz = Math.floor(z / cells)
    const id = ix * 100 + iz
    if (!groups.has(id)) groups.set(id, { beams: [], flowers: [] })
    const group = groups.get(id)
    function batch(kind) {
      return (color, u, y, width, height, depth, turn = 0, out = depth / 2) => {
        local.position.set(u, y, out)
        local.rotation.z = turn
        local.scale.set(width, height, depth)
        local.updateMatrix()
        kind.push([color, local.matrix.clone().premultiply(transform)])
      }
    }
    const part = batch(group.beams),
      foliage = batch(group.flowers)
    for (let side = 0; side < 4; side++) {
      const angle = (side * Math.PI) / 2
      transform
        .makeRotationY(angle)
        .setPosition(x + (Math.sin(angle) * w) / 2, 0, z + (Math.cos(angle) * d) / 2)
      decorate(block, part, foliage, side, seed)
    }
  }
  const clusters = []
  const tint = new T.Color()
  for (const group of groups.values()) {
    for (const [geo, parts] of [
      [cuboid, group.beams],
      [leaf, group.flowers],
    ]) {
      if (!parts.length) continue
      const batch = new T.InstancedMesh(geo, material, parts.length)
      parts.forEach(([color, matrix], i) => {
        batch.setMatrixAt(i, matrix)
        batch.setColorAt(i, tint.set(color))
      })
      batch.name = geo === leaf ? 'Flower beds' : 'District metalwork'
      batch.receiveShadow = true
      batch.computeBoundingBox()
      batch.boundingSphere = batch.boundingBox.getBoundingSphere(new T.Sphere())
      clusters.push(batch)
      scene.add(batch)
    }
  }
  function update(position, effects = true) {
    const far = effects ? 82 : 39
    range.value.set((far * 0.69) ** 2, far * far)
    for (const batch of clusters)
      batch.visible = !position || batch.boundingBox.distanceToPoint(position) < far + 5
  }
  update()
  return update
}
