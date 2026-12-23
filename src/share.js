import { CEILING } from './bounds.js'
import { courses } from './courses.js'
import { dailyCourse } from './daily.js'
import { classicTide, tideCourse } from './tide.js'
import { diveCourse, flightCourse } from './flight.js'

// Share the public game even when a run came from the offline HTML or localhost.
// The target is a friendly challenge, never a verified score or a local record.
export function resultLink(run) {
  const url = new URL('https://nizarkanaan.github.io/silk-rush/')
  url.searchParams.set('race', run.course.id)
  if (!run.failed) url.searchParams.set('beat', Math.floor(run.time * 100 + 1e-7))
  else if (run.course.type === 'Survival') url.searchParams.set('height', Math.floor(run.peak))
  return url.href
}

export function invitation(params) {
  const id = params.get('race')
  if (!id) return null
  let course = [...courses, tideCourse, flightCourse, diveCourse].find((c) => c.id === id)
  if (id === 'tide') course = params.has('beat') || params.has('height') ? classicTide : tideCourse
  if (id === 'daily') course = dailyCourse()
  if (id.startsWith('daily-')) course = dailyCourse(id.slice(6))
  if (!course) return null
  const beat = Number(params.get('beat'))
  const height = Number(params.get('height'))
  return {
    course,
    beat: Number.isInteger(beat) && beat > 0 && beat < 8640000 ? beat : null,
    height:
      course.type === 'Survival' && Number.isInteger(height) && height > 0 && height < CEILING
        ? height
        : null,
  }
}
