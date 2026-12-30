import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { test, expect } from 'vitest'
import { days, updateDay, checks, readRoutine, habits, applies } from './storage/routine'
import { tasks } from './storage/tasks'
test('upgrade v2, concurrent wake and water', async () => {
  const old = new Dexie('veyo')
  old.version(2).stores({ preferences: 'id', tasks: 'id,dueLocalDate' })
  await old.table('tasks').add({ id: 'existing', title: 'Keep' })
  old.close()
  const now = new Date(2026, 11, 30, 7)
  await Promise.all([
    updateDay(now, 'wake'),
    updateDay(new Date(2026, 11, 30, 8), 'wake'),
    updateDay(now, 1),
    updateDay(now, 1),
  ])
  expect(await tasks.get('existing')).toMatchObject({ title: 'Keep' })
  expect(await days.toArray()).toEqual([
    { localDate: '2026-12-30', water: 2, wake: now.toISOString() },
  ])
})
test('conditional habits never carry completion forward', async () => {
  const h = {
    id: 'h',
    createdAt: '2026-12-30',
    title: 'Read',
    period: 'morning',
    condition: 'rest',
    category: '',
  } as const
  await habits.add(h)
  expect(applies(h, false)).toBe(true)
  expect(applies(h, true)).toBe(false)
  await checks.put({ habitId: 'h', localDate: '2026-12-30', done: true, updatedAt: h.createdAt })
  expect((await readRoutine('2026-12-30')).done.has('h')).toBe(true)
  expect((await readRoutine('2026-12-31')).done.size).toBe(0)
})
test('quiet hours across midnight and offset boundaries', async () => {
  const { quiet, reminderDue } = await import('./domain/reminder')
  const d = (h: number, m = 0) => new Date(2026, 11, 30, h, m)
  for (const hour of [22, 23, 0, 6]) expect(quiet(d(hour), '22:00', '07:00')).toBe(true)
  expect(quiet(d(7), '22:00', '07:00')).toBe(false)
  expect(reminderDue(d(8, 4), undefined, 5, d(8).toISOString())).toBe(false)
  expect(reminderDue(d(8, 5), undefined, 5, d(8).toISOString())).toBe(true)
  expect(reminderDue(d(10), '10:00')).toBe(true)
})
