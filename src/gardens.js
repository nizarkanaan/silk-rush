import * as T from 'three'

export const gardensSpot = {
  name: 'Cloud Gardens',
  area: 'East',
  description: 'Glide past twin waterfalls and hanging gardens.',
  xyz: [255, 104.3, 15],
  dir: [1, 0, -0.12],
  pitch: 0.12,
}

export const gardensMoths = [
  [262, 105.3, 14, 4, -0.7, 1.1],
  [240, 1.5, 0, 14, 0, 1.6],
  [301, 20.5, -15, 0, 4, 1.1],
  [315, 85.5, 75, 0, 8, 1.2],
  [360, 121.5, -105, 6, 0, 1.2],
  [285, 65.5, -165, 0, 6, 0.8],
]

// West to east. The valley in column three runs past the faces of the falls.
// Each side has a high promenade and a second, lower series of stepping roofs.
const heights = [
  [24, 39, 82, 56, 35, 44, 18],
  [28, 45, 64, 64, 58, 55, 52],
  [34, 64, 46, 94, 76, 84, 38],
  [20, 66, 38, 76, 120, 120, 22],
  [48, 68, 33, 98, 62, 108, 48],
  [44, 80, 46, 112, 112, 140, 66],
  [28, 75, 56, 184, 92, 53, 35],
  [35, 104, 40, 156, 136, 84, 32],
  [42, 75, 32, 126, 84, 72, 49],
  [37, 64, 27, 84, 58, 106, 68],
  [24, 45, 32, 84, 62, 138, 50],
  [46, 64, 47, 104, 88, 115, 30],
  [42, 84, 62, 87, 64, 74, 29],
  [31, 56, 93, 58, 66, 38, 23],
]

// [x, deck, z, width, depth] including a flush four-metre ferry landing
// from Copper Quay. The central east-west swing lane is open above street level.
const decks = [
  [208, 0, 0, 4, 10],
  [300, 64, -165, 10, 5],
  [255, 64, -120, 5, 10],
  [360, 120, -105, 10, 6],
  [330, 112, -45, 10, 6],
  [375, 108, -60, 6, 10],
  [315, 126, 30, 6, 10],
  [315, 84, 90, 5, 10],
  [375, 106, 90, 5, 10],
  [240, 45, 135, 10, 5],
]
const falls = [
  // x of spillway, z, top, pool level
  [305, -15, 184, 19],
  [305, 15, 156, 37],
  [335, -105, 120, 32],
  [365, 105, 138, 22],
]
for (const [x, z, , base] of falls) decks.push([x - 3, base, z, 6, 14])

// Terraces alternate on the outer edges of each spillway. Leave the
// center of the wall continuously climbable all the way up the falls.
const baskets = []
for (const [x, z, h, base] of falls) {
  for (let y = h - 6; y > base + 12; y -= 20) baskets.push([x - 1, y, z + ((h - y) % 40 === 6 ? 7.1 : -7.1)])
}
const towers = [],
  trees = [],
  shelves = []
heights.forEach((row, j) =>
  row.forEach((h, i) => {
    const x = 225 + 30 * i,
      z = -195 + 30 * j
    towers.push([x, z, h, [4, 3, 4, 2, 5, 2, 4][(i * 3 + j) % 7]])
    const side = (i + j) % 2 ? -1 : 1
    if (h > 70 || (i + j) % 3 === 0) trees.push([x + 6.7 * side, h, z + 6.7, h > 90 ? 1.2 : 1])
    if (h > 100) trees.push([x - 6.7 * side, h, z - 6.7, 1.2])
    // Projecting planters on the north/south faces. Never enter the
    // central flight avenue or block a wall leading onto a skywalk.
    if (h >= 90 && x >= 315) {
      const sign = Math.sign(z)
      for (let y = h - 16; y > 12; y -= 28) {
        const shift = (h - 16 - y) % 56 ? -4 : 4
        shelves.push([x + shift, y, z + 11 * sign, sign])
      }
    }
  }),
)

export function gardensLayout({ solid, building, place }) {
  for (const [x, z, h, style] of towers) {
    building(x, z, 20, 20, h, style)
    if (x === 225 || x === 405) place('Lamp', x - 7, 0, z + Math.sign(z) * 11)
    if (h < 65 && (x + z) % 90 === 0) place('Chiller', x + 6, h, z - 6)
    if (h < 45) place('Laurel', x + 11.2, 0, z + 4)
  }
  for (const [x, y, z, w, d] of decks) solid(x, y - 1, z, w, 1, d)
  for (const [x, y, z] of baskets) solid(x, y - 1.4, z, 2, 1.4, 5)
  for (const [x, y, z] of shelves) solid(x, y - 1.3, z, 9, 1.3, 2)
  for (const [x, y, z, s] of trees) {
    solid(x, y, z, 0.5 * s, 2.2 * s, 0.5 * s)
    solid(x, y + 2.2 * s, z, 4.3 * s, 3.1 * s, 4.3 * s)
  }
}

// The moving water hugs the tower face. Flow and foam use the same shader
// on all four curtains, so standing on a pool adds no extra draw calls.
function fallingWater() {
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main(){
        p=vec2(uv.x,uv.y*length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 p;
      void main(){
        float y=p.y+time*17.;
        float x=p.x+.007*sin(p.y*.84+time*3.);
        float stream=sin(80.*x+1.3*sin(39.*x)+.37*sin(y*.26));
        float glint=sin(197.*x+sin(94.*x)+.92*sin(y*.49));
        float lift=sin(23.*x+.24*sin(y*.8));
        float bright=.44+.14*stream+.13*glint+.18*lift;
        vec3 face=mix(vec3(.008,.17,.26),vec3(.07,1.13,.9),bright);
        float foam=1.-smoothstep(.25,1.75,p.y-.4*sin(43.*x+time*8.));
        float edge=smoothstep(.445,.48,abs(p.x-.5));
        float sparkle=smoothstep(.7,.99,glint)*smoothstep(.3,.94,sin(y*.8+31.*x));
        face+=vec3(.6,.79,.78)*max(foam,max(edge,.7*sparkle));
        gl_FragColor=vec4(face,1.);
        #include <colorspace_fragment>
      }`,
  })
  const water = new T.InstancedMesh(new T.PlaneGeometry(), material, falls.length)
  const piece = new T.Object3D()
  piece.rotation.y = -Math.PI / 2
  falls.forEach(([x, z, h, base], i) => {
    piece.position.set(x - 0.16, (h + base) / 2, z)
    piece.scale.set(8, h - base, 1)
    piece.updateMatrix()
    water.setMatrixAt(i, piece.matrix)
  })
  water.name = 'Cloud Gardens · waterfalls'
  return water
}

export function gardensScene(scene) {
  const walls = [],
    leaves = [],
    glows = []
  const dark = 0x17484d,
    mint = 0x5effd3,
    honey = 0xffdc84
  const group = new T.Group()
  group.name = 'Cloud Gardens'
  const water = fallingWater()
  group.add(water)
  scene.add(group)

  for (const [x, z, h] of towers) {
    const broad = h >= 70
    const span = broad ? 19.7 : 14.5
    walls.push([broad ? 0x49956b : 0x408978, x, h + 0.017, z, span, 0.028, span])
    // Sandstone paving lines divide each lawn into four green beds.
    if (broad) {
      walls.push([0xa0765e, x, h + 0.036, z, 3.4, 0.018, 19.5], [0xb78863, x, h + 0.035, z, 19.5, 0.018, 3.4])
      for (const sign of [-1, 1]) {
        glows.push(
          [honey, x + 1.72 * sign, h + 0.05, z, 0.1, 0.014, 19.55],
          [honey, x, h + 0.05, z + 1.72 * sign, 19.55, 0.014, 0.1],
        )
      }
    }
    // Bright edges on tall buildings break up long uninterrupted climbs.
    if (broad) {
      for (const sign of [-1, 1]) {
        walls.push([dark, x + sign * 9, h / 2, z, 1.65, h, 20.12])
        glows.push([mint, x + sign * 9, h / 2, z, 0.21, h - 2, 20.17])
      }
      for (let y = h - 2; y > 0; y -= 28) {
        walls.push([0x25685b, x, y, z, 20.14, 1.8, 20.14])
        glows.push([y === h - 2 ? honey : mint, x, y - 0.86, z, 20.18, 0.19, 20.18])
      }
    }
  }
  for (const [x, y, z, w, d] of decks) {
    walls.push([dark, x, y - 0.5, z, w, 1, d], [0x458c88, x, y + 0.016, z, w - 0.42, 0.026, d - 0.42])
    glows.push([mint, x, y - 0.22, z, w + 0.04, 0.24, d + 0.04])
    const across = w > d
    for (const s of [-1, 1])
      glows.push([
        honey,
        x + (across ? 0 : s * (w / 2 - 0.35)),
        y + 0.04,
        z + (across ? s * (d / 2 - 0.35) : 0),
        across ? w : 0.12,
        0.016,
        across ? 0.12 : d,
      ])
  }
  for (const [x, z, h, base] of falls) {
    for (const sign of [-1, 1]) {
      const side = z + sign * 4.45
      walls.push([dark, x - 0.05, (h + base) / 2, side, 0.12, h - base, 0.88])
      glows.push([honey, x - 0.13, (h + base) / 2, side, 0.08, h - base, 0.22])
    }
    glows.push(
      [0x44cac7, x - 2.88, base + 0.05, z, 5.4, 0.018, 9],
      [0xcbfff5, x - 0.4, base + 0.08, z, 0.7, 0.054, 9],
    )
    for (let j = 0; j < 26; j++) {
      const a = j * 2.4
      leaves.push([
        0x8dfcf7,
        x - 0.7 - 0.32 * Math.sin(a),
        base + 0.26,
        z + 4 * Math.cos(a),
        0.46,
        0.3 + 0.36 * Math.sin(j) ** 2,
        0.48,
      ])
    }
  }
  for (const [x, y, z] of baskets) {
    walls.push([dark, x, y - 0.7, z, 2, 1.4, 5])
    glows.push([honey, x, y - 0.26, z, 2.05, 0.19, 5.05])
    for (let i = 0; i < 6; i++) {
      const length = 1.8 + 2.6 * Math.sin(i * 3.5 + y) ** 2
      leaves.push(
        [i % 2 ? 0x95db51 : 0x38bd6c, x - 1, y - 0.3, z - 2 + 0.8 * i, 0.83, 0.64, 0.88],
        [i % 2 ? 0x36b878 : 0x20957a, x - 1.2, y - length, z - 2 + 0.8 * i, 0.36, length, 0.54],
        [i % 2 ? 0xff6e83 : 0xffc954, x - 1.55, y - 0.35, z - 2 + 0.8 * i, 0.36, 0.32, 0.35],
      )
    }
  }
  for (const [x, y, z, side] of shelves) {
    walls.push([dark, x, y - 0.65, z, 9, 1.3, 2])
    glows.push([honey, x, y - 0.15, z, 9.02, 0.14, 2.02])
    for (let i = 0; i < 8; i++) {
      const a = i * 3.7 + x + 0.3 * y
      const length = 1.3 + 2.3 * Math.sin(a) ** 2
      leaves.push(
        [i % 2 ? 0x3da073 : 0x9eec54, x + i - 3.5, y - 0.25, z + side, 0.91, 0.69, 0.75],
        [0x399685, x + i - 3.5, y - length, z + side * 1.15, 0.38, length, 0.35],
      )
    }
  }
  for (const [x, y, z, s] of trees) {
    walls.push([0x685444, x, y + 1.4 * s, z, 0.5 * s, 2.8 * s, 0.5 * s])
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4
      leaves.push([
        [0x207f67, 0x36b678, 0x87db57, 0xbde449][Math.floor(j / 2)],
        x + Math.cos(a) * 1.28 * s,
        y + (2.9 + j * 0.3) * s,
        z + Math.sin(a) * 1.28 * s,
        1.74 * s,
        1.13 * s,
        1.74 * s,
      ])
    }
    leaves.push([0x8ad753, x, y + 4.65 * s, z, 1.9 * s, 1.38 * s, 1.9 * s])
    if (s > 1)
      for (let j = 0; j < 12; j++) {
        const angle = j * 2.4
        leaves.push([
          j % 2 ? 0xff6478 : 0xffb771,
          x + Math.cos(angle) * 2.42 * s,
          y + (3.3 + Math.sin(angle * 3) * 0.72) * s,
          z + Math.sin(angle) * 2.42 * s,
          0.43 * s,
          0.49 * s,
          0.51 * s,
        ])
      }
  }

  // Cluster geometry by material; all planters and vegetation remain static.
  function draw(parts, geometry, material) {
    const mesh = new T.InstancedMesh(geometry, material, parts.length)
    const m = new T.Matrix4(),
      tint = new T.Color()
    parts.forEach(([c, x, y, z, w, h, d], i) => {
      mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, tint.setHex(c))
    })
    mesh.castShadow = mesh.receiveShadow = !material.isMeshBasicMaterial
    group.add(mesh)
  }
  const cube = new T.BoxGeometry()
  draw(walls, cube, new T.MeshLambertMaterial())
  draw(glows, cube, new T.MeshBasicMaterial())
  draw(leaves, new T.IcosahedronGeometry(1), new T.MeshLambertMaterial())
  return (dt, position) => {
    group.visible = position.x > -45 && Math.abs(position.z) < 450
    water.material.uniforms.time.value += dt
  }
}
