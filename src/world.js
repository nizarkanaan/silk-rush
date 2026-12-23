import { roofMaterials, dressRoof } from './roofArt.js'
import { districtWalls, paintRoom } from './facades.js'
import { architectureArt } from './architectureArt.js'
import { createLife } from './life.js'
import { packFinish, kitMaterial } from './environment.js'
import { kitVisibility } from './visibility.js'
import { districtShops, districtShopLight } from './streets.js'
import { dressBlocks, structuralDetails } from './architecture.js'
import { emberLayout, emberScene } from './ember.js'
import { indexCity } from './collision.js'
import { CITY_WIDTH, HALF_CITY } from './bounds.js'
import { zenithLayout, zenithScene } from './zenith.js'
import { gardensLayout, gardensScene } from './gardens.js'
import { carnivalLayout, carnivalScene } from './carnival.js'
import { createRides } from './rides.js'
import { asset } from './assets.js'
import { rooftopPigeons } from './pigeons.js'
import { viaductLayout, viaductScene } from './viaduct.js'
import { skyparkLayout, skyparkScene } from './skypark.js'
import { beaconHeight, beaconRoof, beaconTrim } from './beacon.js'
import { quayLayout, parkLayout, parkScene } from './districts.js'
import { facadeFinish, paving } from './surfaces.js'
import { murals } from './murals.js'
import { nightMix } from './night.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Separate deterministic layout so the physics tests run against exactly the rendered city.
const downtown = [
  [32, 23, 29, 35],
  [18, 26, 44, 23],
  [24, 13, 18, 28],
  [36, 20, 15, 22],
]
function randomStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function cityLayout() {
  const rand = randomStream(1358)
  const boxes = [],
    buildings = [],
    modules = {},
    bridges = []
  const solid = (x, y, z, w, h, d) => {
    const box = new T.Box3(new T.Vector3(x - w / 2, y, z - d / 2), new T.Vector3(x + w / 2, y + h, z + d / 2))
    boxes.push(box)
  }
  function place(type, x, y, z, rotation = 0) {
    ;(modules[type] ??= []).push({ x, y, z, rotation })
    switch (type) {
      case 'Reservoir':
        solid(x, y, z, 1.97, 1.42, 1.97)
        solid(x, y + 1.42, z, 3.36, 3.51, 3.36)
        break
      case 'Chiller':
        solid(x, y, z, 3.36, 1.47, 2.36)
        break
      case 'Access':
        solid(x, y, z, 5, 3.21, 4)
        break
      case 'Beacon':
        solid(x, y, z, 5.62, 3.25, 5.62)
        solid(x, y + 3.25, z, 4.42, 4.6, 4.42)
        solid(x, y + 7.85, z, 3, 1.28, 3)
        solid(x, y + 9.13, z, 1.98, 1.15, 1.98)
        solid(x, y + 10.28, z, 0.65, 3.72, 0.65)
        solid(x, y + 14, z, 0.32, 4, 0.32)
        break
      case 'Laurel':
        solid(x, y, z, 0.38, 1.77, 0.38)
        solid(x, y + 1.77, z, 1.93, 2.34, 1.93)
        break
      case 'Lamp':
        solid(x, y, z, 0.25, 5.32, 0.25)
        break
      case 'Taxi':
        solid(x, y, z, 1.64, 1, 3.97)
        solid(x, y + 1, z, 1.55, 0.59, 2.41)
        break
    }
  }
  // Break up the island at the two waterfronts. Holes here are open water,
  // with no hidden street to land on or attach a web to.
  const ground = []
  function land(x, z, w, d, dock = false) {
    solid(x, -8, z, w, 8, d)
    ground.push({ x, z, w, d, dock })
  }
  land(0, 0, 240, 420)
  for (const x of [-165, 165]) for (const z of [-150, 150]) land(x, z, 90, 120)
  function building(x, z, w, d, h, style) {
    buildings.push({ x, z, w, d, h, style })
    solid(x, 0, z, w, h, d)
  }
  function tower(x, z, w, d, defaultHeight, style) {
    const peak = beaconHeight(x, z)
    const h = peak ?? defaultHeight
    building(x, z, w, d, h, style)
    if (x === 15 && z === -15) {
      place('Beacon', 8.9, h, -21)
      place('Clock', x, 34, -5)
      place('Chiller', 21, h, -21)
      return
    }
    // Keep the two center lines clear on every full-sized rooftop.
    const sx = rand() > 0.5 ? 1 : -1
    const sz = rand() > 0.5 ? 1 : -1
    const narrow = w < 12 || d < 12
    const dx = w < 12 ? 0 : 6 * sx,
      dz = d < 12 ? 0 : 6 * sz
    const detail = rand()
    // Draw the same rolls even for custom roofs so the rest of town stays put.
    const chiller = !narrow && rand() < 0.83
    const reservoir = !narrow && detail > 0.55 && rand() < 0.53
    if (peak) return beaconRoof(x, h, z, solid, place)
    // Leave space for the first rescue above the starting web line.
    const roofX = x === -15 && z === -15 ? x - 6 : x + dx
    place(detail < 0.26 ? 'Reservoir' : detail < 0.62 ? 'Access' : 'Chiller', roofX, h, z + dz)
    if (chiller) place('Chiller', x - dx, h, z - dz)
    if (reservoir) place('Reservoir', x + dx, h, z - dz)
  }

  for (let x = -105; x <= 105; x += 30) {
    for (let z = -105; z <= 105; z += 30) {
      const fixed = downtown[(z + 45) / 30]?.[(x + 45) / 30]
      const style = x === 15 && z === -15 ? 0 : Math.floor(rand() * 6)
      const high = () => Math.floor(rand() * 34) + 11
      if (fixed || rand() < 0.56) {
        tower(x, z, 20, 20, fixed ?? high(), style)
      } else {
        const alleyX = rand() > 0.5
        for (const s of [-1, 1]) {
          tower(
            x + (alleyX ? 6 * s : 0),
            z + (alleyX ? 0 : 6 * s),
            alleyX ? 8 : 20,
            alleyX ? 20 : 8,
            high(),
            (style + s + 6) % 6,
          )
        }
      }
      if (rand() < 0.6) place('Laurel', x - 11, 0, z + 6)
      if (rand() < 0.75) place('Lamp', x + 6, 0, z - 11.12)
      if (rand() < 0.55) place('Taxi', x + 12.8, 0, z - 6, rand() < 0.5 ? 0 : Math.PI)
    }
  }
  for (const [x, y, z] of [
    [-30, 9, 15],
    [30, 12, 45],
    [-30, 13, -45],
  ]) {
    bridges.push({ x, y, z })
    solid(x, y, z, 10, 1, 6)
  }
  // Preserve downtown's original random stream and all four race routes.
  for (let x = -195; x <= 195; x += 30)
    for (let z = -195; z <= 195; z += 30) {
      if (Math.abs(x) < 120 && Math.abs(z) < 120) continue
      if (Math.abs(x) > 120 && Math.abs(z) < 90) continue
      if (Math.abs(x) < 60 && z < -120) continue
      if (Math.abs(x) < 90 && z === 165) continue
      if (x === -165 && Math.abs(z) === 105) {
        building(x, z, 24, 30, 14, 4)
        continue
      }
      const h =
        z < -120
          ? 24 + Math.floor(rand() * 33)
          : z > 120
            ? 9 + Math.floor(rand() * 17)
            : 12 + Math.floor(rand() * 23)
      tower(x, z, 20, 20, h, Math.floor(rand() * 6))
      if (rand() < 0.6) place('Laurel', x - 11, 0, z + 6)
      if (rand() < 0.42) place('Lamp', x + 6, 0, z - 11)
    }
  viaductLayout(solid)
  skyparkLayout({ solid, building, place })
  const harbor = {}
  quayLayout({ solid, building, land, harbor })
  parkLayout({ solid, building, place })
  land(0, -315, 420, 210)
  land(315, 0, 210, 420)
  land(0, 285, 420, 150)
  const district = { solid, building, place, land }
  zenithLayout(district)
  gardensLayout(district)
  carnivalLayout(district)
  emberLayout(district)
  // Taper the shorelines between the four landmarks. The inner row
  // in each corner is a staircase of sprint jumps along the waterfront.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const coast = sz < 0 ? [7, 7, 6, 6, 5, 4, 3] : [5, 5, 6, 5, 4, 3, 2]
      for (let i = 0; i < coast.length; i++) {
        const x = sx * (225 + i * 30)
        const depth = coast[i] * 30
        land(x, sz * (210 + depth / 2), 30, depth)
        for (let j = 0; j < coast[i]; j++) {
          const z = sz * (225 + j * 30)
          const high = sz < 0 ? 99 : 62
          const h =
            j === 0
              ? (sz < 0 ? 48 : 25) + i * 2
              : Math.round(16 + (high * rand() + 18) * (1 - 0.065 * (i + j)))
          building(x, z, 20, 20, h, Math.floor(rand() * 6))
          place(rand() < 0.38 ? 'Reservoir' : 'Chiller', x + sx * 6, h, z + sz * 6)
          place('Lamp', x - 6, 0, z - 11)
          if ((i + j) % 2) place('Laurel', x + 11, 0, z + 4)
          if (j === 0 && i === 3) place('Beacon', x, h, z - 6)
        }
      }
    }
  const { modules: crowns, additions } = dressBlocks(buildings, boxes, solid)
  indexCity(boxes)
  boxes.rides = createRides()
  return { boxes, buildings, modules, bridges, ground, harbor, crowns, additions }
}

function context(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
function fill(c, color, ...args) {
  c.fillStyle = color
  c.fillRect(...args)
}
function texture(c) {
  const map = new T.CanvasTexture(c.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
function gradient(c, y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function grit(c, rand, count) {
  for (let i = 0; i < count; i++) {
    fill(
      c,
      i % 2 ? '#11162422' : '#ffffee25',
      rand() * c.canvas.width,
      rand() * c.canvas.height,
      rand() * 2 + 0.5,
      rand() * 1.7 + 0.5,
    )
  }
}

const palettes = [
  ['#b87254', '#573542', '#ffd49e'],
  ['#804656', '#572e44', '#ca7770'],
  ['#304766', '#1f2f48', '#71909c'],
  ['#5a6684', '#2e4160', '#b3b7bb'],
  ['#68938e', '#344d60', '#b7d5c5'],
  ['#cf937b', '#714552', '#ffcd95'],
]
// A 6-bay, 12-storey tile. Warm panes also go into an independent emission map.
function facade(style) {
  const [wall, shadow, trim] = palettes[style]
  const c = context(768, 1536),
    glow = context(384, 768)
  fill(c, wall, 0, 0, 768, 1536)
  fill(glow, 'black', 0, 0, 384, 768)
  glow.scale(0.5, 0.5)
  const rand = randomStream(440 + style)
  if (style === 1 || style === 5) {
    for (let row = 0; row < 192; row++)
      for (let k = -1; k < 32; k++) {
        const x = k * 24 + (row % 2) * 12,
          y = row * 8
        fill(c, rand() > 0.5 ? '#2d19372c' : '#e4a6821b', x, y, 23, 7)
        fill(c, '#37192628', x, y + 7, 24, 1)
      }
  }
  const vertical = style === 0 || style === 4
  const w = [71, 74, 118, 91, 79, 87][style],
    h = vertical ? 98 : 78
  for (let y = 0; y < 1536; y += 128) {
    if (!vertical) {
      fill(c, shadow, 0, y, 768, 8)
      fill(c, trim, 0, y + 120, 768, 6)
      fill(c, '#04021f55', 0, y + 126, 768, 2)
    }
    for (let x = 0; x < 768; x += 128) {
      if (vertical) {
        fill(c, shadow, x, y, 27, 128)
        fill(c, trim, x + 3, y, 14, 128)
        fill(c, wall, x + 7, y, 9, 128)
      }
      const px = x + (128 - w) / 2 + (vertical ? 10 : 0),
        py = y + (128 - h) / 2
      fill(c, '#15153342', px - 6, py - 5, w + 15, h + 21)
      fill(c, shadow, px - 5, py - 5, w + 10, h + 12)
      fill(c, '#1c213a', px - 2, py - 1, w + 5, h + 3)
      fill(c, gradient(c, py, h, '#697998', '#33435e', '#1e2945'), px, py, w, h)
      const lights = ['#ffb879', '#ff9760', '#ffda92', '#f9a274', '#ffd6a8', '#ffb581']
      const lit = rand() < 0.39
      if (lit) {
        const color = lights[Math.floor(rand() * lights.length)]
        const blind = rand() < 0.69 ? Math.floor(rand() * h * 0.68) : 0
        for (const ctx of [c, glow]) {
          fill(ctx, color, px, py + blind, w, h - blind)
          fill(
            ctx,
            gradient(ctx, py + blind, h - blind, '#ffe89740', '#6b1e384f'),
            px,
            py + blind,
            w,
            h - blind,
          )
          if (rand() < 0.45) fill(ctx, '#32193562', px, py + h * 0.76, w * 0.27, h * 0.24)
        }
        paintRoom(c, glow, px, py + blind, w, h - blind, style * 72 + (6 * y) / 128 + x / 128)
      } else {
        fill(c, rand() > 0.5 ? '#dda89425' : '#90b9c516', px, py, w, h)
      }
      for (const ctx of [c, glow]) {
        fill(ctx, '#212943', px + w / 2 - 2, py, 4, h)
        if (style !== 2) fill(ctx, '#212943', px, py + h * 0.3, w, 3)
        if (style === 0) fill(ctx, '#212943', px, py + h * 0.7, w, 4)
      }
      fill(c, trim, px - 5, py + h + 3, w + 10, 4)
      fill(c, '#110f2755', px - 5, py + h + 7, w + 10, 4)
    }
  }
  grit(c, rand, 22000)
  const material = new T.MeshStandardMaterial({
    ...facadeFinish(w, h, vertical, style),
    map: texture(c),
    emissiveMap: texture(glow),
    emissive: 0xffebc8,
    emissiveIntensity: 0.78,
    vertexColors: true,
  })
  // Mix cool office lights into the existing amber windows. Each illuminated
  // room keeps the blinds, mullions and silhouettes from the source tile.
  const colors = [0xff7591, 0x96a9ff, 0x67fafa, 0x56e0ff, 0xe58bff, 0xff9751]
  material.onBeforeCompile = (shader) => {
    shader.uniforms.night = nightMix
    shader.uniforms.accent = { value: new T.Color(colors[style]) }
    shader.fragmentShader =
      'uniform float night; uniform vec3 accent;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      vec2 cell=floor(vMapUv*vec2(6.,12.));
      float office=step(.46,fract(dot(cell,vec2(.341,.227))+.08));
      vec3 neon=mix(totalEmissiveRadiance*1.26,accent*emissiveColor.r*1.25,office);
      totalEmissiveRadiance=mix(totalEmissiveRadiance,neon,night);`,
      )
  }
  return material
}

// Painted timber at the pier. Offset butt joints across planks and pair the
// fasteners on either side. Colour and bump share the same grain direction.
function boardwalk() {
  const c = context(1024)
  const rand = randomStream(556)
  fill(c, '#29192c', 0, 0, 1024, 1024)
  for (let y = 0; y < 1024; y += 32) {
    const offset = Math.floor(rand() * 8) * 64
    for (let x = offset - 512; x < 1024; x += 512) {
      const plank = ['#98644f', '#906054', '#88595a', '#a06c52', '#86605c'][Math.floor(rand() * 5)]
      fill(c, plank, x + 1, y + 1, 510, 30)
      fill(c, '#ffda9266', x + 1, y + 1, 510, 1.5)
      for (let i = 0; i < 85; i++) {
        const start = rand() * 488
        fill(
          c,
          i % 3 ? '#55223931' : '#ffe5a223',
          x + 1 + start,
          y + 2 + rand() * 27,
          Math.min(508 - start, 25 + rand() * 88),
          rand() * 1.3,
        )
      }
      for (const end of [10, 502])
        for (const v of [8, 24]) {
          fill(c, '#e0aa77', x + end, y + v, 3, 4)
          fill(c, '#322034', x + end, y + v, 3, 3)
        }
    }
  }
  grit(c, rand, 12000)
  const map = texture(c)
  return new T.MeshPhongMaterial({ map, bumpMap: map, bumpScale: 0.018, shininess: 12, specular: 0x2d1c18 })
}

function streetSurface() {
  const c = context(1024)
  fill(c, '#363e57', 0, 0, 1024, 1024)
  fill(c, '#23283e', 96, 96, 832, 832)
  for (let x = 100; x <= 892; x += 36)
    for (let y = 100; y <= 892; y += 36) {
      fill(c, '#707d94', x, y, 35, 35)
      fill(c, '#8994a3', x, y, 35, 1)
    }
  c.translate(512, 512)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    fill(c, '#c0bdbb', -414, -414, 828, 3)
    fill(c, '#aeb6b7', -414, -414, 3, 828)
    // Each edge of this block contains half a road.
    for (let y = -394; y <= 350; y += 744) {
      for (let x = -507; x < -431; x += 18) fill(c, '#c5c7ce', x, y, 10, 44)
    }
    fill(c, '#e8ba69', -510, -327, 3, 654)
    fill(c, '#b7b7c7', -501, -339, 71, 4)
    for (let y = -307; y < 320; y += 89) fill(c, '#a9aab9', -433, y, 3, 46)
    const g = c.createLinearGradient(0, -425, 0, -295)
    g.addColorStop(0, '#171a2c00')
    g.addColorStop(1, '#171a2c45')
    fill(c, g, -336, -415, 672, 96)
  }
  c.resetTransform()
  const rand = randomStream(33)
  grit(c, rand, 42000)
  return paving(c, texture(c), rand, true)
}

const brands = [
  ['NIGHT OWL', '#416c79', '#8ce8d8'],
  ['SUNBEAM', '#8e4150', '#ffc084'],
  ['ORBIT', '#444674', '#ffa1bb'],
  ['THE GROVE', '#23706a', '#ffdc9b'],
]
// Canvas rows run opposite to the texture's V coordinate.
const shopLight = (row) => brands[3 - (row % 4)][2]
function storefronts() {
  const c = context(1024, 1024)
  const rand = randomStream(795)
  brands.forEach(([name, fascia, light], i) => {
    const y = i * 256
    fill(c, '#27324c', 0, y, 1024, 256)
    for (let k = 0; k < 8; k++) {
      const x = k * 128
      fill(c, gradient(c, y + 65, 160, '#464e65', light, '#855c58'), x + 7, y + 68, 114, 167)
      for (let n = 0; n < 10; n++) {
        const h = rand() * 52
        fill(c, '#28314b6e', x + 7 + 10 * n, y + 226 - h, 9, h)
      }
      fill(c, '#29364c', x, y + 102, 128, 7)
      fill(c, '#222639', x + 60, y + 63, 5, 172)
    }
    fill(c, fascia, 0, y + 6, 1024, 53)
    fill(c, light, 0, y + 54, 1024, 3)
    fill(c, '#252239', 307, y, 410, 64)
    c.fillStyle = light
    c.textAlign = 'center'
    c.font = 'bold 46px sans-serif'
    c.fillText(name, 512, y + 48)
    for (let x = 0; x < 1024; x += 32) {
      if (x > 290 && x < 701) continue
      fill(c, light, x + 6, y + 24, 15, 10)
    }
  })
  const map = texture(c)
  const shop = new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffe6c1 })
  shop.onBeforeRender = () => {
    shop.emissiveIntensity = 0.5 + 0.7 * nightMix.value
  }
  return shop
}

// Bake all the light spilling onto the pavement into one low-res city map.
// Its second UV set stays fixed while the wet asphalt texture repeats.
function pavementAtlas(lights) {
  const c = context(1024)
  fill(c, '#000', 0, 0, 1024, 1024)
  c.scale(1024 / CITY_WIDTH, 1024 / CITY_WIDTH)
  c.translate(HALF_CITY, HALF_CITY)
  c.globalCompositeOperation = 'lighter'
  for (const [x, z, w, d, color] of lights) {
    c.save()
    c.translate(x, z)
    c.scale(w, d)
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    glow.addColorStop(0, color)
    glow.addColorStop(1, color + '00')
    fill(c, glow, -1, -1, 2, 2)
    c.restore()
  }
  const map = texture(c)
  map.channel = 1
  return map
}
function lightPavement({ geometry, material }, map) {
  const { position, uv } = geometry.attributes
  const city = uv.clone()
  for (let i = 0; i < city.count; i++)
    city.setXY(i, 0.5 + position.getX(i) / CITY_WIDTH, 0.5 - position.getZ(i) / CITY_WIDTH)
  geometry.setAttribute('uv1', city)
  material.emissive.set(0xffffff)
  material.emissiveMap = map
  material.onBeforeRender = () => {
    material.emissiveIntensity = 0.23 * nightMix.value
  }
}

// Batch architectural faces by material. Vertex tint suggests cooler shadow at street level.
function architecture(scene, { buildings, bridges, ground, modules, additions }) {
  const batches = new Map()
  const lights = modules.Lamp.map(({ x, z }) => [x, z, 6, 6, '#ffd485'])
  for (const { x, z, rotation } of modules.Taxi) {
    const front = Math.cos(rotation)
    lights.push([x, z + front * 3.4, 2.5, 5, '#ffecb6'], [x, z - front * 2.2, 2, 2, '#fc4066'])
  }
  const walls = districtWalls()
  walls[0] = palettes.map((_, i) => facade(i))
  const shops = districtShops()
  shops[0] = storefronts()
  const roofs = roofMaterials(),
    roof = roofs[0],
    street = streetSurface(),
    timber = boardwalk()
  timber.name = 'Boardwalk'
  roof.vertexColors = true
  const roofTints = [
    [1, 1, 1],
    [1.98, 1.57, 1.05],
    [0.76, 1.16, 1.18],
    [1.34, 0.87, 0.95],
    [1.33, 0.81, 0.7],
    [0.69, 0.94, 1.33],
    [1.05, 1.59, 1.1],
    [2, 1.23, 1.27],
    [1.04, 0.79, 0.72],
  ]
  const stone = new T.MeshLambertMaterial({ color: 0x9498a9 })
  const dark = new T.MeshLambertMaterial({ color: 0x414865 })
  const gold = new T.MeshBasicMaterial({ color: 0xffaf6a })
  function draw(geometry, material) {
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material).push(geometry)
  }
  function beam(mat, x, y, z, w, h, d) {
    draw(new T.BoxGeometry(w, h, d).translate(x, y, z), mat)
  }
  function plane(mat, x, y, z, w, h, u, v, yaw = null, offset = 0, district = 0) {
    const g = new T.PlaneGeometry(w, h)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v + offset)
    if (yaw === null) g.rotateX(-Math.PI / 2)
    else {
      g.setAttribute(
        'color',
        new T.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0.49, 0.51, 0.68, 0.49, 0.51, 0.68], 3),
      )
      g.rotateY(yaw)
    }
    if (mat.userData.roof) {
      dressRoof(g, district, x, y, z, w, h)
      g.setAttribute('color', new T.Float32BufferAttribute(Array(4).fill(roofTints[district]).flat(), 3))
    }
    draw(g.translate(x, y, z), mat)
  }
  for (const { x, z, w, d, dock } of ground) {
    if (dock && z > 360) plane(timber, x, 0, z, w, d, w / 9, d / 9)
    else plane(dock ? roof : street, x, 0, z, w, d, w / (dock ? 12 : 30), d / (dock ? 12 : 30))
    for (const s of [-1, 1]) {
      beam(dark, x + s * (w / 2 - 0.15), -1.1, z, 0.3, 2.17, d)
      beam(dark, x, -1.1, z + s * (d / 2 - 0.15), w, 2.17, 0.3)
      if (dock) beam(gold, x + s * (w / 2 - 0.22), 0.013, z, 0.25, 0.02, d)
    }
  }
  beaconTrim({ draw, beam, dark, stone, gold })
  const masses = buildings.concat(additions)
  structuralDetails(scene, masses)
  for (const { x, z, w, d, h: height, style, district, variant, y = 0 } of masses) {
    const h = y + height
    const mid = y + height / 2
    const mat = walls[district][district ? variant : style]
    const v = Math.max(1, Math.round(height / 3)) / 12
    plane(mat, x, mid, z + d / 2, w, height, w >= 16 ? 1 : 0.5, v, 0)
    plane(mat, x, mid, z - d / 2, w, height, w >= 16 ? 1 : 0.5, v, Math.PI)
    plane(mat, x + w / 2, mid, z, d, height, d >= 16 ? 1 : 0.5, v, Math.PI / 2)
    plane(mat, x - w / 2, mid, z, d, height, d >= 16 ? 1 : 0.5, v, -Math.PI / 2)
    if (!y && d >= 20 && w >= 18 && d <= 22) {
      const shop = shops[district]
      const glow = (row) => (district ? districtShopLight(district, row) : shopLight(row))
      const sign = style % 2 ? -1 : 1
      lights.push(
        [x, z + sign * (d / 2 + 0.5), 11, 5, glow(style)],
        [x - sign * (w / 2 + 0.5), z, 5, 11, glow(style + 1)],
      )
      plane(
        shop,
        x,
        1.68,
        z + sign * (d / 2 + 0.024),
        15.3,
        3.32,
        1,
        0.25,
        sign === 1 ? 0 : Math.PI,
        (style % 4) / 4,
      )
      plane(
        shop,
        x - sign * (w / 2 + 0.024),
        1.68,
        z,
        15.3,
        3.32,
        1,
        0.25,
        (-sign * Math.PI) / 2,
        ((style + 1) % 4) / 4,
      )
    }
    plane(roofs[district], x, h, z, w, d, w / 10, d / 10, null, 0, district)
    beam(dark, x, h - 0.39, z, w + 0.095, 0.23, d + 0.095)
    beam(stone, x, h - 0.15, z, w + 0.18, 0.23, d + 0.18)
    beam(dark, x, y + 0.2, z, w + 0.08, 0.4, d + 0.08)
    for (const s of [-1, 1]) {
      beam(stone, x, h, z + s * (d / 2 - 0.16), w, 0.064, 0.32)
      beam(stone, x + s * (w / 2 - 0.16), h, z, 0.32, 0.064, d - 0.64)
      if (x === 15 && z === -15) {
        for (let i = 0; i < 3; i++) {
          const offset = 5.52 + i * 0.54
          beam(dark, x + offset * s, 22, -4.99, 0.49, 43, 0.055)
          beam(gold, x + offset * s, 22, -4.94, 0.12, 41 - i * 5, 0.026)
        }
        beam(gold, x + s * 4.93, 42.83, -4.98, 9.9, 0.14, 0.02)
      }
    }
  }
  for (const { x, y, z } of bridges) {
    beam(dark, x, y + 0.49, z, 10, 0.98, 6)
    plane(roof, x, y + 1, z, 10, 6, 1, 0.6)
    for (const s of [-1, 1]) {
      beam(gold, x, y + 0.6, z + 3 * s, 10, 0.15, 0.04)
      beam(stone, x, y + 0.12, z + 2.99 * s, 10, 0.2, 0.08)
      beam(gold, x, y - 0.003, z + 1.6 * s, 10, 0.02, 0.13)
    }
  }
  for (const x of [133, 148, 163, 178, 193]) {
    lights.push([x, 375.5, 7, 5, '#ffb159'], [x, 387.5, 7, 5, '#ffcb76'])
  }
  lights.push([80, 363, 9, 5, '#68ffeb'], [-105, 363, 9, 5, '#ff6651'])
  const spill = pavementAtlas(lights)
  for (const [mat, geometries] of batches) {
    const mesh = new T.Mesh(mergeGeometries(geometries), mat)
    if (mat === street || mat === timber) lightPavement(mesh, spill)
    mesh.receiveShadow = true
    mesh.castShadow = mat !== street && !mat.isMeshBasicMaterial
    scene.add(mesh)
    for (const geometry of geometries) geometry.dispose()
  }
}

function installKit(scene, kit, modules) {
  const contacts = []
  const batches = []
  for (const [name, instances] of Object.entries(modules)) {
    const root = kit.getObjectByName(name)
    // Blender roots are spread out for editing; bring each to the origin before instancing.
    root.position.set(0, 0, 0)
    if (name === 'Clock') root.scale.z = 0.19
    root.updateMatrixWorld(true)
    const size = new T.Box3().setFromObject(root).getSize(new T.Vector3())
    if (name !== 'Clock') {
      for (const { x, y, z } of instances) {
        if (name === 'QuayCrane' || (name.startsWith('Cargo') && y > 0)) continue
        contacts.push(
          new T.PlaneGeometry(size.x * 1.65, size.z * 1.65).rotateX(-Math.PI / 2).translate(x, y + 0.009, z),
        )
      }
    }
    const diffuse = [],
      luminous = []
    root.traverse((part) => {
      if (!part.isMesh) return
      const g = part.geometry.clone().applyMatrix4(part.matrixWorld)
      const m = part.material,
        lit = m.emissive.getHex() !== 0
      const color = lit ? m.emissive : m.color
      if (!lit) packFinish(g, m)
      const values = new Float32Array(g.attributes.position.count * 3)
      for (let j = 0; j < values.length; j += 3) color.toArray(values, j)
      g.setAttribute('color', new T.BufferAttribute(values, 3))
      if (g.attributes.uv) g.deleteAttribute('uv')
      ;(lit ? luminous : diffuse).push(g)
    })
    for (const group of [diffuse, luminous]) {
      if (!group.length) continue
      const material = group === diffuse ? kitMaterial() : new T.MeshBasicMaterial({ vertexColors: true })
      const mesh = new T.InstancedMesh(mergeGeometries(group), material, instances.length)
      instances.forEach(({ x, y, z, rotation }, i) =>
        mesh.setMatrixAt(i, new T.Matrix4().makeRotationY(rotation).setPosition(x, y, z)),
      )
      mesh.castShadow = mesh.receiveShadow = group === diffuse
      mesh.name = name
      batches.push(mesh)
      scene.add(mesh)
      for (const g of group) g.dispose()
    }
  }
  const c = context(64)
  const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, '#100e26ee')
  fade.addColorStop(0.61, '#17163170')
  fade.addColorStop(1, '#17163100')
  fill(c, fade, 0, 0, 64, 64)
  const shade = new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false })
  scene.add(new T.Mesh(mergeGeometries(contacts), shade))
  return kitVisibility(batches)
}

// A small flock circles high above the rooftops. One dynamic buffer for all wings.
function flock(scene) {
  const geometry = new T.BufferGeometry()
  const vertices = new T.BufferAttribute(new Float32Array(12 * 6 * 3), 3)
  geometry.setAttribute('position', vertices)
  const birds = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: 0x322238, side: T.DoubleSide }))
  birds.frustumCulled = false
  scene.add(birds)
  let time = 0
  return (dt) => {
    time += dt
    for (let i = 0; i < 12; i++) {
      const t = 0.17 * time - i * 0.091,
        radius = 28 + Math.sin(i * 17) * 5
      const a = Math.cos(t),
        b = Math.sin(t)
      const x = a * radius - 13,
        z = b * radius - 12,
        y = 49 + 2 * Math.cos(i) + 1.4 * Math.sin(t * 2)
      const lift = 0.34 * Math.sin(time * 13 + i * 4)
      for (let j = 0; j < 2; j++) {
        const index = i * 6 + j * 3
        vertices.setXYZ(index, x - 0.28 * b, y, z + 0.28 * a)
        vertices.setXYZ(index + 1, x + 0.28 * b, y, z - 0.28 * a)
        vertices.setXYZ(index + 2, x + (j - 0.5) * 1.52 * a, y + lift, z + (j - 0.5) * 1.52 * b)
      }
    }
    vertices.needsUpdate = true
  }
}

export async function createWorld(scene) {
  const layout = cityLayout()
  const [kit, harbor, crowns, rides] = await Promise.all(
    ['city', 'harbor', 'crowns', 'rides'].map((name) =>
      new GLTFLoader().loadAsync(asset('models/' + name + '.glb')),
    ),
  )
  architecture(scene, layout)
  const detail = architectureArt(scene, layout)
  murals(scene, layout.buildings)
  const visibleKit = installKit(scene, kit.scene, layout.modules)
  installKit(scene, harbor.scene, layout.harbor)
  installKit(scene, crowns.scene, layout.crowns)
  const life = createLife(scene, layout, kit.scene)
  viaductScene(scene)
  skyparkScene(scene)
  parkScene(scene)
  zenithScene(scene)
  const gardens = gardensScene(scene)
  const carnival = carnivalScene(scene, layout.boxes.rides, rides.scene)
  const ember = emberScene(scene)
  const overhead = flock(scene)
  const perched = rooftopPigeons(scene)
  return {
    boxes: layout.boxes,
    map: { ground: layout.ground, buildings: layout.buildings },
    update(dt, position, effects, camera) {
      visibleKit(camera, effects)
      detail(position, effects)
      life(dt, position, effects)
      gardens(dt, position)
      carnival(dt, position)
      ember(dt, position)
      overhead(dt)
      perched(dt, position)
    },
  }
}
