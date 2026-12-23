import { courses } from './courses.js'
import { dailyCourse } from './daily.js'
import { tideCourse } from './tide.js'

// Share the public game even when a run came from the offline HTML or localhost.
// The target is a friendly challenge, never a verified score or a local record.
export function resultLink(run) {
  const url = new URL('https://nizarkanaan.github.io/silk-rush/')
  url.searchParams.set('race', run.course.id)
  if (run.failed) url.searchParams.set('height', Math.floor(run.peak))
  else url.searchParams.set('beat', Math.floor(run.time * 100 + 1e-7))
  return url.href
}

export function invitation(params) {
  const id = params.get('race')
  if (!id) return null
  const course =
    id === 'daily'
      ? dailyCourse()
      : id.startsWith('daily-')
        ? dailyCourse(id.slice(6))
        : [...courses, tideCourse].find((c) => c.id === id)
  if (!course) return null
  const beat = Number(params.get('beat'))
  const height = Number(params.get('height'))
  return {
    course,
    beat: Number.isInteger(beat) && beat > 0 && beat < 8640000 ? beat : null,
    height: course === tideCourse && Number.isInteger(height) && height > 0 && height < 156 ? height : null,
  }
}
