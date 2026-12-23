import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  Box3,
  BoxGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createContactShadows } from '../src/contactShadows.js'
import { rigSpider } from '../src/spider.js'
import { Crawler } from '../src/movement.js'

const file = await readFile(new URL('../public/models/spider.glb', import.meta.url))
const { scene: model } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, '')

test('body and foot shadows hug walls, roofs and ceilings and clip to the ledge', () => {
  const scene = new Scene()
  const spider = rigSpider(model.clone())
  const block = new Box3(new Vector3(-3, -3, -3), new Vector3(3, 3, 3))
  const player = new Crawler([block])
  const draw = createContactShadows(scene, spider.root, player.boxes)
  const prints = scene.getObjectByName('Foot contact')
  const { geometry } = prints
  for (const up of [new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(0, -1, 0)]) {
    const pose = { position: up.clone().multiplyScalar(3.3), up, forward: new Vector3(0, 0, -1) }
    player.reset(pose)
    draw(player, spider.animate(1, player), true)
    const full = geometry.drawRange.count
    const projected = up.y === 1 ? 5 + 18 * 8 : 0
    assert.equal(full, 6 * (1 + 4 * 8 + projected))
    player.p.z = -2.96
    draw(player, spider.animate(1, player), true)
    assert.ok(geometry.drawRange.count < full && geometry.drawRange.count > 6)
    for (let i = 0; i < geometry.drawRange.count; i++) {
      const p = new Vector3().fromBufferAttribute(geometry.attributes.position, geometry.index.getX(i))
      assert.ok(p.z >= -3)
      assert.ok(Math.abs(p.dot(up) - 3) < 0.01)
    }
    draw(player, up, false)
    assert.equal(geometry.drawRange.count, 6)
    draw(player, null, true)
    assert.equal(prints.visible, false)
  }
})

test('pier shadow pass shares moving poses, skips hidden views and preserves the sun atlas', () => {
  const scene = new Scene()
  const source = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 1)
  source.name = 'Coaster body'
  const deck = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 1)
  deck.material.name = 'Boardwalk'
  deck.receiveShadow = true
  scene.add(deck, source)
  let captures = 0,
    target = null
  const renderer = {
    shadowMap: { needsUpdate: true },
    getRenderTarget: () => target,
    setRenderTarget: (next) => {
      target = next
    },
    initRenderTarget() {},
    render(casters) {
      assert.ok(target.depthTexture)
      assert.equal(casters.children[0].instanceMatrix, source.instanceMatrix)
      assert.equal(this.shadowMap.needsUpdate, false)
      captures++
    },
  }
  const draw = createContactShadows(scene, model.clone(), [], renderer)
  const view = new PerspectiveCamera(70, 1, 0.1, 525)
  view.position.set(0, 5, 320)
  const player = { p: view.position }
  view.updateMatrixWorld()
  draw(player, null, true, view)
  view.lookAt(0, 0, 390)
  view.updateMatrixWorld()
  draw(player, null, false, view)
  draw({ p: new Vector3() }, null, true, view)
  assert.equal(captures, 0)
  draw(player, null, true, view)
  assert.equal(captures, 1)
  assert.equal(target, null)
  assert.ok(renderer.shadowMap.needsUpdate)
})
