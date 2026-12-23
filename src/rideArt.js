import * as T from 'three'
import { kitMaterial, packFinish } from './environment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const ink = 0x122344,
  red = 0xc73b4f,
  brass = 0xefab51,
  vanilla = 0xffedb6,
  teal = 0x107783
const enamel = [teal, red, 0x444b9d, 0xe37c21, 0x882659, 0x0764a6]
const Y = new T.Vector3(0, 1, 0)
const matrix = new T.Matrix4(),
  unit = new T.Vector3(1, 1, 1)

// Batch the enamel separately for interchangeable cabin colours. Leave the
// lamps and windows self-lit, even in the shadow of the wheel.
function models(scene, kit, name, frames) {
  const root = kit.getObjectByName(name)
  root.position.set(0, 0, 0)
  root.updateMatrixWorld(true)
  const groups = [[], [], []]
  root.traverse((part) => {
    if (!part.isMesh) return
    const m = part.material
    const group = m.name === 'Enamel' ? 2 : ['Marquee', 'Pearl', 'Glint'].includes(m.name) ? 1 : 0
    const g = part.geometry.clone().applyMatrix4(part.matrixWorld)
    g.deleteAttribute('uv')
    const tint = group === 2 ? new T.Color(0xffffff) : m.color.clone()
    if (group === 1) tint.add(m.emissive.clone().multiplyScalar(0.42))
    const rgb = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    if (group !== 1) packFinish(g, m)
    groups[group].push(g)
  })
  const meshes = []
  groups.forEach((geos, i) => {
    if (!geos.length) return
    const mat = i === 1 ? new T.MeshBasicMaterial({ vertexColors: true }) : kitMaterial()
    const mesh = new T.InstancedMesh(mergeGeometries(geos), mat, frames.length)
    mesh.name = name + [' body', ' lights', ' paint'][i]
    if (i === 2) frames.forEach((_, j) => mesh.setColorAt(j, new T.Color(enamel[j % enamel.length])))
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow = i !== 1
    scene.add(mesh)
    meshes.push(mesh)
    geos.forEach((g) => g.dispose())
  })
  return () => {
    frames.forEach((frame, i) => {
      matrix.compose(frame.center, frame.rotation, frame.scale ?? unit)
      for (const mesh of meshes) mesh.setMatrixAt(i, matrix)
    })
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
}

const cube = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(Math.PI / 2),
  pearl = new T.IcosahedronGeometry(0.5)
function structure(scene, frame) {
  const root = new T.Group()
  root.name = frame.name
  scene.add(root)
  root.position.copy(frame.center)
  const batches = [[], [], [], []]
  function add(part, color, w, h, l, x = 0, y = 0, z = 0, batch = 0, turn = 0) {
    const q = part.rotation.clone()
    const c = new T.Vector3(x, y, z).applyQuaternion(q).add(part.center)
    if (turn) q.multiply(new T.Quaternion().setFromAxisAngle(Y, turn))
    batches[batch].push([new T.Matrix4().compose(c, q, new T.Vector3(w, h, l)), color])
  }
  for (const p of frame.parts) {
    const w = p.half.x * 2,
      l = p.half.z * 2,
      s = Math.sign(p.center.z)
    switch (p.kind) {
      case 'track':
        // Box girder, cross ties, paired running rails and brass guide strips.
        add(p, ink, 1, 0.82, l, 0, -0.15)
        add(p, red, 0.76, 0.27, l, 0, -0.46)
        add(p, 0x446071, 1.85, 0.12, l, 0, 0.34)
        for (const side of [-1, 1]) {
          add(p, teal, 2.71, 0.27, 0.28, 0, 0.19, side * 0.44)
          add(p, 0x243552, 1.75, 0.055, 0.39, 0, 0.412, side * 0.44)
          add(p, brass, 0.08, 0.041, l, side * 0.71, 0.436)
          add(p, 0xffb666, 0.22, 0.22, l, side * 1.08, 0.49, 0, 1)
          add(p, red, 0.25, 0.34, l, side * 1.08, 0.24)
          add(p, vanilla, 0.094, 0.11, l, side * 1.21, 0.2, 0, 2)
          add(p, 0xd45140, 0.14, 0.14, 1.13, side * 0.76, -0.1, 0, 0, side * 0.57)
        }
        break
      case 'axle':
        add(p, ink, w, w, l, 0, 0, 0, 1)
        for (const side of [-1, 1]) {
          add(p, brass, 1.43, 1.43, 0.46, 0, 0, side * 3.35, 1)
          add(p, vanilla, 0.94, 0.94, 0.29, 0, 0, side * 3.67, 3)
        }
        break
      case 'leg':
        add(p, ink, 2.88, 2.72, l)
        add(p, red, 2.22, 2.94, l)
        for (const side of [-1, 1]) add(p, brass, 0.26, 2.99, l, side * 1.24)
        for (let i = 0; i < l; i += 3.65) {
          add(p, ink, 2.92, 3.02, 0.26, 0, 0, i - l / 2)
          add(p, vanilla, 0.54, 0.54, 0.54, 0, 1.45 * s, i - l / 2, 3)
        }
        break
      default: {
        const rim = p.kind === 'rim',
          spoke = p.kind === 'spoke',
          brace = p.kind === 'brace'
        add(p, rim ? red : spoke || brace ? teal : brass, w, w, l, 0, 0, 0, brace ? 1 : 0)
        if (brace) break
        const color = rim ? 0xffcb64 : spoke ? 0x68e8ed : p.kind === 'inner' ? 0xff7184 : vanilla
        add(p, color, w * 0.31, 0.12, l, 0, s * w * 0.5, 0, 2)
        if (rim || spoke) {
          const count = rim ? 4 : 9
          for (let i = 0; i < count; i++)
            add(p, vanilla, 0.4, 0.4, 0.4, 0, s * (w * 0.5 + 0.04), l * ((i + 0.5) / count - 0.5), 3)
        }
      }
    }
  }
  const metal = new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.36 }),
    glow = new T.MeshBasicMaterial()
  batches.forEach((batch, i) => {
    if (!batch.length) return
    const mesh = new T.InstancedMesh([cube, tube, cube, pearl][i], i >= 2 ? glow : metal, batch.length)
    batch.forEach(([m, c], j) => {
      mesh.setMatrixAt(j, m)
      mesh.setColorAt(j, new T.Color(c).multiplyScalar(i >= 2 ? 1.48 : 1))
    })
    mesh.receiveShadow = mesh.castShadow = i < 2 && frame.name !== 'Wheel'
    root.add(mesh)
  })
  return root
}

export function drawRides(scene, rides, kit) {
  const { wheel, bases, bed, cabins, train } = rides
  const rotating = structure(scene, wheel)
  structure(scene, bases)
  structure(scene, bed)
  const gondolas = models(scene, kit, 'Cabin', cabins),
    cars = models(scene, kit, 'Coaster', train)
  const hubs = [-1, 1].map((s) => ({
    center: new T.Vector3(80, 55.5, 385 + s * 10.078),
    rotation: new T.Quaternion().setFromAxisAngle(Y, s > 0 ? 0 : Math.PI),
    scale: new T.Vector3(0.756, 0.756, 0.215),
  }))
  const hub = models(scene, kit, 'Hub', hubs)
  hub()
  function pose() {
    rotating.quaternion.copy(wheel.rotation)
    gondolas()
    cars()
  }
  pose()
  return pose
}
