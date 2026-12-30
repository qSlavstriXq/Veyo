import Dexie from 'dexie'
export const widgets = ['score', 'habits', 'water', 'study', 'sport'] as const
export type Widget = (typeof widgets)[number]
export type Preferences = {
  id: string
  createdAt: string
  updatedAt: string
  locale: 'ru' | 'en'
  theme: 'dark' | 'light'
  quietStart?: string
  quietEnd?: string
  reviewedDay?: string
  reviewedWeek?: string
  lastExport?: string
  layout?: Widget[]
  trainingDays: number[]
}
export const db = new Dexie('veyo')
db.version(1).stores({ preferences: 'id' })
db.version(2).stores({ tasks: 'id,dueLocalDate' })
db.version(3).stores({ days: 'localDate', habits: 'id', checks: '[localDate+habitId],localDate' })
db.version(4).stores({ exercises: 'id,date' })
db.version(5).stores({ notes: 'id,updatedAt' })
db.version(6).stores({ attempts: 'id,createdAt' })
db.version(7).stores({ words: 'id,due' })
const table = db.table<Preferences, string>('preferences')
export function defaults(): Preferences {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    locale: 'ru',
    theme: 'dark',
    trainingDays: [],
  }
}
export function load() {
  return db.transaction('rw', table, async () => {
    const current = await table.toCollection().first()
    if (current) return current
    const value = defaults()
    await table.add(value)
    return value
  })
}
export async function save(p: Preferences) {
  await table.put({ ...p, updatedAt: new Date().toISOString() })
}
