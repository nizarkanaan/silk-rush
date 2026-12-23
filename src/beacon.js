import { MeshBasicMaterial, PlaneGeometry } from 'three'

const summit = { x: -105, h: 142, z: -165 }

export function beaconHeight(x, z) {
  if (z !== summit.z) return
  if (x === -75) return 108
  if (x === summit.x) return summit.h
}

// The low eastern pair is visible on approach. The taller pair frames the finish.
function lanterns(block) {
  for (const [offset, scale] of [
    [-7.5, 1],
    [8, 0.6],
  ]) {
    const x = summit.x + offset
    for (const s of [-1, 1]) {
      let y = summit.h
      for (const [span, height, finish] of [
        [3.6, 1.5, 'dark'],
        [2.8, 2, 'stone'],
        [2.1, 3.5, 'pink'],
        [1.4, 1, 'gold'],
        [0.5, 4, 'white'],
      ]) {
        block(x, y, summit.z + s * 7.5, span * scale, height * scale, span * scale, finish)
        y += height * scale
      }
    }
  }
}

export function beaconRoof(x, h, z, solid, place) {
  if (x === summit.x) lanterns(solid)
  else place('Access', x - 7.5, h, z - 7.5)
}

// Batch the inlays with the city walls. No projecting trim in the climbing lanes.
export function beaconTrim({ draw, beam, dark, stone, gold }) {
  const pink = new MeshBasicMaterial({ color: 0xff408d })
  const white = new MeshBasicMaterial({ color: 0xffedd9 })
  pink.color.multiplyScalar(1.6)
  white.color.multiplyScalar(1.75)
  const materials = { dark, stone, gold, pink, white }
  lanterns((x, y, z, w, height, d, finish) => {
    beam(materials[finish], x, y + height / 2, z, w, height, d)
    if (finish !== 'pink') return
    const post = w * 0.16 + 0.03
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        beam(dark, x + s * w * 0.42, y + height / 2, z + t * d * 0.42, post, height, post)
      }
      beam(gold, x, y + height * (0.5 + 0.47 * s), z, w + 0.06, height * 0.06, d + 0.06)
    }
  })
  const { x, h, z } = summit
  for (let side = 0; side < 4; side++) {
    function strip(material, u, down, w, height, angle = 0) {
      const face = new PlaneGeometry(w, height)
      face.rotateZ(angle).translate(u, h - down, material === dark ? 10.018 : 10.04)
      draw(face.rotateY((side * Math.PI) / 2).translate(x, 0, z), material)
    }
    strip(dark, 0, 6.25, 10, 11.5)
    strip(gold, 0, 1.2, 9.5, 0.15)
    strip(gold, 0, 11.45, 9.5, 0.15)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const offset = s * (9.25 - i * 1.42)
        const length = 91 - i * 18
        strip(dark, offset, 0.5 + length / 2, 1.15, length)
        strip(i === 1 ? pink : gold, offset, 0.5 + length / 2, 0.27, length)
        strip(i === 0 ? white : pink, s * 2, 4 + i * 2.45, 4.85, 0.45, -s * 0.58)
      }
    }
  }
}
