import {
  BufferGeometry,
  Color,
  ConeGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Details live in Blender joint space. Merge each part once so the same
// animated rig, silk outlet, draw count and ghost work for every species.
const up = new Vector3(0, 1, 0)
const sides = [-1, 1]

function pigment(shape, swatch) {
  const { position } = shape.attributes
  const color = new Color()
  const shades = []
  for (let i = 0; i < position.count; i++) {
    const hex = swatch(Math.abs(position.getX(i)), position.getY(i), position.getZ(i))
    color.setHex(hex).toArray(shades, 3 * i)
  }
  shape.deleteAttribute('uv')
  shape.setAttribute('color', new Float32BufferAttribute(shades, 3))
  return shape
}

// Spherical caps give the raised spots smooth boundaries even at close range.
function spot(x, z, radius, swatch) {
  const direction = new Vector3(x, Math.sqrt(1 - x * x - z * z), z)
  const cap = new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, radius)
  return pigment(cap, (_, y) => swatch(Math.acos(y)))
    .scale(1.012, 1.012, 1.012)
    .applyQuaternion(new Quaternion().setFromUnitVectors(up, direction))
}

function orbShield() {
  const shell = pigment(new SphereGeometry(1, 44, 28), (x, y) => {
    if (y < 0.06) return 0x211934
    if (y < 0.19) return 0xff3155
    if (y < 0.29) return 0x211934
    return 0xfff5cf
  })
  const plates = [shell]
  const ink = () => 0x160f27
  for (const s of sides) {
    plates.push(
      spot(s * 0.47, -0.34, 0.176, ink),
      spot(s * 0.28, 0.41, 0.148, ink),
      spot(s * 0.77, 0.1, 0.106, ink),
    )
  }
  plates.push(spot(0, -0.71, 0.106, ink))
  const pieces = [mergeGeometries(plates).scale(0.334, 0.182, 0.273).translate(0, 0.084, 0.235)]
  for (const side of sides) {
    // The lateral pair extends furthest. Each spine emerges below the plate.
    for (const [x, z, dx, dz, width] of [
      [0.19, 0.09, 0.135, -0.13, 0.064],
      [0.27, 0.24, 0.227, 0.02, 0.081],
      [0.167, 0.395, 0.126, 0.15, 0.07],
    ]) {
      const axis = new Vector3(side * dx, 0.091, dz)
      const center = new Vector3(side * x, 0.097, z).addScaledVector(axis, 0.5)
      const spike = pigment(new ConeGeometry(width, axis.length(), 12, 5), (x, y) =>
        y < -0.043 ? 0x9e163d : y < 0.06 ? 0xff1536 : 0xff8f60,
      )
      spike.applyQuaternion(new Quaternion().setFromUnitVectors(up, axis.normalize()))
      pieces.push(spike.translate(...center.toArray()))
    }
  }
  return pieces
}

function peacockFan() {
  const fan = pigment(new SphereGeometry(1, 64, 36), (x, y, z) => {
    if (Math.abs(y) < 0.12) return 0xadffff
    if (Math.abs(y) < 0.31) return 0x142470
    if (Math.abs(y) < 0.46) return 0xff4930
    if (Math.abs(y) > 0.93) return 0x245bcf
    return 0x21f8ff
  })
  // Widen and scallop the edges like the flared flaps of a peacock jumper.
  const rim = fan.attributes.position
  for (let i = 0; i < rim.count; i++) {
    const x = rim.getX(i),
      z = rim.getZ(i)
    const edge = Math.max(0, 1 - Math.abs(rim.getY(i)) * 1.9)
    const wave = 0.043 * Math.cos(12 * Math.atan2(x, z)) * edge
    rim.setXYZ(i, x * (1 + 0.12 * edge + wave), rim.getY(i), z * (1 + wave))
  }
  fan.computeVertexNormals()
  const eyes = sides.map((s) =>
    spot(s * 0.46, 0, 0.383, (r) =>
      r < 0.096 ? 0x21f8ff : r < 0.214 ? 0x140e4a : r < 0.278 ? 0xffd362 : 0xff4930,
    ),
  )
  return mergeGeometries([fan, ...eyes])
    .scale(0.325, 0.212, 0.301)
    .rotateX(0.295)
    .translate(0, 0.087, 0.229)
}

// Paint curved ribbons directly onto a unit shell, then scale shell and
// decorations together. Longitude controls the ribbon's width and sweep.
function ribbon(hex, path, rows = 20) {
  const vertices = [],
    indices = [],
    shades = []
  const color = new Color(hex)
  const cols = 12
  for (let i = 0; i <= rows; i++) {
    const [latitude, width, turn] = path(i / rows)
    for (let j = 0; j <= cols; j++) {
      const a = turn + ((2 * j) / cols - 1) * width
      const k = vertices.length / 3
      vertices.push(Math.sin(a) * Math.cos(latitude), Math.cos(a) * Math.cos(latitude), Math.sin(latitude))
      color.toArray(shades, 3 * k)
      if (i < rows && j < cols) indices.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2)
    }
  }
  const band = new BufferGeometry().setIndex(indices)
  band.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  band.setAttribute('normal', new Float32BufferAttribute(vertices, 3))
  band.setAttribute('color', new Float32BufferAttribute(shades, 3))
  return band.scale(1.018, 1.018, 1.018)
}

function widow() {
  const shell = pigment(new SphereGeometry(1, 40, 28), (_, y) => (y > 0.35 ? 0x161225 : 0x0d0a17))
  const marks = [0, Math.PI].map((turn) =>
    ribbon(0xff1742, (t) => [(t - 0.5) * 1.42, 0.092 + Math.abs(t - 0.5) * 1.32, turn]),
  )
  return mergeGeometries([shell, ...marks])
    .scale(0.262, 0.248, 0.279)
    .rotateX(0.33)
    .translate(0, 0.065, 0.244)
}

function koi() {
  // Each stroke drifts around the back, like ink on ivory porcelain.
  const shell = pigment(new SphereGeometry(1, 40, 28), () => 0xfff4d9)
  const strokes = [
    ribbon(0xff5d34, (t) => [t * 1.36 - 1.21, 0.66 * Math.sin(Math.PI * t), 0.32 + 0.32 * Math.sin(t * 7)]),
    ribbon(0x1c1830, (t) => [t * 1.45 - 0.72, 0.44 * Math.sin(Math.PI * t), -0.86 - 0.38 * Math.sin(t * 6)]),
    ribbon(0xff5d34, (t) => [t * 1.12 - 0.03, 0.56 * Math.sin(Math.PI * t), 0.82 - 0.68 * t]),
    spot(-0.21, 0.76, 0.17, () => 0xff5d34),
    spot(0.87, -0.16, 0.25, () => 0x1c1830),
  ]
  return mergeGeometries([shell, ...strokes])
    .scale(0.252, 0.214, 0.294)
    .translate(0, 0.062, 0.23)
}

function solarCrown() {
  const shell = pigment(new SphereGeometry(1, 48, 28), (_, y) =>
    y < 0.17 ? 0x601344 : y < 0.25 ? 0xffdb6c : y < 0.72 ? 0xb32348 : 0x48123d,
  )
  const rays = []
  for (let i = -5; i <= 5; i++) {
    const length = i % 2 ? 0.57 : 0.85
    const spike = pigment(new ConeGeometry(0.27, length, 6, 5), (_, y) =>
      y < -0.11 ? 0xbc4c19 : y < 0.12 ? 0xffcc43 : 0xfff8b5,
    )
    rays.push(
      spike
        .translate(0, length / 2, 0)
        .rotateX(0.96)
        .translate(0, 0.44, 0.76)
        .rotateY(0.394 * i),
    )
  }
  const sun = spot(0, 0, 0.69, (r) =>
    r < 0.29 ? 0x751b37 : r < 0.41 ? 0xff9520 : r < 0.49 ? 0x741939 : 0xffdb6c,
  )
  const gem = pigment(new ConeGeometry(0.295, 0.19, 6, 3), (_, y) =>
    y < -0.04 ? 0x9d125c : y < 0.04 ? 0xfe3965 : 0xfffad6,
  ).translate(0, 1.059, 0)
  return mergeGeometries([shell, sun, gem, ...rays])
    .scale(0.27, 0.225, 0.268)
    .rotateX(0.38)
    .translate(0, 0.06, 0.228)
}

function neonCurrent(body) {
  const shell = pigment(new SphereGeometry(1, 40, 28), () => 0x1a1652)
  const bands = []
  for (let i = -2; i <= 2; i++) {
    bands.push(ribbon(0x5dffda, (t) => [0.45 * (i + 0.47 * t), 1.34 - 0.46 * Math.abs(2 * t - 1), 0], 4))
  }
  const plate = mergeGeometries([shell, ...bands])
    .scale(0.27, 0.224, 0.298)
    .rotateX(0.23)
    .translate(0, 0.06, 0.235)
  const shape = mergeGeometries([body, plate])
  // Only stream the five small bands. No material forks or additional
  // render passes, and wardrobe and gameplay each have their own clock.
  const color = shape.attributes.color.setUsage(DynamicDrawUsage)
  const size = bands[0].attributes.color.count
  const count = bands.length
  const offset = color.count - count * size
  let time = 0
  shape.userData.animateMarkings = (dt) => {
    time += dt
    for (let i = 0; i < count; i++) {
      const wave = 0.5 + 0.5 * Math.sin(time * 4.2 - i * 1.34)
      const start = offset + i * size
      for (let j = start; j < start + size; j++)
        color.setXYZ(j, 0.58 - 0.47 * wave, 0.04 + 1.45 * wave * wave, 1.45 - 0.62 * wave)
    }
    color.clearUpdateRanges()
    color.addUpdateRange(offset * 3, count * size * 3)
    color.needsUpdate = true
  }
  return shape
}

// Thicken each link perpendicular to its axis, leaving the IK endpoints
// unchanged. Sweep short copper bristles down the leg from its lit side.
function velvet(part, geometry) {
  const { position, normal, color } = geometry.attributes
  const points = position.clone()
  geometry.setAttribute('position', points)
  geometry.setAttribute('normal', normal.clone())
  const axis = part.children[0].position.clone().normalize()
  const foot = part.name.startsWith('Ankle')
  const p = new Vector3(),
    n = new Vector3(),
    tangent = new Vector3()
  const vertices = [],
    shades = [],
    indices = []
  const tint = new Color(),
    amber = new Color(0xff974b)
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i)
    n.fromBufferAttribute(normal, i)
    const radius = foot ? 0.35 : 0.56
    p.addScaledVector(tangent.copy(p).addScaledVector(axis, -p.dot(axis)), radius)
    points.setXYZ(i, p.x, p.y, p.z)
    if (foot || n.y < -0.42 || i % 3 === 0) continue
    tangent.crossVectors(axis, n).normalize().multiplyScalar(0.009)
    p.addScaledVector(n, -0.006)
    const start = vertices.length / 3
    for (const s of sides) p.clone().addScaledVector(tangent, s).toArray(vertices, vertices.length)
    p.addScaledVector(axis, 0.036)
      .addScaledVector(n, 0.018 + 0.002 * (i % 5))
      .toArray(vertices, vertices.length)
    tint.fromBufferAttribute(color, i)
    for (let j = 0; j < 3; j++) {
      if (j === 2) tint.lerp(amber, 0.16)
      tint.toArray(shades, shades.length)
    }
    indices.push(start, start + 1, start + 2)
  }
  geometry.computeVertexNormals()
  if (foot) return geometry
  const hair = new BufferGeometry().setIndex(indices)
  hair.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  hair.setAttribute('color', new Float32BufferAttribute(shades, 3))
  hair.computeVertexNormals()
  return mergeGeometries([geometry, hair])
}

export function speciesShape(id, part, geometry) {
  if (!['orb', 'peacock', 'tarantula', 'widow', 'regent', 'neon', 'koi'].includes(id)) return geometry
  // Tint the pale tufts framing the eyes, leaving the eight lenses alone.
  if (part.name === 'Mantle') {
    const { color, position } = geometry.attributes
    const fluff = new Color(
      {
        orb: 0xffedce,
        peacock: 0xff6826,
        tarantula: 0xe99d54,
        widow: 0xe12740,
        regent: 0xffe482,
        neon: 0x90fffb,
        koi: 0x201932,
      }[id],
    )
    for (let i = 0; i < color.count; i++) {
      if (position.getY(i) < -0.04 && color.getX(i) > 0.35 && color.getZ(i) > 0.45)
        color.setXYZ(i, fluff.r, fluff.g, fluff.b)
    }
  }
  // Break up the ivory limbs with ink cuffs at the ankles.
  if (id === 'koi' && part.name.startsWith('Ankle_')) {
    const { color } = geometry.attributes
    for (let i = 0; i < color.count; i++) color.setXYZ(i, 0.012, 0.009, 0.03)
  }
  if (part.name === 'Abdomen') {
    // Shape the abdomen under the plate, or broaden the tarantula's
    // cinnamon bands. Preserve the paired spinnerets at the rear.
    const { position, normal, color } = geometry.attributes
    const points = position.clone()
    geometry.setAttribute('position', points)
    geometry.setAttribute('normal', normal.clone())
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i),
        z = points.getZ(i)
      if (z > 0.41 && y < -0.018) continue
      if (id === 'tarantula') {
        points.setXYZ(i, x * 1.23, y * 1.13, z)
        if (color.getX(i) > 0.4 && z < 0.44) color.setXYZ(i, 0.39, 0.088, 0.034)
      } else points.setXYZ(i, x, y, z * 0.92)
    }
    geometry.computeVertexNormals()
    if (id === 'orb') return mergeGeometries([geometry, ...orbShield()])
    if (id === 'peacock') return mergeGeometries([geometry, peacockFan()])
    if (id === 'widow') return mergeGeometries([geometry, widow()])
    if (id === 'regent') return mergeGeometries([geometry, solarCrown()])
    if (id === 'koi') return mergeGeometries([geometry, koi()])
    if (id === 'neon') return neonCurrent(geometry)
  }
  if (id === 'tarantula' && /^(Hip|Knee|Ankle)_/.test(part.name)) return velvet(part, geometry)
  return geometry
}

export function speciesBadge(id) {
  if (id === 'widow')
    return `<ellipse cx="42" cy="44" rx="15" ry="17" fill="#161225" stroke-width="2"/>
    <path fill="#ff1742" d="M35 35H49L43 45L49 54H35L41 45Z"/>`
  if (id === 'regent')
    return `<path fill="#ffdb6c" d="M29 32L16 31L24 40L14 45L25 48L19 58L34 54L42 63L50 54L65 58L59 48L70 45L60 40L68 31L55 32Z"/>
    <circle cx="42" cy="42" r="15" fill="#601344"/><circle cx="42" cy="42" r="9" fill="#ff9520" stroke-width="3"/>
    <circle cx="42" cy="42" r="4" fill="#fe3965"/>`
  if (id === 'neon')
    return `<ellipse cx="42" cy="44" rx="15" ry="17" fill="#1a1652" stroke-width="2"/>
    <path d="M31 37Q42 33 52 37M31 52Q42 57 52 52" stroke="#bd62ff" stroke-width="4"/>
    <path d="M30 44Q42 48 54 44" stroke-width="4"/>`
  if (id === 'koi')
    return `<ellipse cx="42" cy="44" rx="14" ry="17" fill="#fff4d9" stroke-width="2"/>
    <path d="M37 34Q50 37 45 42T37 34M51 42Q57 50 46 55T51 42" fill="#ff5d34"/>
    <path d="M33 38Q30 51 41 48T33 38" fill="#1c1830" stroke="none"/>`
  if (id === 'orb')
    return `<path d="M30 36 19 26 21 39 12 42 24 47 21 58 34 52 Q42 59 50 52 L63 58 60 47 72 42 63 39 65 26 54 36Z" fill="#ff3155" stroke-width="2"/>
    <ellipse cx="42" cy="42" rx="19" ry="13" fill="#fff7ce" stroke="#211934" stroke-width="2"/>
    <path d="M33 39h.1M51 39h.1M37 47h.1M47 47h.1" stroke="#211934" stroke-width="5"/>`
  if (id === 'peacock')
    return `<ellipse cx="42" cy="43" rx="19" ry="17" fill="#21f8ff" stroke="#ff4930" stroke-width="3"/>
    <path d="M33 44h.1M51 44h.1" stroke="#ff4930" stroke-width="14"/>
    <path d="M33 44h.1M51 44h.1" stroke="#ffd362" stroke-width="10"/>
    <path d="M33 44h.1M51 44h.1" stroke="#142470" stroke-width="7"/>`
  if (id === 'tarantula')
    return `<ellipse cx="42" cy="44" rx="16" ry="17" fill="#392538" stroke-width="2"/>
    <path d="m28 44 14-8 14 8m-25 9 11-6 11 6" stroke="#ab542f" stroke-width="5"/>`
}
