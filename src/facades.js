import * as T from 'three'
import { nightMix } from './night.js'

// One 20 × 36 m tile, aligned to the same twelve storeys as the downtown kit.
// Draw windows into a second, half-resolution lamp map through the same mask.
function surface(scale) {
  const canvas = document.createElement('canvas')
  canvas.width = 384 * scale
  canvas.height = 768 * scale
  const ctx = canvas.getContext('2d', { alpha: scale < 1 })
  ctx.scale(scale, scale)
  return ctx
}

function tile(ctx) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

const gold = ['#ffd991', '#ffae55', '#ffce8a', '#ffead0']
const lagoon = ['#86f3e6', '#ffeead', '#96dbff', '#ffd37e']

// Paint rooms underneath the mullions. Repeat the same drawing in the lamp
// map so shelving and curtains stay readable when the windows light up.
export function paintRoom(c, glow, x, y, w, h, seed) {
  if (h < w * 0.32) return
  const n = Math.imul(seed + 1, 2654435761) >>> 0
  const style = (n >>> 9) % 5
  for (const ctx of [c, glow]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w / 100, h / 100)
    if (n & 32) {
      ctx.translate(100, 0)
      ctx.scale(-1, 1)
    }
    function shape(color, ...points) {
      ctx.beginPath()
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
      ctx.fillStyle = color
      ctx.fill()
    }
    function block(color, ...p) {
      ctx.fillStyle = color
      ctx.fillRect(...p)
    }
    const dark = '#301931b0',
      soft = '#40183373',
      cream = '#fff4c2a8'
    // Ceiling, two side walls, and the floor beyond the window sill.
    shape('#51253e3b', 0, 0, 100, 0, 75, 17, 19, 17)
    shape('#481b3a42', 0, 0, 19, 17, 19, 85, 0, 100)
    shape('#481b3a22', 100, 0, 75, 17, 75, 85, 100, 100)
    shape('#481b3a52', 0, 100, 19, 85, 75, 85, 100, 100)
    if (style === 0) {
      // Record shelves and a low turntable.
      block(soft, 17, 31, 33, 54)
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 6; j++) {
          const size = 6 + ((i * 3 + j * 5) % 9)
          block(j % 2 ? cream : dark, 19 + j * 5, 48 + i * 17 - size, 4, size)
        }
        block(dark, 16, 48 + 17 * i, 36, 3)
      }
      block(dark, 54, 70, 42, 22)
      block(soft, 58, 66, 30, 4)
    } else if (style === 1) {
      // Desk with a cool monitor and a task lamp.
      block(dark, 6, 72, 80, 6)
      for (const u of [9, 78]) block(dark, u, 76, 4, 24)
      block(dark, 54, 46, 28, 18)
      block('#9dd6e7ad', 56, 48, 24, 13)
      block(dark, 66, 64, 4, 8)
      block(dark, 18, 52, 2, 20)
      shape(dark, 13, 50, 25, 50, 31, 59, 8, 59)
    } else if (style === 2) {
      // A tall houseplant and two framed prints.
      for (const u of [38, 59]) {
        block(soft, u, 33, 16, 21)
        block(cream, u + 2, 35, 12, 17)
        shape(soft, u + 2, 52, u + 9, 41, u + 14, 52)
      }
      block(dark, 57, 66, 42, 34)
      block(soft, 16, 78, 17, 17)
      block(dark, 23, 45, 2, 34)
      for (let i = 0; i < 6; i++) {
        ctx.beginPath()
        ctx.ellipse(i % 2 ? 32 : 15, 38 + i * 6, 6, 13, i % 2 ? 0.8 : -0.8, 0, 2 * Math.PI)
        ctx.fill()
      }
    } else if (style === 3) {
      // Loft with pendant lamps over a dining counter.
      for (const u of [24, 50, 76]) {
        block(soft, u - 1, 0, 2, 31)
        shape(soft, u - 3, 30, u + 3, 30, u + 9, 37, u - 9, 37)
        block(cream, u - 6, 37, 12, 3)
      }
      block(soft, 13, 69, 71, 22)
      block(dark, 10, 65, 78, 4)
    }
    if (n & 8 || style === 4) {
      shape(soft, 0, 0, 21, 0, 9, 60, 17, 100, 0, 100)
      shape(soft, 78, 0, 100, 0, 100, 100, 88, 100, 92, 60)
    }
    if (n & 4) for (let i = 0; i < 5; i++) block('#22143366', 0, 3 + i * 4, 100, 1.5)
    ctx.restore()
  }
}

function paint(draw, variant, seed) {
  const c = surface(1),
    lamps = surface(0.5)
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  function rect(color, x, y, w, h, glow) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
    if (glow) {
      lamps.fillStyle = glow
      lamps.fillRect(x, y, w, h)
    }
  }
  function line(color, width, ...coords) {
    c.beginPath()
    c.moveTo(coords[0], coords[1])
    for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function oval(color, x, y, rx, ry = rx, angle = 0) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
  }
  function gradient(top, bottom, y = 0, h = 64) {
    const color = c.createLinearGradient(0, y, 0, y + h)
    color.addColorStop(0, top)
    color.addColorStop(1, bottom)
    return color
  }
  // The same clip shapes the glazing, slanted reflections, shades and light.
  function pane(
    x,
    y,
    w,
    h,
    {
      radius = 0,
      columns = 2,
      rows = 1,
      trim = '#223047',
      sky = '#729db3',
      base = '#243351',
      lights = gold,
      chance = 0.34,
    } = {},
  ) {
    const shape = new Path2D()
    shape.roundRect(x, y, w, h, radius)
    const light = rand() < chance && lights[Math.floor(rand() * lights.length)]
    c.save()
    c.clip(shape)
    rect(gradient(sky, base, y, h), x, y, w, h)
    rect(rand() > 0.5 ? '#f0edf81e' : '#13133225', x, y, w, h)
    line('#fffcf421', w * 0.19, x + w * 0.6, y, x + w * 0.15, y + h)
    lamps.save()
    lamps.clip(shape)
    // Pack a mask for unlit glass in the lamp texture's unused alpha.
    lamps.fillStyle = 'rgba(0,0,0,0.5)'
    lamps.fillRect(x, y, w, h)
    if (light) {
      const blind = rand() < 0.6 ? Math.floor(rand() * h * 0.52) : 0
      rect(light, x, y + blind, w, h - blind, light)
      rect(gradient('#fffbd823', '#80212f47', y, h), x, y, w, h, '#2e0b2c24')
      if (rand() < 0.48) rect('#14102d55', x, y + h * 0.72, w * (0.2 + 0.3 * rand()), h * 0.28, '#0007')
      paintRoom(c, lamps, x, y + blind, w, h - blind, seed)
    }
    for (let i = 1; i < columns; i++) rect(trim, x + (w * i) / columns - 1, y, 2, h, 'black')
    for (let i = 1; i < rows; i++) rect(trim, x, y + (h * i) / rows - 0.8, w, 1.6, light && 'black')
    lamps.restore()
    c.restore()
    c.lineWidth = 2.4
    c.strokeStyle = trim
    c.stroke(shape)
    // The lower corners collect rain streaks. A separate seed keeps the
    // weathering independent of the pattern of lights and shutters.
    const stains = (seed >>> 18) % 3
    for (let i = 0; i < stains; i++) {
      const dx = x + (i ? w - 2 : 1)
      const runoff = 3 + ((seed >>> (5 * i)) % 8)
      rect(gradient('#35162339', '#331e2900', y + h, runoff), dx, y + h, 1.7, runoff)
    }
  }
  const tools = { c, rect, line, oval, gradient, pane, rand }
  for (let floor = 0; floor < 12; floor++) {
    draw(tools, variant, floor)
    c.translate(0, 64)
    lamps.translate(0, 64)
  }
  c.resetTransform()
  for (let i = 0; i < 3500; i++) rect(i % 2 ? '#1620391c' : '#fffbed17', rand() * 384, rand() * 768, 1.4, 1.4)
  const material = new T.MeshStandardMaterial({
    map: tile(c),
    emissiveMap: tile(lamps),
    emissive: 0xffffff,
    roughness: draw === zenith ? 0.26 : 0.74,
    metalness: draw === zenith || draw === quay ? 0.24 : 0.04,
    vertexColors: true,
  })
  // Recover unlit panes from the packed glass mask to catch sky highlights.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float windowMask=1.-smoothstep(.06,.39,abs(emissiveColor.a-.5));
      roughnessFactor=mix(roughnessFactor,.13,windowMask);
      metalnessFactor=mix(metalnessFactor,.19,windowMask);`,
    )
  }
  material.onBeforeRender = () => {
    material.emissiveIntensity = 0.48 + nightMix.value * 1.15
  }
  return material
}

// Sunburst Bridge: chalky stucco, ochre archivolts, tiled awnings and shutters.
function sunburst({ c, rect, line, gradient, pane }, alt, row) {
  rect(gradient('#b18b7a', alt ? '#f8ca88' : '#fff0d5', 0, 14), 0, 0, 384, 64)
  const sash = alt ? '#704541' : '#225775'
  const count = alt ? 4 : 6,
    span = 384 / count
  for (let x = span / 2; x < 384; x += span) {
    const w = alt ? 50 : 34
    c.beginPath()
    c.roundRect(x - w / 2 - 5, 6, w + 10, 48, [w / 2 + 5, w / 2 + 5, 0, 0])
    c.fillStyle = alt ? '#fff3ce' : '#cc8a46'
    c.fill()
    pane(x - w / 2, 11, w, 40, { radius: [w / 2, w / 2, 0, 0], trim: sash, chance: 0.46 })
    rect(sash, x - w / 2, 11 + w / 2, w, 2, 'black')
    if (alt) {
      for (const sign of [-1, 1]) {
        const a = x + sign * 35
        rect('#196e78', a - 6, 24, 12, 28)
        for (let y = 26; y < 51; y += 4) rect('#63b3a2', a - 5, y, 10, 1)
      }
    } else {
      for (let a = -2; a <= 2; a++)
        line(
          '#ffe0a3',
          1.8,
          x + Math.sin(a * 0.61) * 18,
          28 - Math.cos(a * 0.61) * 18,
          x + Math.sin(a * 0.61) * 22,
          28 - Math.cos(a * 0.61) * 22,
        )
    }
    rect('#fff0c3', x - w / 2 - 6, 52, w + 12, 3)
    rect('#8e533b78', x - w / 2 - 6, 55, w + 12, 3)
  }
  rect(row % 3 === 2 ? '#b94b2b' : '#c49267', 0, 59, 384, 5)
  if (row % 3 === 2) for (let x = 0; x < 384; x += 8) rect('#ff9a52', x, 59, 6, 3)
}

// Copper Quay: ribbed enamel panels and brass-rimmed ship windows.
function quay({ rect, oval, gradient, pane }, alt, row) {
  rect(gradient('#142f43', alt ? '#3f8591' : '#227678', 0, 12), 0, 0, 384, 64)
  for (let x = 0; x < 384; x += 8) {
    rect('#13294859', x, 0, 3, 64)
    rect('#81cec755', x + 3, 0, 1.5, 64)
  }
  for (let x = 32; x < 384; x += 64) {
    if (alt ? row % 3 !== 2 : row % 3 === 0) {
      rect('#122635', x - 30, 11, 60, 41)
      pane(x - 27, 14, 54, 32, { columns: 3, rows: 2, lights: lagoon, trim: '#293e52' })
      rect('#efa34b', x - 28, 47, 56, 3)
    } else {
      const r = alt ? 18 : 15
      oval('#13243b', x, 32, r + 6)
      oval(alt ? '#d4e6d9' : '#efa554', x, 30, r + 5)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        oval('#4b4848', x + Math.sin(a) * (r + 2.7), 30 + Math.cos(a) * (r + 2.7), 1)
      }
      pane(x - r, 30 - r, 2 * r, 2 * r, { radius: r, columns: 1, lights: lagoon, chance: 0.46 })
    }
    rect('#153952', x - 32, 0, 5, 64)
    rect('#8fdaca', x - 30, 6, 2, 2)
  }
  rect('#183343', 0, 55, 384, 9)
  rect(alt ? '#de6b39' : '#edb450', 0, 56, 384, 3)
  for (let x = 0; x < 384; x += 96) rect('#ffd776', x + 7, 56, 16, 3, '#ff9340')
  if (alt && row % 3 === 2)
    for (let x = 0; x < 384; x += 12) {
      rect('#f8ba59', x, 59, 3, 2)
      rect('#f8ba59', x + 2, 61, 3, 2)
    }
}

// Crown Heights: fluted piers, chevrons and gilded fan spandrels.
function crown({ rect, line, pane, gradient }, alt, row) {
  rect(gradient('#38162c', alt ? '#733451' : '#8c3048'), 0, 0, 384, 64)
  if (alt) {
    for (let x = 0; x < 384; x += 96) {
      // Three staggered panes echo the stepped silhouette of the towers.
      for (const i of [-1, 0, 1]) {
        const center = x + 48 + i * 24
        const inset = Math.abs(i) * 8
        rect('#dfa454', center - 12, inset, 24, 54 - inset)
        pane(center - 10, inset + 3, 20, 49 - inset, {
          columns: 1,
          sky: '#93738c',
          base: '#382238',
          trim: '#341730',
          chance: 0.4,
        })
        rect('#d7a156', center - 9, 34, 18, 2, '#532117')
      }
      for (const side of [4, 89]) {
        rect('#fad57e', x + side, 0, 3, 64, '#a0501f')
        rect('#935040', x + side + 3, 0, 2, 64)
      }
      line('#edc477', 2, x + 10, 47, x + 22, 57, x + 74, 57, x + 86, 47)
      rect('#ffda79', x + 30, 60, 36, 2, '#ff9724')
    }
    return
  }
  for (let x = 32; x < 384; x += 64) {
    rect('#2e1930', x - 32, 0, 13, 64)
    rect('#8c623a', x - 30, 0, 11, 64)
    rect('#ffda88', x - 29, 0, 2, 64, '#783714')
    rect('#e4934e', x - 25, 0, 2, 64)
    rect('#ffca72', x + 29, 0, 2, 64, '#854322')
    pane(x - 14.5, 3, 35, 44, { sky: '#826484', base: '#311f4a', trim: '#351c32' })
    rect('#efb459', x + 2, 3, 2, 44, '#6c3c19')
    rect('#f4bb6a', x - 16, 46, 38, 2)
    for (let i = -2; i <= 2; i++) line('#ffb64e', 1.8, x + 3, 63, x + 3 + 8 * i, 49 + Math.abs(i) * 2)
    if (row % 3 === 2) {
      line('#5e1e35', 8, x - 16, 44, x + 3, 54, x + 22, 44)
      line('#ffdc88', 3, x - 16, 44, x + 3, 54, x + 22, 44)
      rect('#fff4a1', x + 1, 51, 4, 8, '#ffcb69')
    }
  }
}

// Lantern Park: timber joints, paper screens and hanging red lanterns.
function lantern({ rect, line, pane, oval, gradient }, alt, row) {
  const wood = alt ? '#b0241b' : '#8d2d22'
  rect(gradient('#291b31', wood), 0, 0, 384, 64)
  for (let x = 0; x < 384; x += 64) {
    if (alt) {
      oval('#edac50', x + 36, 29, 22)
      pane(x + 16, 9, 40, 40, {
        radius: 20,
        columns: 3,
        rows: 3,
        sky: '#ffba68',
        base: '#c95736',
        trim: '#65212b',
        chance: 0.55,
      })
    } else {
      pane(x + 9, 11, 49, 39, {
        columns: 5,
        rows: 4,
        sky: '#f0d291',
        base: '#ae7757',
        trim: '#602b26',
        chance: 0.52,
      })
    }
    rect('#341627', x, 0, 9, 64)
    rect('#bd3523', x + 1, 0, 5, 64)
    rect('#ff7940', x + 1, 0, 1, 64)
    rect('#f8b354', x, 8, 8, 3)
    rect('#f8b354', x, 48, 8, 3)
    if ((x / 64 + row) % 3 === 0) {
      line('#210e21', 2, x + 9, 6, x + 9, 19)
      oval('#c5211c', x + 9, 22, 7, 10)
      oval('#ff7139', x + 9, 22, 4, 8)
      rect('#ffe084', x + 8, 16, 2, 12, '#ff4e24')
      rect('#ffc067', x + 8, 32, 2, 5)
    }
  }
  rect('#d1422c', 0, 50, 384, 5)
  rect('#ff9b4f', 0, 51, 384, 1)
  rect('#192437', 0, 56, 384, 8)
  for (let x = 0; x < 384; x += 8) rect('#496074', x, 56, 5, 4)
}

// Zenith Row: ice-glass curtain walls with alternating luminous blade fins.
function zenith({ rect, line, pane, gradient, rand }, alt, row) {
  rect('#1b2253', 0, 0, 384, 64)
  const frost = alt ? '#be85ff' : '#72f4ff'
  for (let x = 0; x < 384; x += 48) {
    const fin = x % 96 === 0
    const shade = Math.sin(x / 48 + (row * Math.PI) / 6) > 0.15
    const sky = alt ? (shade ? '#c4affe' : '#797edf') : shade ? '#a4e6f7' : '#67aadd'
    const base = alt ? (shade ? '#4f569c' : '#382b6a') : shade ? '#4360a2' : '#234c85'
    pane(x + 4, 0, 44, 62, {
      sky,
      base,
      chance: 0.16,
      trim: '#24356a',
      lights: ['#92edff', '#ecdbff', '#c792ff', '#81bffe'],
    })
    rect('#262e58', x, 0, 4, 64)
    if (fin) {
      rect('#202e58', x + 4, 0, 7, 64, 'black')
      rect('#c4d8ff', x + 1, 0, 6, 64)
      rect(frost, x + 2, 0, 3, 64, frost)
    }
    if (rand() < 0.32) rect(frost, x + 12, 55, 31, 2, frost)
    rect('#c7dcff', x + 4, 62, 44, 1)
    rect(gradient('#ffffff09', '#f4ffe642'), x + 8, 1, 39, 24)
  }
  // Broad, continuous bands of sky reflection spanning many floors.
  for (let i = -1; i <= 2; i++) {
    const a = i * 384 - row * 32
    line('#c4fcff32', 32, a, 0, a - 32, 64)
    line('#fee6ff44', 6, a + 24, 0, a - 8, 64)
  }
}

// Cloud Gardens: flared ivory ribs and trellised vines between greenhouses.
function gardens({ rect, line, pane, oval, gradient, rand }, alt, row) {
  const stone = alt ? '#c3e9cc' : '#fbefcc'
  rect(gradient('#34614e', stone, 0, 11), 0, 0, 384, 64)
  const span = alt ? 64 : 96
  for (let x = span / 2; x < 384; x += span) {
    const w = span - 18
    pane(x - w / 2, 6, w, 48, {
      radius: [w / 2, w / 2, 4, 4],
      columns: alt ? 2 : 3,
      trim: '#135455',
      sky: '#71cfb5',
      base: '#1c5358',
      chance: 0.28,
      lights: lagoon,
    })
    for (const s of [-1, 1]) {
      const a = x + (s * span) / 2
      line('#46a58b', 2, a, 30, a - s * 8, 14, a - s * 22, 6)
      line('#286b57', 2, a - s * 3, 7, a - s * 5, 30, a - s * 2, 52)
      for (let y = 15; y < 51; y += 9) {
        if (rand() > 0.8) continue
        oval(y % 2 ? '#297947' : '#72b737', a - s * 5, y, 3.6, 6, 0.73 * s)
      }
    }
    rect('#20583b', x - span / 2, 53, span, 8)
    for (let i = 0; i < span / 4; i++) {
      oval(i % 2 ? '#a4cf4b' : '#499951', x - span / 2 + 2 + i * 4, 54 + rand() * 3, 3, 3 + rand() * 2)
      if (rand() > 0.78) oval(row % 2 ? '#ff6591' : '#ffdc70', x - span / 2 + 2 + i * 4, 53, 2)
    }
  }
  rect(stone, 0, 60, 384, 4)
  rect('#6affca', 0, 62, 384, 2, '#41e9a6')
}

// Carnival Pier: sherbet hotel bands, rounded windows and neon sunbursts.
function carnival({ rect, pane, gradient, oval, line }, alt, row) {
  const wall = alt ? '#6ae2db' : '#ff9dac'
  const neon = alt ? '#fff16e' : '#8dfbff'
  const ink = alt ? '#19777f' : '#91355f'
  rect(gradient(ink, wall, 0, 13), 0, 0, 384, 64)
  for (let x = 0; x < 384; x += 96) {
    rect('#fff0cc', x + 3, 0, 21, 64)
    rect(ink, x + 7, 0, 13, 64)
    rect(neon, x + 11, 0, 4, 64, neon)
    if ((x / 96 + row) % 3 === 0) {
      oval(ink, x + 13, 32, 13)
      for (let i = 0; i < 8; i++) {
        const theta = (Math.PI * i) / 4
        line('#ffec86', 2, x + 13, 32, x + 13 + 11 * Math.cos(theta), 32 + 11 * Math.sin(theta))
      }
      oval('#ff965f', x + 13, 32, 7)
      oval('#ffec86', x + 13, 32, 5)
    }
    rect('#fff5cf', x + 29, 12, 63, 38)
    pane(x + 32, 15, 57, 32, {
      radius: alt ? 14 : 6,
      columns: alt ? 2 : 3,
      lights: ['#ffbf74', '#ff6ab8', '#93f3ff', '#fff29a'],
      chance: 0.39,
      trim: ink,
      sky: alt ? '#6788cd' : '#7ebde1',
      base: '#573572',
    })
    rect('#fff2c8', x + 26, 50, 69, 5)
    rect(ink, x + 26, 55, 69, 3)
    rect(neon, x + 26, 55, 69, 2, neon)
    if (!alt) for (let y = 5; y <= 8; y += 3) rect('#fff2d8', x + 43, y, 32, 1)
  }
}

// Ember Works: running-bond mill brick, heavy steel piers and furnace light.
function ember({ rect, gradient, pane, rand }, alt, row) {
  rect(alt ? '#612e33' : '#59343b', 0, 0, 384, 64)
  for (let y = 0; y < 64; y += 8) {
    for (let x = -16 + (y % 16 ? 8 : 0); x < 384; x += 16) {
      const brick = alt ? ['#b74b30', '#98372a', '#a83b21'] : ['#995248', '#874442', '#ab5c42']
      rect(brick[Math.floor(rand() * 3)], x, y, 15, 7)
      rect('#ffd6a318', x, y, 15, 1)
    }
  }
  const span = alt ? 64 : 96
  for (let x = 0; x < 384; x += span) {
    const w = span - 21
    rect('#3b2630', x + 12, 7, w + 5, 46)
    pane(x + 15, 10, w, 39, {
      columns: alt ? 4 : 6,
      rows: 3,
      trim: '#282938',
      sky: '#9c8d87',
      base: '#303545',
      chance: 0.41,
      lights: ['#ff7f30', '#ffac41', '#f06931', '#ffd18f'],
    })
    rect('#c98c6d', x + 12, 50, w + 5, 3)
    rect('#292a35', x, 0, 9, 64)
    rect('#635760', x + 2, 0, 4, 64)
    for (let y = 6; y < 64; y += 24) rect('#d6986c', x + 3, y, 2, 2)
  }
  rect(gradient('#2e2025', '#68515a', 56, 8), 0, 56, 384, 8)
  rect('#ae7552', 0, 56, 384, 2)
  if (row % 3 === 2) for (let x = 0; x < 384; x += 48) rect('#fb6f20', x + 2, 60, 40, 2, '#ff5b10')
}

export function districtWalls() {
  const districts = [sunburst, quay, crown, lantern, zenith, gardens, carnival, ember]
  return [
    [],
    ...districts.map((draw, id) => [0, 1].map((variant) => paint(draw, variant, 904 + id * 2 + variant))),
  ]
}
