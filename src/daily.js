import { route } from './courses.js'

// Hand-picked lines with a clear, supported start on either end. Reverse the
// direction on alternate weeks. A link always replays its original UTC day.
const lines = [
  [
    'Lantern Leap',
    18,
    'Jump between the lanterns. Hold E to catch the next terrace.',
    [
      [-75, 8, 165],
      [-45, 10, 165],
      [-15, 12, 165],
      [15, 14, 165],
      [45, 16, 165],
      [75, 18, 165],
    ],
    true,
  ],
  [
    'Cross Traffic',
    14,
    'Follow the gold rings around the downtown blocks.',
    [
      [-60, 0, 30],
      [-30, 0, 30],
      [-30, 0, 0],
      [0, 0, 0],
      [0, 0, 30],
      [30, 0, 30],
    ],
  ],
  [
    'Copper Run',
    15,
    'Leap between the port roofs. Hold E to catch a ledge.',
    [
      [135, 14, 75],
      [135, 18, 45],
      [135, 10, 15],
      [135, 10, -15],
      [135, 18, -45],
      [135, 14, -75],
    ],
    true,
  ],
  [
    'Bay Crossing',
    16,
    'Build speed on the bridge. Follow the gold gates between the towers.',
    [
      [-165, 14, 85],
      [-165, 14, 45],
      [-165, 14, 0],
      [-165, 14, -45],
      [-165, 14, -85],
    ],
  ],
  [
    'Clock Chaser',
    17,
    'Sprint, jump and hold E to scramble over the clock district.',
    [
      [-45, 18, -15],
      [-15, 26, -15],
      [-15, 23, -45],
      [15, 29, -45],
      [45, 35, -45],
    ],
    true,
  ],
  [
    'Southbound',
    13,
    'Cut through the underpass and turn at the gold gates.',
    [
      [0, 0, -60],
      [0, 0, -30],
      [30, 0, -30],
      [30, 0, 0],
      [30, 0, 30],
      [60, 0, 30],
    ],
  ],
  [
    'Crown Circuit',
    13,
    'Follow the mint skywalks around the bend above Crown Heights.',
    [
      [45, 44, -195],
      [45, 44, -165],
      [15, 44, -165],
      [-15, 44, -165],
      [-30, 44, -165],
    ],
  ],
]

export function dailyCourse(day = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return null
  const ms = Date.parse(day)
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== day) return null
  const index = Math.abs(ms / 86400000)
  const [name, gold, description, points, jumps] = lines[index % lines.length]
  const path = points.map(([x, y, z]) => [x, y + 0.3, z])
  if (Math.floor(index / lines.length) % 2) path.reverse()
  return {
    id: 'daily-' + day,
    name,
    day,
    type: 'Race',
    gold,
    description,
    jumps,
    ...route(3.5, path),
  }
}
