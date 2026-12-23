import * as T from 'three'

// Pack relief, roughness and metalness into RGB. Generate tangent-space normals
// from the same relief so the highlights stay on the painted seams.
function atlas(n) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  return canvas.getContext('2d')
}

function finish(c, repeatX = 1, repeatY = 1) {
  const n = c.canvas.width
  const data = c.getImageData(0, 0, n, n).data
  const normals = new Uint8Array(data.length)
  const height = (x, y) => data[4 * (((y + n) % n) * n + ((x + n) % n))]
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++, i += 4) {
      normals[i] = 128 + (height(x - 1, y) - height(x + 1, y)) * 0.23
      normals[i + 1] = 128 + (height(x, y + 1) - height(x, y - 1)) * 0.23
      normals[i + 2] = normals[i + 3] = 255
    }
  const packed = new T.CanvasTexture(c.canvas)
  const normal = new T.DataTexture(normals, n, n)
  normal.flipY = normal.generateMipmaps = true
  normal.minFilter = T.LinearMipmapLinearFilter
  normal.magFilter = T.LinearFilter
  normal.needsUpdate = true
  for (const map of [packed, normal]) {
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(repeatX, repeatY)
  }
  return { normalMap: normal, roughnessMap: packed, metalnessMap: packed, metalness: 1 }
}

// One reusable bay at the same scale as the windows and their metal frames.
export function facadeFinish(w, h, vertical, style) {
  const c = atlas(128)
  const x = (128 - w) / 2 + (vertical ? 10 : 0),
    y = (128 - h) / 2
  c.fillStyle = '#a0ec00'
  c.fillRect(0, 0, 128, 128)
  c.fillStyle = '#c9955a'
  c.fillRect(x - 4, y - 4, w + 8, h + 9)
  c.fillRect(x - 5, y + h + 3, w + 10, 4)
  c.fillStyle = '#622631'
  c.fillRect(x, y, w, h)
  c.fillStyle = '#b88840'
  c.fillRect(x + w / 2 - 2, y, 4, h)
  if (style !== 2) c.fillRect(x, y + h * 0.3, w, 3)
  if (style === 0) c.fillRect(x, y + h * 0.7, w, 4)
  return finish(c, 6, 12)
}

const detail = { value: true },
  wetness = { value: 0 },
  ripple = { value: new T.Vector3(0, 0, 1) }
export function updateSurfaces(dt, playerPosition, effectsEnabled = true, wet = 0) {
  detail.value = effectsEnabled
  wetness.value = wet
  const r = ripple.value
  r.z += dt
  if (
    playerPosition.y < 0.48 &&
    r.z > 0.26 &&
    Math.hypot(playerPosition.x - r.x, playerPosition.z - r.y) > 0.48
  )
    r.set(playerPosition.x, playerPosition.z, 0)
}

// Bake wear and puddle decals once. The street has a dry roughness well above
// the puddles', so their green channel doubles as the wet surface mask.
function weather(c, rand, street) {
  const a = atlas(512)
  a.scale(0.5, 0.5)
  a.fillStyle = '#ede100'
  a.fillRect(0, 0, 1024, 1024)
  if (street) {
    a.fillStyle = '#809200'
    a.fillRect(96, 96, 832, 832)
    a.fillStyle = '#ede700'
    for (let x = 100; x <= 892; x += 36) for (let y = 100; y <= 892; y += 36) a.fillRect(x, y, 34, 34)
    for (const [x, y, rx, ry] of [
      [43, 495, 39, 74],
      [755, 63, 80, 22],
      [365, 973, 62, 27],
      [966, 269, 31, 66],
      [42, 816, 32, 42],
    ]) {
      const shape = new Path2D()
      for (let i = 0; i < 30; i++) {
        const t = (i * Math.PI) / 15,
          r = 0.77 + 0.23 * rand()
        shape.lineTo(x + rx * r * Math.cos(t), y + ry * r * Math.sin(t))
      }
      shape.closePath()
      a.fillStyle = '#e83300'
      a.fill(shape)
      c.fillStyle = '#22355791'
      c.fill(shape)
      c.strokeStyle = '#b499b87a'
      c.stroke(shape)
    }
  } else {
    a.fillStyle = '#32892c'
    for (let i = 0; i < 1024; i += 128) {
      a.fillRect(i, 0, 2, 1024)
      a.fillRect(0, i, 1024, 2)
    }
  }
  for (let i = 0; i < 52; i++) {
    const x = rand() * 1024,
      y = rand() * 1024
    const n = 6 + rand() * 34
    const stain = c.createRadialGradient(x, y, 0, x, y, n)
    stain.addColorStop(0, '#37233838')
    stain.addColorStop(1, '#32233300')
    c.fillStyle = stain
    c.fillRect(x - n, y - n, n * 2, n * 2)
    a.fillStyle = '#d0a60070'
    a.fillRect(x, y, n, n * 0.38)
    for (let j = 0; j < 5; j++) {
      c.fillStyle = j % 2 ? '#cfc4b427' : '#28263529'
      c.fillRect(x + rand() * 14, y + rand() * 8, n * rand(), 1 + rand())
    }
  }
  if (street) {
    // Asphalt has no metal. Store low spots that fill up during rainfall in
    // the unused blue channel so the reflection pass stays local to puddles.
    a.globalCompositeOperation = 'lighter'
    for (let side = 0; side < 4; side++) {
      a.translate(1024, 0)
      a.rotate(Math.PI / 2)
      a.save()
      a.scale(1, 0.52)
      for (let i = 0; i < 26; i++) {
        const x = rand() * 1024,
          y = 33 + rand() * 240
        const low = a.createRadialGradient(x, y, 0, x, y, 63)
        low.addColorStop(0, '#0000ff')
        low.addColorStop(1, '#00000000')
        a.fillStyle = low
        a.fillRect(x - 63, y - 63, 126, 126)
      }
      a.restore()
    }
    return { ...finish(a), metalness: 0 }
  }
  return finish(a)
}

// Five short relief steps on nearby roof tiles. The upper slab is the physical
// plane. Only the inset joint moves in the texture as the player looks across it.
const parallax = `
  vec2 pavingUV=vMapUv;
  float eyeDistance=length(vViewPosition);
  if(surfaceDetail && eyeDistance<10.0) {
    vec3 eyeDir=inverseTransformDirection(vViewPosition,viewMatrix);
    float fade=1.-smoothstep(5.,10.,eyeDistance);
    vec2 travel=vec2(-eyeDir.x,eyeDir.z)*(.0015*fade/max(.26,eyeDir.y));
    float gap=1.-textureLod(roughnessMap,pavingUV,0.).r;
    for(int i=1;i<=5;i++){
      vec2 uvNext=vMapUv+travel*(float(i)*.2);
      float nextGap=1.-textureLod(roughnessMap,uvNext,0.).r-float(i)*.2;
      if(nextGap<=0.) {
        pavingUV=mix(pavingUV,uvNext,gap/max(.001,gap-nextGap));
        break;
      }
      gap=nextGap;
      pavingUV=uvNext;
    }
  }
`

const puddles = `
  float pooling=1.-smoothstep(.20,.36,roughnessFactor);
  outgoingLight+=vec3(.016,.035,.066)*wetness*(1.-roughnessFactor);
  if(!surfaceDetail) outgoingLight+=vec3(.04,.075,.12)*wetness*pooling;
  else if(pooling>0.) {
    vec3 dir=inverseTransformDirection(vViewPosition, viewMatrix);
    vec2 point=cameraPosition.xz-dir.xz*length(vViewPosition);
    float d=distance(point,footfall.xy)-footfall.z*1.8;
    float ring=exp(-abs(d)*7.)*(1.-smoothstep(.1,.6,footfall.z));
    float grazing=1.-clamp(dir.y,0.,1.);
    vec3 reflection=mix(vec3(.06,.12,.25),vec3(.36,.16,.16),grazing);
    outgoingLight+=pooling*(reflection*(.16+.43*grazing*grazing)+vec3(.68,.45,.24)*ring);
  }
`

export function paving(c, map, rand, street) {
  const material = new T.MeshStandardMaterial({ map, ...weather(c, rand, street) })
  material.customProgramCacheKey = () => (street ? 'street' : 'roof')
  material.onBeforeCompile = (shader) => {
    shader.uniforms.surfaceDetail = detail
    shader.uniforms.footfall = ripple
    let frag = 'uniform bool surfaceDetail; uniform vec3 footfall;\n' + shader.fragmentShader
    // Reserve the opaque scene alpha channel for the screen-space puddle mask.
    if (street) {
      shader.uniforms.wetness = wetness
      frag =
        'uniform float wetness;\n' +
        frag.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
         roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.44-.24*texelRoughness.b),wetness);
         diffuseColor.rgb*=1.-.32*wetness;`,
        )
      frag = frag.replace(
        '#include <opaque_fragment>',
        puddles +
          `
      #include <opaque_fragment>
      if(surfaceDetail) gl_FragColor.a=1.-pooling;
    `,
      )
    } else {
      for (const [chunk, uv] of [
        ['map_fragment', 'vMapUv'],
        ['roughnessmap_fragment', 'vRoughnessMapUv'],
        ['metalnessmap_fragment', 'vMetalnessMapUv'],
        ['normal_fragment_maps', 'vNormalMapUv'],
      ]) {
        const setup = chunk === 'map_fragment' ? parallax : ''
        frag = frag.replace(
          '#include <' + chunk + '>',
          setup + T.ShaderChunk[chunk].replaceAll(uv, 'pavingUV'),
        )
      }
    }
    shader.fragmentShader = frag
  }
  return material
}
