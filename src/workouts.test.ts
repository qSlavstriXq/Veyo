import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { convert, importRows, exercises } from './storage/workouts'
import { load } from './storage/preferences'
import { restore, snapshot, parseBackup } from './storage/backup'
test('legacy sets, explicit tracking, duplicate and backup', async () => {
  await load()
  const fixture = {
    start: '2026-12-28',
    week: 1,
    day: 0,
    log: {
      '1-2-0': { done: true, sets: [{ weight: '12,5', reps: '7' }, {}] },
      '2-0-0': { setTracking: true, done: true, sets: [{ reps: 8, done: false }] },
    },
    settings: {},
    recovery: {},
  }
  const rows = convert(fixture)
  expect(rows[0].date).toBe('2027-01-01')
  expect(rows[0].sets[0]).toMatchObject({ weight: 12.5, done: true })
  expect(rows[0].sets[1].done).toBe(false)
  expect(rows[1].sets[0].done).toBe(false)
  expect(await importRows(rows)).toBe(2)
  expect(await importRows(rows)).toBe(0)
  const copy = await snapshot()
  await restore(copy, 'replace')
  expect(await exercises.count()).toBe(2)
  const { preferences, days, tasks, checks, habits } = copy.data
  expect(
    parseBackup({ ...copy, formatVersion: 1, data: { preferences, days, tasks, checks, habits } })
      .data.exercises,
  ).toEqual([])
  expect(() => convert({ ...fixture, log: { '1-0-0': { sets: [{ weight: 'NaN' }] } } })).toThrow()
})
