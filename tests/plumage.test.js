import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D, Scene, Vector3 as V } from 'three'
import { createWings } from '../src/wings.js'
import { createWake } from '../src/wake.js'

function setup() {
  const scene = new Scene()
  const spider = new Object3D()
  for (const side of ['L', 'R']) {
    for (let i = 0; i < 4; i++) {
      const toe = new Object3D()
      toe.name = 'Toe_' + side + i
      toe.position.set(side === 'L' ? -0.6 : 0.6, 0.2, i * 0.3 - 0.45)
      spider.add(toe)
    }
  }
  scene.add(spider)
  const wings = createWings(scene, spider)
  const wake = createWake(scene, spider)
  const rig = {
    options: { effects: true },
    showBody: true,
    camera: { position: new V(0, 3, 5) },
  }
  const p = { gliding: true, p: new V(), v: new V(0, 0, -25) }
  function draw(dt = 1 / 60) {
    if (!rig.preview) p.p.addScaledVector(p.v, dt)
    spider.position.copy(p.p)
    rig.camera.position.copy(p.p).add(new V(0, 3, 5))
    wings(p, rig, dt)
    wake(p, rig, dt)
  }
  return {
    rig,
    p,
    spider,
    draw,
    wings: scene.getObjectByName('Silk wings'),
    ribbon: scene.getObjectByName('Silk wake'),
    sparks: scene.getObjectByName('Trail sparks'),
  }
}

test('all wing skins use the moving feet and have distinct outer silhouettes', () => {
  const { rig, spider, draw, wings } = setup()
  const shapes = new Set()
  for (const wing of ['silk', 'monarch', 'aurora', 'dragon']) {
    rig.options.wing = wing
    spider.getObjectByName('Toe_R1').position.y += 0.1
    draw(1)
    const { position, uv } = wings.geometry.attributes
    const edge = []
    let attached = 0
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      if (u === 1) edge.push(position.getX(i).toFixed(2))
      if (u !== 0 || !Number.isInteger(v)) continue
      const toe = spider.getObjectByName('Toe_' + (attached++ < 4 ? 'L' : 'R') + v)
      assert.ok(toe.position.distanceTo(new V().fromBufferAttribute(position, i)) < 1e-5)
    }
    assert.equal(attached, 8)
    shapes.add(edge.join())
  }
  assert.equal(shapes.size, 4)
  rig.options.wing = 'unavailable'
  draw()
  assert.equal(wings.material.uniforms.wing.value, 0)
})

test('custom trails follow wing tips, transfer to rear feet on a swing and reset on teleport', () => {
  for (const trail of ['nova', 'blaze', 'prism']) {
    const { rig, p, spider, draw, wings, ribbon, sparks } = setup()
    rig.options.trail = trail
    function source() {
      const { position } = ribbon.geometry.attributes
      return new V().fromBufferAttribute(position, 0).lerp(new V().fromBufferAttribute(position, 1), 0.5)
    }
    draw(1)
    for (let i = 0; i < 60; i++) draw()
    assert.ok(ribbon.visible)
    assert.equal(sparks.visible, trail !== 'prism')
    const { position, uv } = wings.geometry.attributes
    const tip = wings.localToWorld(new V().fromBufferAttribute(position, uv.array.indexOf(1) / 2))
    assert.ok(source().distanceTo(tip) < 1e-4)
    p.gliding = false
    p.web = { kind: 'swing' }
    draw()
    assert.ok(!ribbon.visible && !sparks.visible)
    for (let i = 0; i < 20; i++) draw()
    assert.ok(ribbon.visible)
    assert.ok(source().distanceTo(spider.getObjectByName('Toe_L3').getWorldPosition(new V())) < 1e-4)
    p.p.x += 65
    draw()
    assert.ok(!ribbon.visible && !sparks.visible)
  }
})

test('stationary preview streams backwards, first person and reduced motion suppress trails', () => {
  const { rig, p, draw, ribbon, sparks } = setup()
  rig.options.trail = 'nova'
  rig.preview = true
  for (const flag of ['first', 'reduceTilt', 'effects']) {
    for (let i = 0; i < 48; i++) draw(1 / 90)
    assert.ok(ribbon.visible && sparks.visible)
    assert.equal(p.p.length(), 0)
    const z = ribbon.geometry.attributes.position
    assert.ok(z.getZ(ribbon.geometry.drawRange.count / 3) - z.getZ(0) > 6)
    const settings = flag === 'first' ? rig : rig.options
    settings[flag] = flag !== 'effects'
    draw()
    assert.ok(!ribbon.visible && !sparks.visible)
    settings[flag] = flag === 'effects'
  }
})
