import * as T from 'three'

// Hoops are transparent discs with an open center. A meter of ring trim
// costs the same two triangles from the launch roof to the bridge.
export function createHoops(scene) {
  const plane = new T.PlaneGeometry(2.4, 2.4)
  const rings = [0, 1, 2].map((index) => {
    const ring = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        transparent: true,
        side: T.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
        uniforms: { phase: { value: 0 }, layer: { value: index }, center: { value: 0.4 } },
        vertexShader: `
      varying vec2 xy;
      void main(){ xy=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `
      varying vec2 xy;
      uniform float phase, layer, center;
      float stroke(float d,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d));}
      void main(){
        float r=length(xy), a=atan(xy.y,xy.x), aa=max(fwidth(r),.001);
        float current=1.-step(.5,layer);
        float border=stroke(r-1.,.014+.011*current,aa);
        float segment=step(.32,fract(a*1.273+phase*.075));
        float dash=stroke(r-1.074,.008,aa)*segment;
        float wing=pow(abs(cos(4.*a)),50.);
        float facets=stroke(r-.95,.04,aa)*wing;
        float halo=pow(max(0.,1.-abs(1.-r)*5.5),3.);
        float mask=max(border,max(dash,facets));
        float d=abs(r-center);
        float target=(stroke(d,.008,aa)*step(.22,fract(a*1.91-phase*.13))+.45*exp(-28.*d))*current;
        vec3 amber=mix(vec3(1.8,.63,.04),vec3(1.6,1.45,.55),mask);
        vec3 color=mix(vec3(.49,.8,1.35),amber,current);
        float alpha = (mask+.47*halo)*(1.-layer*.36);
        color = mix(color,vec3(.12,1.6,1.12),step(alpha,target));
        gl_FragColor=vec4(color,min(1.,max(alpha,target)));
        #include <colorspace_fragment>
      }`,
      }),
    )
    ring.visible = false
    scene.add(ring)
    return ring
  })
  const axis = new T.Vector3(0, 0, 1)
  return (run) => {
    rings.forEach((ring, i) => {
      const gate = run?.course.gates[run.index + i]
      ring.visible = !!gate?.direction
      if (!ring.visible) return
      ring.position.copy(gate.center)
      ring.quaternion.setFromUnitVectors(axis, gate.direction)
      ring.scale.setScalar(gate.radius)
      ring.material.uniforms.center.value = 3.6 / gate.radius
      ring.material.uniforms.phase.value = run.time
    })
  }
}
