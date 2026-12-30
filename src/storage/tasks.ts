import { db } from './preferences'
export function localDate(d: Date) {
  return [
    d.getFullYear().toString().padStart(4, '0'),
    ...[d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')),
  ].join('-')
}
type Draft = { title: string; dueLocalDate: string; fixed: boolean; minutes: number; high: boolean }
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
