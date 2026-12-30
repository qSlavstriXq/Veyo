import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { test, expect } from 'vitest'
import { defaults, load } from './storage/preferences'
import { tasks, writeTask, rollover } from './storage/tasks'
test('upgrade v1 and serialize rollover', async () => {
  const old = new Dexie('veyo')
  old.version(1).stores({ preferences: 'id' })
  const prefs = { ...defaults(), trainingDays: [1, 3] }
  await old.table('preferences').add(prefs)
  old.close()
  expect(await load()).toEqual(prefs)
  const draft = { title: 'a', minutes: 15, high: false, fixed: false, dueLocalDate: '2026-03-28' }
  const id = await writeTask(draft)
  await writeTask({ ...draft, fixed: true })
  const done = await writeTask(draft)
  await tasks.update(done, { done: true })
  const today = '2026-03-30'
  expect((await Promise.all([rollover(today), rollover(today)])).sort()).toEqual([0, 1])
  expect(await tasks.get(id)).toMatchObject({
    originalDueDate: draft.dueLocalDate,
    dueLocalDate: today,
  })
  expect(await tasks.where('dueLocalDate').equals(draft.dueLocalDate).count()).toBe(2)
})
