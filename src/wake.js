import * as T from 'three'

const trails = ['silk', 'nova', 'blaze', 'prism', 'comet', 'pulse', 'ripple']

// A very short history of two moving points, in world space. Banking away
// from the line of travel reveals the curve that the player actually flew.
export function createWake(scene, root) {
  const feet = root && ['L', 'R'].map((side) => root.getObjectByName('Toe_' + side + '3'))
  const samples = 64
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
  const age = new T.BufferAttribute(new Float32Array(samples * 4), 1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('age', age)
  const indices = []
  for (let i = 0; i < samples * 4 - 4; i += 2) indices.push(i, i + 1, i + 4, i + 1, i + 5, i + 4)
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { wings: { value: 0 }, trail: { value: 0 }, clock: { value: 0 } },
    vertexShader: `
      attribute float age;
      varying vec3 fade;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        fade=vec3(uv.x,uv.y*smoothstep(1.25,2.65,-p.z),age);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 fade;
      uniform float wings,clock;
      uniform int trail;
      void main(){
        float d=abs(fade.x);
        float thread=1.-smoothstep(.03,.28,d);
        vec3 tint=mix(vec3(1.3,.58,.08),vec3(.16,.92,1.),wings);
        float a=fade.y*(.26*pow(max(0.,1.-d),2.)+.64*thread);
        gl_FragColor=vec4(tint+thread*.28,a);
        float phase=fade.z*17.-clock*9.;
        if(trail==1){
          float split=abs(fade.x-.52*sin(phase));
          float light=.65*thread+.55*(1.-smoothstep(.03,.25,split));
          vec3 glow=mix(vec3(.38,.014,.91),vec3(.88,.72,2.),light);
          gl_FragColor=vec4(glow,fade.y*(1.-d+light));
        }
        if(trail==2){
          float flame=d+.27*sin(phase+4.*fade.x)+.18*cos(phase*2.33-5.*fade.x);
          float heat=1.-smoothstep(.0,.67,flame);
          vec3 glow=mix(vec3(1.35,.017,.0),vec3(2.,1.08,.09),heat*heat);
          gl_FragColor=vec4(glow,fade.y*(1.-smoothstep(.58,.93,flame))*1.27);
        }
        if(trail==3){
          float stripe=fade.x*2.85+.47*sin(phase*.55)+.32*clock;
          vec3 spectrum=.52+.48*cos(stripe+vec3(0.,4.19,2.094));
          gl_FragColor=vec4(1.65*spectrum*spectrum*spectrum+.035,fade.y*(1.-smoothstep(.75,1.,d))*1.18);
        }
        if(trail==4){
          float spiral=abs(fade.x-.57*cos(phase*.7));
          float core=1.-smoothstep(.045,.24,spiral);
          vec3 halo=mix(vec3(.035,.22,.76),vec3(.05,1.2,.83),1.-d);
          gl_FragColor=vec4(halo+vec3(.98,.72,.35)*max(core,thread),fade.y*(1.-d+core));
        }
        if(trail==5){
          // Golden heartbeat on a rose filament.
          float x=fract(fade.z*3.25-clock*1.24)-.5;
          float pulse=1.-smoothstep(.07,.25,abs(x));
          float dist=abs(fade.x-.72*sin(18.*x)*pulse);
          float core=1.-smoothstep(.07,.32,dist);
          vec3 rose=mix(vec3(1.22,.011,.16),vec3(1.8,1.05,.20),core*pulse);
          gl_FragColor=vec4(rose,fade.y*(core+.58*(1.-d)+.23*thread));
        }
        if(trail==6){
          float wave=.59*sin(phase);
          float ripple=1.-smoothstep(.04,.3,abs(d-abs(wave)));
          float pearl=1.-smoothstep(.12,.44,length(vec2(fade.x,2.6*wave)));
          vec3 blue=mix(vec3(.006,.28,.63),vec3(.98,.52,1.27),.5+.5*cos(phase));
          gl_FragColor=vec4(blue+pearl,fade.y*(.36*(1.-d)+.94*ripple+pearl));
        }
        gl_FragColor.a=min(1.,gl_FragColor.a);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Silk wake'
  mesh.visible = mesh.frustumCulled = false
  scene.add(mesh)
  const sparks = createSparks(scene, material.uniforms.trail)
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
    const style = Math.max(0, trails.indexOf(rig.options?.trail))
    const lifetime = rig.flow ? 0.42 : style ? 0.32 : 0.17
    const strength = rig.flow
      ? T.MathUtils.smoothstep(speed, 4, 14)
      : p.gliding
        ? 0.49 + 0.4 * T.MathUtils.smoothstep(speed, 18, 36)
        : style
          ? T.MathUtils.smoothstep(speed, 11, 25)
          : T.MathUtils.smoothstep(speed, 17, 32) * 0.87
    const enabled = rig.showBody && !rig.first && rig.options?.effects && !rig.options?.reduceTilt
    mesh.visible = sparks.visible = false
    const distance = previous.distanceTo(p.p)
    if (!enabled || !strength || (!rig.preview && distance < 0.0001)) {
      count = 0
      return
    }
    if (dt > 0.14 || distance > dt * (speed + 9) + 0.45 || !!material.uniforms.wings.value !== !!p.gliding)
      count = 0
    previous.copy(p.p)
    time += dt
    material.uniforms.wings.value = Number(!!p.gliding)
    material.uniforms.clock.value = time
    material.uniforms.trail.value = style
    mesh.material.blending = style ? T.NormalBlending : T.AdditiveBlending
    // The dressing room holds the body still. Let the air move instead.
    if (rig.preview) {
      for (let i = 0; i < count; i++) for (const point of path[i].points) point.addScaledVector(p.v, -dt)
    }
    const head = path.pop()
    head.time = time
    head.strength = style && p.gliding ? 0.93 : strength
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
        const width =
          (rig.flow ? 1.4 : 1) *
          (style || rig.flow
            ? 0.144 * (0.42 + 0.58 * life) * (0.12 + 0.88 * T.MathUtils.smoothstep(1 - life, 0, 0.08))
            : 0.061 * life)
        side.crossVectors(tangent, eye.subVectors(rig.camera.position, point)).setLength(width)
        for (let j = 0; j < 2; j++) {
          const index = 4 * i + 2 * s + j
          vertex.copy(point).addScaledVector(side, j ? 1 : -1)
          pos.setXYZ(index, vertex.x, vertex.y, vertex.z)
          uv.setXY(index, j ? 1 : -1, path[i].strength * life * (style ? 1 : life))
          age.setX(index, 1 - life)
        }
      }
    }
    geometry.setDrawRange(0, (count - 1) * 12)
    pos.needsUpdate = uv.needsUpdate = age.needsUpdate = true
    mesh.visible = true
    if (style === 1 || style === 2) sparks.emit(path, count, time, lifetime)
  }
}

// Sample the ribbon at fixed time intervals. Each glint follows a point on
// the actual path and drifts outwards, independent of the render frame rate.
function createSparks(scene, trail) {
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(24 * 3), 3).setUsage(T.DynamicDrawUsage)
  const shine = new T.BufferAttribute(new Float32Array(24), 1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('shine', shine)
  const material = new T.ShaderMaterial({
    uniforms: { trail },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute float shine;
      varying float light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(181.*shine/max(2.,-p.z),2.,28.);
        light=shine*smoothstep(1.25,2.65,-p.z);
      }`,
    fragmentShader: `
      varying float light;
      uniform int trail;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float shape=length(p)+(trail==1?6.:1.)*p.x*p.y;
        vec3 color=trail==1?vec3(1.1,.58,2.):vec3(2.,.73,.022);
        gl_FragColor=vec4(color,light*(1.-smoothstep(.28,1.,shape)));
        #include <colorspace_fragment>
      }`,
  })
  const sparks = new T.Points(geometry, material)
  sparks.name = 'Trail sparks'
  sparks.frustumCulled = sparks.visible = false
  scene.add(sparks)
  const point = new T.Vector3()
  sparks.emit = (path, count, time, lifetime) => {
    let index = 0,
      i = 1
    for (let tick = Math.floor(time * 32); tick / 32 > path[count - 1].time; tick--) {
      const born = tick / 32
      while (i < count - 1 && path[i].time > born) i++
      const a = path[i - 1],
        b = path[i]
      const t = (a.time - born) / (a.time - b.time)
      const age = (time - born) / lifetime
      for (let s = 0; s < 2; s++) {
        const phase = tick * 8.617 + s * 3.91
        point.lerpVectors(a.points[s], b.points[s], t)
        const spread = 0.12 + 0.54 * age
        position.setXYZ(
          index,
          point.x + spread * Math.cos(phase),
          point.y + spread * Math.sin(phase),
          point.z,
        )
        shine.setX(index++, a.strength * (1 - age) * (1.28 + 0.36 * Math.sin(phase * 3 + age * 6)))
      }
    }
    geometry.setDrawRange(0, index)
    position.needsUpdate = shine.needsUpdate = true
    sparks.visible = index > 0
  }
  return sparks
}
