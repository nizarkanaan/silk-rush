import { Color, MathUtils } from 'three'

// One sky, one shadow atlas. Keep the lights on the same horizon throughout the fade.
export const nightMix = { value: 0 }
export function createNight(scene, sky, sun) {
  const ambient = scene.children.find((child) => child.isHemisphereLight)
  sky.material.uniforms.night = nightMix
  const palette = [
    [sun.color, 0xaadfff],
    [ambient.color, 0x99bfff],
    [ambient.groundColor, 0x9f82e1],
    [scene.fog.color, 0x623e99],
  ].map(([color, target]) => [color, color.clone(), new Color(target)])
  const power = sun.intensity
  const distance = scene.fog.far
  let previous
  return (amount) => {
    const t = MathUtils.clamp(amount, 0, 1)
    if (t === previous) return
    previous = nightMix.value = t
    for (const [color, start, end] of palette) color.lerpColors(start, end, t)
    sun.intensity = MathUtils.lerp(power, 1.45, t)
    scene.fog.far = MathUtils.lerp(distance, 244, t)
  }
}

// Sky and stars live on the same camera-centred sphere, including in the
// mirror pass. Only fragments inside the disc need the extra lunar detail.
export const skyFragment = `
  varying vec3 ray;
  uniform float drift, night;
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
  void main(){
    vec3 d=normalize(ray);
    float h=max(0.,d.y);
    vec3 light=normalize(vec3(-.715,.365,-1.));
    float dist=length(light-d);
    vec3 sky=mix(vec3(.90,.43,.40),vec3(.47,.19,.39),smoothstep(.0,.47,h));
    sky=mix(sky,vec3(.046,.059,.21),smoothstep(.26,.87,h));
    vec2 uv=d.xz/(h+.12)*vec2(2.,5.)+vec2(drift,0.);
    float clouds=noise(uv)*.55+noise(uv*2.3)*.27+noise(uv*5.7)*.12+noise(uv*15.)*.06;
    float cover=smoothstep(.48,.77,clouds)*smoothstep(.01,.27,h)*(1.-h);
    sky=mix(sky,vec3(1.,.54,.37),cover*.62);
    float sun=1.-smoothstep(0.,.49,night);
    sky+=sun*(vec3(.78,.31,.055)*exp(-dist*3.)+vec3(1.,.69,.19)*exp(-dist*11.));
    sky+=sun*vec3(1.,.94,.68)*(1.-smoothstep(.067,.069,dist));
    if(night>.0) {
      vec3 axis=normalize(vec3(-1.23,.78,-1.));
      vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
      float span=distance(axis,d);
      float horizon=clamp(cameraPosition.y*.0017,0.,.3);
      vec3 dusk=mix(vec3(.27,.054,.23),vec3(.024,.016,.12),smoothstep(-horizon,.31,d.y));
      dusk=mix(dusk,vec3(.002,.003,.027),smoothstep(.20,.69,h));
      dusk+=stars(d)*smoothstep(.08,.32,h);
      dusk+=vec3(.09,.38,.67)*exp(-span*7.)+vec3(.025,.064,.14)*exp(-span*2.);
      float radius=.115;
      if(span<radius+.005 && night>.26) {
        vec2 lunar=vec2(dot(d,east),dot(d,cross(east,axis)))/radius;
        float rise=smoothstep(.26,.86,night);
        dusk=mix(dusk,moon(lunar),rise*(1.-smoothstep(radius-.0012,radius+.0012,span)));
      }
      dusk+=vec3(.027,.101,.17)*exp(-abs(span-radius)*47.);
      dusk=mix(dusk,vec3(.276,.082,.41)+vec3(.06,.28,.35)*exp(-span*3.),cover*.63);
      sky=mix(sky,dusk,1.-(1.-night)*(1.-night));
    }
    // When gliding above the skyline the underside of the sky meets the
    // distant water. Fade into the exact far-water colour before the seam.
    vec3 haze=mix(vec3(.67,.34,.40),vec3(.114,.052,.30),night);
    float viewDepth=-(mat3(viewMatrix)*d).z;
    float seaDepth=-360.*d.y/max(.01,viewDepth*(cameraPosition.y+1.));
    sky=mix(sky,haze,smoothstep(.44,1.,seaDepth));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }`
