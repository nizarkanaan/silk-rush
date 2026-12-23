import { emberSpot } from './ember.js'
import { Vector3 } from 'three'
import { zenithSpot } from './zenith.js'
import { gardensSpot } from './gardens.js'
import { carnivalSpot } from './carnival.js'
import { brood } from './rescue.js'
import { HOME, UP } from './movement.js'

function destination(name, area, description, xyz, dir, pitch) {
  const pose = { position: new Vector3(...xyz), forward: new Vector3(...dir).normalize(), up: UP }
  return { name, area, description, pose, pitch }
}
export const destinations = [
  {
    name: 'Downtown',
    area: 'Central',
    description: 'Race through alleys under Chime Tower.',
    pose: HOME,
    pitch: 0.065,
  },
  destination(
    'Sunburst Bridge',
    'West',
    'Swing between two towers above the bay.',
    [-165, 14.3, 99],
    [0, 0, -1],
    0.328,
  ),
  destination(
    'Copper Quay',
    'East',
    'Leap from stacked cargo to the crane booms.',
    [140, 18.3, 41],
    [0.86, 0, -0.51],
    0.26,
  ),
  destination(
    'Crown Heights',
    'North',
    'Cross the high skywalk and climb the 142 m beacon.',
    [42, 44.3, -142],
    [-0.596, 0, -0.804],
    0.18,
  ),
  destination(
    'Lantern Park',
    'South',
    'Chain jumps through six garden terraces.',
    [-84, 8.3, 165],
    [1, 0, 0],
    0.012,
  ),
]

export const outerDistricts = [zenithSpot, gardensSpot, carnivalSpot, emberSpot].map(
  ({ name, area, description, xyz, dir, pitch }) => destination(name, area, description, xyz, dir, pitch),
)
export const summit = destination('Beacon launch', 'North', '', [-105, 142.3, -157], [0, 0, 1], -0.33)
export const rides = {
  wheel: destination(
    'Ferris wheel',
    'South',
    'Aim at a rim or gondola · Hold right mouse',
    [45, 50.3, 352],
    [-0.21, 0, 1],
    0.669,
  ),
  coaster: destination(
    'Roller coaster',
    'South',
    'Zip onto the rails · Wait for the train',
    [-15, 54.3, 355.3],
    [-1.4, 0, 1],
    -0.836,
  ),
}

// Draw the street plan from the same footprints the player traverses.
export function cityMap({ ground, buildings }, position, rescue) {
  const rect = ({ x, z, w, d, h, peak, district }) => {
    const hue = [241, 36, 186, 275, 101, 201, 167, 335, 22][district]
    const fill = h
      ? `fill="hsl(${hue}, ${hue === 241 ? 20 : 37}%, ${Math.min(72, 34 + Math.sqrt(peak ?? h) * 2.45)}%)"`
      : ''
    return `<rect ${fill} x="${x - w / 2}" y="${z - d / 2}" width="${w}" height="${d}"/>`
  }
  const at = ({ x, z }) => `left:${50 + (100 * x) / 880}%;top:${50 + (100 * z) / 880}%`
  const all = destinations.concat(outerDistricts)
  const options = all
    .map(
      ({ name, description }, i) => `
    <button class="course" style="--pin:${brood[i].color}" data-action="travel-${i}">
      <strong>${i + 1} &nbsp; ${name}</strong><b style="color:var(--pin)">${brood[i].name} ${rescue.found.includes(brood[i]) ? '✓' : ''}</b>
      <span>${rescue.found.includes(brood[i]) ? description : brood[i].hint}</span>
    </button>`,
    )
    .join('')
  const pins = all
    .map(
      ({ name, pose }, i) => `
    <button style="${at(pose.position)};--pin:${brood[i].color}" aria-label="Travel to ${name}" title="${name}" data-action="travel-${i}">${i + 1}</button>`,
    )
    .join('')
  return `<div class="atlas">
    <div class="panel"><h1>City map</h1>
      <p>${rescue.complete ? 'All nine spiderlings are home on the Downtown roof.' : 'Rescue the lost spiderlings · ' + rescue.found.length + ' / 9 &nbsp; · &nbsp; Select a district to travel'}</p>
      <div class="courses">${options}</div>
      <div class="maplinks"><button class="link" data-action="close-map">← &nbsp; Back</button>
      <button class="link launch" data-action="travel-wheel">Ferris wheel ↗</button>
      <button class="link launch" data-action="travel-coaster">Coaster ↗</button>
      <button class="link launch" data-action="travel-peak">Glide · 142 m ↗</button></div>
    </div>
    <div class="chart">
      <svg viewBox="-440 -440 880 880" aria-hidden="true">
        <g fill="#2b2b49">${ground.map(rect).join('')}</g>
        <g fill="#666687" stroke="#8888a7" stroke-width=".65">${buildings.map(rect).join('')}</g>
        <path stroke="#de9362" fill="none" stroke-width="9" d="M-165 -90V90 M-165 0H-120 M157 28H192 M157 -28H192"/>
        <path fill="none" stroke="#ffc05b" stroke-width="6" d="M-330 -165h30 M-330 -105h30 M-330 -45h30 M-330 45h30 M-330 105h30 M-330 165h30 M-210 0h22"/>
        <path fill="none" stroke="#75eeff" stroke-width="6" d="M-164 -315h58 M76 -315h58 M255 -15h55 M255 15h55"/>
        <circle cx="80" cy="378" r="22" fill="none" stroke="#ff92b1" stroke-width="4"/>
        <path stroke="#dda063" stroke-width="4" d="M45 -195V-135 M-45 -165H45 M-45 -195H15"/>
      </svg>
      ${brood
        .filter((b) => !rescue.found.includes(b))
        .map((b) => `<span class="pin" title="${b.name}" style="${at(b.point)};color:${b.color}"></span>`)
        .join('')}
      ${pins}<i style="${at(position)}" title="You are here"></i>
      <div class="legend">Your position</div>
    </div>
  </div>`
}
