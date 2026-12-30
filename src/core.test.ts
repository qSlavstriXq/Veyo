import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { week } from './domain/week'
import { load, save } from './storage/preferences'
test('Monday through Sunday across years', () => {
  expect(week(new Date(2027, 0, 3)).map((d) => d.getDate())).toEqual([28, 29, 30, 31, 1, 2, 3])
})
test('concurrent initialization and persistence', async () => {
  const [a, b] = await Promise.all([load(), load()])
  expect(a.id).toBe(b.id)
  await save({ ...a, trainingDays: [2] })
  expect((await load()).trainingDays).toEqual([2])
})
