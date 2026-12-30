import { shift } from '../domain/week'
import { db } from './preferences'
export function localDate(d: Date) {
  return [
    d.getFullYear().toString().padStart(4, '0'),
    ...[d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')),
  ].join('-')
}
type Draft = {
  time?: string
  title: string
  dueLocalDate: string
  fixed: boolean
  minutes: number
  high: boolean
}
export type Task = Draft & {
  id: string
  originalDueDate: string
  done: boolean
  createdAt: string
  updatedAt: string
  rolledOn?: string
}
export const tasks = db.table<Task, string>('tasks')
export async function writeTask(draft: Draft, id?: string) {
  const updatedAt = new Date().toISOString()
  if (!draft.title.trim()) throw Error('empty')
  if (id) {
    await tasks.update(id, { ...draft, updatedAt })
    return id
  }
  return tasks.add({
    ...draft,
    id: crypto.randomUUID(),
    originalDueDate: draft.dueLocalDate,
    createdAt: updatedAt,
    updatedAt,
    done: false,
  })
}
export function rollover(today: string) {
  return db.transaction('rw', tasks, () =>
    tasks
      .where('dueLocalDate')
      .below(today)
      .filter((t) => !t.done && !t.fixed && t.rolledOn !== today)
      .modify({ dueLocalDate: today, rolledOn: today, updatedAt: new Date().toISOString() }),
  )
}

export function createSeries(draft: Draft, count: number, interval: number) {
  if (!Number.isInteger(count) || count < 1 || count > 52 || ![1, 7].includes(interval))
    throw Error('Invalid repeat')
  const first = new Date(draft.dueLocalDate + 'T12:00:00')
  return db.transaction('rw', tasks, async () => {
    for (let i = 0; i < count; i++) {
      const dueLocalDate = localDate(shift(first, i * interval))
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueLocalDate)) throw Error('Invalid date')
      await writeTask({ ...draft, dueLocalDate })
    }
  })
}
