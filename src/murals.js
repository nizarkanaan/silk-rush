import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { nightMix } from './night.js'

// Painted neon emblems. One atlas and one draw for the entire island.
const signs = [
  ['LUNA', '#ff5a95', '#ffe5a2'],
  ['ZENITH', '#45deff', '#fff1a4'],
  ['BLOOM', '#21f5be', '#ff86ce'],
  ['SOL', '#ff7264', '#ffd23c'],
  ['EMBER', '#ff8827', '#fff0a2'],
  ['TIDAL', '#58dcff', '#afa4ff'],
]

function atlas() {
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 1024
  const g = c.getContext('2d')
  signs.forEach(([name, a, b], i) => {
    g.save()
    g.translate((i % 3) * 512, Math.floor(i / 3) * 512)
    g.beginPath()
    g.rect(0, 0, 512, 512)
    g.clip()
    g.fillStyle = '#100f28'
    g.fillRect(0, 0, 512, 512)
    const wash = g.createRadialGradient(256, 180, 0, 256, 190, 290)
    wash.addColorStop(0, a + '74')
    wash.addColorStop(1, a + '0c')
    g.fillStyle = wash
    g.fillRect(0, 0, 512, 512)
    g.lineJoin = g.lineCap = 'round'
    function line(d, tint = a, w = 9) {
      g.strokeStyle = g.shadowColor = tint
      g.shadowBlur = w * 1.6
      g.lineWidth = w
      g.stroke(new Path2D(d))
    }
    line('M36 175V36H194 M318 36H476V175 M36 316V476H194 M318 476H476V316', a, 4)
    line('M64 123V64H123 M389 448H448V389', b, 4)
    g.translate(256, 200)
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      if (i === 0) {
        line('M0 38Q8 -26 128 -77 Q138 3 65 16 Q100 52 62 96 L0 45', a, 13)
        line('M6 36L88 -41 M18 30L56 27 M20 47L52 72 M0 24Q4 -22 25 -47', b, 6)
      }
      if (i === 1) {
        line('M4 -106L127 91H47L0 14', a, 13)
        line('M0 -22L42 49 M0 47V84', b, 7)
      }
      if (i === 2) {
        for (let j = 0; j < 3; j++) {
          g.rotate(Math.PI / 3)
          line('M0 -47 Q-63 -127 0 -127 Q63 -127 0 -47Z', j === 1 ? a : b, 8)
        }
        line('M-20 0 A20 20 0 1 1 20 0', b, 10)
      }
      if (i === 3) {
        line('M0 -98 A110 110 0 0 1 110 12H0 M0 40H111 M0 68H90 M0 96H53', b, 14)
        line('M0 -148V-132 M95 -112L81 -95 M147 -46L129 -40', a, 9)
      }
      if (i === 4) {
        line('M0 -120L65 -16 L93 -48 Q158 70 0 117', a, 13)
        line('M0 -18 Q89 70 0 81', b, 11)
      }
      if (i === 5) {
        line('M0 -84Q71 -84 99 2L0 2 M0 20Q8 51 0 96 M46 22Q26 72 58 106 M87 25 Q75 52 114 81', a, 11)
        line('M14 -62Q58 -49 59 -28 M0 -112V-96 M114 -92L94 -71', b, 7)
      }
      g.restore()
    }
    g.font = '900 70px sans-serif'
    g.textAlign = 'center'
    g.letterSpacing = '9px'
    g.fillStyle = g.shadowColor = b
    g.shadowBlur = 18
    g.fillText(name, 4, 221, 350)
    g.shadowBlur = 0
    g.fillStyle = '#100d2840'
    for (let y = -200; y < 312; y += 6) g.fillRect(-256, y, 512, 2)
    g.restore()
  })
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function murals(scene, buildings) {
  const faces = []
  for (const { x, z, w, d, h, district } of buildings) {
    if (w < 17 || d < 17 || h < 20) continue
    const first = x === -15 && z === -15
    const hash = Math.abs(x * 47 + z * 13 + Math.round(h) * 17)
    if (!first && (hash % 5 || district === 6)) continue
    const index = [0, 3, 5, 1, 2, 1, 2, 3, 4][district]
    const size = first ? 8.4 : Math.min(13, h * 0.38)
    const y = first ? 16.4 : h * (0.5 + 0.24 * ((hash % 7) / 6))
    const face = new T.PlaneGeometry(size, size)
    const uv = face.attributes.uv
    for (let i = 0; i < 4; i++)
      uv.setXY(
        i,
        ((index % 3) + 0.01 + uv.getX(i) * 0.98) / 3,
        (1 - Math.floor(index / 3) + 0.01 + uv.getY(i) * 0.98) / 2,
      )
    const sign = hash % 3 ? 1 : -1
    if (first || hash % 2) {
      const s = first ? 1 : sign
      face.rotateY((s * Math.PI) / 2).translate(x + s * (w / 2 + 0.032), y, first ? -18 : z)
    } else {
      if (sign < 0) face.rotateY(Math.PI)
      face.translate(x, y, z + sign * (d / 2 + 0.032))
    }
    faces.push(face)
  }
  const mat = new T.MeshBasicMaterial({ map: atlas() })
  const mesh = new T.Mesh(mergeGeometries(faces), mat)
  mesh.name = 'District signs'
  mesh.onBeforeRender = () => mat.color.setScalar(1.17 + nightMix.value * 0.84)
  scene.add(mesh)
}
