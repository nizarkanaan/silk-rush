import * as T from 'three'
import { tidalWater } from './reflections.js'
import { nightMix } from './night.js'

// A distant, non-interactive skyline across the water. The entire strip fits
// on one cylinder, beyond the city's playable blocks and the reach of silk.
export function horizon(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 4096
  canvas.height = 384
  const c = canvas.getContext('2d')
  let seed = 131
  function rand() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  function rect(color, ...bounds) {
    c.fillStyle = color
    c.fillRect(...bounds)
  }
  const base = 318
  function silhouette(color, path) {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }
  // Hand-painted facets and receding ridgelines share the skyline texture.
  // Leave open sky between the peaks along the west bay.
  function ridge(x, y, w) {
    c.save()
    c.translate(x, y)
    c.scale(w / 200, (base - y) / 250)
    const rock = c.createLinearGradient(0, 0, 0, 178)
    rock.addColorStop(0, '#ac6a88')
    rock.addColorStop(1, '#f39c8d')
    silhouette(
      rock,
      'M-310 250 -165 94 -134 110 -111 74 -95 77 -53 27 -30 33 0 0 42 24 69 62 84 58 142 115 166 107 280 250Z',
    )
    silhouette(
      '#f49b7f',
      'M0 0 -18 46 -36 49 -51 75 -68 79 -97 141 -124 149 -224 221 -119 104 -53 27 -30 33Z',
    )
    silhouette('#fdc087', 'M-53 27 -30 33 0 0 -24 38 -22 27 -61 62 -48 34 -81 56Z M-95 77 -111 74 -134 110Z')
    silhouette('#eb8481', 'M0 0 18 30 69 62 42 24Z M-53 69 -70 73 -95 110Z')
    silhouette('#ffb584', 'M84 58 142 115 115 101 105 89 94 87 97 96 67 62Z M0 0 22 19 17 24 42 32 22 29Z')
    silhouette('#c46f8c', 'M-220 250 -53 133 -20 125 4 88 34 106 52 132 112 145 246 250Z')
    silhouette('#e58785', 'M-128 197 -56 136 -29 147 4 88 -19 142 -38 157Z M4 88 42 156 36 126Z')
    c.restore()
  }
  ridge(740, 39, 259)
  ridge(1090, 127, -155)
  ridge(1990, 75, 314)
  ridge(3310, 84, -283)

  // Paired glass sails carrying a suspended promenade across the bay.
  function sails(x, y, size) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.strokeStyle = '#9a5985'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(49, 57)
      c.quadraticCurveTo(94, 149, 202, 148)
      c.stroke()
      for (let i = 0; i < 13; i++) {
        const t = i / 13
        const top = 57 + 184 * t - 93 * t * t
        rect('#965783', 49 + 90 * t + 63 * t * t, top, 1, 155 - top)
      }
      silhouette('#5b467e', 'M17 0 47 36 65 111 73 245 24 245 31 99Z')
      silhouette('#ac5783', 'M17 0 47 36 65 111 45 78Z')
      silhouette('#ffd79a', 'M17 0 34 64 47 149 41 147Z')
      silhouette('#e7828b', 'M47 36 58 100 65 130 65 111Z')
      for (let j = 0; j < 16; j++) rect('#ffd79dbb', 35 + 0.61 * j, 58 + 6 * j, 9 + 0.54 * j, 1.6)
      c.restore()
    }
    rect('#714a78', -205, 151, 410, 10)
    rect('#ffd49d', -205, 153, 410, 2)
    for (let i = -190; i <= 190; i += 12) rect('#fff39f', i, 148, 1.8, 3)
    c.restore()
  }
  function needle(x, y, shade, lit) {
    // A tapered communications spire with two illuminated observation decks.
    const bands = [0, 18, 32, 41, 66, 82, 118, 186]
    const widths = [2, 5, 8, 12, 14, 19, 26, 32]
    for (let i = 0; i < bands.length; i++) {
      const w = widths[i]
      const h = (bands[i + 1] ?? base - y) - bands[i]
      rect(shade, x - w / 2, y + bands[i], w, h + 1)
      rect(lit, x - w / 2, y + bands[i], Math.max(1, w * 0.25), h)
    }
    for (const [offset, w] of [
      [46, 26],
      [85, 46],
    ]) {
      rect(shade, x - w / 2, y + offset, w, 12)
      rect(shade, x - w / 2 - 4, y + offset + 3, w + 8, 5)
      rect('#ffcb93', x - w / 2, y + offset + 5, w, 1.8)
    }
    rect('#ffe493', x - 1, y, 2, 3)
  }
  const layers = [
    ['#a9668d', '#e88f87', 1.04],
    ['#795887', '#c46f8c', 0.85],
    ['#4d497e', '#965c87', 0.52],
  ]
  for (const [shade, lit, scale] of layers) {
    for (let x = -16; x < canvas.width; x += 10 + rand() * 27) {
      const w = Math.floor(17 + rand() * 38)
      const height = (66 + rand() * 56 + Math.pow(rand(), 4) * 94) * scale
      const y = base - height
      const crown = rand()
      const stepped = crown > 0.64
      if (stepped) {
        rect(shade, x + w * 0.22, y - 13, w * 0.56, 18)
        rect(shade, x + w * 0.34, y - 23, w * 0.32, 12)
        rect(shade, x + w * 0.49, y - 43, 1.5, 26)
        rect('#ffd499', x + w * 0.49, y - 43, 1.5, 2)
      } else if (crown < 0.3) {
        for (const edge of [0.04, 0.82]) rect(shade, x + w * edge, y - 15, w * 0.14, 16)
        rect(lit, x + w * 0.18, y - 6, w * 0.64, 6)
      }
      rect(shade, x, y, w, height + 2)
      rect(lit, x, y, w * 0.23, height)
      rect('#ffc0a544', x, y, 1, height)
      for (let col = x + w * 0.26; col < x + w - 2; col += 3) {
        if (stepped && rand() < 0.22) rect('#ffb58470', col, y + 2, 1, Math.min(height, 54))
        for (let row = y + 4; row < base; row += 5) {
          if (rand() < 0.24) rect('#ffd79e85', col, row, 1.5, 2)
        }
      }
    }
    if (scale === 0.85) {
      sails(510, 58, 0.94)
      sails(3137, 70, 0.86)
      for (const [x, y] of [
        [344, 48],
        [1750, 13],
        [2920, 39],
        [3633, 24],
      ])
        needle(x, y, shade, lit)
    }
  }
  c.globalCompositeOperation = 'source-atop'
  const haze = c.createLinearGradient(0, 40, 0, 320)
  haze.addColorStop(0, '#ffb69c10')
  haze.addColorStop(0.6, '#fe929631')
  haze.addColorStop(1, '#e6a2a2e0')
  rect(haze, 0, 0, canvas.width, base)
  c.globalCompositeOperation = 'source-over'
  rect('#d3989f', 0, base, canvas.width, 66)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  const skyline = new T.Mesh(
    new T.CylinderGeometry(380, 380, 204, 96, 1, true),
    new T.MeshBasicMaterial({ map, side: T.BackSide, transparent: true, fog: false, depthWrite: false }),
  )
  skyline.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = nightMix
    shader.fragmentShader =
      'uniform float night;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
       vec3 dusk=diffuseColor.rgb*vec3(.195,.14,.83);
       dusk+=vec3(.48,.61,.94)*smoothstep(.26,.70,diffuseColor.g);
       diffuseColor.rgb=mix(diffuseColor.rgb,dusk,night);
       vec3 haze=mix(vec3(.67,.34,.40),vec3(.114,.052,.30),night);
       diffuseColor.rgb=mix(haze,diffuseColor.rgb,smoothstep(.15,.38,vMapUv.y));`,
      )
  }
  skyline.renderOrder = -3
  skyline.position.y = 42
  scene.add(skyline)
  const water = tidalWater(scene)
  function update(camera, dt, player, effectsEnabled) {
    skyline.position.x = camera.position.x * 0.98
    skyline.position.z = camera.position.z * 0.98
    // Keep the distant skyline in view when gliding above town.
    const rise = Math.max(0, camera.position.y - 36) * 0.24
    skyline.position.y = 61 + rise
    skyline.scale.y = 1 + rise / 102
    water(camera, dt, player, effectsEnabled)
  }
  return { map, update }
}
