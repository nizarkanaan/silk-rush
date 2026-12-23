import { asset } from './assets.js'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { basis } from './camera.js'
import { cast, RADIUS } from './collision.js'
import { silkMotion } from './silk.js'

const UP = new Vector3(0, 1, 0)
const RIGHT = new Vector3(1, 0, 0)
const ROLL = new Vector3(0, 0, 1)
const FOOT_HEIGHT = RADIUS - 0.012
const { smoothstep } = MathUtils
const TAU = Math.PI * 2

// Look a fraction of a stride ahead, including when the kick is buffered
// before impact. The input grace period can outlast physical wall contact.
function ahead(p, reach) {
  if (p.n.y !== 1 || p.web) return
  if (p.wall) return cast(p.boxes, p.p, p.wall.normal.clone().negate(), reach, RADIUS)
  const approach = p.v.lengthSq() > 0.01 ? p.v.clone().normalize() : p.facing
  return cast(p.boxes, p.p, approach, reach, RADIUS)
}

// The Blender hierarchy supplies both the pivot locations and rest link lengths.
// Solve for each raised knee in the vertical plane through the hip and ankle.
function legDriver(root, side, index) {
  const id = (side < 0 ? '_L' : '_R') + index
  const hip = root.getObjectByName('Hip' + id)
  const knee = root.getObjectByName('Knee' + id)
  const ankle = root.getObjectByName('Ankle' + id)
  const toe = root.getObjectByName('Toe' + id)
  const foot = hip.position.clone().add(toe.position)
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
  const front = [1, 0.55, -0.38, -1][index]

  return ({
    phase,
    clock,
    walk,
    flight,
    thread,
    brace,
    kickSide,
    age,
    tuck,
    fall,
    planes,
    dive,
    draw,
    glide,
    curl,
    landing,
  }) => {
    const cycle = (phase + offset) % 1
    const lift = Math.max(0, Math.sin(cycle * TAU)) * walk
    const stride = Math.cos(cycle * TAU) * walk
    // The front legs lead out of a jump. On a glancing kick the legs
    // nearest the wall drive through a longer stroke, mirrored on either side.
    const inside = Math.max(0, -side * kickSide)
    const stroke = age - 0.012 * index - inside * 0.027
    const push = smoothstep(stroke, 0, 0.055) * (1 - smoothstep(stroke, 0.055, 0.21))
    span.copy(rest)
    span.x += side * (0.042 * lift - flight * 0.075)
    span.z += stride * 0.104 - Math.max(-0.35, front) * flight * 0.054
    span.y += 0.104 * lift + flight * 0.12
    span.x += side * (0.055 * brace - 0.085 * tuck + 0.06 * fall + 0.065 * push)
    span.z += front * (0.13 * tuck - 0.1 * push - 0.035 * fall)
    span.y += 0.05 * tuck - 0.085 * fall + push * (0.13 * front - 0.19 * inside - 0.045)

    // The front legs reach across the swing while the rear pairs trail.
    // Draw in on the cast, then open against the load as the rope tightens.
    const { weight, zip, pull, flick, rise } = thread
    const ripple = Math.sin(clock * 6 - index * 0.93 + side * 0.85)
    span.x += weight * (side * (0.09 * pull - 0.13 * flick + 0.025 * ripple) + thread.side * front * 0.17)
    span.y += weight * (rise * front * 0.16 - 0.09 * pull + 0.085 * flick + 0.042 * ripple)
    span.z += weight * (0.095 * flick - 0.06 * pull + 0.035 * ripple) * front
    span.x -= side * zip * 0.17
    span.z -= zip * 0.13
    // Spear the front pair into a dive, sweep the rest into the slipstream.
    // Pull the knees in for the fastest part of a flip, then spread to land.
    span.x += side * (draw * 0.08 - dive * 0.12 - curl * 0.1 + landing * 0.12)
    span.z += dive * (index === 0 ? -0.08 : 0.2 + 0.02 * ripple)
    span.z += front * (curl * 0.14 - landing * 0.075)
    span.y += dive * (0.05 + 0.025 * ripple) - curl * 0.09 - landing * 0.12
    // Spread the four pairs to tension the web. The toes drive the inner
    // edge of the sail, so it flexes with the legs through every turn.
    span.x += side * glide * 0.21
    span.y += glide * (0.17 + 0.025 * ripple)
    span.z -= front * glide * 0.09

    // Clip toe targets to the real wall and floor in the animated body's
    // local frame. The knees can fold against a wall while the feet stay put.
    for (const { normal, clearance, plant } of planes) {
      const gap = span.dot(normal) + foot.dot(normal) + clearance
      if (gap < 0) span.addScaledVector(normal, -gap)
      else if (plant) span.addScaledVector(normal, -gap * plant * (0.5 + inside * 0.5))
    }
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
  return rigSpider(root)
}

export function rigSpider(root) {
  const mantle = root.getObjectByName('Mantle')
  const silk = silkMotion(root)
  const restHeight = mantle.position.y
  const legs = [-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => legDriver(root, side, i)))
  root.traverse((object) => {
    if (object.isMesh) object.castShadow = true
  })

  const localUp = new Vector3(),
    inverse = new Quaternion(),
    pitch = new Quaternion()
  let phase = 0,
    clock = 0,
    glide = 0,
    roll = 0,
    walk = 0,
    flight = 0,
    descent = 0,
    dive = 0
  function animate(dt, p) {
    clock += dt
    const { grounded, v, n, facing } = p
    const webKind = p.web?.kind
    const draw = p.web?.charge ?? 0
    // Retain the incoming fall speed across contact, even if the renderer
    // skips the exact simulation tick when the spider touches down.
    descent = grounded ? MathUtils.damp(descent, 0, 13, dt) : smoothstep(-v.y, 6, 28)
    const landing = grounded && n.y === 1 ? descent : 0
    dive = MathUtils.damp(dive, p.diving ? 1 : 0, 16, dt)
    glide = MathUtils.damp(glide, p.gliding ? 1 : 0, 17, dt)
    roll = MathUtils.damp(roll, p.gliding ? p.glideBank * 0.54 : 0, 10, dt)
    const speed = v.length()
    const age = p.leap?.age ?? Infinity
    const reach = p.wall ? 0.6 : Math.max(0.7, speed * 0.095)
    const hit = ahead(p, reach)
    const wall = hit && !hit.normal.y ? hit : null
    // Open the legs and right the body just before impact. Reuse the
    // stride sweep so a fast dive can anticipate a roof as well as a wall.
    const approach = hit && hit.normal.y > 0.55 && v.y < 0 ? 1 - smoothstep(hit.distance, 0, reach) : 0
    const trick = !grounded && !webKind && !hit && !p.wall && p.trick
    const spin = trick ? Math.sin(trick.progress * Math.PI) ** 2 : 0
    const kick = age < 0.28 && !p.launchNormal.y && !wall
    const normal = wall?.normal ?? (kick ? p.launchNormal : null)
    const brace = wall ? 1 - smoothstep(wall.distance, 0, reach) : 0
    const spring = 1 - smoothstep(age, 0.018, 0.23)
    const air = !grounded && !webKind ? 1 - brace - approach : 0
    const fall = smoothstep(-v.y, 1, 12) * air
    const tuck = (1 - smoothstep(Math.abs(v.y), 1, 9)) * air * (1 - spring)
    const target = basis(facing, n)
    const tilt = air * (0.19 * smoothstep(v.y, 0, 10) + 0.17 * spring - 1.14 * dive) - 0.15 * fall
    const angle = Math.atan2(v.y, Math.hypot(v.x, v.z))
    target.multiply(pitch.setFromAxisAngle(RIGHT, MathUtils.lerp(tilt, angle * 0.85, glide)))
    if (p.gliding) target.multiply(pitch.setFromAxisAngle(ROLL, roll))

    // Roll just the character onto the facade. Face along a side slide,
    // or upwards for a head-on hit. Peel off into the outgoing velocity.
    let kickSide = 0
    const floor =
      grounded && n.y === 1
        ? { normal: UP, point: p.p, distance: 0 }
        : normal || fall || webKind
          ? cast(p.boxes, p.p, UP.clone().negate(), 0.65, RADIUS)
          : null
    if (normal) {
      const along = new Vector3(v.x, 3.8, v.z).projectOnPlane(normal).normalize()
      kickSide = along.x * normal.z - along.z * normal.x
      // Split the stance between wall and pavement at the base of a building.
      const bank = floor ? 0.5 + 0.5 * smoothstep(floor.distance, 0, 0.65) : 1
      target.slerp(basis(along, normal), (kick ? spring : brace) * bank)
    }
    if (trick) {
      const turn = trick.sign * TAU * smoothstep(trick.progress, 0, 1)
      target.multiply(pitch.setFromAxisAngle(trick.roll ? ROLL : RIGHT, turn))
    }
    silk.turn(p, target, dt)
    // Limit the speed of a full about-face on cast or release.
    if (webKind || (p.trick && hit) || (silk.pose.weight > 0.15 && !wall && !grounded)) {
      const turn = dt * (webKind ? silk.pose.castRate : 1)
      const angle = root.quaternion.angleTo(target)
      root.quaternion.rotateTowards(target, Math.min(22 * turn, angle * (1 - Math.exp(-22 * turn))))
    } else root.quaternion.slerp(target, 1 - Math.exp(-dt * (wall || landing ? 56 : 30)))
    localUp.copy(UP).applyQuaternion(root.quaternion)
    root.position.copy(p.p).addScaledVector(localUp, -FOOT_HEIGHT)
    inverse.copy(root.quaternion).invert()
    const planes = []
    const behind = kick && age < 0.05 && cast(p.boxes, p.p, normal.clone().negate(), 0.65, RADIUS)
    // The animated abdomen reaches farther than the collision radius.
    // Keep the silk outlet and rear legs in front of a close anchor.
    const anchor = p.web?.target
    const arrival = anchor &&
      anchor.distanceToSquared(p.p) < 1.44 &&
      !(floor && p.web.normal.y === 1) && { point: anchor, normal: p.web.normal }
    for (const hit of [wall || behind, floor, arrival]) {
      if (!hit) continue
      const axis = hit.normal
      const gap = axis.dot(p.p) - axis.dot(hit.point)
      const local = axis.clone().applyQuaternion(inverse)
      // Allow for the long abdomen when the body is pitched into a corner.
      const offset = Math.max(0, 0.33 * Math.abs(local.z) - gap)
      root.position.addScaledVector(axis, offset)
      planes.push({
        normal: local,
        clearance: axis.dot(root.position) - axis.dot(hit.point) + FOOT_HEIGHT,
        plant: hit === behind ? 1 - smoothstep(age, 0.012, 0.05) : 0,
      })
    }

    const pace = Math.min(7.5, speed * 0.21 + 2.8)
    walk = MathUtils.damp(walk, Math.min(speed, 1) * (grounded ? 1 : 0.52 * brace), 22, dt)
    flight = MathUtils.damp(flight, grounded ? 0 : 1 - brace, wall ? 42 : 17, dt)
    phase = (phase + pace * walk * dt) % 1
    const motion = {
      phase,
      clock,
      walk,
      flight,
      thread: silk.pose,
      brace,
      kickSide,
      age,
      tuck,
      fall,
      planes,
      dive: dive * (1 - spin) * (1 - approach),
      draw,
      glide,
      curl: spin * (1 - 0.7 * glide),
      landing,
    }
    for (const pose of legs) pose(motion)
    mantle.position.y =
      restHeight +
      Math.sin(clock * 3.6) * 0.005 +
      Math.sin(phase * TAU * 2) * walk * 0.012 +
      flight * 0.026 -
      brace * 0.022 -
      draw * 0.026 -
      (grounded ? flight * 0.07 + landing * (1 - flight) * 0.04 : 0)
    mantle.rotation.x =
      Math.sin(clock * 2.8) * 0.017 + flight * (0.07 - silk.pose.weight * 0.145) + 0.1 * spring - 0.12 * spin
    mantle.rotation.z = Math.sin(phase * TAU) * walk * 0.044 - kickSide * (brace * 0.1 + spring * 0.18)
    silk.aimAbdomen(dt)
    if (grounded) return n
    if (wall && wall.distance < 0.015) return wall.normal
  }
  return { root, animate, thread: silk.pose }
}
