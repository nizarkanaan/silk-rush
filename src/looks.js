import { BufferGeometry, Color } from 'three'
import { speciesBadge, speciesShape } from './species.js'

export const looks = [
  { id: 'gold', name: 'Sunspot', colors: ['#292445', '#ffbb1d'], goal: 'Original colors' },
  { id: 'bloom', name: 'Bloom', colors: ['#582052', '#ff548f'], goal: 'Finish 3 courses' },
  { id: 'volt', name: 'Volt', colors: ['#123f37', '#b4ff31'], goal: '15,000 combo points' },
  { id: 'eclipse', name: 'Eclipse', colors: ['#382268', '#e68bff'], goal: 'Night Flight mastery' },
  { id: 'frost', name: 'Frost', colors: ['#183653', '#dbffff'], goal: '8 rescues + 10 perfects' },
  { id: 'riptide', name: 'Riptide', colors: ['#233579', '#32f5ff'], goal: 'High Tide mastery' },
  { id: 'orb', name: 'Spiny Orb Weaver', colors: ['#211934', '#ff3155'], goal: '9 rescues + 3 lines' },
  { id: 'peacock', name: 'Peacock Jumper', colors: ['#142470', '#21f8ff'], goal: 'Glide 300 m nonstop' },
  {
    id: 'tarantula',
    name: 'Red-knee Tarantula',
    colors: ['#392538', '#ff5325'],
    goal: '75 moths + 5 chases',
  },
  { id: 'widow', name: 'Black Widow', colors: ['#161225', '#ff1742'], goal: 'Level 10' },
  { id: 'neon', name: 'Neon Current', colors: ['#1a1652', '#5dffda'], goal: 'Level 20' },
  { id: 'regent', name: 'Solar Regent', colors: ['#601344', '#ffdb6c'], goal: 'Level 25' },
  { id: 'koi', name: 'Koi', colors: ['#fff4d9', '#ff5d34'], goal: 'Weekly reward' },
]

const [ink, gold] = looks[0].colors.map((hex) => new Color(hex))
const white = new Color(0xffffff)

function paint(source, fur, stripe) {
  // Share positions, normals and indices with the original and any racing ghost.
  // Each look owns just its Paint attribute, leaving the Blender colors intact.
  const geometry = new BufferGeometry().setIndex(source.index)
  const color = source.attributes.color.clone()
  geometry.attributes = { ...source.attributes, color }
  const tint = new Color()
  const maxShade = 1 / Math.max(fur.r, fur.g, fur.b)
  for (let i = 0; i < color.count; i++) {
    const r = color.getX(i),
      g = color.getY(i),
      b = color.getZ(i)
    // blender/spider.py uses blue-black fur and orange-to-yellow bands.
    // Scale by the original shades to keep the tufts and highlights.
    if (r < 0.2) tint.copy(fur).multiplyScalar(Math.min(b / ink.b, maxShade))
    else if (b < 0.2) {
      tint.copy(stripe).multiplyScalar(Math.min(1, 1 + g - gold.g))
      tint.lerp(white, Math.max(0, g - gold.g) * 0.65)
    } else continue // Pale palps and silk outlet
    color.setXYZ(i, tint.r, tint.g, tint.b)
  }
  return geometry
}

export function createLooks(root) {
  const meshes = []
  root.traverse((mesh) => {
    if (mesh.isMesh && mesh.material.name === 'Iris • Velvet') meshes.push(mesh)
  })
  const original = meshes.map((mesh) => mesh.geometry)
  const cache = new Map([[looks[0], original]])
  const abdomen = meshes.find((mesh) => mesh.name === 'Abdomen')
  function setLook(id) {
    const look = looks.find((item) => item.id === id) ?? looks[0]
    if (!cache.has(look)) {
      const [fur, stripe] = look.colors.map((hex) => new Color(hex))
      cache.set(
        look,
        original.map((source, i) => speciesShape(look.id, meshes[i], paint(source, fur, stripe))),
      )
    }
    const shapes = cache.get(look)
    meshes.forEach((mesh, i) => (mesh.geometry = shapes[i]))
  }
  setLook.update = (dt) => abdomen?.geometry.userData.animateMarkings?.(dt)
  return setLook
}

export function lookBadge({ id, colors: [fur, stripe] }) {
  const heavy = id === 'tarantula'
  const legs = 'M33 26 24 15 21 4M32 29 19 24 9 14M32 32 16 35 5 43M34 35 23 44 19 58'
  const side = `<path d="${legs}" stroke-width="${heavy ? 9 : 6}"/>
    <path d="${legs}" stroke="${fur}" stroke-width="${heavy ? 7 : 3}"/>
    <path d="M25 16 24 15 23 12M21 25 19 24 17 22M18 35 16 35 14 36M25 42 23 44 22 47" stroke-width="${heavy ? 9 : 5}"/>`
  const abdomen =
    speciesBadge(id) ??
    `<ellipse cx="42" cy="44" rx="13" ry="16" fill="${fur}" stroke-width="2"/>
    <path d="m30 43 12-6 12 6m-22 8 10-5 10 5" stroke-width="4"/>`
  return `<svg class="lookBadge" aria-hidden="true" viewBox="0 0 84 64" fill="none" stroke="${stripe}" stroke-linejoin="round" stroke-linecap="round">
    ${side}<g transform="translate(84 0) scale(-1 1)">${side}</g>
    ${abdomen}
    <rect x="29" y="11" width="26" height="22" rx="10" fill="${fur}" stroke-width="2"/>
    <path d="m34 27 8-4 8 4" stroke-width="3"/>
    <g fill="#09081c" stroke-width="2"><circle cx="37" cy="14" r="5"/><circle cx="47" cy="14" r="5"/></g>
    <path d="M36 13h.2M46 13h.2" stroke="white" stroke-width="3"/>
  </svg>`
}
