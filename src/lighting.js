import * as T from 'three'
import { nightMix } from './night.js'

// Fullscreen effects operate in linear light. The HUD is a separate DOM layer.
const vertexShader = `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = vec4(position.xy,0.,1.);
  }`

const depthFunctions = `
  varying vec2 vUv;
  uniform sampler2D depthMap;
  uniform vec2 clipPlane;
  float depthAt(vec2 uv){
    float d=texture2D(depthMap,uv).x;
    return clipPlane.x*clipPlane.y / (clipPlane.y-d*(clipPlane.y-clipPlane.x));
  }`

// Reconstruct view-space positions from the main depth buffer. Gather local
// occlusion and a single diffuse bounce, then integrate shafts in the air
// between the eye and that surface using the city's static sunlight atlas.
const atmosphere = `
  #include <packing>
  ${depthFunctions}
  uniform sampler2D image, sunlight;
  uniform mat4 viewToLight;
  uniform vec3 sunDir;
  uniform float night;
  uniform vec2 fov;
  vec3 ray(vec2 uv){ return vec3((2.*uv-1.)*fov,-1.); }
  void main(){
    vec3 r=ray(vUv), viewPos=r*depthAt(vUv);
    vec3 dx=dFdx(viewPos), dy=dFdy(viewPos);
    float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    float occlusion=0.;
    vec3 bounce=vec3(0.);
    if(viewPos.z>-58. && max(length(dx),length(dy)) < -.12*viewPos.z){
      vec3 n=normalize(cross(dx,dy));
      float radius=clamp(.18-.105*viewPos.z,.25,1.65);
      vec2 reach=-radius/(2.*viewPos.z*fov);
      vec2 angle=vec2(cos(seed*6.283),sin(seed*6.283));
      for(int i=0;i<8;i++){
        angle=mat2(-.7374,.6755,-.6755,-.7374)*angle;
        vec2 uv=vUv+angle*reach*(.12+.11*float(i));
        vec3 delta=ray(uv)*depthAt(uv)-viewPos;
        float d=length(delta);
        float w=max(0.,dot(n,delta)/max(.001,d)-.10)*max(0.,1.-d/radius);
        occlusion+=w;
        bounce+=w*min(texture2D(image,uv).rgb,vec3(1.));
      }
      float fade=1.-smoothstep(38.,58.,-viewPos.z);
      occlusion=min(.56,occlusion*.40)*fade;
      bounce*=.095*fade;
    }
    float path=min(length(viewPos),105.);
    vec3 direction=normalize(r);
    vec3 stepLight=mat3(viewToLight)*direction*path/16.;
    vec3 q=viewToLight[3].xyz+stepLight*seed;
    float light=0.;
    for(int i=0;i<16;i++){
      float blocker=unpackRGBAToDepth(texture2D(sunlight,q.xy));
      light+=step(q.z-.00012,blocker);
      q+=stepLight;
    }
    float facing=max(0.,dot(direction,sunDir));
    float phase=.029+.085*pow(facing,4.)+.30*pow(facing,20.);
    float scatter=(light/16.)*phase*(1.-exp(-path*.024));
    // The low sun can shine between very thin cables and roof trim. Resolve
    // those gaps from the camera's depth image as well as the shadow map.
    if(sunDir.z<-.45 && facing>.74){
      vec2 sun=.5-.5*sunDir.xy/(sunDir.z*fov);
      float visible=0.;
      for(int i=0;i<10;i++){
        vec2 uv=mix(vUv,sun,(float(i)+seed)*.093);
        visible+=step(.99999,texture2D(depthMap,uv).r);
      }
      float inFrame=1.-smoothstep(.43,.58,max(abs(sun.x-.5),abs(sun.y-.5)));
      scatter+=.020*visible*inFrame*pow(facing,10.)*smoothstep(1.,22.,path);
    }
    float mist=.14*(1.-exp(-path*.014));
    vec3 air=mix(vec3(1.,.515,.20),vec3(.053,.16,.36),night)*scatter
      +mix(vec3(.25,.235,.43),vec3(.069,.052,.194),night)*mist;
    gl_FragColor=vec4(air+bounce,occlusion+mist);
  }`

const extract = `
  varying vec2 vUv;
  uniform sampler2D image;
  uniform vec2 pixel;
  vec3 bright(vec2 uv){
    vec3 c=texture2D(image,uv).rgb;
    // A soft knee keeps painted red surfaces clean while retaining fine
    // saturated neon and high-energy lights in the linear HDR buffer.
    float energy=mix(dot(c,vec3(.2126,.7152,.0722)),max(c.r,max(c.g,c.b)),.34);
    return min(c,vec3(3.4))*smoothstep(.54,1.34,energy);
  }
  void main(){
    vec2 d=pixel*1.1;
    gl_FragColor=vec4(.25*(bright(vUv+d)+bright(vUv-d)+bright(vUv+d*vec2(1.,-1.))
      +bright(vUv+d*vec2(-1.,1.))),1.);
  }`

const blur = `
  varying vec2 vUv;
  uniform sampler2D source;
  uniform vec2 axis;
  void main(){
    vec4 sum=texture2D(source,vUv)*.2042;
    sum+=(texture2D(source,vUv+axis*1.4073)+texture2D(source,vUv-axis*1.4073))*.304;
    sum+=(texture2D(source,vUv+axis*3.2942)+texture2D(source,vUv-axis*3.2942))*.0939;
    gl_FragColor=sum;
  }`

const finish = `
  ${depthFunctions}
  uniform sampler2D image, air, bloom;
  uniform highp sampler3D palette;
  uniform vec2 pixel, fov;
  uniform vec3 up;
  uniform float focus, rush, night;
  // Trace reflections only where the paving shader marked a wet texel.
  vec3 wetStreet(vec3 base, float wet){
    float depth=depthAt(vUv);
    if(depth>30.)return base;
    vec3 p=vec3((2.*vUv-1.)*fov,-1.)*depth;
    vec3 dir=reflect(normalize(p),up);
    float prev=0., t=.17;
    for(int i=0;i<15;i++){
      vec3 q=p+dir*t;
      if(q.z>=-.05)break;
      vec2 uv=.5-.5*q.xy/(q.z*fov);
      vec2 edge=min(uv,1.-uv);
      if(min(edge.x,edge.y)<.005)break;
      if(-q.z>depthAt(uv)+.04){
        for(int j=0;j<3;j++){
          float mid=(prev+t)*.5;
          q=p+dir*mid;
          uv=.5-.5*q.xy/(q.z*fov);
          if(-q.z>depthAt(uv)) t=mid;
          else prev=mid;
        }
        float strength=.46*wet*smoothstep(.015,.14,min(edge.x,edge.y))*(1.-smoothstep(16.,30.,depth));
        return mix(base,texture2D(image,uv).rgb*vec3(.65,.73,.87),strength);
      }
      prev=t;
      t*=1.53;
    }
    return base;
  }
  vec3 lens(){
    vec4 scene=texture2D(image,vUv);
    vec3 color=scene.a<.98 ? wetStreet(scene.rgb,1.-scene.a) : scene.rgb;
    if(focus>0.){
      // Paused views focus on the spider or first-person aim point.
      float radius=clamp(abs(1.-focus/depthAt(vUv)),0.,1.);
      vec2 offset=vec2(1.,0.);
      vec3 sum=color;
      for(int i=1;i<=16;i++){
        offset=mat2(-.7374,.6755,-.6755,-.7374)*offset;
        sum+=texture2D(image,vUv+offset*pixel*radius*sqrt(float(i))*1.75).rgb;
      }
      return sum/17.;
    }
    vec2 edge=vUv-.5;
    float motion=rush*smoothstep(.085,.36,dot(edge,edge));
    if(motion<.005)return color;
    vec2 a=pixel*vec2(.46,.46), b=vec2(-a.x,a.y);
    vec2 trail=edge*motion*.011;
    vec3 ahead=texture2D(image,vUv+a+trail).rgb+texture2D(image,vUv+b+trail*.5).rgb;
    vec3 behind=texture2D(image,vUv-a-trail).rgb+texture2D(image,vUv-b-trail*.5).rgb;
    vec3 base=.25*(ahead+behind);
    float contrast=length(color-base);
    color=mix(color,base,max(motion*.74,.46*smoothstep(.035,.235,contrast)));
    return color+(ahead-behind)*vec3(.055,0.,-.055)*motion;
  }
  void main(){
    vec2 edge=vUv-.5;
    vec3 color=lens();
    vec4 atmosphere=texture2D(air,vUv);
    color=color*(1.-atmosphere.a)+atmosphere.rgb;
    vec3 glow=texture2D(bloom,vUv).rgb*.22+textureLod(bloom,vUv,2.1).rgb*.092;
    color=max(color+glow*(1.+.76*night),vec3(0.));
    color*=1.-(.32+.20*rush)*dot(edge,edge);
    // Roll off HDR highlights and look up the grade in perceptual space.
    color=min(color,vec3(.62))+.38*(1.-exp(-max(color-.62,vec3(0.))/.38));
    vec3 tint=texture(palette,(sqrt(color)*23.+.5)/24.).rgb;
    gl_FragColor=vec4(tint*tint,1.);
    #include <colorspace_fragment>
  }`

// Indigo shadows, warm midtones and clean whites. Linear interpolation
// between 24³ samples keeps the color transform constant across devices.
function grade() {
  const data = new Uint8Array(24 ** 3 * 4)
  let i = 0
  for (let b = 0; b < 24; b++)
    for (let g = 0; g < 24; g++)
      for (let r = 0; r < 24; r++) {
        const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 23
        const lift = 4 * l * (1 - l),
          warm = T.MathUtils.smoothstep(l, 0.27, 0.8)
        for (const [channel, bias] of [
          [r, 0.049 * warm - 0.014],
          [g, 0.008],
          [b, 0.035 - 0.066 * warm],
        ]) {
          const value = (channel / 23 - l) * 1.075 + l + lift * ((l - 0.42) * 0.085 + bias)
          data[i++] = Math.round(255 * T.MathUtils.clamp(value, 0, 1))
        }
        data[i++] = 255
      }
  const lut = new T.Data3DTexture(data, 24, 24, 24)
  lut.minFilter = lut.magFilter = T.LinearFilter
  lut.needsUpdate = true
  return lut
}

export function createLighting(renderer, sun, multisample = true) {
  const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  const gl = renderer.getContext()
  const format = type === T.HalfFloatType ? gl.RGBA16F : gl.RGBA8
  const samples =
    multisample && gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.length ? 2 : 0
  const base = new T.WebGLRenderTarget(1, 1, { type, samples, depthTexture: new T.DepthTexture(1, 1) })
  const air = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const ping = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  const pong = ping.clone()
  ping.texture.generateMipmaps = true
  ping.texture.minFilter = T.LinearMipmapLinearFilter
  const camera = new T.OrthographicCamera()
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null)
  quad.frustumCulled = false
  const uniforms = { night: nightMix }
  for (const [key, value] of Object.entries({
    image: base.texture,
    depthMap: base.depthTexture,
    sunlight: null,
    air: air.texture,
    bloom: ping.texture,
    source: null,
    axis: new T.Vector2(),
    pixel: new T.Vector2(),
    clipPlane: new T.Vector2(),
    palette: grade(),
    fov: new T.Vector2(),
    up: new T.Vector3(),
    sunDir: new T.Vector3(),
    viewToLight: new T.Matrix4(),
    rush: 0,
    focus: 0,
  }))
    uniforms[key] = { value }
  const pass = (fragmentShader) =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    })
  const mist = pass(atmosphere),
    bright = pass(extract),
    soften = pass(blur),
    display = pass(finish)
  function render(material, target) {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(quad, camera)
  }
  let ready = false
  function resize(w, h) {
    if (base.width === w && base.height === h) return
    ready = false
    base.setSize(w, h)
    air.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    ping.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    pong.setSize(ping.width, ping.height)
    uniforms.pixel.value.set(1 / w, 1 / h)
  }
  function draw(scene, cam, rush) {
    renderer.setRenderTarget(base)
    renderer.render(scene, cam)
    uniforms.clipPlane.value.set(cam.near, cam.far)
    uniforms.fov.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5])
    uniforms.sunlight.value = sun.shadow.map.texture
    uniforms.viewToLight.value.multiplyMatrices(sun.shadow.matrix, cam.matrixWorld)
    uniforms.sunDir.value.copy(sun.position).transformDirection(cam.matrixWorldInverse)
    uniforms.up.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse)
    uniforms.rush.value = rush
    uniforms.focus.value = 0
    render(mist, air)
    render(bright, ping)
    uniforms.axis.value.set(1 / ping.width, 0)
    uniforms.source.value = ping.texture
    render(soften, pong)
    uniforms.axis.value.set(0, 1 / ping.height)
    uniforms.source.value = pong.texture
    render(soften, ping)
    render(display, null)
    ready = true
  }
  function pause(focus) {
    if (!ready) return
    uniforms.focus.value = focus
    uniforms.rush.value = 0
    render(display, null)
  }
  return { resize, draw, pause }
}
