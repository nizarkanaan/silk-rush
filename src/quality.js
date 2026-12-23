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
