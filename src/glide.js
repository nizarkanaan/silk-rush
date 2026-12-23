import { MathUtils as M } from 'three'

// At level aim keep the familiar cruising speed and fast recovery from X.
// Retain energy in an upward arc until the nose comes back below level.
export function steerWings(velocity, heading, dt, pitch = 0, sight = false) {
  const down = M.smoothstep(-pitch, 0.1, 1.02)
  const up = M.smoothstep(pitch, 0.1, 0.95)
  const vy = velocity.y
  const pace = Math.hypot(velocity.x, velocity.z)
  if (!sight && !up && !down && vy <= 0 && pace >= 18 - 1e-6) {
    const sink = M.damp(vy, -2.8, 15, dt)
    // Flaring sends most of the lost vertical kinetic energy into forward
    // motion. A high-speed wing opening should not reset to cruise speed.
    const saved = Math.max(0, vy * vy - sink * sink) * 0.86
    const air = Math.max(18, pace - 1.1 * dt)
    const speed = Math.sqrt(air * air + saved)
    velocity.copy(heading.setLength(speed)).setY(sink)
    return
  }

  // Gravity changes total kinetic energy. Lift only changes its direction.
  // The wings lose lift below cruise, so holding up cannot keep gaining height.
  const speed = velocity.length()
  const lift = M.smoothstep(speed, 11, 22)
  const neutral = -2.8 - 5 * M.smoothstep(16 - speed, 0, 11)
  const goal = M.lerp(neutral, -Math.max(12, speed * 0.82), down)
  // In the dive course, match the sight line with fine pitch control.
  // Keep the same lift, drag, stall and energy limits. No gate auto-aim.
  const target = sight
    ? M.lerp(neutral, M.clamp(Math.sin(pitch), -0.82, 0.59) * speed, lift)
    : M.lerp(goal, speed * 0.59, up * lift)
  const rise = M.damp(vy, target, vy < -18 && !down ? 13 : 6.5, dt)
  const drag = 2.8 * (speed / 18.2) ** 2
  // Wings alone top out at 52. Faster web exits keep their airspeed and
  // gradually settle as lift and drag spend the extra energy.
  const energy = M.clamp(speed * speed - 2 * 22 * (rise + drag) * dt, 0, Math.max(speed, 52) ** 2)
  const vertical = M.clamp(rise, -Math.sqrt(energy) * 0.9, Math.sqrt(energy) * 0.75)
  velocity.copy(heading.setLength(Math.sqrt(energy - vertical * vertical))).setY(vertical)
}
