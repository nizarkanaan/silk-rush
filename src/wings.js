import * as T from 'three'

const skins = ['silk', 'monarch', 'aurora', 'dragon', 'starling', 'luna', 'owl']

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
    uniforms: { clock: { value: 0 }, extension: { value: 0 }, wing: { value: 0 } },
    vertexShader: `varying vec2 cell, wingPlane;
      void main(){
        cell=uv;
        wingPlane=vec2(abs(position.x), position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 cell, wingPlane;
      uniform float clock, extension;
      uniform int wing;
      float silk(float x,float weight){
        float d=abs(fract(x+.5)-.5)/max(fwidth(x),.0001);
        return 1.-smoothstep(weight,weight+1.,d);
      }
      // The dark septa split into finer veins towards the leading edge.
      vec4 monarch(float u,float v,float flash){
        float ray=v+.11*sin(3.2*u+v*2.)+.048*u*sin(8.*v);
        float seam=u+.043*sin(6.283*ray)+.012*sin(5.*v);
        float lead=max(silk(ray,1.52),silk(ray*2.,.79)*smoothstep(.18,.36,u));
        lead=max(lead,silk((seam-.4)*1.8,1.26));
        lead=max(lead,silk(ray*4.,.31)*smoothstep(.43,.64,u));
        float edge=max(smoothstep(.80,.84,seam),1.-smoothstep(.055,.115,min(v,3.-v)));
        float gold=.5+.38*cos(12.57*ray)+.12*sin(14.*u-2.*clock);
        vec3 glass=mix(vec3(1.,.041,.002),vec3(1.6,.68,.02),gold*.83+.17*u);
        vec3 color=mix(glass+vec3(.58,.31,.04)*flash,vec3(.013,.006,.037),max(lead,edge));
        vec2 bead=vec2((u-.931)*7.,fract(v*4.)-.5);
        float pearl=1.-smoothstep(.19,.28,length(bead));
        color=mix(color,vec3(1.65,1.22,.89),pearl);
        return vec4(color,.89+.11*max(lead,edge));
      }
      vec4 aurora(float u,float v,float flash){
        float arc=v+.22*sin(u*5.-clock*1.9+v*1.7)+.43*u;
        float band=.5+.5*cos(6.28*arc);
        float tint=.5+.5*sin(4.4*arc+clock*1.8);
        vec3 color=mix(vec3(.11,.03,.61),vec3(.85,.035,.76),tint);
        color=mix(color,vec3(.016,1.04,1.43),band*band);
        float current=silk(arc,1.25)+.4*silk(arc*3.,.16);
        float edge=max(silk(u,1.64),silk(v/3.,1.36));
        color+=vec3(.7,.91,1.35)*(current*.48+edge+.35*flash);
        // One twinkling point per cell, with no texture lookup.
        vec2 grid=vec2(u*10.,v*5.);
        vec2 tile=floor(grid);
        vec2 seed=fract(vec2(23.71,61.13)*sin(dot(tile,vec2(13.3,4.9))));
        vec2 p=abs(fract(grid)-.2-.6*seed);
        float star=1.-smoothstep(.05,.22,length(p)+14.*p.x*p.y);
        color+=vec3(1.7,1.3,2.)*star*(.72+.6*sin(clock*4.+seed.y*11.));
        return vec4(color,min(1.,.56+.24*band+.2*current+.36*edge+star));
      }
      vec4 dragon(float u,float v,float flash){
        // Staggered rows of overlapping scales. Fire runs along the scallops.
        float row=v*3.+.33*sin(4.*u+v);
        float arc=fract(row)-.5;
        float scale=u*6.+.5*floor(row)+1.95*arc*arc;
        float heat=.5+.5*sin(6.*u-5.*clock+2.*v);
        float fire=max(silk(scale,.35),silk(row,.31));
        float rib=max(silk(v,1.25),silk(u,1.72));
        float glow=pow(fract(scale),2.);
        vec3 lava=mix(vec3(.93,.012,.006),vec3(1.9,.39,.022),heat);
        vec3 color=mix(vec3(.077,.002,.017),vec3(.9,.017,.014),.12+.67*glow+.19*heat);
        color=mix(color,lava,fire)+vec3(.59,.13,.018)*flash;
        color=mix(color,vec3(1.91,.78,.11),rib);
        return vec4(color,.9+.1*max(rib,fire));
      }
      vec4 moth(float u,float v,float flash,bool owl){
        float ray=v+.17*sin(3.*u+v)+.25*u;
        float edge=u+.033*cos(14.*ray);
        float veins=silk(ray*3.,.28)*smoothstep(.2,.65,u);
        float hem=max(smoothstep(.91,.95,edge),1.-smoothstep(.06,.14,v));
        float band=sin(6.283*ray*3.);
        vec3 pigment=owl
          ?mix(vec3(.066,.007,.16),vec3(.43,.083,.61),u+.09*band)
          :mix(vec3(.014,.31,.26),vec3(.71,1.23,.25),u+.065*band);
        vec3 gold=vec3(1.45,.64,.19);
        vec3 border=owl?gold:vec3(.34,.025,.12);
        vec3 color=mix(pigment,border,hem);
        color+=.14*veins+.18*flash;
        if(owl){
          float dotRow=length(vec2((u-.824)*9.,fract(v*5.)-.5));
          color=mix(color,gold,1.-smoothstep(.18,.23,dotRow));
        }
        // Owl has a single broad iris. Luna's pair mark the two lobes.
        vec2 p=owl?(wingPlane-vec2(1.42,.65))*1.24:vec2((u-.56)*2.,abs(v-1.29)-.72)*1.86;
        float radius=length(p);
        vec3 ink=vec3(.019,.004,.055);
        vec3 iris=mix(ink,gold,smoothstep(.23,.27,radius));
        iris=mix(iris,ink,smoothstep(.39,.42,radius));
        float white=1.-smoothstep(.063,.09,length(p+vec2(.054,.123)));
        iris=mix(iris,vec3(1.75,1.5,.86),white);
        color=mix(color,iris,1.-smoothstep(.47,.5,radius));
        return vec4(color,owl? .94 : .78+.22*max(hem,1.-smoothstep(.45,.54,radius)));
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
        gl_FragColor=vec4(color,min(1.,opacity));
        if(wing==1) gl_FragColor=monarch(u,v,flash);
        if(wing==2) gl_FragColor=aurora(u,v,flash);
        if(wing==3) gl_FragColor=dragon(u,v,flash);
        if(wing==4) {
          float feather=abs(fract(v*3.)-.5);
          float chevron=u+feather*.21;
          vec3 dye=mix(vec3(.12,.01,.24),vec3(1.2,.035,.24),smoothstep(.05,.82,chevron));
          float gold=smoothstep(.77,.86,chevron)+.65*silk(chevron*3.,.63)+.38*rim;
          gl_FragColor=vec4(mix(dye,vec3(1.8,.95,.22),min(1.,gold))+flash*.18,.89+.1*rim);
        }
        if(wing==5||wing==6) gl_FragColor=moth(u,v,flash,wing==6);
        gl_FragColor.a*=extension;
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
    const skin = Math.max(0, skins.indexOf(rig.options?.wing))
    material.uniforms.wing.value = skin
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
        // Change only the free edge; the membrane still follows all eight feet.
        if (skin === 1) {
          const lobe = Math.sin((v * Math.PI) / 1.5)
          outer.x += 0.49 * Math.sqrt(Math.abs(lobe)) - 0.19
          outer.z += 0.23 * v - 0.22
          outer.y += 0.18 * Math.sin(clock * 6) + 0.11 * lobe
        } else if (skin === 2) {
          outer.x += 0.19 * Math.cos(v * Math.PI * 2)
          outer.z += 0.16 * v - 0.35 * scallop
          outer.y += 0.12 * Math.sin(clock * 6 - v * 4)
        } else if (skin === 3) {
          outer.x += 0.23 - 0.42 * scallop
          outer.z += 0.14 * v - 0.34 * scallop
          outer.y += 0.08 * Math.cos(v * 6.28)
        } else if (skin === 4) {
          const fan = Math.sin(Math.PI * v * 3) ** 2
          outer.x += 0.25 * fan - 0.08
          outer.z += 0.27 * v + fan * 0.19
        } else if (skin === 5) {
          const tail = Math.max(0, (v - 2.25) / 0.75) ** 2
          outer.x += 0.31 * Math.sin(v * 4.8) + 0.14 * Math.sin(clock * 3) * tail
          outer.z += 0.25 * v - 0.27 + 0.86 * tail
          outer.y += 0.24 * tail
        } else if (skin === 6) {
          const fan = Math.sin((Math.PI * v) / 3)
          outer.x += 0.59 * fan - 0.14 - 0.05 * Math.cos(14 * v)
          outer.z += 0.36 * v - 0.22 + 0.28 * fan
          outer.y += 0.15 * Math.cos(clock * 3 + v)
        } else {
          outer.x -= 0.18 * scallop
          outer.z -= 0.14 * scallop
        }
        outer.x *= sign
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
