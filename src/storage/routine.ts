import { db } from './preferences'
import { localDate } from './tasks'
type Day = {
  pause?: boolean
  training?: boolean
  localDate: string
  water: number
  snooze?: number
  wake?: string
}
export type Habit = {
  id: string
  title: string
  time?: string
  offset?: number
  steps?: string[]
  light?: string
  kind?: 'habit' | 'exercise' | 'supplement'
  category: string
  period: 'morning' | 'evening'
  condition: 'always' | 'workout' | 'rest'
  createdAt: string
  archivedAt?: string
}
export const days = db.table<Day, string>('days')
export const habits = db.table<Habit, string>('habits')
export const checks = db.table<
  { localDate: string; habitId: string; xp?: number; done: boolean; updatedAt: string },
  [string, string]
>('checks')
export function updateDay(now: Date, action: 'wake' | 1 | -1) {
  const date = localDate(now)
  return db.transaction('rw', days, async () => {
    const day: Day = (await days.get(date)) ?? { localDate: date, water: 0 }
    if (action === 'wake') {
      if (day.wake) return
      day.wake = now.toISOString()
    } else day.water = Math.max(0, day.water + action)
    await days.put(day)
  })
}
export function applies(h: Habit, training: boolean) {
  return (
    !h.archivedAt && (h.condition === 'always' || h.condition === (training ? 'workout' : 'rest'))
  )
}
export async function readRoutine(date: string) {
  const [day, templates, records] = await Promise.all([
    days.get(date),
    habits.toArray(),
    checks.where('localDate').equals(date).toArray(),
  ])
  const past = new Map<string, number>()
  if (templates.some((h) => h.steps?.length)) {
    await checks
      .where('localDate')
      .below(date)
      .each((r) => {
        if (r.done) past.set(r.habitId, (past.get(r.habitId) ?? 0) + 1)
      })
  }
  return {
    past,
    day,
    templates: templates
      .filter((h) => !h.archivedAt)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    done: new Set(records.filter((r) => r.done).map((r) => r.habitId)),
  }
}

export function snooze(date: string) {
  return db.transaction('rw', days, async () => {
    const day = (await days.get(date)) ?? { localDate: date, water: 0 }
    await days.put({ ...day, snooze: Date.now() + 300000 })
  })
}

export function pauseDay(date: string, pause: boolean) {
  return db.transaction('rw', days, async () => {
    const day = (await days.get(date)) ?? { localDate: date, water: 0 }
    await days.put({ ...day, pause })
  })
}
export function overrideDay(date: string, training?: boolean) {
  return db.transaction('rw', days, async () => {
    const day = (await days.get(date)) ?? { localDate: date, water: 0 }
    await days.put({ ...day, training })
  })
}
