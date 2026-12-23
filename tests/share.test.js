import assert from 'node:assert/strict'
import test from 'node:test'
import { courses } from '../src/courses.js'
import { dailyCourse } from '../src/daily.js'
import { tideCourse, classicTide } from '../src/tide.js'
import { invitation, resultLink } from '../src/share.js'

test('links preserve displayed times, courses and the original UTC day', () => {
  for (const course of [...courses, tideCourse, classicTide, dailyCourse('2026-03-15')]) {
    const url = new URL(resultLink({ course, time: 13.2785 }))
    assert.equal(url.hostname, 'nizarkanaan.github.io')
    const invite = invitation(url.searchParams)
    assert.equal(invite.beat, 1327)
    assert.deepEqual(invite.course, course)
  }
  const loss = new URL(resultLink({ course: tideCourse, failed: true, peak: 34.22 }))
  assert.equal(invitation(loss.searchParams).height, 34)
  assert.equal(invitation(loss.searchParams).beat, null)
})

test('invalid names, dates and scores cannot supply menu content', () => {
  for (const id of ['daily-2027-02-29', 'daily-2021-15-15', '<b>attack</b>', 'other']) {
    assert.equal(invitation(new URLSearchParams({ race: id })), null)
  }
  for (const beat of ['-1', 'NaN', '0.2', 'Infinity', '<b>']) {
    assert.equal(invitation(new URLSearchParams({ race: 'skyline', beat })).beat, null)
  }
  assert.notDeepEqual(dailyCourse('2026-04-30').gates, dailyCourse('2026-05-01').gates)
})

test('new High Tide invites have their own records and legacy challenge links stay playable', () => {
  assert.notEqual(tideCourse.id, classicTide.id)
  assert.equal(invitation(new URLSearchParams('race=tide')).course, tideCourse)
  assert.equal(invitation(new URLSearchParams('race=tide&beat=982')).course, classicTide)
  assert.equal(invitation(new URLSearchParams('race=tide&height=38')).course, classicTide)
})
