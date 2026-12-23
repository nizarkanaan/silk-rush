import * as T from 'three'

// A very short history of two moving points, in world space. Banking away
// from the line of travel reveals the curve that the player actually flew.
export function createWake(scene, root) {
  const feet = root && ['L', 'R'].map((side) => root.getObjectByName('Toe_' + side + '3'))
  const samples = 32,
    lifetime = 0.17
  const path = Array.from({ length: samples }, () => ({
    points: [new T.Vector3(), new T.Vector3()],
    time: 0,
    strength: 0,
  }))
  const geometry = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(samples * 4 * 3), 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.BufferAttribute(new Float32Array(samples * 4 * 2), 2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', pos)
  geometry.setAttribute('uv', uv)
  const indices = []
  for (let i = 0; i < samples * 4 - 4; i += 2) indices.push(i, i + 1, i + 4, i + 1, i + 5, i + 4)
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { wings: { value: 0 } },
    vertexShader: `
      varying vec2 fade;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        fade=vec2(uv.x,uv.y*smoothstep(1.25,2.65,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 fade;
      uniform float wings;
      void main(){
        float d=abs(fade.x);
        float thread=1.-smoothstep(.03,.28,d);
        vec3 tint=mix(vec3(1.3,.58,.08),vec3(.16,.92,1.),wings);
        float a=fade.y*(.26*pow(max(0.,1.-d),2.)+.64*thread);
        gl_FragColor=vec4(tint+thread*.28,a);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Silk wake'
  mesh.visible = mesh.frustumCulled = false
  scene.add(mesh)
  const previous = new T.Vector3(),
    side = new T.Vector3(),
    tangent = new T.Vector3()
  const vertex = new T.Vector3(),
    eye = new T.Vector3()
  let count = 0,
    time = 0,
    wings,
    tips
  return function draw(p, rig, dt) {
    const speed = p.v.length()
    const strength = p.gliding
      ? 0.49 + 0.4 * T.MathUtils.smoothstep(speed, 18, 36)
      : T.MathUtils.smoothstep(speed, 17, 32) * 0.87
    const enabled = rig.showBody && !rig.first && rig.options.effects && !rig.options.reduceTilt
    mesh.visible = false
    const distance = previous.distanceTo(p.p)
    if (!enabled || !strength || distance < 0.0001) {
      count = 0
      return
    }
    if (dt > 0.14 || distance > dt * (speed + 9) + 0.45 || !!material.uniforms.wings.value !== p.gliding)
      count = 0
    previous.copy(p.p)
    time += dt
    material.uniforms.wings.value = Number(p.gliding)
    const head = path.pop()
    head.time = time
    head.strength = strength
    if (p.gliding) {
      wings ??= scene.getObjectByName('Silk wings')
      if (!tips) {
        const { uv } = wings.geometry.attributes
        tips = []
        for (let i = 0; i < uv.count; i++) if (uv.getY(i) === 0 && uv.getX(i) === 1) tips.push(i)
      }
      for (let s = 0; s < 2; s++)
        wings.localToWorld(head.points[s].fromBufferAttribute(wings.geometry.attributes.position, tips[s]))
    } else if (feet) for (let s = 0; s < 2; s++) feet[s].getWorldPosition(head.points[s])
    else {
      side.crossVectors(p.facing, p.n)
      for (let s = 0; s < 2; s++) head.points[s].copy(p.p).addScaledVector(side, s ? 0.37 : -0.37)
    }
    path.unshift(head)
    count = Math.min(samples, count + 1)
    while (count > 1 && time - path[count - 1].time > lifetime) count--
    if (count < 2) return
    for (let i = 0; i < count; i++) {
      const life = 1 - (time - path[i].time) / lifetime
      for (let s = 0; s < 2; s++) {
        const point = path[i].points[s]
        tangent.subVectors(path[Math.max(0, i - 1)].points[s], path[Math.min(count - 1, i + 1)].points[s])
        side.crossVectors(tangent, eye.subVectors(rig.camera.position, point)).setLength(0.061 * life)
        for (let j = 0; j < 2; j++) {
          const index = 4 * i + 2 * s + j
          vertex.copy(point).addScaledVector(side, j ? 1 : -1)
          pos.setXYZ(index, vertex.x, vertex.y, vertex.z)
          uv.setXY(index, j ? 1 : -1, path[i].strength * life * life)
        }
      }
    }
    geometry.setDrawRange(0, (count - 1) * 12)
    pos.needsUpdate = uv.needsUpdate = true
    mesh.visible = true
  }
}
