// A phone's CSS viewport is small even when its physical display is dense.
// Give adaptive resolution room to work below the desktop's 700k floor.
export function renderRatio(width, height, density, scale, touch) {
  const pixels = width * height
  const ceiling = touch ? 800000 : 2400000
  const floor = touch ? 210000 : 700000
  const maximum = Math.min(density, touch ? 1.5 : 1.6, Math.sqrt(ceiling / pixels))
  return Math.min(maximum, Math.max(maximum * scale, Math.sqrt(floor / pixels)))
}

// Only the largest tiled walls and paving use the smaller base colour map.
// Scale once before the first upload. Sign lettering and relief stay intact.
export function compactCityArt(scene) {
  const seen = new Set()
  scene.traverse(({ material }) => {
    if (!material?.isMeshStandardMaterial || !material.normalMap) return
    const map = material.map
    if (!map?.isCanvasTexture || seen.has(map.source)) return
    seen.add(map.source)
    const { width, height } = map.image
    if (width * height < 1024 * 1024) return
    const small = document.createElement('canvas')
    small.width = width / 2
    small.height = height / 2
    const ctx = small.getContext('2d')
    if (!ctx) return
    ctx.drawImage(map.image, 0, 0, small.width, small.height)
    map.image = small
    map.needsUpdate = true
  })
}

// Sample real presentation intervals only. A short loading hitch, a slow
// scripted step or a paused tab should never change the rendering budget.
export function resolutionBudget() {
  const scales = [1, 0.85, 0.72]
  let level = 0,
    seconds = 0,
    frames = 0,
    slow = 0,
    fast = 0
  return (dt) => {
    if (dt <= 0 || dt > 0.2) return
    seconds += dt
    frames++
    if (seconds < 1) return
    const fps = frames / seconds
    frames = seconds = 0
    slow = fps < 49 ? slow + 1 : 0
    fast = fps >= 58 ? fast + 1 : 0
    if (slow >= 2 && level < scales.length - 1) level++
    else if (fast >= 14 && level > 0) level--
    else return
    slow = fast = 0
    return scales[level]
  }
}
