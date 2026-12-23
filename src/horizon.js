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
    ['#c18499', '#eda597', 1.1],
    ['#936d92', '#c48b99', 0.85],
    ['#615783', '#a26e8b', 0.52],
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
    if (scale === 0.85)
      for (const [x, y] of [
        [344, 48],
        [1750, 13],
        [2920, 39],
        [3633, 24],
      ])
        needle(x, y, shade, lit)
  }
  c.globalCompositeOperation = 'source-atop'
  const haze = c.createLinearGradient(0, 40, 0, 320)
  haze.addColorStop(0, '#ffb69c10')
  haze.addColorStop(0.6, '#ffad9450')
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
       vec3 dusk=diffuseColor.rgb*vec3(.15,.13,.82);
       dusk+=vec3(.64,.57,.43)*smoothstep(.4,.65,diffuseColor.g);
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
