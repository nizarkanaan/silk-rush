import {
  BufferGeometry,
  Color,
  ConeGeometry,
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
  if (!['orb', 'peacock', 'tarantula'].includes(id)) return geometry
  // Tint the pale tufts framing the eyes, leaving the eight lenses alone.
  if (part.name === 'Mantle') {
    const { color, position } = geometry.attributes
    const fluff = new Color({ orb: 0xffedce, peacock: 0xff6826, tarantula: 0xe99d54 }[id])
    for (let i = 0; i < color.count; i++) {
      if (position.getY(i) < -0.04 && color.getX(i) > 0.35 && color.getZ(i) > 0.45)
        color.setXYZ(i, fluff.r, fluff.g, fluff.b)
    }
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
  }
  if (id === 'tarantula' && /^(Hip|Knee|Ankle)_/.test(part.name)) return velvet(part, geometry)
  return geometry
}

export function speciesBadge(id) {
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
