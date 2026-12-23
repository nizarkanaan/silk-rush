import * as T from 'three'

// A distant, non-interactive skyline across the water. The entire strip fits
// on one cylinder, beyond the city's playable blocks and the reach of silk.
export function horizon(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 4096
  canvas.height = 384
  const c = canvas.getContext('2d')
  let seed = 131
  function rand() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  function rect(color, ...bounds) {
    c.fillStyle = color
    c.fillRect(...bounds)
  }
  const base = 318
  const layers = [
    ['#c18499', '#eda597', 1.1],
    ['#936d92', '#c48b99', 0.85],
    ['#615783', '#a26e8b', 0.52],
  ]
  for (const [shade, lit, scale] of layers) {
    for (let x = -16; x < canvas.width; x += 10 + rand() * 27) {
      const w = Math.floor(17 + rand() * 38)
      const height = (66 + rand() * 56 + Math.pow(rand(), 4) * 94) * scale
      const y = base - height
      const stepped = rand() > 0.64
      if (stepped) {
        rect(shade, x + w * 0.22, y - 13, w * 0.56, 18)
        rect(shade, x + w * 0.34, y - 23, w * 0.32, 12)
        rect(shade, x + w * 0.49, y - 43, 1.5, 26)
        rect('#ffd499', x + w * 0.49, y - 43, 1.5, 2)
      }
      rect(shade, x, y, w, height + 2)
      rect(lit, x, y, w * 0.23, height)
      rect('#ffc0a544', x, y, 1, height)
      for (let col = x + w * 0.26; col < x + w - 2; col += 3) {
        if (stepped && rand() < 0.22) rect('#ffb58470', col, y + 2, 1, Math.min(height, 54))
        for (let row = y + 4; row < base; row += 5) {
          if (rand() < 0.24) rect('#ffd79e85', col, row, 1.5, 2)
        }
      }
    }
  }
  c.globalCompositeOperation = 'source-atop'
  const haze = c.createLinearGradient(0, 40, 0, 320)
  haze.addColorStop(0, '#ffb69c10')
  haze.addColorStop(0.6, '#ffad9450')
  haze.addColorStop(1, '#e6a2a2e0')
  rect(haze, 0, 0, canvas.width, base)
  c.globalCompositeOperation = 'source-over'
  rect('#d3989f', 0, base, canvas.width, 66)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  const skyline = new T.Mesh(
    new T.CylinderGeometry(221, 221, 130, 96, 1, true),
    new T.MeshBasicMaterial({ map, side: T.BackSide, transparent: true, fog: false, depthWrite: false }),
  )
  skyline.renderOrder = -3
  skyline.position.y = 42
  const sea = new T.Mesh(
    new T.CircleGeometry(275, 64).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `
        varying vec3 point;
        void main() {
          point=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader: `
        varying vec3 point;
        uniform float time;
        void main() {
          vec2 p=point.xz;
          vec2 delta=p-cameraPosition.xz;
          float d=length(delta);
          vec2 s=normalize(vec2(-.715,-1.));
          float x=dot(p,vec2(s.y,-s.x)), z=dot(p,s);
          float ripple=sin(z*5.+sin(x*1.4+time)+time*2.)*.5+
            sin(z*12.+cos(x+z*.5+time*.72)-time*2.1)*.35;
          float light=smoothstep(.89,.998,dot(s,delta/max(d,.001))+ripple*.034);
          vec3 water=mix(vec3(.025,.085,.16),vec3(.28,.115,.24),clamp(d/90.,0.,1.));
          water+=.032*ripple+vec3(1.,.42,.13)*light*(.32+smoothstep(.35,.65,ripple));
          gl_FragColor=vec4(mix(water,vec3(.67,.34,.40),smoothstep(40.,170.,d)),1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  sea.position.y = -1
  scene.add(skyline, sea)
  return (camera, dt) => {
    sea.material.uniforms.time.value += dt
    skyline.position.x = camera.position.x * 0.87
    skyline.position.z = camera.position.z * 0.87
    sea.position.x = camera.position.x
    sea.position.z = camera.position.z
  }
}
