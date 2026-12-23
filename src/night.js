import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  RedFormat,
  RepeatWrapping,
  Vector3,
} from 'three'

// A seamless cloud field shared by the sky and water reflection. Generate
// the six noise octaves once, then sample the same tile from different scales
// and directions to shade the clouds. Mips keep thin edges stable in flight.
function cloudField() {
  const size = 512
  const field = new Float32Array(size * size)
  let seed = 7201
  for (let cells = 8, weight = 0.43; cells <= 256; cells *= 2, weight *= 0.58) {
    const grid = Float32Array.from({ length: cells * cells }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    })
    for (let y = 0; y < size; y++) {
      const v = (y * cells) / size
      const top = Math.floor(v) * cells,
        bottom = (top + cells) % grid.length
      const ty = MathUtils.smoothstep(v % 1, 0, 1)
      for (let x = 0; x < size; x++) {
        const u = (x * cells) / size
        const left = Math.floor(u),
          right = (left + 1) % cells
        const tx = MathUtils.smoothstep(u % 1, 0, 1)
        const a = MathUtils.lerp(grid[top + left], grid[top + right], tx)
        const b = MathUtils.lerp(grid[bottom + left], grid[bottom + right], tx)
        field[y * size + x] += weight * MathUtils.lerp(a, b, ty)
      }
    }
  }
  const tile = new DataTexture(
    Uint8Array.from(field, (v) => Math.round(v * 255)),
    size,
    size,
    RedFormat,
  )
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.magFilter = LinearFilter
  tile.minFilter = LinearMipmapLinearFilter
  tile.generateMipmaps = tile.needsUpdate = true
  return tile
}

// One sky, one shadow atlas. Keep the lights on the same horizon throughout the fade.
export const nightMix = { value: 0 }
export const keyDirection = new Vector3(-1.16, 0.69, -1).normalize()
export function createNight(scene, sky, sun) {
  const ambient = scene.children.find((child) => child.isHemisphereLight)
  sky.material.uniforms.night = nightMix
  sky.material.uniforms.rain = { value: 0 }
  sky.material.uniforms.tone = { value: 0 }
  sky.material.uniforms.keyDirection = { value: keyDirection }
  sky.material.uniforms.clouds = { value: cloudField() }
  // Opaque geometry has already filled the depth buffer before the sky pass.
  sky.renderOrder = 1
  const palette = [
    [sun.color, 0xaadfff, 0xffb2b8, 0xffda8a, 0xbbd5ff],
    [ambient.color, 0x99bfff, 0xfdd7ff, 0xfff4e2, 0xb3c7ee],
    [ambient.groundColor, 0x9f82e1, 0xb497c9, 0xba9ea5, 0x907faf],
    [scene.fog.color, 0x623e99, 0xce83b1, 0xe9aa8f, 0x9d9fc7],
  ].map(([color, ...colors]) => [color, color.clone(), ...colors.map((hex) => new Color(hex))])
  const power = sun.intensity
  return (amount, { rain, sunset }, camera) => {
    // A high camera looks through clear air before reaching street-level
    // haze. Hold the foreground colour longer to keep the next roof readable.
    scene.fog.near = 48 + 122 * MathUtils.smoothstep(camera.position.y, 40, 248)
    const t = MathUtils.clamp(amount, 0, 1)
    nightMix.value = t
    sky.material.uniforms.tone.value = sunset
    sky.material.uniforms.rain.value = rain
    for (const [color, start, end, rose, amber, cloud] of palette) {
      color.lerpColors(start, sunset < 0 ? rose : amber, Math.abs(sunset))
      color.lerp(cloud, rain).lerp(end, t)
    }
    sun.intensity = MathUtils.lerp(power, 1.45, t) * (1 - 0.36 * rain)
  }
}

// Sky and stars live on the same camera-centred sphere, including in the
// mirror pass. Only fragments inside the disc need the extra lunar detail.
export const skyFragment = `
  varying vec3 ray;
  uniform vec3 keyDirection;
  uniform float drift, night, tone, rain;
  uniform sampler2D clouds;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
  float noise(vec2 uv){
    vec2 i=floor(uv), f=fract(uv); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  vec3 stars(vec3 d) {
    // Stereographic projection gives a seamless sky without polar streaks.
    vec2 uv=d.xz*(104./(1.+max(0.,d.y)));
    vec2 id=floor(uv);
    float seed=hash(id);
    vec2 p=fract(uv)-.5+.62*vec2(hash(id+3.7)-.5,hash(id+9.1)-.5);
    float size=.035+.05*pow(seed,9.);
    float core=1.-smoothstep(.0,size,length(p));
    float twinkle=.79+.21*sin(114.*drift+42.*seed);
    vec3 tint=mix(vec3(.37,.82,1.),vec3(1.,.74,.53),hash(id+4.7));
    float halo=max(.0,1.-length(p)*4.);
    float glint=pow(max(.0,1.-abs(p.x*p.y)*340.),5.)*halo;
    return tint*twinkle*(core*seed+step(.966,seed)*(glint+.23*halo*halo));
  }
  float crater(vec2 p, vec2 center, float size) {
    vec2 v=(p-center)/size;
    float outer=1.-smoothstep(.88,1.08,length(v));
    float inside=1.-smoothstep(.71,.96,length(v+vec2(-.06,.12)));
    return .18*outer-.38*inside;
  }
  vec3 moon(vec2 q){
    float z=sqrt(max(0.,1.-dot(q,q)));
    vec2 p=q*(1.+.24*(1.-z));
    float relief=noise(4.*p)*.57+noise(11.*p)*.23+noise(23.*p)*.13+noise(66.*p)*.07;
    float maria=smoothstep(.48,.61,relief+.06*p.y);
    float a=1.-.58*maria+(relief-.5)*.18+.15*(1.-z);
    a+=crater(p,vec2(.32,.46),.174)+crater(p,vec2(.66,.21),.074)
      +crater(p,vec2(-.38,-.12),.083)+crater(p,vec2(.16,-.59),.10)
      +crater(p,vec2(-.67,.26),.10)+crater(p,vec2(-.17,.74),.064);
    return vec3(.62,.89,1.06)*a+vec3(.025,.08,.17);
  }
  float field(vec2 p) { return texture2D(clouds,p).r; }
  vec3 aurora(vec3 d){
    // Two folded veils of light crossing the sky. Varying the displacement
    // across their width gives fine vertical pleats without a seam overhead.
    vec2 p = mat2(.8,-.6,.6,.8)*d.xz/(.39+max(.0,d.y));
    float x = p.x+.32*p.y;
    float wave = sin(x*5.+.78*drift)*.14+sin(x*10.-1.6*drift)*.046;
    float fold = p.y+wave+.045*sin(15.*x+.9*drift);
    float k = fold+.24+.075*sin(3.*x-1.9*drift);
    float j = fold-.58+.19*sin(2.*x+.95*drift);
    float streaks = field(vec2(x*1.77,fold*.046+drift*.21));
    float glow = .42+.98*streaks*streaks;
    float a = smoothstep(-.029,.035,k)*exp(-abs(k)*8.);
    float b = smoothstep(-.018,.03,j)*exp(-abs(j)*10.);
    vec3 tint = mix(vec3(.15,.04,.38),vec3(.016,.42,.39),.5+.5*sin(5.*x-6.*k+drift));
    vec3 veil = tint*(a+.26*exp(-abs(k)*4.))+vec3(.16,.038,.31)*b;
    return veil*glow*smoothstep(.12,.46,d.y);
  }
  void main(){
    vec3 d=normalize(ray);
    // From the highest roofs the visible horizon sinks below eye level.
    float rise=clamp((cameraPosition.y-45.)*.00091,0.,.24);
    float h=max(0.,d.y+rise*(1.-d.y));
    vec3 light=keyDirection;
    float dist=length(light-d);
    float sunset=exp(-dist*1.4);
    vec3 sky=mix(vec3(1.09,.43,.235),vec3(.36,.095,.34),smoothstep(.015,.43,h));
    sky=mix(sky,vec3(.054,.074,.33),smoothstep(.22,.78,h));
    sky=mix(sky,vec3(.028,.044,.22),smoothstep(.7,1.,h));
    // View the clouds on a tilted, slowly drifting layer. An offset sample
    // toward the setting sun picks out the edge of each illuminated billow.
    vec2 uv=d.xz/(h+.27)*vec2(.126,.217)+vec2(.17+drift*.07,.21);
    float curl=field(uv*1.8+vec2(.17,.25+drift*.038));
    vec2 q=uv+vec2(curl-.5,field(uv.yx*2.1)-.5)*.067;
    float base=field(q);
    float detail=field(q*4.65+drift*.05);
    float density=base+(detail-.5)*.17;
    vec2 toward=light.xz*(h+.27)-d.xz*(light.y+rise*(1.-light.y)+.27);
    vec2 slope=toward/(.17+length(toward));
    float shade=field(q+slope*.023);
    float thin=smoothstep(.46,.57,density);
    float edge=1.-smoothstep(.48,.55,density);
    float lit=smoothstep(-.11,.16,base-shade);
    float cover=smoothstep(.443,.515,density)*smoothstep(.035,.24,h);
    float streaks=field(uv*vec2(1.32,5.7)-drift*.038);
    vec3 wisps=vec3(.26,.135,.11)*smoothstep(.52,.81,streaks)*smoothstep(.09,.45,h);
    sky+=wisps;
    vec3 body=mix(vec3(.48,.10,.22),vec3(.15,.071,.24),smoothstep(.22,.87,h));
    body=mix(body,vec3(.93,.235,.16),.44*lit+.38*(1.-thin));
    body+=vec3(.91,.49,.055)*(edge+.36*lit)*(.5+sunset);
    body+=vec3(.55,.26,.01)*smoothstep(.46,.49,density)*edge;
    body+=vec3(.20,.085,.082)*(detail-.5);
    sky=mix(sky,body,cover*.91);
    // Soft sunlight shafts between clouds. The true shadowed light shafts
    // around buildings are handled separately by the lighting pass.
    vec3 rel=d-light*dot(d,light);
    vec2 ang=vec2(dot(rel,normalize(cross(vec3(0.,1.,0.),light))),rel.y)/max(.01,length(rel));
    float beam=smoothstep(.47,.65,field(ang*.83))+.38*smoothstep(.48,.67,field(ang*2.4));
    sky+=vec3(.21,.109,.042)*beam*exp(-dist*2.15)*(1.-cover*.68);
    sky+=vec3(.54,.196,.019)*exp(-dist*2.9)+vec3(1.17,.58,.14)*exp(-dist*9.);
    sky+=vec3(1.84,1.29,.85)*(1.-smoothstep(.068,.070,dist));
    // Berry pink through apricot. Cool showers use the same moving cloud
    // field, retaining the warm sliver of daylight nearest the horizon.
    sky*=vec3(1.,1.+.41*tone,1.-.38*tone);
    if(night>.0) {
      vec3 axis=light;
      vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
      float span=distance(axis,d);
      float horizon=clamp(cameraPosition.y*.0017,0.,.3);
      vec3 dusk=mix(vec3(.27,.054,.23),vec3(.035,.019,.157),smoothstep(-horizon,.31,d.y));
      dusk=mix(dusk,vec3(.003,.005,.029),smoothstep(.20,.69,h));
      dusk+=aurora(d);
      dusk+=stars(d)*smoothstep(.08,.32,h);
      dusk+=vec3(.09,.38,.67)*exp(-span*7.)+vec3(.025,.064,.14)*exp(-span*2.);
      float radius=.115;
      if(span<radius+.005) {
        vec2 lunar=vec2(dot(d,east),dot(d,cross(east,axis)))/radius;
        dusk=mix(dusk,moon(lunar),1.-smoothstep(radius-.0012,radius+.0012,span));
      }
      dusk+=vec3(.027,.101,.17)*exp(-abs(span-radius)*47.);
      vec3 veil=mix(vec3(.032,.013,.105),vec3(.12,.048,.244),lit);
      veil+=vec3(.023,.23,.38)*(edge+.31*lit)*exp(-span*2.7);
      dusk=mix(dusk,veil,cover*.56*(1.-.82*smoothstep(.15,.77,h)));
      sky=mix(sky,dusk,smoothstep(0.,1.,night));
    }
    vec3 storm=mix(vec3(.14,.19,.35),vec3(.041,.042,.129),night)*(.52+.9*lit+.4*detail);
    sky=mix(sky,storm,rain*(.44+.37*smoothstep(.02,.31,h)));
    // When gliding above the skyline the underside of the sky meets the
    // distant water. Fade into the exact far-water colour before the seam.
    vec3 haze=mix(vec3(.67,.34,.40),vec3(.114,.052,.30),night);
    float viewDepth=-(mat3(viewMatrix)*d).z;
    float seaDepth=-525.*d.y/max(.01,viewDepth*(cameraPosition.y+1.));
    sky=mix(sky,haze,smoothstep(.44,1.,seaDepth));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }`
