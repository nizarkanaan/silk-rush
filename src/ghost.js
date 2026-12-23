import { MathUtils, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { basis } from './camera.js'
import { STEP } from './movement.js'
import { rigSpider } from './spider.js'

const SAMPLE_STEPS = 8 // 15 samples/s
const INTERVAL = SAMPLE_STEPS * STEP
const LIMIT = 300
const lastIndex = (time) => Math.ceil(Math.round(time / STEP) / SAMPLE_STEPS)

// Centimetres, unit quaternion in thousandths, then the leg animation state.
function sample({ p, facing, n, grounded, diving }) {
  const q = basis(facing, n)
  return [
    Math.round(p.x * 100),
    Math.round(p.y * 100),
    Math.round(p.z * 100),
    Math.round(q.x * 1000),
    Math.round(q.y * 1000),
    Math.round(q.z * 1000),
    Math.round(q.w * 1000),
    grounded ? 1 : diving ? 2 : 0,
  ]
}

function valid(s) {
  return (
    Array.isArray(s) &&
    s.length === 8 &&
    s.every(Number.isInteger) &&
    Math.max(Math.abs(s[0]), Math.abs(s[1]), Math.abs(s[2])) < 43000 &&
    Math.abs(Math.hypot(s[3], s[4], s[5], s[6]) - 1000) < 2 &&
    s[7] >= 0 &&
    s[7] <= 2
  )
}

export class Ghost {
  constructor(course, best, storage) {
    this.id = course.id
    this.key = 'silk-rush.ghost.v1.' + (this.id.startsWith('daily-') ? 'daily' : this.id)
    this.best = best
    this.frames = []
    this.splits = []
    this.replay = null
    this.time = 0
    try {
      this.storage = storage === undefined ? globalThis.localStorage : storage
      if (!(best >= STEP && best <= LIMIT)) return
      const raw = this.storage?.getItem(this.key)
      if (!raw || raw.length > 220000) return
      const data = JSON.parse(raw)
      if (data?.id !== this.id || data.time !== best) return
      const frames = data.frames
      if (Array.isArray(frames) && frames.length === lastIndex(best) + 1 && frames.every(valid))
        this.replay = frames
      if (this.replay && Array.isArray(data.splits)) this.previous = data.splits
    } catch {
      // The best time still works without its optional recording.
    }
  }

  get available() {
    return !!this.replay
  }

  record(time, player) {
    this.time = time
    if (!(time >= 0 && time <= LIMIT)) return
    // Replace the open interval's sample until its eighth tick. This also
    // captures the exact finish pose when the final interval is shorter.
    this.frames[lastIndex(time)] = sample(player)
  }

  checkpoint() {
    const best = this.previous?.[this.splits.length]
    this.splits.push(this.time)
    if (!Number.isFinite(best) || best <= 0 || best > this.best) return null
    return Math.round((this.time - best) * 100) / 100
  }

  save() {
    const { time, id, frames } = this
    if (!this.storage || !(time >= STEP && time <= LIMIT)) return false
    if (this.best && (time > this.best || (time === this.best && this.available))) return false
    for (const frame of frames) if (!valid(frame)) return false
    try {
      this.storage.setItem(this.key, JSON.stringify({ id, time, frames, splits: this.splits }))
      return true
    } catch {
      return false
    }
  }

  at(time) {
    if (!this.replay || !(time >= 0 && time <= this.best)) return null
    const i = Math.min(Math.floor(time / INTERVAL), this.replay.length - 2)
    const a = this.replay[i]
    const b = this.replay[i + 1]
    const span = Math.min(INTERVAL, this.best - i * INTERVAL)
    let t = MathUtils.clamp((time - i * INTERVAL) / span, 0, 1)
    const p = new Vector3().fromArray(a).multiplyScalar(0.01)
    const v = new Vector3().fromArray(b).multiplyScalar(0.01).sub(p)
    // A checkpoint reset is a cut. Never race through buildings to catch up.
    const reset = v.length() > 85 * span + 0.1
    if (reset) t = Math.round(t)
    p.addScaledVector(v, t)
    v.multiplyScalar(reset ? 0 : 1 / span)
    const q = new Quaternion().fromArray(a, 3).normalize()
    q.slerp(new Quaternion().fromArray(b, 3).normalize(), t)
    const state = (t < 0.5 ? a : b)[7]
    return {
      p,
      v,
      grounded: state === 1,
      diving: state === 2,
      gliding: this.id === 'flight',
      glideBank: 0,
      n: new Vector3(0, 1, 0).applyQuaternion(q),
      facing: new Vector3(0, 0, -1).applyQuaternion(q),
      boxes: [],
    }
  }
}

export function createGhost(scene, spider) {
  const { root, animate } = rigSpider(spider.clone())
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { fade: { value: 0 } },
    vertexShader: `
      varying float rim, distanceFade;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        rim = 1. - max(0., dot(normalize(normalMatrix * normal), normalize(-view.xyz)));
        distanceFade = smoothstep(.45, 1.45, -view.z);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float fade;
      varying float rim, distanceFade;
      void main() {
        vec3 mint = mix(vec3(.025, .72, .55), vec3(.74, 1.55, 1.28), rim * rim);
        gl_FragColor = vec4(mint, fade * distanceFade * (.44 + .44 * rim));
        #include <colorspace_fragment>
      }`,
  })
  root.traverse((part) => {
    if (!part.isMesh) return
    part.castShadow = false
    part.material = material
  })
  root.visible = false
  scene.add(root)
  return (ghost, time, player, dt) => {
    const pose = ghost?.at(time)
    const fade = pose ? MathUtils.smoothstep(pose.p.distanceTo(player.p), 0.65, 1.8) : 0
    if (fade && !root.visible) root.quaternion.copy(basis(pose.facing, pose.n))
    root.visible = fade > 0
    if (!root.visible) return
    material.uniforms.fade.value = fade
    animate(dt, pose)
  }
}
