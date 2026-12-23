import * as T from 'three'

// These paths share Open World movement, collision and clock. A generous
// trigger at each bend lets a player cut corners and carry speed.
function route(info, points) {
  // Narrow openings get slimmer trim. Brushing a corner still counts.
  const gates = points.map(([x, y, z, radius, width = radius]) => ({
    center: new T.Vector3(x, y, z),
    radius,
    width,
  }))
  for (const [i, gate] of gates.entries()) {
    const from = gates[i - 1] ?? gate
    const to = gates[i + 1] ?? gate
    gate.direction = to.center.clone().sub(from.center).normalize()
  }
  const entry = gates.shift()
  return { ...info, entry, start: entry.center, gates }
}

export const lines = [
  route(
    {
      id: 'needle',
      name: 'The Needle',
      hint: 'Zenith Row · East of the gold crown',
      goal: 'Dive east, then bank right into the high arch',
    },
    [
      [11, 252, -366, 10],
      [55, 209, -357, 15],
      [96, 175, -350, 14],
      [105, 164, -315, 17],
      [105, 151, -276, 17],
    ],
  ),
  route(
    {
      id: 'carnival',
      name: 'Carnival Express',
      hint: 'Ferris wheel · Right of the axle',
      approach: 'Swing from the upper right rim',
      goal: 'Slip through the spokes, turn right over the coaster',
    },
    [
      [48, 55, 365, 7],
      [52, 55, 391, 8],
      [24, 50, 395, 11],
      [-8, 45, 391, 11],
      [-47, 40, 388, 11],
    ],
  ),
  route(
    {
      id: 'underworld',
      name: 'The Underworld',
      hint: 'Sunburst Bridge · Drop off the right edge',
      goal: 'Catch two swings under the deck',
      swings: 2,
    },
    [
      [-156, 14, 81, 3.8],
      [-165, 5.4, 52, 4.7],
      [-165, 6, 13, 5],
      [-165, 6, -25, 5],
      [-165, 5.4, -52, 4.7],
    ],
  ),
  route(
    {
      id: 'cloud',
      name: 'Cloud Nine',
      hint: 'Cloud Gardens · Between the waterfalls',
      goal: 'Glide through the falls, then turn right',
    },
    [
      [276, 101, 8, 7],
      [308, 95, 0, 6, 4],
      [342, 85, 0, 8, 4],
      [381, 73, 0, 10],
      [390, 66, 39, 9, 4],
    ],
  ),
  route(
    {
      id: 'street',
      name: 'Street Racer',
      hint: 'Downtown · Street beside the clock face',
      goal: 'Sprint north and take two lefts · 14 m/s',
    },
    [
      [0, 1.7, -16, 3.8],
      [0, 1.7, -39, 4],
      [0, 1.7, -58, 4.6],
      [-27, 1.7, -60, 5],
      [-30, 1.7, -24, 4],
      [-30, 1.7, 15, 4],
    ],
  ),
]

// Two translucent quads, no textures. The violet entry has a double
// chevron. The mint next gate and its fainter preview share this trim.
function portals(scene) {
  const quad = new T.PlaneGeometry(2.6, 2.6)
  const meshes = [0, 1].map((layer) => {
    const material = new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      uniforms: { start: { value: 0 }, preview: { value: layer }, time: { value: 0 } },
      vertexShader: `
        varying vec2 xy;
        void main(){
          xy=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 xy;
        uniform float start, preview, time;
        void main(){
          vec2 a=abs(xy);
          float r=mix(length(a), .81*(a.x+a.y),.75);
          float d=abs(r-1.);
          float aa=max(fwidth(r),.002);
          float corner=1.-smoothstep(.17,.35,min(a.x,a.y));
          float rim=1.-smoothstep(.014,.014+aa,d);
          float trim=corner*(1.-smoothstep(.025,.025+aa,abs(r-1.075)));
          float tick=abs(abs(xy.y + .8 - .65*a.x + .03*sin(time*4.))-.06);
          float arrow=(1.-smoothstep(.022,.022+aa,tick))*(1.-step(.24,a.x));
          float edge=max(max(rim,trim),arrow);
          float glow=1.-smoothstep(0.,.17,d);
          vec3 color=mix(vec3(.11,1.65,1.1),vec3(1.15,.35,2.),start);
          color=mix(color,vec3(.2,.65,1.1),preview);
          gl_FragColor=vec4(mix(color,vec3(1.65),.55*edge*corner),
            (1.-.56*preview)*max(edge,.55*glow*glow));
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new T.Mesh(quad, material)
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })
  const axis = new T.Vector3(0, 0, 1)
  return (i, gate, start, time) => {
    const mesh = meshes[i]
    mesh.visible = !!gate
    if (!gate) return
    mesh.position.copy(gate.center)
    mesh.quaternion.setFromUnitVectors(axis, gate.direction)
    mesh.scale.set(gate.width, gate.radius, 1)
    mesh.material.uniforms.start.value = Number(start)
    mesh.material.uniforms.time.value = time
  }
}

export function createLines(scene) {
  const show = portals(scene)
  let active = null,
    nearby = null,
    blocked = null,
    lastWeb = null
  let time = 0,
    sinceGate = 0

  function reset() {
    active = nearby = blocked = lastWeb = null
  }

  function end(reason) {
    const { line, time } = active
    active = lastWeb = null
    return { type: reason ? 'miss' : 'finish', line, time, reason }
  }

  function step(dt, player, allowStart = true) {
    time += dt
    const { p } = player
    if (!active) {
      if (blocked && p.distanceToSquared(blocked.start) > (blocked.entry.radius + 3) ** 2) blocked = null
      if (!allowStart) {
        nearby = null
        return null
      }
      const line = lines.find(
        (l) => l !== blocked && p.distanceToSquared(l.start) < 38 ** 2 && (l.id !== 'street' || p.y < 10),
      )
      if (!line) {
        nearby = null
        return null
      }
      if (nearby?.line !== line) nearby = { line, target: line.start }
      nearby.distance = p.distanceTo(line.start)
      if (nearby.distance > line.entry.radius) return null
      nearby = null
      blocked = line
      sinceGate = 0
      active = { line, index: 0, total: line.gates.length, time: 0, target: line.gates[0].center, swings: 0 }
      return { type: 'start', line, time: 0 }
    }
    const { line, index, target } = active
    active.time += dt
    sinceGate += dt
    const distance = p.distanceToSquared(target)
    if (sinceGate > 8 || distance > 80 ** 2) return end('Left the line')
    if (
      line.swings &&
      p.y < 11.5 &&
      player.web?.kind === 'swing' &&
      player.web.travel > 2 &&
      player.web !== lastWeb
    ) {
      lastWeb = player.web
      active.swings = Math.min(line.swings, active.swings + 1)
    }
    if (distance > line.gates[index].radius ** 2) return null
    if (line.id === 'street' && Math.hypot(player.v.x, player.v.z) < 14)
      return end('Reach 14 m/s at each gate')
    if (line.id === 'cloud' && !player.gliding) return end('Glide through each gate')
    if (line.id === 'needle' && index === 0 && player.v.y > -10) return end('Dive steeper')
    sinceGate = 0
    if (++active.index === active.total) {
      if (line.swings && active.swings < line.swings) return end('Use two swings under the deck')
      return end()
    }
    active.target = line.gates[active.index].center
    return null
  }

  function draw(visible) {
    const gates = active?.line.gates
    show(0, visible && (gates?.[active.index] ?? nearby?.line.entry), !active, time)
    show(1, visible && gates?.[active.index + 1], false, time)
  }

  return {
    reset,
    step,
    draw,
    get active() {
      return active
    },
    get nearby() {
      return nearby
    },
  }
}
