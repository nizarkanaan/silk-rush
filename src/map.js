import { Vector3 } from 'three'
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

export const summit = destination('Beacon launch', 'North', '', [-105, 142.3, -157], [0, 0, 1], -0.33)

// Draw the street plan from the same footprints the player traverses.
export function cityMap({ ground, buildings }, position, rescue) {
  const rect = ({ x, z, w, d }) => `<rect x="${x - w / 2}" y="${z - d / 2}" width="${w}" height="${d}"/>`
  const at = ({ x, z }) => `left:${50 + (100 * x) / 444}%;top:${50 + (100 * z) / 444}%`
  const options = destinations
    .map(
      ({ name, area, description }, i) => `
    <button class="course" data-action="travel-${i}">
      <strong>${i + 1} &nbsp; ${name}</strong><b style="color:${brood[i].color}">${brood[i].name} ${rescue.found.includes(brood[i]) ? '✓' : ''}</b>
      <span>${rescue.found.includes(brood[i]) ? description : brood[i].hint}</span>
    </button>`,
    )
    .join('')
  const pins = destinations
    .map(
      ({ name, pose }, i) => `
    <button style="${at(pose.position)}" aria-label="Travel to ${name}" title="${name}" data-action="travel-${i}">${i + 1}</button>`,
    )
    .join('')
  return `<div class="atlas">
    <div class="panel"><h1>City map</h1>
      <p>${rescue.complete ? 'All five spiderlings are home on the Downtown roof.' : 'Rescue the lost spiderlings · ' + rescue.found.length + ' / 5 &nbsp; · &nbsp; Select a district to travel'}</p>
      <div class="courses">${options}</div>
      <div class="maplinks"><button class="link" data-action="close-map">← &nbsp; Back</button>
      <button class="link launch" data-action="travel-peak">Glide from beacon · 142 m ↗</button></div>
    </div>
    <div class="chart">
      <svg viewBox="-222 -222 444 444" aria-hidden="true">
        <g fill="#2b2b49">${ground.map(rect).join('')}</g>
        <g fill="#666687" stroke="#8888a7" stroke-width=".65">${buildings.map(rect).join('')}</g>
        <path stroke="#de9362" fill="none" stroke-width="9" d="M-165 -90V90 M-165 0H-120 M157 28H192 M157 -28H192"/>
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
