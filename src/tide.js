import { Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { nightMix } from './night.js'
import { route } from './courses.js'

// The original finish remains reachable through links shared on the short course.
const ascent = [
  [45, 0.3, -119],
  [45, 5, -124.7, [0, 0, 1]],
  [45, 36, -124.7, [0, 0, 1]],
  [45, 44.3, -150],
  [45, 44.3, -195],
  [25.3, 55, -195, [1, 0, 0]],
  [16.2, 82.3, -195],
]

export const classicTide = {
  id: 'tide',
  name: 'High Tide Classic',
  type: 'Survival',
  description: 'Hold W + Shift + E to climb. At gate 4, jump or zip left.',
  gold: 13,
  waterLevel: (t) => 0.04 + 0.04 * t + 5.15 * Math.max(0, t - 3.5),
  ...route(4, ascent),
}
classicTide.gates[5].radius = 5.5

export const tideCourse = {
  ...classicTide,
  id: 'tide-peak',
  name: 'High Tide',
  gold: 26,
  waterLevel,
  ...route(4, [
    ...ascent,
    [-4.7, 89, -195, [1, 0, 0]],
    [-15, 96.3, -195],
    [-45, 96.3, -195],
    [-45, 104, -175.3, [0, 0, -1]],
    [-45, 112.3, -165],
    [-75, 108.3, -165],
    [-94.7, 127, -165, [1, 0, 0]],
    [-105, 142.3, -165],
  ]),
}
tideCourse.gates[5].radius = 5.5

// Keep the opening sprint familiar, then push the player across the high roofs.
export function waterLevel(time) {
  const initial = classicTide.waterLevel(Math.min(12, time))
  return initial + 4 * Math.max(0, time - 12) + 3 * Math.max(0, time - 26)
}

export function createTide(scene) {
  // One opaque plane. Keep its surface at the exact loss height and shade
  // the wave crests in world space so they don't move with the camera.
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, night: nightMix },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      varying vec3 point;
      uniform float time, night;
      void main() {
        vec3 ray = point - cameraPosition;
        float d = length(ray);
        vec2 p = point.xz;
        float swell = sin(p.y * 2.4 + sin(p.x * 1.7 + time) + time * 2.1);
        float ripple = sin(p.y * 7. + p.x + 2. * swell - time * 2.6);
        float chop = sin(p.y * 15. - p.x * 3. + ripple + time * 3.);
        float wave = .53 * swell + .31 * ripple + .16 * chop;
        float detail = 1. - smoothstep(20., 95., d);
        float grazing = 1. - abs(ray.y) / d;
        vec3 sea = mix(vec3(.009,.077,.18), vec3(.024,.35,.46), .5 + .5 * wave * detail);
        sea = mix(sea, mix(vec3(.42,.23,.38),vec3(.086,.034,.28),night), grazing * grazing * .72);

        // Foam along the three skywalk towers and the twin spires.
        float z = clamp(round((p.y + 195.) / 30.), 0., 2.) * 30. - 195.;
        float base = max(abs(p.x - 45.), abs(p.y - z)) - 10.;
        float amber = max(abs(p.x - 15.), abs(p.y + 195.)) - 10.;
        float high = max(abs(abs(p.x + 30.) - 15.), abs(p.y + 195.)) - 10.;
        float shore = min(max(base, point.y - 44.), max(amber, point.y - 64.));
        shore = min(shore, max(high, point.y - 96.));
        float x = clamp(round((p.x + 105.) / 30.), 0., 2.) * 30. - 105.;
        float height = x < -90. ? 142. : x < -60. ? 108. : 112.;
        shore = min(shore, max(max(abs(p.x - x), abs(p.y + 165.)) - 10., point.y - height));
        float surf = 1. - smoothstep(.06, .42, shore + .12 * wave);
        float foam = max(surf, smoothstep(.78, .93, wave));
        sea = mix(sea, vec3(.66,1.,.95), foam * detail);

        // Mirror the sun or moon in moving glints.
        vec2 sun = normalize(vec2(mix(-.715,-1.23,night),-1.));
        float light = smoothstep(.91, .998, dot(sun, ray.xz / max(.001, length(ray.xz))) + .05 * wave);
        sea += mix(vec3(1.,.48,.16),vec3(.23,.69,.94),night) * light * (.13 + smoothstep(.38,.72,wave) * detail);
        vec3 haze=mix(vec3(.67,.34,.40),vec3(.114,.052,.30),night);
        gl_FragColor = vec4(mix(sea, haze, smoothstep(45.,170.,d)), 1.);
        #include <colorspace_fragment>
      }`,
  })
  const water = new Mesh(new PlaneGeometry(1200, 1200), material)
  water.rotation.x = -Math.PI / 2
  water.visible = false
  scene.add(water)
  return function draw(height, time) {
    water.visible = height != null
    if (!water.visible) return
    water.position.y = height
    material.uniforms.time.value = time
  }
}
