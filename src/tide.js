import { Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { route } from './courses.js'

export const tideCourse = {
  id: 'tide',
  name: 'High Tide',
  type: 'Survival',
  description: 'Hold W + Shift + E to climb. At gate 4, jump or zip left.',
  gold: 13,
  waterLevel,
  ...route(4, [
    [45, 0.3, -119],
    [45, 5, -124.7, [0, 0, 1]],
    [45, 36, -124.7, [0, 0, 1]],
    [45, 44.3, -150],
    [45, 44.3, -195],
    [25.3, 55, -195, [1, 0, 0]],
    [16.2, 82.3, -195],
  ]),
}
// The stepped crown gets narrower on every tier. Allow a slightly off-center approach.
tideCourse.gates.at(-1).radius = 5.5

// Shallow street flooding gives 3.5 s to start. The surge then overtakes
// the skywalks after 12 s and reaches the crown after 19 s.
export function waterLevel(time) {
  return 0.04 + 0.04 * time + 5.15 * Math.max(0, time - 3.5)
}

export function createTide(scene) {
  // One opaque plane. Keep its surface at the exact loss height and shade
  // the wave crests in world space so they don't move with the camera.
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      varying vec3 point;
      uniform float time;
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
        sea = mix(sea, vec3(.42,.23,.38), grazing * grazing * .72);

        // Foam along the three skywalk towers and the twin spires.
        float z = clamp(round((p.y + 195.) / 30.), 0., 2.) * 30. - 195.;
        float base = max(abs(p.x - 45.), abs(p.y - z)) - 10.;
        float twin = max(abs(abs(p.x) - 15.), abs(p.y + 195.)) - 10.;
        float shore = min(max(base, point.y - 44.), max(twin, point.y - 64.));
        float surf = 1. - smoothstep(.06, .42, shore + .12 * wave);
        float foam = max(surf, smoothstep(.78, .93, wave));
        sea = mix(sea, vec3(.66,1.,.95), foam * detail);

        // The same low sun as the sunset sky, broken into moving glints.
        vec2 sun = normalize(vec2(-.715,-1.));
        float light = smoothstep(.91, .998, dot(sun, ray.xz / max(.001, length(ray.xz))) + .05 * wave);
        sea += vec3(1.,.48,.16) * light * (.13 + smoothstep(.38,.72,wave) * detail);
        gl_FragColor = vec4(mix(sea, vec3(.67,.34,.40), smoothstep(45.,170.,d)), 1.);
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
