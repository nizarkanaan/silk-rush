import * as T from 'three'

const ink = '#182037',
  ivory = '#ffedbe',
  gold = '#ffba4e',
  pearl = '#fff8db'
const crimson = '#cc3248',
  jade = '#01887f',
  violet = '#683c95',
  blue = '#136195'

// Painted kiosks, ordered west to east along each side of the pier.
const shops = [
  ['POPCORN', 'KETTLE • HOT & FRESH', crimson, 'pop', 'Butter', 'Caramel', 'Sea salt'],
  ['STARBURST', 'PRIZE GALLERY', violet, 'bear', 'Ring toss', 'Duck pond', 'Balloon pop'],
  ['SUNWHEEL', 'RIDE TICKETS', jade, 'ticket', 'Single', 'Double', 'Day pass'],
  ['SCOOPS', 'HAND CHURNED', blue, 'cone', 'Vanilla', 'Honeycomb', 'Mango'],
  ['GOLD RUSH', 'CARNIVAL GAMES', crimson, 'bear', 'Lucky dip', 'Hoop shot', 'Gold mine'],
  ['GELATO', 'SORBET & ICES', jade, 'cone', 'Lemon', 'Cherry', 'Pistachio'],
  ['PEREGRINE', 'COASTER • EXPRESS', crimson, 'ticket', 'Single', 'Front row', 'Day pass'],
  ['MOONSHOT', 'ARCADE & PRIZES', blue, 'bear', 'Pinball', 'Skee roll', 'Star chase'],
  ['SALT & POP', 'CANDY CORN', violet, 'pop', 'Kettle', 'Cinnamon', 'Toffee'],
  ['TICKETS', 'ALL RIDES', jade, 'ticket', 'Single', 'Family', 'Day pass'],
]

// One atlas for ten storefronts, a row of upper floor windows and the
// painted shutters. Work in centimetres. Leave a small gutter per tile.
function paint() {
  const sheet = document.createElement('canvas')
  sheet.width = 2048
  sheet.height = 1944
  const c = sheet.getContext('2d', { alpha: false })
  const tile = (i) => {
    c.setTransform(0.67, 0, 0, 0.67, (i % 3) * 682 + 6, Math.floor(i / 3) * 506 + 6)
  }
  function rect(fill, x, y, w, h, r = 0) {
    c.fillStyle = fill
    if (!r) return c.fillRect(x, y, w, h)
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function oval(fill, x, y, w, h = w) {
    c.fillStyle = fill
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  function shape(fill, ...xy) {
    c.beginPath()
    c.moveTo(xy[0], xy[1])
    for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
    c.fillStyle = fill
    c.fill()
  }
  function star(x, y, r, color = gold) {
    shape(
      color,
      x,
      y - r,
      x + r * 0.22,
      y - r * 0.24,
      x + r * 0.8,
      y,
      x + r * 0.22,
      y + r * 0.24,
      x,
      y + r,
      x - r * 0.22,
      y + r * 0.24,
      x - r * 0.8,
      y,
      x - r * 0.22,
      y - r * 0.24,
    )
  }
  function type(text, x, y, size, width, color = ivory, font = 'sans-serif', weight = 'bold') {
    c.font = weight + ' ' + size + 'px ' + font
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(text, x, y, width)
  }

  // Painted shop badges also appear on canvas signs and the prizes.
  function badge(kind, x, y, size, variant = 0) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    if (kind === 'ticket') {
      c.rotate(-0.36)
      rect(crimson, -77, -48, 154, 96, 7)
      rect(gold, -72, -43, 144, 86, 5)
      rect(crimson, -64, -36, 128, 72, 5)
      rect(ivory, -60, -32, 120, 64, 5)
      for (let i = -2; i <= 2; i++) rect(crimson, 28, i * 12 - 4, 3, 7)
      star(-13, 0, 28, crimson)
      for (const side of [-1, 1]) oval(ink, side * 77, 0, 12)
    } else if (kind === 'bear') {
      for (const side of [-1, 1]) {
        oval(gold, side * 42, -28, 22)
        oval(crimson, side * 42, -28, 13)
      }
      oval('#9e553b', 0, 6, 58, 49)
      oval([gold, '#d9ac91', '#ffbc7b'][variant % 3], 0, 1, 57, 49)
      oval(ivory, 0, 20, 30, 20)
      for (const side of [-1, 1]) {
        oval(ink, side * 24, -6, 6, 9)
        oval(pearl, side * 24 + 1, -9, 2)
        oval('#ff7458', side * 37, 12, 9, 5)
        shape(crimson, 0, 54, side * 33, 44, side * 32, 72)
      }
      oval(ink, 0, 11, 12, 7)
      oval('#9b1b48', 0, 56, 10)
    } else if (kind === 'cone') {
      shape('#e88232', -43, 2, 43, 2, 0, 80)
      shape(gold, -28, 6, 39, 6, 0, 80)
      for (let i = 0; i < 4; i++)
        shape('#bf6429', -32 + i * 7, 18 + i * 12, 29 - i * 7, 21 + i * 12, 25 - i * 7, 26 + i * 12)
      oval(['#ff6587', '#53938f', '#d68239', '#a361bd'][variant], 0, -18, 53, 41)
      for (let i = -2; i <= 2; i++) oval(['#ffa5b7', '#86e4cb', '#ffc166', '#d3a1e2'][variant], i * 20, 3, 15)
      oval(pearl, -7, -44, 34, 17)
      oval(crimson, -3, -65, 13)
      oval('#ffddbb', -7, -70, 4)
    } else {
      shape(ivory, -50, -19, 50, -19, 35, 66, -35, 66)
      for (let i = -2; i <= 2; i++)
        shape(crimson, i * 19 - 5, -19, i * 19 + 5, -19, i * 14 + 4, 66, i * 14 - 4, 66)
      for (let i = -2; i <= 2; i++) {
        oval(gold, i * 17, -31 + Math.abs(i) * 4, 23)
        oval(pearl, i * 17, -40 + Math.abs(i) * 4, 18)
      }
      rect('#ec7730', -55, -22, 110, 12, 4)
      oval(crimson, 0, 26, 32, 21)
      type('POP', 0, 29, 24, 53, ivory, 'serif')
    }
    c.restore()
  }

  shops.forEach(([name, caption, color, kind, ...list], index) => {
    tile(index)
    rect(color, -9, -9, 1018, 742)
    for (let i = 0; i < 25; i++) rect('#26133535', i * 40, 0, 4, 600)
    // Letterpress title with a stepped gilded border, drop shadow and bulbs.
    rect(ink, 18, 10, 964, 183, 48)
    rect(gold, 27, 19, 946, 165, 41)
    rect(color, 32, 24, 936, 155, 37)
    for (let i = 0; i < 24; i++) oval(pearl, 74 + i * 37, 47, 5)
    const lettering = kind === 'pop' || kind === 'cone' ? 'italic 900' : '900'
    const font = kind === 'ticket' || kind === 'cone' ? 'Georgia,serif' : '"Arial Black",sans-serif'
    type(name, 506, 122, 120, 646, ink, font, lettering)
    type(name, 500, 114, 120, 646, pearl, font, lettering)
    for (const x of [97, 903]) {
      oval(gold, x, 103, 57)
      oval(ink, x, 103, 51)
      badge(kind, x, 103, 0.58)
    }
    // Scalloped fabric and recessed counter with warm pools of light.
    rect(ink, 45, 209, 910, 246, 18)
    const light = c.createLinearGradient(0, 245, 0, 440)
    light.addColorStop(0, '#11162c')
    light.addColorStop(1, kind === 'bear' ? '#7e3970' : '#8e442b')
    rect(light, 61, 230, 878, 206)
    for (let i = 0; i < 20; i++) {
      const tint = i % 2 ? color : ivory
      oval(tint, 25 + i * 50, 233, 25, 19)
      rect(tint, i * 50, 210, 50, 25)
    }
    const menuX = index % 2 ? 101 : 673
    const display = index % 2 ? 610 : 390
    rect(gold, menuX - 5, 262, 236, 165, 5)
    rect(ink, menuX, 267, 226, 155, 4)
    type(
      kind === 'bear' ? 'PLAY TODAY' : kind === 'ticket' ? 'FARES' : 'MENU',
      menuX + 113,
      291,
      24,
      212,
      gold,
    )
    rect(gold, menuX + 13, 305, 200, 2)
    list.forEach((item, i) => {
      type(item, menuX + 93, 329 + i * 33, 24, 150, pearl, 'Georgia,serif', 'italic bold')
      type([1, 2, 5][i] + ' ★', menuX + 193, 329 + i * 33, 18, 46, gold)
    })
    if (kind === 'bear') {
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 6; i++) badge('bear', display + i * 84 - 210, 299 + j * 90, 0.58, i + j)
        rect(gold, display - 252, 340 + j * 90, 504, 7)
      }
    } else if (kind === 'ticket') {
      for (const s of [-1, 1]) {
        const x = display + s * 124
        rect(blue, x - 111, 254, 222, 177, 12)
        shape('#99e8f459', x - 110, 391, x - 4, 254, x + 40, 254, x - 96, 431, x - 110, 431)
        rect(ink, x - 45, 390, 90, 46, 24)
        rect(gold, x - 65, 272, 130, 45, 5)
        type('0' + (s === 1 ? 2 : 1), x, 297, 33, 119, ink, 'Georgia,serif')
        star(x, 352, 21)
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const x = display + i * 117 - 177
        rect(gold, x - 2, 242, 4, 39)
        shape(color, x - 13, 267, x + 13, 267, x + 33, 286, x - 33, 286)
        oval(pearl, x, 286, 21, 5)
        badge(kind, x, 362, 0.83, i)
      }
    }
    for (let i = 0; i < 2; i++) {
      const x = 101 + 798 * i
      for (let j = -1; j <= 1; j++) star(x + j * 37, 516, j === 0 ? 27 : 12)
    }
    rect(ink, 200, 472, 600, 87, 42)
    rect(gold, 208, 480, 584, 71, 35)
    type(caption, 500, 520, 49, 530, ink, 'Georgia,serif', 'italic bold')
    rect(ivory, 0, 571, 1000, 5)
  })
  tile(10)
  rect(ink, -9, -9, 1018, 742)
  // Arched clerestory and star glass above the taller booths.
  for (let i = 0; i < 5; i++) {
    const x = 100 + i * 200
    rect(gold, x - 79, 20, 158, 296, 79)
    rect(blue, x - 71, 28, 142, 296, 71)
    rect(ink, x - 69, 95, 138, 214)
    for (let j = -1; j <= 1; j++) {
      rect((i + j) % 3 === 0 ? '#ffae5f' : '#305175', x + j * 44 - 19, 103, 38, 147)
      rect(ink, x - 72, 191, 144, 6)
    }
    star(x, 63, 30, pearl)
  }
  rect(ink, 0, 255, 1000, 55)
  for (let i = 0; i < 27; i++) oval(pearl, 32 + i * 36, 279, 7)
  tile(11)
  rect(ink, -9, -9, 1018, 742)
  rect(gold, 22, 22, 956, 556, 64)
  rect(crimson, 33, 33, 934, 534, 54)
  for (let i = 0; i < 20; i++) {
    const p = (i * Math.PI) / 10
    shape(
      '#ffffff19',
      500,
      300,
      500 + 457 * Math.cos(p),
      300 + 259 * Math.sin(p),
      500 + 457 * Math.cos(p + 0.15),
      300 + 259 * Math.sin(p + 0.15),
    )
  }
  oval(ink, 500, 300, 342, 242)
  type('CARNIVAL', 500, 278, 119, 612, ivory, 'Georgia,serif')
  type('P I E R', 500, 396, 114, 427, gold)
  star(500, 144, 53)
  for (const s of [-1, 1]) star(500 + s * 394, 300, 57, pearl)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function midway(scene) {
  const parts = [],
    bulbs = []
  const positions = [],
    uvs = []
  const cube = new T.BoxGeometry()
  shops.forEach((shop, index) => {
    const color = shop[2],
      x = 133 + (index % 5) * 15
    const tall = index >= 5,
      z = tall ? 391 : 372,
      h = tall ? 9 : 6,
      f = tall ? -1 : 1
    function block(tint, u, y, v, w, b, d, lit = false) {
      const matrix = new T.Matrix4().makeScale(w, b, d).setPosition(x + u * f, y, z + v * f)
      ;(lit ? bulbs : parts).push([matrix, tint])
    }
    function sign(tile, u, y, v, w, b, turn = 0, ht = 600) {
      const U = (tile % 3) * 682 + 6,
        V = Math.floor(tile / 3) * 506 + 6
      for (const [a, j] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [1, 1],
        [0, 1],
        [0, 0],
      ]) {
        const dx = (a - 0.5) * w
        positions.push(
          x + f * (u + dx * Math.cos(turn)),
          y + b * (j - 0.5),
          z + f * (v - dx * Math.sin(turn)),
        )
        uvs.push((U + a * 670) / 2048, 1 - (V + (1 - j) * ht * 0.67) / 1944)
      }
    }
    // Flush painted faces with separate extruded fascia, posts and sill.
    block(color, 0, h / 2, 0, 9.94, h, 5.91)
    sign(index, 0, 3, 2.97, 9.92, 6)
    if (tall) sign(10, 0, 7.5, 2.97, 9.92, 3, 0, 300)
    block(ink, 0, 0.11, 0, 10, 0.22, 6)
    block(ink, 0, 3.98, 2.97, 9.96, 0.115, 0.32)
    block(ivory, 0, 3.973, 3.13, 9.94, 0.072, 0.05, true)
    block(gold, 0, 1.521, 2.94, 9.04, 0.135, 0.39)
    block(ink, 0, 1.39, 2.97, 9.04, 0.15, 0.145)
    for (const s of [-1, 1]) {
      block(ink, s * 4.67, 2.71, 2.975, 0.29, 2.35, 0.14)
      block(gold, s * 4.67, 2.71, 3.041, 0.13, 2.34, 0.07)
      block(ink, s * 4.89, h * 0.5, 0, 0.22, h, 5.98)
      block(gold, s * 4.97, h * 0.5, 0, 0.11, h, 5.82)
      block(color, s * 5, h * 0.5, 0, 0.09, h, 5.56)
      // Backlit pavilion poster on one end and a painted shop advert on the other.
      const poster = (s === 1) === (index % 2 === 0)
      sign(poster ? 11 : index, s * 5.053, 3.05, 0, 4.92, 3, (s * Math.PI) / 2)
      if (tall) sign(10, s * 5.053, 7.18, 0, 5.14, 2.42, (s * Math.PI) / 2, 300)
      for (const level of [1.43, 4.67]) block(ink, s * 5.04, level, 0, 0.08, 0.14, 5.16)
      for (let i = -2; i <= 2; i++) block(ink, s * 5.04, 0.66, i * 1.04, 0.04, 0.72, 0.035)
      for (const t of [-1, 1]) block(ivory, s * 5.04, h * 0.52, t * 2.65, 0.06, h * 0.85, 0.049, true)
    }
    // Service entrance facing the sea. This face is visible on approach.
    sign(index % 2 ? 11 : index, 2.04, 3.2, -2.98, 5.01, 3, Math.PI)
    if (tall) sign(10, 0, 7.5, -2.98, 9.66, 3, Math.PI, 300)
    block(ink, -2.3, 1.95, -2.97, 2.94, 3.9, 0.15)
    for (const s of [-1, 1]) {
      block(color, -2.3 + s * 0.7, 1.85, -3.034, 1.33, 3.63, 0.05)
      block(ink, -2.3 + s * 0.7, 2.53, -3.063, 1.02, 1.59, 0.025)
      block(gold, -2.3 + s * 0.16, 1.39, -3.107, 0.08, 0.54, 0.11)
    }
    block(ink, 0, h - 0.103, 0, 10, 0.193, 6.09)
    block(gold, 0, h - 0.21, 0, 10.04, 0.067, 6.08, true)
    // Striped canvas roofs stay flat for the parkour line.
    for (let i = 0; i < 14; i++)
      block(i % 2 ? color : ivory, (i - 6.5) * 0.69, h - 0.007, 0, 0.69, 0.05, 5.72)
  })
  function batch(rows, mat) {
    const mesh = new T.InstancedMesh(cube, mat, rows.length)
    const tint = new T.Color()
    rows.forEach(([m, color], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, tint.set(color))
    })
    mesh.name = 'Midway carpentry'
    mesh.castShadow = mesh.receiveShadow = !mat.isMeshBasicMaterial
    scene.add(mesh)
  }
  batch(parts, new T.MeshLambertMaterial())
  batch(bulbs, new T.MeshBasicMaterial())
  const art = new T.BufferGeometry()
  art.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  art.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  const signs = new T.Mesh(art, new T.MeshBasicMaterial({ map: paint() }))
  signs.name = 'Midway showcards'
  scene.add(signs)
}

// Two entrance panels, readable from the street and the water.
export function marquees(scene) {
  for (const [x, name, line, accent] of [
    [80, 'SUNWHEEL', 'O B S E R V A T I O N   W H E E L', jade],
    [-105, 'PEREGRINE', 'C O A S T E R    E X P R E S S', crimson],
  ]) {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 224
    const c = canvas.getContext('2d')
    c.fillStyle = ink
    c.fillRect(0, 0, 1024, 224)
    c.fillStyle = accent
    for (let i = 0; i < 32; i++) {
      c.beginPath()
      c.moveTo(512, 225)
      c.lineTo(62 * i - 474, 0)
      c.lineTo(62 * i - 442, 0)
      c.fill()
    }
    c.fillStyle = ink
    c.beginPath()
    c.ellipse(512, 113, 445, 109, 0, 0, 2 * Math.PI)
    c.fill()
    c.textAlign = 'center'
    c.font = x > 0 ? 'bold 119px Georgia,serif' : 'italic 900 119px "Arial Black",sans-serif'
    c.fillStyle = accent
    c.fillText(name, 516, 136, 734)
    c.fillStyle = pearl
    c.fillText(name, 512, 130, 734)
    c.font = 'bold 28px sans-serif'
    c.fillStyle = gold
    c.fillText(line, 512, 179, 575)
    for (const cx of [72, 952]) {
      c.save()
      c.translate(cx, 112)
      for (let i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6)
        c.beginPath()
        c.moveTo(-7, 24)
        c.lineTo(0, i % 3 ? 43 : 60)
        c.lineTo(7, 24)
        c.fill()
      }
      c.beginPath()
      c.arc(0, 0, 18, 0, Math.PI * 2)
      c.fill()
      c.restore()
    }
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const sign = new T.Mesh(new T.PlaneGeometry(13.8, 3), new T.MeshBasicMaterial({ map }))
    sign.position.set(x, 7.75, 363.808)
    const opposite = sign.clone()
    opposite.rotation.y = Math.PI
    opposite.position.z = 362.192
    scene.add(sign, opposite)
  }
}
