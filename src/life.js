import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { HALF_CITY } from './bounds.js'
import { nightMix } from './night.js'
import { streetSounds } from './sound.js'
import { kitMaterial, packFinish } from './environment.js'

// Painted road centres fall on the 30 m grid. Each route turns in its own
// intersections, clear of fast-travel landings, parked cabs and the quay.
const blocks = [
  [-60, -60, 0, 0],
  [30, -90, 90, 0],
  [-90, 30, 0, 90],
  [30, 30, 90, 90],
  [-90, -180, -30, -90],
  [0, -180, 90, -120],
  [-90, 120, 90, 180],
  [-180, 150, -120, 180],
  [120, 120, 180, 180],
  [-180, -390, -60, -240],
  [-30, -390, 30, -240],
  [60, -390, 180, -240],
  [-180, 240, -60, 330],
  [-30, 240, 60, 330],
  [90, 240, 180, 330],
  [-390, -180, -360, 180],
  [-270, -180, -240, 180],
  [240, -180, 300, 180],
  [330, -180, 390, 180],
]
const R = 3.2,
  lane = 0.7,
  bend = R * Math.PI * 0.5
export const cabScale = 0.72
function circuit([x, z, right, bottom]) {
  const w = right - x - 2 * lane,
    h = bottom - z - 2 * lane
  const path = []
  let length = 0
  const add = (x, z, dx, dz, distance) => {
    path.push({ x, z, dx, dz, distance, offset: length })
    length += distance + bend
  }
  add(x + lane + R, z + lane, 1, 0, w - 2 * R)
  add(right - lane, z + lane + R, 0, 1, h - 2 * R)
  add(right - lane - R, bottom - lane, -1, 0, w - 2 * R)
  add(x + lane, bottom - lane - R, 0, -1, h - 2 * R)
  function at(m, out) {
    const d = m % length
    let side = path[0]
    for (let i = 1; i < 4 && path[i].offset <= d; i++) side = path[i]
    const along = d - side.offset,
      t = Math.max(0, (along - side.distance) / R)
    const ca = Math.cos(t),
      sa = Math.sin(t)
    const u = Math.min(along, side.distance) + R * sa,
      v = R * (1 - ca)
    out.x = side.x + side.dx * u - side.dz * v
    out.z = side.z + side.dz * u + side.dx * v
    out.dx = side.dx * ca - side.dz * sa
    out.dz = side.dz * ca + side.dx * sa
    return out
  }
  return { length, at }
}
export const routes = blocks.map(circuit)

// A single instanced colour stream holds the vehicle paint and fade.
// Emissive bulbs are merged into the opaque body to keep a single draw.
function vehicle(parts, count, name, mat = new T.MeshLambertMaterial({ vertexColors: true })) {
  const geo = mergeGeometries(parts)
  const paint = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  paint.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('paint', paint)
  const surface = mat.onBeforeCompile
  mat.onBeforeCompile = (shader, renderer) => {
    surface.call(mat, shader, renderer)
    shader.vertexShader =
      'attribute vec4 paint;attribute vec2 livery;varying vec2 carLight;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
    #include <color_vertex>
    vColor.rgb*=mix(vec3(1.),paint.rgb,livery.r);
    carLight=vec2(livery.g,paint.a);`,
      )
    shader.fragmentShader =
      'varying vec2 carLight;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    // Clear the camera's path without an abrupt pop or transparent sorting.
    if(carLight.y < 1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>carLight.y)discard;
    outgoingLight += diffuseColor.rgb*carLight.x;
    #include <opaque_fragment>`,
      )
  }
  const mesh = new T.InstancedMesh(geo, mat, count)
  mesh.name = name
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.count = 0
  return mesh
}
function colorPart(geo, tint, enamel = 0, light = 0) {
  const n = geo.attributes.position.count
  const rgb = new Float32Array(n * 3),
    finish = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    tint.toArray(rgb, i * 3)
    finish[2 * i] = enamel
    finish[2 * i + 1] = light
  }
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
  geo.setAttribute('livery', new T.BufferAttribute(finish, 2))
  geo.deleteAttribute('uv')
  return geo
}
function setVehicle(mesh, matrix, tint, fade = 1) {
  const index = mesh.count++
  mesh.setMatrixAt(index, matrix)
  mesh.geometry.attributes.paint.setXYZW(index, tint.r, tint.g, tint.b, fade)
}
function finishBatch(mesh) {
  mesh.visible = !!mesh.count
  mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.paint.needsUpdate = true
}

// Painted pools on the paving keep headlights and contact shadows readable
// from 100 metres up. The plane follows the exact same matrices as the cars.
function pools(cabs) {
  const g = new T.PlaneGeometry(4.3, 10).rotateX(-Math.PI / 2).translate(0, 0.036, 1.55)
  g.setAttribute('paint', cabs.geometry.attributes.paint)
  const mat = new T.ShaderMaterial({
    uniforms: { night: nightMix },
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec4 paint; varying vec2 tex; varying float opacity;
    void main(){
      tex=position.xz;opacity=paint.a;
      gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader: `uniform float night;varying vec2 tex;varying float opacity;
    void main(){
      float shadow=1.-smoothstep(.65,1.25,length(tex*vec2(.85,.4)));
      vec2 p=vec2(abs(tex.x)-.52,tex.y);
      float front=max(0.,1.-length(vec2(p.x/(.48+.11*p.y),(p.y-2.)*.225)));
      float brake=max(0.,1.-length((p+vec2(0.,2.))*vec2(1.2,.87)));
      float beam=(front+.85*brake)*(.23+.44*night);
      vec3 light=mix(vec3(1.,.066,.014),vec3(1.,.78,.36),step(0.,p.y));
      gl_FragColor=vec4(mix(vec3(.012,.008,.03),light,min(1.,beam*2.)),opacity*max(.71*shadow,beam));
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.InstancedMesh(g, mat, cabs.instanceMatrix.count)
  mesh.name = 'Cab lights'
  mesh.frustumCulled = false
  mesh.instanceMatrix = cabs.instanceMatrix
  return mesh
}

function traffic(scene, kit) {
  const taxi = kit.getObjectByName('Taxi')
  taxi.position.set(0, 0, 0)
  taxi.updateMatrixWorld(true)
  const parts = []
  taxi.traverse((m) => {
    if (!m.isMesh) return
    const mat = m.material
    const paint = mat.name === 'honey' || mat.name === 'ochre'
    const color = paint ? new T.Color().setScalar(mat.name === 'honey' ? 1 : 0.64) : mat.color
    const part = m.geometry.clone().applyMatrix4(m.matrixWorld)
    packFinish(part, mat)
    parts.push(colorPart(part, color, +paint, mat.emissive.getHex() ? 0.7 : 0))
  })
  const tones = [0xffb31c, 0x008d9b, 0xffb226, 0xeca29b, 0x5f9bcb, 0xfaf2de].map((v) => new T.Color(v))
  const fleet = routes.flatMap(({ at, length }, i) => {
    const count = Math.round(length / 54)
    return Array.from({ length: count }, (_, j) => ({
      at,
      start: ((j + ((i * 0.67 + 0.09) % 1)) * length) / count,
      speed: 7.5 + (i % 5),
      tint: tones[(i + j) % tones.length],
    }))
  })
  const cars = vehicle(parts, fleet.length, 'Evening traffic', kitMaterial())
  const light = pools(cars)
  scene.add(cars, light)
  const matrix = new T.Matrix4(),
    pose = {}
  return (time, p) => {
    let closest = Infinity
    cars.count = 0
    for (const car of fleet) {
      const { x, z, dx, dz } = car.at(time * car.speed + car.start, pose)
      const range = Math.hypot(p.x - x, p.y - 0.55, p.z - z)
      closest = Math.min(closest, range)
      if (range > 195 || range < 3.2) continue
      const fade = T.MathUtils.smoothstep(range, 3.2, 5.5) * (1 - T.MathUtils.smoothstep(range, 155, 195))
      const s = cabScale
      matrix.set(s * dz, 0, s * dx, x, 0, s, 0, 0.008, -s * dx, 0, s * dz, z, 0, 0, 0, 1)
      setVehicle(cars, matrix, car.tint, fade)
    }
    light.count = cars.count
    light.visible = !!cars.count
    finishBatch(cars)
    return closest
  }
}

// Express trains cross the bays on causeways beyond the reach of silk.
// Repeated pier spans and illuminated coaches take two draws for both lines.
const offshore = HALF_CITY + 73
function railway(scene) {
  const parts = []
  const box = (tint, x, y, z, w, h, d, paint = 0, lit = 0) => {
    const geo = new T.BoxGeometry(w, h, d).translate(x, y, z)
    parts.push(colorPart(geo, new T.Color(tint), paint, lit))
  }
  const navy = 0x15213c,
    steel = 0x455677,
    stone = 0x9296a0
  box(navy, 0, -0.55, 0, 28.03, 1.1, 8.7)
  box(steel, 0, -1.64, 0, 28.03, 1.35, 6.2)
  box(stone, 0, -13, 0, 2.2, 21.4, 4.6)
  box(steel, 0, -3.2, 0, 5, 2, 6.8)
  box(steel, 0, -16.86, 0, 2.7, 1.05, 5.1)
  box(0xffad71, 0, -17.12, 0, 2.75, 0.17, 5.15, 0, 1.35)
  box(navy, 0, -20, 0, 6.5, 5, 8)
  for (const s of [-1, 1]) {
    box(0xffc178, 0, -0.41, s * 4.37, 28, 0.12, 0.08, 0, 1.8)
    box(steel, 0, -0.03, s * 3.1, 28, 0.2, 0.25)
    box(steel, 0, -0.03, s * 1.1, 28, 0.2, 0.25)
    box(steel, 0, -9.04, s * 2.31, 1.15, 10.05, 0.1)
    box(0x6fdfff, 0, -4.28, s * 2.5, 1.65, 0.34, 1, 0, 2)
    const strut = new T.BoxGeometry(0.89, 9.68, 4.2).rotateZ(-s * 0.9).translate(s * 4.55, -5, 0)
    parts.push(colorPart(strut, new T.Color(0x54607c)))
    box(steel, 0, 1.47, s * 4.08, 0.17, 3, 0.17)
    box(0xffcf81, 0, 3.06, s * 4.08, 0.27, 0.29, 0.27, 0, 1.8)
  }
  const deck = vehicle(parts, 54, 'Estuary line')
  scene.add(deck)
  parts.length = 0
  box(navy, 0, 0.38, 0, 12.7, 0.58, 2.32)
  box(0xffffff, 0, 1.64, 0, 13.1, 2.25, 3.1, 1)
  box(navy, 0, 2.05, 0, 13.22, 1.23, 3.2)
  box(0xf6e1d2, 0, 2.84, 0, 12.94, 0.41, 2.88)
  box(steel, 0, 3.13, 0, 6.6, 0.34, 1.8)
  for (const side of [-1, 1]) {
    box(0xffdfb8, 0, 1.24, side * 1.56, 13.18, 0.17, 0.04, 0, 0.7)
    box(0xffefbc, 6.56, 0.99, side * 0.98, 0.07, 0.32, 0.4, 0, 3)
    box(0xff3547, -6.56, 0.99, side * 0.98, 0.07, 0.32, 0.4, 0, 2)
    for (const end of [-1, 1]) box(steel, end * 4.3, 0.34, side * 1.16, 2.4, 0.59, 0.34)
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 1.23
      if (i === 2 || i === 7) {
        box(steel, x, 1.67, side * 1.62, 1.23, 2.21, 0.09)
        box(0xbaf0ff, x, 2.06, side * 1.69, 0.83, 0.74, 0.06, 0, 0.65)
        box(navy, x, 1.67, side * 1.73, 0.068, 2.21, 0.08)
      } else box(0xffce89, x, 2.06, side * 1.6, 1.03, 0.82, 0.07, 0, i % 3 ? 1.15 : 0.35)
    }
  }
  const train = vehicle(parts, 24, 'Estuary express')
  scene.add(train)
  const m = new T.Matrix4(),
    cream = new T.Color(0xf5d85b),
    red = new T.Color(0xcd314a),
    blue = new T.Color(0x159ea8)
  return (time, p) => {
    const z = Math.sign(p.z) * offshore
    train.count = deck.count = 0
    let nearest = Infinity
    if (Math.abs(p.z) > 92) {
      const center = Math.round(p.x / 28)
      for (let i = -26; i <= 26; i++) setVehicle(deck, m.makeTranslation((center + i) * 28, 18, z), cream)
      for (const dir of [-1, 1]) {
        const x = (time * 27 + (dir > 0 ? 0 : 195)) * dir
        const first = x + 450 * Math.round((p.x - x) / 450)
        for (let j = -1; j <= 1; j++)
          for (let k = 0; k < 4; k++) {
            const along = first + j * 450 - dir * k * 13.45
            if (Math.abs(along - p.x) > 480) continue
            const dist = Math.hypot(along - p.x, p.y - 19, p.z - z - dir * 2.09)
            nearest = Math.min(nearest, dist)
            m.makeRotationY(dir === 1 ? 0 : Math.PI).setPosition(along, 18, z + dir * 2.09)
            setVehicle(train, m, dir === 1 ? red : blue)
          }
      }
    }
    finishBatch(train)
    finishBatch(deck)
    return nearest
  }
}

// Motion on the existing hand-drawn neon billboards. A light traces the
// border of each advertisement while a reflection sweeps over its glass.
function advertisements(scene, clock) {
  const mesh = scene.getObjectByName('District signs')
  if (!mesh) return
  const geometry = mesh.geometry
  const phase = new Float32Array(geometry.attributes.position.count)
  for (let i = 0; i < phase.length; i++) phase[i] = (Math.floor(i / 4) * 0.618) % 1
  geometry.setAttribute('phase', new T.BufferAttribute(phase, 1))
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.vertexShader =
      'attribute float phase;varying float timing;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    timing=phase;`,
      )
    shader.fragmentShader =
      'uniform float clock; varying float timing;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 pane=fract(vMapUv*vec2(3.,2.));
    float t=clock+timing*11.;
    float sweep=abs(pane.x+.36*pane.y-fract(.131*t)*3.6+.38);
    outgoingLight+=vec3(.36,.64,.83)*.19*(1.-smoothstep(.0,.08,sweep));
    float edge=atan(pane.y-.5,pane.x-.5)*.31831-.37*t;
    float spark=pow(max(.0,cos(edge*6.28318)),8.);
    outgoingLight*=1.+.85*spark+.1*sin(2.2*t);
    #include <opaque_fragment>`,
      )
  }
}

function vents(scene, layout, clock) {
  const coords = [],
    seed = []
  const sources = layout.modules.Chiller.filter((v, i) => i % 3 === 0 || Math.abs(v.x) + Math.abs(v.z) < 60)
  for (const [i, { x, y, z }] of sources.entries()) {
    for (let j = 0; j < 12; j++) {
      coords.push(x + (j % 2 ? -0.805 : 0.805), y + 1.55, z)
      seed.push(j / 12, (i * 0.617 + j * 0.219) % 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('seed', new T.Float32BufferAttribute(seed, 2))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, night: nightMix },
    vertexShader: `
    attribute vec2 seed;uniform float clock,night;varying vec4 tint;
    void main(){
      float age=fract(clock*.27+seed.x);
      float phase=clock+seed.y*6.28;
      vec3 p=position+vec3(age*(1.6+.71*sin(phase)),age*3.9,age*.76*cos(phase));
      vec4 view=viewMatrix*vec4(p,1.);
      float d=-view.z;
      tint=vec4(mix(vec3(.99,.72,.61),vec3(.38,.62,.98),night),
        .138*sin(age*3.14159)*smoothstep(2.,7.,d)*(1.-smoothstep(65.,115.,d)));
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp((310.+age*1560.)/max(1.,d),1.,154.);
      if(tint.a<.002)gl_Position=vec4(3.,3.,3.,1.);
    }`,
    fragmentShader: `varying vec4 tint;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float f=max(0.,1.-dot(q,q));
      gl_FragColor=vec4(tint.rgb,tint.a*f*f*f);
      #include <colorspace_fragment>
    }`,
  })
  const steam = new T.Points(geo, mat)
  steam.name = 'Rooftop steam'
  scene.add(steam)
  return (p, enabled) => {
    steam.visible = enabled
    let nearest = Infinity
    for (const v of sources)
      nearest = Math.min(nearest, (p.x - v.x) ** 2 + (p.z - v.z) ** 2 + (p.y - v.y - 1.6) ** 2)
    return Math.sqrt(nearest)
  }
}

export function createLife(scene, layout, kit) {
  const clock = { value: 0 }
  const fleet = traffic(scene, kit),
    line = railway(scene),
    mist = vents(scene, layout, clock)
  advertisements(scene, clock)
  return (dt, position, effects = true) => {
    const t = (clock.value += dt)
    const cars = fleet(t, position),
      rail = line(t, position),
      vent = mist(position, effects)
    streetSounds(cars, rail, vent)
  }
}
