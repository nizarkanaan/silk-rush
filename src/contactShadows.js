import * as T from 'three'
import { cast } from './collision.js'
import { keyDirection, nightMix } from './night.js'

// The body and all eight lower legs share one dynamic draw. Clip the soft
// footprints against each supporting face so a foot dangling over a roof
// doesn't leave a mark in midair. The same clipping works on rotating parts.
function contactPrints(scene, root, boxes) {
  const legs = []
  for (const side of ['L', 'R'])
    for (let i = 0; i < 4; i++) {
      const id = '_' + side + i
      legs.push([root.getObjectByName('Knee' + id), root.getObjectByName('Toe' + id)])
    }
  const count = 1 + 4 * legs.length + 5 + 18 * legs.length
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage)
  const circles = new T.BufferAttribute(new Float32Array(count * 12), 3).setUsage(T.DynamicDrawUsage)
  const indices = []
  for (let j = 0; j < count * 4; j += 4) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('circle', circles)
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: `
      attribute vec3 circle;
      varying vec3 vCircle;
      void main(){
        vCircle=circle;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 vCircle;
      void main(){
        float radius=dot(vCircle.xy,vCircle.xy);
        float weight=max(0.,1.-radius);
        gl_FragColor=vec4(.003,.002,.014,vCircle.z*weight*weight*weight);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Foot contact'
  mesh.frustumCulled = false
  scene.add(mesh)

  const castFrom = new T.Vector3(),
    inward = new T.Vector3(),
    toe = new T.Vector3(),
    knee = new T.Vector3()
  const local = new T.Vector3(),
    corner = new T.Vector3(),
    normal = new T.Vector3()
  const center = new T.Vector3(),
    half = new T.Vector3(),
    rotation = new T.Quaternion(),
    inverse = new T.Quaternion()
  let vertices = 0
  function mark(hit, point, radius, strength) {
    const { box } = hit
    if (box.frame) {
      center.copy(box.center).applyQuaternion(box.frame.rotation).add(box.frame.center)
      rotation.multiplyQuaternions(box.frame.rotation, box.rotation)
      half.copy(box.half)
    } else {
      center.addVectors(box.max, box.min).multiplyScalar(0.5)
      half.subVectors(box.max, box.min).multiplyScalar(0.5)
      rotation.identity()
    }
    inverse.copy(rotation).invert()
    normal.copy(hit.normal).applyQuaternion(inverse)
    const n = Math.abs(normal.x) > 0.9 ? 0 : Math.abs(normal.y) > 0.9 ? 1 : 2
    const u = (n + 1) % 3,
      v = (n + 2) % 3
    local.copy(point).sub(center).applyQuaternion(inverse)
    const x = local.getComponent(u),
      y = local.getComponent(v)
    const w = half.getComponent(u),
      h = half.getComponent(v)
    if (Math.abs(x) > w + radius || Math.abs(y) > h + radius) return
    // Bias away from the surface. The wheel has a thicker luminous trim.
    const clearance = box.frame?.name === 'Wheel' ? 0.054 : 0.006
    for (let i = 0; i < 4; i++) {
      const a = T.MathUtils.clamp(x + (i & 1 ? radius : -radius), -w, w)
      const b = T.MathUtils.clamp(y + (i & 2 ? radius : -radius), -h, h)
      corner.setComponent(n, normal.getComponent(n) * (half.getComponent(n) + clearance))
      corner.setComponent(u, a).setComponent(v, b).applyQuaternion(rotation).add(center)
      positions.setXYZ(vertices, corner.x, corner.y, corner.z)
      circles.setXYZ(vertices++, (a - x) / radius, (b - y) / radius, strength)
    }
  }
  // Project the body and joint chains onto the supporting plane. Sample the
  // same soft footprint along each segment, so all eight legs still share a draw.
  const shadeStart = new T.Vector3(),
    shadeEnd = new T.Vector3(),
    shadePoint = new T.Vector3()
  function castSilhouette(p, floor) {
    const facing = keyDirection.dot(floor.normal)
    if (facing < 0.23 || cast(boxes, p.p, keyDirection, 610)) return
    const light = T.MathUtils.smoothstep(facing, 0.23, 0.41) * (1 - 0.56 * nightMix.value)
    const ground = floor.normal.dot(floor.point)
    function project(v) {
      return v.addScaledVector(keyDirection, (ground - floor.normal.dot(v)) / facing)
    }
    shadeStart.copy(p.p).addScaledVector(p.facing, -0.17)
    project(shadeStart)
    shadeEnd.copy(shadeStart).addScaledVector(p.facing, 0.37)
    for (let i = 0; i <= 4; i++) {
      shadePoint.lerpVectors(shadeStart, shadeEnd, i * 0.25)
      mark(floor, shadePoint, 0.39 - 0.018 * i, 0.19 * light)
    }
    for (const [knee, foot] of legs) {
      project(shadeStart.setFromMatrixPosition(foot.matrixWorld))
      for (const joint of [knee, knee.parent]) {
        project(shadeEnd.setFromMatrixPosition(joint.matrixWorld))
        const n = joint === knee ? 12 : 6
        for (let i = 0; i < n; i++) {
          shadePoint.lerpVectors(shadeStart, shadeEnd, i / n)
          mark(floor, shadePoint, 0.112, 0.19 * light)
        }
        shadeStart.copy(shadeEnd)
      }
    }
  }
  return (p, contact, enhanced) => {
    mesh.visible = false
    if (!root.visible || !contact) return
    vertices = 0
    inward.copy(contact).negate()
    const support = cast(boxes, p.p, inward, 0.46)
    if (support) mark(support, p.p, 0.66, 0.62)
    if (enhanced) {
      root.updateWorldMatrix(true, true)
      if (support && p.grounded) castSilhouette(p, support)
      for (const [joint, tip] of legs) {
        toe.setFromMatrixPosition(tip.matrixWorld)
        castFrom.copy(toe).addScaledVector(contact, 0.21)
        const hit = cast(boxes, castFrom, inward, 0.49)
        if (!hit || hit.normal.dot(contact) < 0.95) continue
        const rise = Math.max(0, hit.distance - 0.21)
        const fade = 1 - T.MathUtils.smoothstep(rise, 0.01, 0.24)
        mark(hit, toe, 0.117 + rise * 0.42, 0.73 * fade)
        knee.setFromMatrixPosition(joint.matrixWorld)
        for (let i = 1; i <= 3; i++) {
          castFrom.lerpVectors(toe, knee, i * 0.225)
          mark(hit, castFrom, 0.106 + rise * 0.37 + i * 0.028, (0.34 - 0.055 * i) * fade)
        }
      }
    }
    mesh.visible = vertices > 0
    geometry.setDrawRange(0, vertices * 1.5)
    positions.needsUpdate = circles.needsUpdate = true
  }
}

// Oblique skylight occlusion local to the pier. A shallow angle matching
// the sunset itself would throw most of the wheel silhouette out to sea.
// The main city sunlight atlas remains static.
function movingShadows(scene, renderer) {
  const casters = new T.Scene(),
    copies = [],
    materials = new Set()
  const depthOnly = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    if (mesh.parent.name === 'Wheel' || /^(Cabin|Coaster) /.test(mesh.name)) {
      if (!mesh.isInstancedMesh) return
      // Share both buffers with the visible draws. No second copy of the
      // animated matrices, ride meshes or vertex colours is uploaded.
      const proxy = new T.InstancedMesh(mesh.geometry, depthOnly, 0)
      proxy.instanceMatrix = mesh.instanceMatrix
      proxy.count = mesh.count
      proxy.matrixAutoUpdate = proxy.frustumCulled = false
      copies.push([mesh, proxy])
      casters.add(proxy)
    } else if (
      mesh.receiveShadow &&
      (mesh.name === 'Carnival Pier' ||
        mesh.material.name === 'Boardwalk' ||
        mesh.parent.name === 'Supports' ||
        mesh.parent.name === 'Rail' ||
        mesh.name === 'Hub body')
    ) {
      materials.add(mesh.material)
    }
  })
  if (!copies.length || !materials.size) return () => {}
  const w = 1280,
    h = 512
  const depth = new T.DepthTexture(w, h)
  depth.compareFunction = T.LessEqualCompare
  depth.minFilter = depth.magFilter = T.LinearFilter
  const target = new T.WebGLRenderTarget(w, h, { depthTexture: depth })
  // Bind the depth comparison texture before even distant, inactive pier draws.
  renderer.initRenderTarget(target)
  const camera = new T.OrthographicCamera(-194, 194, 78, -78, 0.1, 350)
  camera.up.set(0, 0, -1)
  camera.position.set(-74, 170, 321)
  camera.lookAt(-30, 10, 385)
  camera.updateMatrixWorld()
  const projection = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  const amount = { value: 0 }
  for (const material of materials) {
    const modify = material.onBeforeCompile
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + '-pier'
    material.onBeforeCompile = function (shader, r) {
      modify.call(this, shader, r)
      shader.uniforms.pierMap = { value: depth }
      shader.uniforms.pierMatrix = { value: projection }
      shader.uniforms.pierAmount = amount
      shader.vertexShader =
        'uniform mat4 pierMatrix; varying vec3 vPier;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec4 deck=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          deck=instanceMatrix*deck;
        #endif
        vPier=.5+.5*(pierMatrix*modelMatrix*deck).xyz;
        `,
        )
      shader.fragmentShader =
        `
        uniform highp sampler2DShadow pierMap;
        uniform float pierAmount;
        varying vec3 vPier;
        ` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        if(pierAmount>0. && all(greaterThan(vPier,vec3(0.))) && all(lessThan(vPier,vec3(1.)))){
          vec3 q=vPier-vec3(0.,0.,.00036);
          vec3 t=vec3(.6/1280.,.6/512.,0.);
          vec3 b=vec3(t.x,-t.y,0.);
          float openSky=.25*(texture(pierMap,q+t)+texture(pierMap,q-t)+texture(pierMap,q+b)+texture(pierMap,q-b));
          outgoingLight*=mix(vec3(1.),vec3(.57,.61,.72),pierAmount*(1.-openSky));
        }
        #include <opaque_fragment>
        `,
        )
    }
  }
  const bounds = new T.Box3(new T.Vector3(-190, 0, 363), new T.Vector3(145, 105, 423))
  const frustum = new T.Frustum(),
    clip = new T.Matrix4()
  return (p, enhanced, view) => {
    amount.value = enhanced ? 1 - T.MathUtils.smoothstep(bounds.distanceToPoint(p.p), 80, 140) : 0
    if (!amount.value) return
    if (view) {
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse))
      if (!frustum.intersectsBox(bounds)) {
        amount.value = 0
        return
      }
    }
    for (const [mesh, proxy] of copies) {
      mesh.updateWorldMatrix(true, false)
      proxy.matrix.copy(mesh.matrixWorld)
      proxy.matrixWorldNeedsUpdate = true
    }
    const previous = renderer.getRenderTarget()
    const pending = renderer.shadowMap.needsUpdate
    try {
      renderer.shadowMap.needsUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(casters, camera)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.shadowMap.needsUpdate = pending
    }
  }
}

export function createContactShadows(scene, root, boxes, renderer) {
  const feet = contactPrints(scene, root, boxes)
  const rides = movingShadows(scene, renderer)
  return (p, contact, enhanced, view) => {
    feet(p, contact, enhanced)
    rides(p, enhanced, view)
  }
}
