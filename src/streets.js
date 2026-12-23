import { CanvasTexture, MeshLambertMaterial, SRGBColorSpace } from 'three'
import { nightMix } from './night.js'

// One painted atlas per district. Row zero starts at the bottom in UV space.
// The names, interiors and light spilling onto the pavement share a palette.
const districts = [
  null,
  [arcade, ['SOL D’OR', 'CASA LUNA', 'CITRON', 'FIG & OLIVE'], ['#ffcd74', '#ffa46f', '#ffe7a0', '#ffc276']],
  [
    docks,
    ['SALT & SAIL', 'QUAY SUPPLY', 'BAY CARGO', 'TIDE MARKET'],
    ['#62ecdc', '#ffb561', '#95f7ff', '#ffe7a5'],
  ],
  [deco, ['THE GILT', 'PARAGON', 'REGALIA', 'ROYALE'], ['#ffcd77', '#ffac92', '#ffd898', '#fff0b8']],
  [
    teaHouse,
    ['MAPLE INN', 'RED KOI', 'PAPER MOON', 'PLUM TEA'],
    ['#ffce82', '#ff9964', '#ffe6b4', '#ffa080'],
  ],
  [skyline, ['NORTH ARC', 'AEROLUX', 'NOVA LAB', 'LUMEN'], ['#76f3ff', '#bd96ff', '#8bbfff', '#f697ff']],
  [
    botanical,
    ['DEW DROP', 'FERN & FINCH', 'THE ORCHID', 'IVY HOUSE'],
    ['#7fffb8', '#aff9d5', '#ffafa8', '#f8efac'],
  ],
  [pier, ['SUGAR WAVE', 'SUNDAZE', 'FLIPPER’S', 'STAR RIDE'], ['#ff98c4', '#ffd979', '#84fffa', '#ffada7']],
  [
    foundry,
    ['RIVET CO.', 'IRON YARD', 'CAST HOUSE', 'FORGE 08'],
    ['#ff974e', '#ffda63', '#ffab6d', '#ffcf85'],
  ],
]

export const districtShopLight = (district, row) => districts[district][2][row % 4]
const ink = '#17182e'
const brass = '#c0804b'
const cream = '#ffe6b7'
const serif = 'Georgia, serif'
function rect(c, color, ...bounds) {
  c.fillStyle = color
  c.fillRect(...bounds)
}
function fade(c, y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
function oval(c, color, x, y, rx, ry = rx, a = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
}
function line(c, color, w, ...points) {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
function label(c, text, color, x, y, width, size = 19, font = 'sans-serif') {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold ' + size + 'px ' + font
  c.fillStyle = color
  c.fillText(text, x, y + 1, width)
}
function windowLight(c, x, y, w, h, light) {
  rect(c, fade(c, y, h, ink, light, '#735056'), x, y, w, h)
  // Glancing light on the pane and a recessed shadow under the lintel.
  line(c, '#ffffff35', w * 0.12, x + w * 0.56, y, x + w * 0.16, y + h)
  line(c, '#ffffff22', w * 0.04, x + w * 0.68, y, x + w * 0.28, y + h)
  rect(c, '#19142f66', x, y, w, 6)
}
function doors(c, x, y, w, light) {
  rect(c, ink, x - w / 2, y, w, 130 - y)
  for (const s of [-1, 1]) {
    const a = x + s * w * 0.25
    windowLight(c, a - w * 0.25 + 3, y + 4, w * 0.5 - 6, 117 - y, light)
    rect(c, ink, x + 7 * s - 2, 85, 4, 18)
    rect(c, cream, x + 7 * s - 1, 85, 2, 14)
  }
}
function spokes(c, x, y, r, n, color) {
  for (let i = 1; i < n; i++) {
    const a = (i * Math.PI) / n
    line(c, color, 1.5, x, y, x + r * Math.cos(a), y - r * Math.sin(a))
  }
}
function plant(c, x, y, h, color) {
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.49
    oval(
      c,
      i % 2 ? color : '#286060',
      x + Math.sin(a) * h * 0.44,
      y - Math.cos(a) * h * 0.44,
      h * 0.13,
      h * 0.54,
      a,
    )
  }
}
function arch(c, x, y, r) {
  c.beginPath()
  c.arc(x, y, r, Math.PI, 2 * Math.PI)
  c.lineTo(x + r, 130)
  c.lineTo(x - r, 130)
  c.closePath()
}

function arcade(c, i, name, light) {
  const paint = ['#944739', '#884552', '#236265', '#7d3939'][i]
  rect(c, fade(c, 0, 140, '#985241', '#eda564', '#bd7958'), 0, 0, 640, 140)
  const count = i % 2 ? 7 : 5,
    step = 620 / count,
    r = step * 0.37
  for (let j = 0; j < count; j++) {
    const x = 10 + (j + 0.5) * step
    arch(c, x, 79, r + 6)
    c.fillStyle = cream
    c.fill()
    c.save()
    arch(c, x, 79, r)
    c.clip()
    windowLight(c, x - r, 79 - r, r * 2, r + 45, light)
    spokes(c, x, 79, r, 8, paint)
    rect(c, paint, x - r, 77, r * 2, 4)
    if (j === (count - 1) / 2) {
      doors(c, x, 46, r * 2 + 3, light)
      rect(c, paint, x - r, 102, r * 2, 25)
      rect(c, ink, x - 2, 102, 4, 25)
      spokes(c, x, 67, 20, 8, paint)
      rect(c, paint, x - r, 66, r * 2, 3)
    } else {
      for (let k = -2; k < 3; k++) {
        const a = x + k * r * 0.37
        const h = 7 + (((j + 2) * (k + 4) * 17) % 14)
        rect(c, paint, a - 4, 109 - h, 8, h)
        rect(c, paint, a - 2, 104 - h, 4, 6)
      }
      rect(c, '#3e2430', x - 2, 78, 4, 35)
      rect(c, paint, x - r, 109, r * 2, 16)
    }
    c.restore()
    rect(c, cream, x - r - 10, 76, 14, 6)
    rect(c, cream, x + r - 4, 76, 14, 6)
  }
  rect(c, paint, 0, 2, 640, 12)
  for (let x = 8; x < 640; x += 16) oval(c, i % 2 ? brass : cream, x, 14, 6, 4)
  rect(c, cream, 212, 2, 216, 32)
  rect(c, paint, 215, 5, 210, 26)
  label(c, name, cream, 320, 18, 190, 21, serif)
}

function docks(c, i, name, light) {
  const paint = ['#26636a', '#155064', '#335375', '#22796e'][i]
  rect(c, paint, 0, 0, 640, 140)
  for (let x = 0; x < 640; x += 10) {
    rect(c, '#101d335e', x, 0, 4, 130)
    rect(c, '#79cac666', x + 4, 0, 1, 130)
  }
  const x = i % 2 ? 350 : 24
  rect(c, ink, x, 18, 265, 112)
  rect(c, '#3c6670', x + 6, 33, 253, 90)
  for (let y = 34; y < 124; y += 8) rect(c, '#192c47', x + 6, y, 253, 2)
  for (let k = 0; k < 5; k++) {
    const a = x + 14 + k * 49
    rect(c, ink, a, 50, 42, 23)
    windowLight(c, a + 3, 53, 36, 17, light)
  }
  rect(c, light, x + 5, 21, 255, 5)
  label(c, 'BERTH   0' + (i + 1), cream, x + 133, 97, 196, 24)
  const a = i % 2 ? 25 : 323
  rect(c, ink, a, 8, 290, 33)
  label(c, name, light, a + 145, 24, 250, 23)
  doors(c, a + 145, 48, 100, light)
  for (const b of [a + 44, a + 246]) {
    oval(c, ink, b, 78, 31)
    oval(c, '#7bc8ca', b, 78, 26)
    oval(c, fade(c, 56, 44, ink, light), b, 78, 22)
    rect(c, ink, b - 23, 76, 46, 4)
    for (let k = -1; k <= 1; k++) rect(c, cream, b + k * 19 - 6, 110, 11, 4)
  }
}

function deco(c, i, name, light) {
  const panel = ['#531833', '#351c39', '#641d35', '#342035'][i]
  rect(c, panel, 0, 0, 640, 140)
  for (const s of [-1, 1]) {
    const n = i % 2 ? 3 : 2,
      w = 233 / n
    for (let j = 0; j < n; j++) {
      const x = 320 + s * (70 + w * (j + 0.5))
      rect(c, brass, x - w / 2, 16, w, 106)
      rect(c, ink, x - w / 2 + 2, 18, w - 4, 102)
      windowLight(c, x - w / 2 + 7, 24, w - 14, 88, light)
      rect(c, '#3216378c', x - w / 2 + 7, 24, w - 14, 88)
      spokes(c, x, 108, w * 0.42, 10, light)
      oval(c, brass, x, 108, 9)
      for (const sign of [-1, 1]) line(c, brass, 2, x, 92, x + sign * w * 0.32, 54, x, 26)
    }
    for (let j = 0; j < 3; j++) {
      rect(c, light, 320 + s * 185 - 128, 4 + j * 4, 256, 1.5)
      rect(c, j === 1 ? brass : light, 320 + s * (48 + j * 7), 29 - j * 4, 3, 98)
    }
  }
  doors(c, 320, 37, 86, light)
  for (const [w, h] of [
    [220, 24],
    [192, 32],
    [164, 40],
  ]) {
    rect(c, brass, 320 - w / 2, 0, w, h)
    rect(c, ink, 322 - w / 2, 1, w - 4, h - 3)
  }
  label(c, name.split('').join(' '), light, 320, 18, 174, 21, serif)
}

function teaHouse(c, i, name, light) {
  const timber = '#622a34',
    red = '#b13929'
  rect(c, timber, 0, 0, 640, 140)
  for (const x of [12, 381]) {
    rect(c, fade(c, 27, 90, '#994b42', light, '#cd805d'), x, 27, 247, 90)
    for (let j = 0; j < 5; j++) plant(c, x + 21 + j * 50, 117, 23 + (((i + j) * 13) % 29), '#804344')
    for (let j = 0; j < 16; j++) rect(c, timber, x + j * 15.5, 26, j % 4 ? 2 : 5, 91)
    for (let y = 33; y < 117; y += 16) rect(c, timber, x, y, 247, 2)
  }
  doors(c, 320, 28, 108, light)
  for (let x = 273; x < 374; x += 9) rect(c, timber, x, 54, 2, 71)
  for (let k = -2; k <= 2; k++) {
    rect(c, i % 2 ? '#23475e' : red, 308 + k * 25, 29, 23, 36)
    oval(c, cream, 320 + k * 25, 47, 5)
  }
  rect(c, red, 0, 3, 640, 22)
  for (let x = 4; x < 640; x += 18) rect(c, timber, x, 6, 10, 9)
  for (const x of [33, 237, 403, 607]) {
    rect(c, timber, x - 7, 19, 14, 46)
    oval(c, fade(c, 25, 35, red, light, red), x, 43, 13, 18)
    for (let y = 32; y < 60; y += 6) rect(c, '#6d1e3555', x - 11, y, 22, 1)
    rect(c, light, x - 1, 64, 2, 8)
  }
  rect(c, ink, 241, 2, 158, 26)
  label(c, name, cream, 320, 15, 141, 18, serif)
}

function skyline(c, i, name, light) {
  rect(c, ink, 0, 0, 640, 140)
  for (let j = 0; j < 10; j++) {
    const x = j * 62 + 10
    windowLight(c, x + 2, 20, 58, 95, light)
    rect(c, '#14225887', x + 2, 20, 58, 95)
    for (let k = 0; k < 5; k++) {
      const h = 10 + (((k + 17 * j) * 31) % 36)
      rect(c, '#11183ebd', x + 3 + k * 11, 115 - h, 10, h)
    }
    line(c, light, 2, x + 5, 28, x + 57, 28)
    line(c, light, 1, x + 4, 117, x + 58, 117)
  }
  for (const s of [-1, 1]) {
    const x = 320 + s * 181
    for (let j = -1; j < 2; j++) line(c, light, 4, x + j * 17, 44, x + j * 17 + s * 22, 65, x + j * 17, 86)
    for (let j = 0; j < 2; j++) {
      const a = 320 + s * (69 + 210 * j)
      line(c, ink, 15, a + s * 24, 10, a - s * 12, 124)
      line(c, light, 3, a + s * 24, 10, a - s * 12, 124)
    }
    rect(c, light, 320 + s * 213 - 105, 5, 210, 4)
  }
  doors(c, 320, 33, 94, light)
  for (const x of [274, 363]) rect(c, light, x, 36, 3, 85)
  rect(c, ink, 216, 0, 208, 36)
  line(c, light, 3, 214, 7, 238, 36, 402, 36, 426, 7)
  label(c, name, light, 320, 17, 171, 23)
}

function botanical(c, i, name, light) {
  const jade = ['#115d57', '#216962', '#234b55', '#38565b'][i]
  rect(c, jade, 0, 0, 640, 140)
  for (const x of [35, 117, 199, 441, 523, 605]) {
    c.save()
    arch(c, x, 61, 34)
    c.strokeStyle = cream
    c.lineWidth = 8
    c.stroke()
    c.clip()
    windowLight(c, x - 34, 27, 68, 85, light)
    rect(c, jade, x - 1, 27, 2, 90)
    rect(c, jade, x - 34, 61, 68, 2)
    for (let k = -2; k <= 2; k++) {
      const a = x + k * 15
      const h = 21 + (((x + k + 3 * i) * 13) % 30)
      plant(c, a, 110, h, '#459b62')
      oval(c, i % 2 ? light : '#ffb9a8', a, 110 - h, 3)
    }
    c.restore()
    rect(c, cream, x - 37, 106, 74, 6)
  }
  doors(c, 320, 39, 96, light)
  for (const x of [295, 343]) rect(c, jade, x, 41, 2, 83)
  for (const y of [59, 79, 103]) rect(c, jade, 272, y, 96, 2)
  rect(c, cream, 0, 4, 640, 14)
  rect(c, cream, 213, 1, 214, 35)
  label(c, name, jade, 320, 17, 193, 21, serif)
  for (const x of [24, 143, 188, 452, 497, 616]) {
    for (let j = 0; j < 4; j++) {
      oval(c, j % 2 ? jade : '#53956a', x + (j % 2 ? 5 : -5), 6 + j * 6, 9, 4, j % 2 ? -0.8 : 0.8)
    }
  }
}

function pier(c, i, name, light) {
  const pink = ['#b54978', '#db625d', '#508395', '#b65564'][i]
  const mint = '#8ff8f2'
  rect(c, pink, 0, 0, 640, 140)
  for (const x of [12, 381]) {
    rect(c, mint, x, 25, 247, 90)
    windowLight(c, x + 4, 30, 239, 81, light)
    rect(c, '#60245d64', x + 4, 30, 239, 81)
    oval(c, cream, x + 125, 79, 26)
    for (let j = 0; j < 4; j++) {
      rect(c, pink, x + 4, 77 + j * 8, 239, 3 + j)
      rect(c, mint, x + 4, 92 + j * 5, 239, 1)
    }
    for (let k = 1; k < 4; k++) rect(c, ink, x + 62 * k, 30, 4, 81)
    for (let j = 0; j < 11; j++) {
      const a = x + 11 + j * 22.5
      const paint = j % 2 ? cream : pink
      rect(c, paint, a - 11.25, 20, 22.5, 17)
      oval(c, paint, a, 37, 11.25, 7)
    }
  }
  doors(c, 320, 34, 106, light)
  for (let j = 0; j < 3; j++) rect(c, mint, 0, 3 + j * 6, 640, 3)
  oval(c, light, 320, 21, 127, 22)
  oval(c, '#4b285b', 320, 21, 122, 19)
  label(c, name, light, 320, 21, 188, 26, serif)
  for (const x of [215, 425]) {
    oval(c, cream, x, 21, 3, 11)
    oval(c, cream, x, 21, 8, 2)
  }
}

function foundry(c, i, name, light) {
  rect(c, '#632e39', 0, 0, 640, 140)
  for (let y = 0; y < 130; y += 10) {
    for (let x = y % 20 ? -12 : 0; x < 640; x += 24) rect(c, (x + y) % 3 ? '#a44836' : '#934035', x, y, 22, 8)
  }
  const steel = '#232a39',
    yellow = '#ffb635'
  for (const x of [28, 398]) {
    rect(c, steel, x, 26, 214, 88)
    for (let j = 0; j < 7; j++) {
      const a = x + 3 + j * 30
      windowLight(c, a, 30, 27, 80, (j + i) % 4 ? light : '#968579')
      for (let y = 45; y < 110; y += 18) rect(c, steel, a, y, 27, 3)
    }
    for (const a of [x - 18, x + 219]) {
      rect(c, steel, a, 0, 13, 130)
      for (let y = 6; y < 130; y += 20) oval(c, '#93858a', a + 6, y, 2)
    }
    rect(c, steel, x, 6, 214, 14)
    for (let j = 0; j < 13; j++) line(c, yellow, 7, x + 6 + 16 * j, 18, x + 15 + 16 * j, 9)
  }
  rect(c, steel, 271, 34, 98, 96)
  for (const x of [275, 322]) {
    rect(c, '#824135', x, 38, 43, 86)
    windowLight(c, x + 4, 45, 35, 25, light)
    line(c, steel, 4, x, 78, x + 43, 119)
    line(c, steel, 4, x + 43, 78, x, 119)
    rect(c, steel, x, 74, 43, 4)
  }
  rect(c, steel, 215, 1, 210, 31)
  label(c, name, light, 320, 17, 192, 23, 'monospace')
}

export function districtShops() {
  return districts.map((district, id) => {
    if (!district) return null
    const [draw, names, lights] = district
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 640
    const c = canvas.getContext('2d')
    names.forEach((name, row) => {
      c.save()
      c.translate(0, (3 - row) * 160)
      c.scale(1, 160 / 140)
      c.beginPath()
      c.rect(0, 0, 640, 140)
      c.clip()
      draw(c, row, name, lights[row])
      rect(c, fade(c, 100, 40, '#15152a00', '#15152acf'), 0, 100, 640, 40)
      rect(c, ink, 0, 0, 640, 2)
      c.restore()
    })
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    const shop = new MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff })
    shop.name = 'District shops ' + id
    shop.onBeforeRender = () => {
      shop.emissiveIntensity = 0.26 + 0.68 * nightMix.value
    }
    return shop
  })
}
