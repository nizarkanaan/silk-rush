import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Quaternion, Vector3 as V } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Crawler, STEP, UP } from '../src/movement.js'
import { rigSpider } from '../src/spider.js'
import { aimWeb } from '../src/web.js'

const data = await readFile(new URL('../public/models/spider.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(data).buffer, '')
const dt = 1 / 60
const north = new V(0, 0, -1)

function alignment({ root, thread }, anchor) {
  const tip = root.getObjectByName('SilkOrigin')
  const waist = tip.parent.getWorldPosition(new V())
  assert.ok(thread.from.distanceTo(tip.getWorldPosition(new V())) < 1e-6)
  const tail = thread.from.clone().sub(waist).normalize()
  return tail.dot(anchor.clone().sub(thread.from).normalize())
}

test('silk pays out from the moving spinnerets for swings and zips in every direction', () => {
  const p = new Crawler([])
  const spider = rigSpider(scene.clone())
  const { root, animate, thread } = spider
  const abdomen = root.getObjectByName('Abdomen')
  const tip = root.getObjectByName('SilkOrigin')
  assert.equal(tip.parent, abdomen)
  assert.ok(tip.position.y < 0 && tip.position.z > 0.4)
  for (const kind of ['swing', 'zip']) {
    for (const dir of [north, UP, new V(0, -1, 0), new V(1, 0, 0), new V(-1, 0, 0), new V(0, 0, 1)]) {
      p.reset({ position: new V(0, 25, 0), up: UP, forward: north })
      animate(1, p)
      const point = p.p.clone().addScaledVector(dir, 16)
      p.fire(kind, { point, length: 16 })
      const velocity = p.v.clone()
      for (let i = 1; i <= 20; i++) {
        const old = root.quaternion.clone()
        animate(dt, p)
        assert.ok(old.angleTo(root.quaternion) < 0.39)
        if (i === 5) assert.ok(thread.extension > 0 && thread.extension < 1)
      }
      assert.equal(thread.extension, 1)
      assert.ok(alignment(spider, point) > 0.98)
      assert.ok(new V(0, 0, 1).applyQuaternion(root.quaternion).dot(dir) > 0.8)
      assert.ok(p.forward.equals(north) && p.n.equals(UP) && p.v.equals(velocity))
      p.release(kind)
      animate(0.5, p)
      assert.equal(thread.extension, 0)
      assert.ok(abdomen.quaternion.angleTo(new Quaternion()) < 0.001)
    }
  }
})

test('the spider banks without a flip and moves its joints as a swing passes under the anchor', () => {
  const spider = rigSpider(scene.clone())
  const { root, animate } = spider
  const p = new Crawler([])
  const point = new V(0, 20, 0)
  p.fire('swing', { point, length: 12 })
  const leg = root.getObjectByName('Hip_L0')
  let start, hip
  for (let i = -50; i <= 50; i++) {
    const a = i * 0.022
    p.p.set(12 * Math.sin(a), 20 - 12 * Math.cos(a), 0)
    p.v.set(16 * Math.cos(a), 16 * Math.sin(a), 6)
    const old = root.quaternion.clone()
    animate(i === -50 ? 1 : dt, p)
    if (i === -50) {
      start = root.quaternion.clone()
      hip = leg.quaternion.clone()
    } else assert.ok(root.quaternion.angleTo(old) < 0.08)
    assert.ok(alignment(spider, point) > 0.95)
  }
  assert.ok(root.quaternion.angleTo(start) > 1.8)
  assert.ok(leg.quaternion.angleTo(hip) > 0.04)
})

test('a close zip ends before the spinnerets can cross through the wall', () => {
  const boxes = [{ min: new V(-10, 0, -6), max: new V(10, 20, -5) }]
  const p = new Crawler(boxes)
  const spider = rigSpider(scene.clone())
  p.reset({ position: new V(0, 8, 0.1), up: UP, forward: north })
  spider.animate(1, p)
  p.fire('zip', aimWeb(boxes, p.p, north, p.p))
  let lastGap = Infinity
  for (let i = 0; i < 20 && !p.grounded; i++) {
    p.step(STEP, { x: 0, y: 0 })
    spider.animate(STEP, p)
    if (p.web) {
      lastGap = spider.thread.from.z + 5
      assert.ok(lastGap > 0)
    }
  }
  assert.ok(p.grounded && !p.web && lastGap < 0.3)
})
