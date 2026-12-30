import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { load } from './storage/preferences'
import { tasks, writeTask } from './storage/tasks'
import { snapshot, restore } from './storage/backup'
import { progress } from './domain/progress'
test('round trip, conflict and rejection', async () => {
  await load()
  const id = await writeTask({
    title: 'Original',
    dueLocalDate: '2027-01-01',
    high: false,
    fixed: false,
    minutes: 15,
    activity: 'study',
  })
  const doc = JSON.parse(JSON.stringify(await snapshot()))
  await tasks.update(id, { title: 'Local' })
  await restore(doc, 'merge')
  expect((await tasks.get(id))?.title).toBe('Local')
  await restore(doc, 'replace')
  expect((await snapshot()).data).toEqual(doc.data)
  for (const other of [
    { formatVersion: 3 },
    { data: { ...doc.data, tasks: [...doc.data.tasks, ...doc.data.tasks] } },
    { data: { ...doc.data, tasks: [{ ...doc.data.tasks[0], dueLocalDate: '2027-02-29' }] } },
  ]) {
    await expect(restore({ ...doc, ...other }, 'replace')).rejects.toThrow()
    expect((await snapshot()).data).toEqual(doc.data)
  }
})
test('level carry', () => {
  expect(progress(99).level).toBe(1)
  expect(progress(100).level).toBe(2)
  expect(progress(233)).toMatchObject({ level: 3, remaining: 8, target: 150 })
})
