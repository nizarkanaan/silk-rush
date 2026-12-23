import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3, Matrix4 } from 'three'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { drawRides } from '../src/rideArt.js'
import { cast, contains, support, RADIUS } from '../src/collision.js'
import { rides } from '../src/map.js'
import { Orbit } from '../src/camera.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { aimWeb } from '../src/web.js'
import { cityLayout } from '../src/world.js'
import { carnivalSpot } from '../src/carnival.js'

test('the wheel axle is two climbable zips from Carnival Pier in either view', () => {
  const { boxes } = cityLayout()
  for (const first of [false, true]) {
    const player = new Crawler(boxes)
    player.reset({
      position: new Vector3(...carnivalSpot.xyz),
      forward: new Vector3(...carnivalSpot.dir).normalize(),
      up: UP,
    })
    const camera = new Orbit(player, { sensitivity: 1 })
    camera.first = first
    camera.reset(carnivalSpot.pitch)
    const goal = new Vector3(80, 59.62, 378)
    let nearest = Infinity
    function step(ms, sprint = false) {
      for (let i = 0; i < Math.round((ms * 0.001) / STEP); i++) {
        player.step(STEP, { x: 0, y: Number(sprint), sprint })
        camera.update(STEP)
        nearest = Math.min(nearest, player.p.distanceTo(goal))
      }
    }
    function cross() {
      assert.equal(player.fire('zip', aimWeb(boxes, camera.camera.position, camera.look, player.p)), null)
      step(1200)
      assert.ok(player.grounded && !player.web)
    }
    cross()
    step(1450, true)
    camera.turn(-46, -56)
    step(300)
    cross()
    step(650, true)
    assert.ok(nearest < 1.4)
  }
})

const idle = { x: 0, y: 0 }
const toward = new Vector3(0, 0, 1)

test('moving models use the same transforms as the physical rides', async () => {
  const scene = new Scene()
  const file = await readFile(new URL('../public/models/rides.glb', import.meta.url))
  const kit = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    '',
  )
  const { boxes } = cityLayout()
  const park = boxes.rides
  const update = drawRides(scene, park, kit.scene)
  const count = scene.children.length
  for (const t of [0, 0.8, 6, 13]) {
    park.step(t)
    update()
    assert.equal(scene.children.length, count)
    assert.ok(scene.getObjectByName('Wheel').quaternion.equals(park.wheel.rotation))
    for (const frames of [park.cabins, park.train]) {
      const mesh = scene.getObjectByName(frames[0].name + ' body')
      assert.equal(mesh.count, frames.length)
      frames.forEach((f, i) => {
        const mat = new Matrix4()
        mesh.getMatrixAt(i, mat)
        const expected = new Matrix4().makeRotationFromQuaternion(f.rotation).setPosition(f.center)
        assert.ok(mat.elements.every((v, k) => Math.abs(v - expected.elements[k]) < 0.0001))
      })
    }
  }
})

test('wheel spokes, cabin glass, rim and diagonal legs have depth with actual gaps', () => {
  const { boxes } = cityLayout()
  for (const [x, y, kind] of [
    [80, 87, 'spoke'],
    [81.5, 96.8, 'cabin'],
    [80, 102, 'rim'],
    [67.5, 30.5, 'leg'],
  ]) {
    const eye = new Vector3(x, y, 364)
    const hit = aimWeb(boxes, eye, toward, eye)
    assert.equal(hit.box?.kind, kind, hit.error)
    assert.ok(contains(boxes, hit.point.clone().addScaledVector(toward, 0.1)))
    const clearance = cast(boxes, eye, toward, 40, RADIUS)
    assert.ok(clearance.distance < hit.distance)
  }
  const gap = new Vector3(85.6, 88.5, 364)
  assert.equal(cast(boxes, gap, toward, 35, RADIUS), null)
  assert.equal(aimWeb(boxes, gap, toward, gap).error, 'Aim at a surface')
  const p = new Crawler(boxes)
  p.detach()
  p.p.set(80, 87, 380.92)
  p.v.set(0, 0, 56)
  p.step(STEP, idle)
  assert.ok(p.wall)
  assert.ok(!contains(boxes, p.p, RADIUS))
})

test('a swing follows the hanging cabin and releases without losing speed', () => {
  const p = new Crawler(cityLayout().boxes)
  p.p.set(81.5, 96.8, 360)
  p.forward.copy(toward)
  const hit = aimWeb(p.boxes, p.p, toward, p.p)
  assert.equal(hit.box.kind, 'cabin')
  const frame = hit.box.frame
  const offset = hit.point.clone().sub(frame.center)
  assert.equal(p.fire('swing', hit), null)
  const start = hit.point.clone()
  for (let i = 0; i < 55; i++) p.step(STEP, idle)
  assert.ok(p.web.point.distanceTo(start) > 2)
  assert.ok(p.web.point.distanceTo(offset.add(frame.center)) < 1e-5)
  const before = p.v.clone()
  assert.ok(p.release('swing'))
  assert.ok(p.v.equals(before))
})

test('a zip onto a moving train boards the first car it reaches and carries momentum into the jump', () => {
  const p = new Crawler(cityLayout().boxes)
  const car = p.boxes.rides.train[0]
  const normal = UP.clone().applyQuaternion(car.rotation)
  p.p.set(0, 9, 0.45).applyQuaternion(car.rotation).add(car.center)
  const aim = aimWeb(p.boxes, p.p, normal.clone().negate(), p.p)
  assert.equal(aim.box?.frame, car)
  assert.equal(p.fire('zip', aim), null)
  for (let i = 0; i < 60; i++) p.step(STEP, idle)
  assert.ok(p.boxes.rides.train.includes(p.carrier))
  assert.ok(!p.web && p.grounded)
  assert.ok(!p.outside)
  p.jump()
  assert.ok(!p.grounded && !p.carrier)
  assert.ok(p.v.length() > 19)
})

for (const first of [true, false])
  for (const launch of Object.values(rides)) {
    test(
      launch.name +
        ' supports a zip, a complete circuit and jump in ' +
        (first ? 'first' : 'third') +
        ' person',
      () => {
        const { boxes } = cityLayout()
        const p = new Crawler(boxes)
        p.reset(launch.pose)
        const rig = new Orbit(p, { sensitivity: 1 })
        rig.first = first
        rig.reset(launch.pitch)
        assert.ok(support(boxes, p.p, p.n))
        assert.equal(p.fire('zip', aimWeb(boxes, rig.camera.position, rig.look, p.p)), null)
        const wheel = launch === rides.wheel
        let riding = 0
        for (let i = 0; i < (wheel ? 57 : 36) / STEP; i++) {
          p.step(STEP, idle)
          rig.update(STEP)
          assert.ok(!p.outside && !contains(boxes, p.p, RADIUS))
          if (!(i % 6)) assert.ok(!contains(boxes, rig.camera.position))
          if (i > 150) assert.ok(p.grounded)
          if (p.carrier?.name === (wheel ? 'Wheel' : 'Coaster')) riding += STEP
        }
        assert.ok(riding > (wheel ? 54 : 17))
        assert.ok(p.jump())
        assert.ok(!p.grounded && p.v.length() > 10 && !p.web)
        p.reset(launch.pose)
        p.step(STEP, idle)
        assert.ok(p.p.equals(launch.pose.position) && !p.carrier)
      },
    )
  }

test('grip crosses tilted sleepers and the rotating rim without a seam snag', () => {
  for (const launch of Object.values(rides))
    for (const sign of [-1, 1]) {
      const p = new Crawler(cityLayout().boxes)
      p.reset(launch.pose)
      const rig = new Orbit(p, { sensitivity: 1 })
      rig.reset(launch.pitch)
      assert.equal(p.fire('zip', aimWeb(p.boxes, rig.camera.position, rig.look, p.p)), null)
      for (let i = 0; i < 150; i++) p.step(STEP, idle)
      const part = support(p.boxes, p.p, p.n)
      p.forward.set(0, 0, sign).applyQuaternion(part.rotation).applyQuaternion(part.frame.rotation)
      const start = p.p.clone().sub(part.frame.center).applyQuaternion(part.frame.inverse)
      for (let i = 0; i < 240; i++) {
        p.step(STEP, { x: 0, y: 1, attach: true })
        assert.ok(p.grounded && !p.outside)
      }
      assert.ok(p.p.clone().sub(part.frame.center).applyQuaternion(part.frame.inverse).distanceTo(start) > 11)
    }
})

test('a moving cabin catches a zip and carries a spider all the way around', () => {
  const p = new Crawler(cityLayout().boxes)
  p.reset(rides.wheel.pose)
  p.forward.copy(toward)
  const rig = new Orbit(p, { sensitivity: 1 })
  rig.reset(0.61)
  const hit = aimWeb(p.boxes, rig.camera.position, rig.look, p.p)
  assert.equal(hit.box?.kind, 'cabin')
  assert.equal(p.fire('zip', hit), null)
  for (let i = 0; i < 56 / STEP; i++) {
    p.step(STEP, idle)
    if (i > 155) assert.ok(!p.outside && p.grounded && p.carrier === hit.box.frame)
  }
})
