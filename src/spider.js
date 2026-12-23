import { asset } from './assets.js'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const UP = new Vector3(0, 1, 0)
const TAU = Math.PI * 2

// The Blender hierarchy supplies both the pivot locations and rest link lengths.
// Solve for each raised knee in the vertical plane through the hip and ankle.
function legDriver(root, side, index) {
  const id = (side < 0 ? '_L' : '_R') + index
  const hip = root.getObjectByName('Hip' + id)
  const knee = root.getObjectByName('Knee' + id)
  const ankle = root.getObjectByName('Ankle' + id)
  const upper = knee.position.clone()
  const lower = ankle.position.clone()
  const rest = upper.clone().add(lower)
  const a = upper.length()
  const b = lower.length()
  upper.normalize()
  lower.normalize()
  const span = new Vector3(),
    direction = new Vector3()
  const bend = new Vector3(),
    shin = new Vector3()
  const orientation = new Quaternion()
  const offset = ((index + (side < 0 ? 1 : 0)) % 2) * 0.5 + index * 0.036

  return (phase, walk, flight, silk, zip) => {
    const cycle = (phase + offset) % 1
    const lift = Math.max(0, Math.sin(cycle * TAU)) * walk
    const stride = Math.cos(cycle * TAU) * walk
    const reach = index === 0 ? 1 : index === 1 ? 0.5 : -0.35
    span.copy(rest)
    span.x += side * (0.042 * lift - flight * (0.075 + silk * 0.055 + zip * 0.085))
    span.z += stride * 0.104 - reach * flight * (0.054 + silk * 0.045 + zip * 0.092)
    span.y += 0.104 * lift + flight * (0.12 + silk * 0.07 * reach)
    const distance = MathUtils.clamp(span.length(), Math.abs(a - b) + 0.001, a + b - 0.001)
    direction.copy(span).normalize()
    const along = (a * a - b * b + distance * distance) / (2 * distance)
    const height = Math.sqrt(Math.max(0, a * a - along * along))
    bend.copy(UP).addScaledVector(direction, -direction.y).normalize()
    bend.multiplyScalar(height).addScaledVector(direction, along)
    shin.copy(direction).multiplyScalar(distance).sub(bend).normalize()

    hip.quaternion.setFromUnitVectors(upper, bend.normalize())
    orientation.setFromUnitVectors(lower, shin)
    knee.quaternion.copy(hip.quaternion).invert().multiply(orientation)
    // Keep the foot parallel to the current surface through the contact phase.
    ankle.quaternion.copy(orientation).invert()
  }
}

export async function createSpider() {
  const { scene: root } = await new GLTFLoader().loadAsync(asset('models/spider.glb'))
  const mantle = root.getObjectByName('Mantle')
  const restHeight = mantle.position.y
  const legs = [-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => legDriver(root, side, i)))
  root.traverse((object) => {
    if (object.isMesh) object.castShadow = true
  })

  let phase = 0,
    clock = 0,
    walk = 0,
    flight = 0,
    silk = 0,
    zip = 0
  function animate(dt, speed, grounded, webKind) {
    clock += dt
    const pace = Math.min(7.5, speed * 0.21 + 2.8)
    walk = MathUtils.damp(walk, grounded ? Math.min(speed, 1) : 0, 22, dt)
    flight = MathUtils.damp(flight, grounded ? 0 : 1, 17, dt)
    silk = MathUtils.damp(silk, webKind ? 1 : 0, 14, dt)
    zip = MathUtils.damp(zip, webKind === 'zip' ? 1 : 0, 22, dt)
    phase = (phase + pace * walk * dt) % 1
    for (const pose of legs) pose(phase, walk, flight, silk, zip)
    mantle.position.y =
      restHeight +
      Math.sin(clock * 3.6) * 0.005 +
      Math.sin(phase * TAU * 2) * walk * 0.012 +
      flight * 0.026 -
      (grounded ? flight * 0.075 : 0)
    mantle.rotation.x = Math.sin(clock * 2.8) * 0.017 + flight * (0.15 - silk * 0.225)
    mantle.rotation.z = Math.sin(phase * TAU) * walk * 0.044
  }
  return { root, animate }
}
