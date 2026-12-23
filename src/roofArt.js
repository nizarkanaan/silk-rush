import * as T from 'three'
import { paving } from './surfaces.js'

// Ten metres per tile. Match the 1.25 m expansion joints in the relief
// map from surfaces.js so even the smallest trim catches grazing light.
const styles = ['concrete', 'terra', 'steel', 'stone']
const families = [0, 1, 2, 3, 1, 2, 3, 1, 2]
function stream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function canvas(n) {
  const el = document.createElement('canvas')
  el.width = el.height = n
  return el.getContext('2d')
}
function texture(c) {
  const map = new T.CanvasTexture(c.canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function rect(c, color, ...bounds) {
  c.fillStyle = color
  c.fillRect(...bounds)
}
function path(c, color, weight, ...points) {
  c.strokeStyle = color
  c.lineWidth = weight
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.stroke()
}

// Build the fine grain once. Drawing small regions of the same grain at
// lower frequencies gives the slate mottling and brushed-metal drag marks.
function grain() {
  const rand = stream(9175)
  const c = canvas(1024)
  const pixels = c.createImageData(1024, 1024)
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const v = rand() * 255
    data[i] = data[i + 1] = data[i + 2] = v
    data[i + 3] = 255
  }
  c.putImageData(pixels, 0, 0)
  return c.canvas
}
function drain(c, x, y) {
  rect(c, '#1c2235', x - 1, y - 1, 64, 52)
  rect(c, '#647080', x + 1, y + 1, 60, 47)
  rect(c, '#292f44', x + 4, y + 4, 54, 41)
  for (let i = 0; i < 8; i++) {
    rect(c, '#626d7a', x + 7 + 6 * i, y + 4, 3, 41)
    rect(c, '#b4b5ac', x + 7 + 6 * i, y + 4, 1, 41)
  }
  rect(c, '#555a6b', x + 4, y + 23, 54, 3)
}
function finish(style, grainMap) {
  const c = canvas(1024)
  const rand = stream(3982 + styles.indexOf(style))
  const steel = style === 'steel',
    terra = style === 'terra'
  rect(c, '#23283a', 0, 0, 1024, 1024)
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      c.save()
      c.translate(col * 128, row * 128)
      rect(
        c,
        steel ? '#56637a' : terra ? '#928b88' : style === 'stone' ? '#73758b' : '#6e768c',
        2,
        2,
        125,
        125,
      )
      rect(c, rand() < 0.6 ? '#1d294322' : '#fff7c611', 2, 2, 125, 125)
      rect(c, '#ebede44d', 2, 2, 125, 1.4)
      rect(c, '#ffefd43b', 2, 3, 1, 123)
      rect(c, '#2920394d', 3, 124, 123, 2)
      if (steel) {
        for (const x of [13, 108]) {
          rect(c, '#2d354a', x, 2, 9, 124)
          rect(c, '#778497', x + 2, 2, 5, 124)
          rect(c, '#a1abb2', x + 1, 2, 1.5, 124)
        }
        for (const y of [9, 115])
          for (const x of [28, 96]) {
            rect(c, '#293446', x, y, 4, 4)
            rect(c, '#b5b9b4', x, y, 3, 2)
          }
        if (rand() < 0.11) {
          for (let k = 0; k < 7; k++) {
            rect(c, '#303546', 39, 28 + k * 10, 50, 6)
            rect(c, '#8794a9', 39, 27 + k * 10, 50, 2)
          }
        }
      } else if (terra) {
        for (let j = 0; j < 4; j++) {
          path(c, '#dcb99288', 2, 5, 37, 37, 5, 91, 5)
          path(c, '#343658', 9, 4, 15, 15, 4)
          path(c, '#ccad7b', 3, 4, 15, 15, 4)
          c.translate(128, 0)
          c.rotate(Math.PI * 0.5)
        }
      } else if (style === 'stone') {
        if (col % 2 === 0) {
          rect(c, '#424556', 5, 2, 7, 124)
          rect(c, '#c6a169', 6, 2, 2, 124)
          rect(c, '#c6a169', 10, 2, 1, 124)
        }
        if (row % 2 === 0) rect(c, '#c6a169', 2, 7, 125, 2)
      } else if (rand() < 0.115) {
        // A hairline fracture across one poured slab, with a chipped edge.
        let x = 30 + rand() * 64
        const split = []
        for (let y = 2; y <= 126; y += 4) {
          x = T.MathUtils.clamp(x + rand() * 12 - 6, 5, 122)
          split.push(x, y)
        }
        path(c, '#bac0b18a', 1.6, ...split)
        c.translate(-1, 0)
        path(c, '#282436c4', 1.2, ...split)
        const x0 = split[24]
        path(c, '#29243899', 0.9, x0, 50, x0 - 8, 55, x0 - 11, 67, x0 - 19, 71, x0 - 24, 87)
      }
      c.restore()
    }
  // Dark mineral runoff, long near the drain lip and thinning into streaks.
  for (let j = 0; j < 44; j++) {
    const x = 45 + rand() * 913,
      y = 16 + rand() * 844
    const h = 30 + rand() * 116
    const g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, steel ? '#7d442c29' : '#34303d20')
    g.addColorStop(1, '#26203400')
    for (let k = 0; k < 6; k++) rect(c, g, x + rand() * 24, y, 1 + rand() * 10, h * (0.4 + 0.6 * rand()))
  }
  if (!steel) {
    drain(c, 296, 806)
    drain(c, 804, 290)
  }
  c.globalCompositeOperation = 'overlay'
  for (const [size, opacity] of [
    [16, 0.105],
    [72, 0.08],
    [240, 0.085],
    [1024, 0.105],
  ]) {
    c.globalAlpha = opacity
    c.drawImage(grainMap, 0, 0, size, steel ? size * 0.2 : size, 0, 0, 1024, 1024)
  }
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = 1
  return c
}

// Paint the local skyline symbol into a weathered maintenance stencil.
// These appear on only a subset of roofs, with no extra decal geometry.
function stencils() {
  const c = canvas(768)
  const paint = '#ffe7b3'
  const names = [
    'DOWNTOWN',
    'SUNBURST',
    'COPPER QUAY',
    'CROWN',
    'LANTERN',
    'ZENITH',
    'GARDENS',
    'CARNIVAL',
    'EMBER',
  ]
  const pigments = [
    '#ffae42',
    '#fff2d7',
    '#8dfff8',
    '#ffbf57',
    '#e8754f',
    '#7becff',
    '#9dffc6',
    '#ffed76',
    '#ffb33e',
  ]
  names.forEach((name, i) => {
    c.save()
    c.translate((i % 3) * 256 + 128, Math.floor(i / 3) * 256 + 103)
    const color = pigments[i]
    if (i === 2) {
      c.beginPath()
      c.arc(0, -44, 16, 0, Math.PI * 2)
      c.strokeStyle = color
      c.lineWidth = 10
      c.stroke()
      path(c, color, 13, 0, -32, 0, 54)
      path(c, color, 12, -38, -14, 38, -14)
      path(c, color, 12, -59, 11, -42, 38, 0, 58, 42, 38, 59, 11)
    } else if (i === 3 || i === 5) {
      if (i === 3) path(c, color, 14, -54, 33, -69, -40, -29, -3, 0, -49, 29, -3, 69, -40, 54, 33, -54, 33)
      else {
        path(c, color, 16, -72, 40, -7, -52, 23, -12)
        path(c, color, 16, -28, 40, 15, 40, 45, 0, 76, 40)
      }
      path(c, paint, 6, -48, 56, 48, 56)
    } else {
      const n = [8, 12, 0, 0, 5, 0, 6, 10, 8][i]
      for (let k = 0; k < n; k++) {
        c.rotate((2 * Math.PI) / n)
        if (i === 0) path(c, color, 6, 0, 0, 0, -72, -24, -56, -39, -39, 0, 0)
        if (i === 1) rect(c, color, -5, -73, 10, 24)
        if (i === 4 || i === 6) path(c, color, 8, 0, 0, -18, -43, 0, -65, 18, -43, 0, 0)
        if (i === 7) path(c, k % 2 ? color : paint, 12, 0, 0, -8, -44, 8, -65)
        if (i === 8) rect(c, color, -12, -68, 24, 30)
      }
      if (i === 1 || i === 8) {
        c.beginPath()
        c.arc(0, 0, i === 1 ? 25 : 39, 0, 2 * Math.PI)
        c.strokeStyle = color
        c.lineWidth = 22
        c.stroke()
      }
    }
    c.fillStyle = paint
    c.textAlign = 'center'
    c.font = 'bold 27px sans-serif'
    c.fillText(name, 0, 109, 184)
    c.restore()
  })
  return texture(c)
}

// The perimeter strip catches runoff under the raised lip. Its worn paint
// follows each actual roof outline rather than the repeating slab UVs.
const varying = 'varying vec4 vRoofPanel; varying vec2 vRoofMark;\n'
const border = `
  vec2 edge = vRoofPanel.zw - abs(vRoofPanel.xy);
  float nearest = min(edge.x,edge.y);
  float wear = texture2D(roofGrain,pavingUV*.32).r;
  // At spider height each source texel can cover several screen pixels.
  // Resolve the small mineral flecks separately for the first-person view.
  if(surfaceDetail && eyeDistance < 3.) {
    float grit = texture2D(roofGrain,pavingUV*9.).r;
    float fleck = smoothstep(.73,.92,grit)*.4;
    diffuseColor.rgb *= 1.+((grit-.5)*.28+fleck)*(1.-smoothstep(.7,3.,eyeDistance));
  }
  float falloff = 1.-smoothstep(42.,125.,eyeDistance);
  float lip = 1.-smoothstep(.25,.8+wear*.33,nearest);
  diffuseColor.rgb *= 1.-.37*lip;
  float aa = max(.008,fwidth(nearest));
  float width = max(edge.x,edge.y);
  float band = 1.-smoothstep(.029,.029+aa,abs(nearest-.72));
  float gap = smoothstep(.28,.7,wear);
  vec2 mark = floor(vRoofMark+.5);
  if(width<2.45 || mark.y==1.) {
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.85,.58,.29),band*(.23+.34*gap)*falloff);
  }
  if(mark.y < 3. && min(vRoofPanel.z,vRoofPanel.w)>5.) {
    vec2 local = (vRoofPanel.xy-vec2((mark.y-1.)*vRoofPanel.z*.47,0.))/5.5;
    vec2 tile = vec2(mod(mark.x,3.),2.-floor(mark.x/3.));
    vec4 ink = texture2D(roofPaint,(tile+.5+clamp(local,vec2(-.49),vec2(.49)))/3.);
    float inside = 1.-step(.49,max(abs(local.x),abs(local.y)));
    diffuseColor.rgb = mix(diffuseColor.rgb,ink.rgb,ink.a*(.25+.38*gap)*falloff*inside);
  }
`

// Keep all roof dimensions in physical units even when a small setback
// shares geometry with a pier. Each roof samples a different part of the tile.
export function dressRoof(g, district, x, y, z, w, d) {
  const seed = Math.abs(Math.round(x * 123 + y * 17 + z * 79))
  const uv = g.attributes.uv
  const panel = [],
    mark = []
  for (let i = 0; i < 4; i++) {
    const u = (i % 2) - 0.5,
      v = 0.5 - Math.floor(i / 2)
    panel.push(u * w, v * d, w * 0.5, d * 0.5)
    mark.push(district, seed % 7)
    uv.setXY(i, uv.getX(i) + (seed % 8) * 0.125, uv.getY(i) + ((seed >> 3) % 8) * 0.125)
  }
  g.setAttribute('roofPanel', new T.Float32BufferAttribute(panel, 4))
  g.setAttribute('roofMark', new T.Float32BufferAttribute(mark, 2))
}

export function roofMaterials() {
  const noise = grain()
  const grit = canvas(512)
  grit.drawImage(noise, 0, 0)
  const chips = texture(grit)
  chips.colorSpace = T.NoColorSpace
  const paint = stencils()
  const concrete = finish(styles[0], noise)
  const base = paving(concrete, texture(concrete), stream(242), false)
  const compile = base.onBeforeCompile
  const materials = styles.map((style, i) => {
    const mat = i === 0 ? base : base.clone()
    mat.name = 'Roof · ' + style
    if (i) mat.map = texture(finish(style, noise))
    mat.vertexColors = true
    mat.userData.roof = true
    mat.customProgramCacheKey = () => 'roof-art'
    mat.onBeforeCompile = (shader) => {
      compile(shader)
      shader.uniforms.roofGrain = { value: chips }
      shader.uniforms.roofPaint = { value: paint }
      shader.vertexShader =
        'attribute vec4 roofPanel; attribute vec2 roofMark;\n' +
        varying +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvRoofPanel=roofPanel; vRoofMark=roofMark;',
        )
      shader.fragmentShader =
        'uniform sampler2D roofGrain,roofPaint;\n' +
        varying +
        shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + border)
    }
    return mat
  })
  return families.map((i) => materials[i])
}
