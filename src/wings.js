import * as T from 'three'

// Four radial strands per side start on the animated feet. A single mesh
// carries the curved membrane, radial threads and traveling glints.
export function createWings(scene, root) {
  const feet = ['L', 'R'].flatMap((side) => [0, 1, 2, 3].map((i) => root.getObjectByName('Toe_' + side + i)))
  const toes = feet.map(() => new T.Vector3())
  const geometry = new T.BufferGeometry()
  const indices = [],
    uv = []
  const width = 16,
    depth = 36
  for (let side = 0; side < 2; side++)
    for (let row = 0; row <= depth; row++)
      for (let col = 0; col <= width; col++) {
        const i = uv.length / 2,
          j = i + width + 1
        uv.push(col / width, (3 * row) / depth)
        if (row < depth && col < width) indices.push(i, j, i + 1, j, j + 1, i + 1)
      }
  const vertices = new T.BufferAttribute(new Float32Array((uv.length / 2) * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  geometry.setAttribute('position', vertices)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    uniforms: { clock: { value: 0 }, extension: { value: 0 } },
    vertexShader: `varying vec2 cell;
      void main(){
        cell=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 cell;
      uniform float clock, extension;
      float silk(float x,float weight){
        float d=abs(fract(x+.5)-.5)/max(fwidth(x),.0001);
        return 1.-smoothstep(weight,weight+1.,d);
      }
      void main(){
        float u=cell.x, v=cell.y;
        float bow=sin(fract(v)*3.141593);
        float ring=u+.032*bow*sin(3.141593*u);
        float crossFibre=silk(ring*5.,.18);
        float lengthwise=silk(v*2.,.12);
        float vein=max(silk(v,.73),silk(u,1.25));
        float hem=1.-smoothstep(.0,.09,min(v,3.-v));
        float rim=max(hem,vein);
        float flash=pow(max(0.,cos(5.8*ring-6.*clock+.5*v)),16.);
        vec3 sea=mix(vec3(.04,.45,.7),vec3(.16,1.25,.88),u);
        vec3 gold=vec3(1.65,.73,.10);
        vec3 dye=mix(sea,gold,smoothstep(.76,1.,u)*.94);
        vec3 color=dye+vec3(.72,.88,.94)*(rim*.66+crossFibre*.32+flash*.42);
        float opacity=.24+.1*bow+.17*u+.22*max(lengthwise,crossFibre)+rim*.62+flash*.22;
        gl_FragColor=vec4(color,min(1.,opacity)*extension);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Silk wings'
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)

  // Front edge rises into the slipstream. The trailing silk bends back.
  const tips = [
    new T.Vector3(2.08, 1.03, -0.1),
    new T.Vector3(1.8, 0.71, 0.56),
    new T.Vector3(1.48, 0.48, 1.04),
    new T.Vector3(0.88, 0.25, 1.32),
  ]
  const inner = new T.Vector3(),
    outer = new T.Vector3()
  let clock = 0,
    extension = 0
  return function draw(p, rig, dt) {
    clock += dt
    extension =
      p.grounded || p.wall ? 0 : T.MathUtils.damp(extension, p.gliding ? 1 : 0, p.gliding ? 16 : 27, dt)
    mesh.visible = rig.showBody && extension > 0.025
    if (!mesh.visible) return
    mesh.position.copy(root.position)
    mesh.quaternion.copy(root.quaternion)
    material.uniforms.clock.value = clock
    material.uniforms.extension.value = extension
    feet.forEach((foot, i) => root.worldToLocal(foot.getWorldPosition(toes[i])))
    let i = 0
    for (let side = 0; side < 2; side++) {
      const sign = side ? 1 : -1
      for (let row = 0; row <= depth; row++) {
        const v = (3 * row) / depth,
          finger = Math.min(2, Math.floor(v)),
          t = v - finger
        const start = side * 4 + finger
        inner.lerpVectors(toes[start], toes[start + 1], t)
        outer.lerpVectors(tips[finger], tips[finger + 1], t)
        const scallop = Math.sin(Math.PI * t)
        outer.x = sign * (outer.x - 0.18 * scallop)
        outer.z -= 0.14 * scallop
        for (let col = 0; col <= width; col++) {
          const u = (col / width) * extension
          const lift = u * (1 - u) * (0.64 - 0.12 * v + 0.22 * scallop)
          const ripple = (0.036 + 0.013 * v) * u * Math.sin(14 * clock - v * 1.1 - u * 5 + sign * 0.32)
          vertices.setXYZ(
            i++,
            T.MathUtils.lerp(inner.x, outer.x, u),
            T.MathUtils.lerp(inner.y, outer.y, u) + lift + ripple,
            T.MathUtils.lerp(inner.z, outer.z, u),
          )
        }
      }
    }
    vertices.needsUpdate = true
  }
}
