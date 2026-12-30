import { word } from './vocabulary'
import { note, attempt } from './notes'
import { exercise } from './workouts'
import { z } from 'zod'
import { db, widgets } from './preferences'
import { points } from './tasks'
const stamp = z.iso.datetime(),
  date = z.iso.date(),
  id = z.uuid(),
  time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const unique = <T>(values: T[]) => new Set(values).size === values.length
const preferences = z.strictObject({
  id,
  createdAt: stamp,
  updatedAt: stamp,
  locale: z.enum(['ru', 'en']),
  theme: z.enum(['dark', 'light']),
  trainingDays: z.array(z.int().min(0).max(6)).refine(unique),
  layout: z.array(z.enum(widgets)).refine(unique).optional(),
  reviewedDay: date.optional(),
  reviewedWeek: date.optional(),
  lastExport: date.optional(),
  quietStart: time.or(z.literal('')).optional(),
  quietEnd: time.or(z.literal('')).optional(),
})
const task = z.strictObject({
  id,
  createdAt: stamp,
  updatedAt: stamp,
  title: z.string().trim().min(1).max(200),
  dueLocalDate: date,
  originalDueDate: date,
  completedOn: date.optional(),
  rolledOn: date.optional(),
  done: z.boolean(),
  fixed: z.boolean(),
  high: z.boolean(),
  minutes: z.int().min(0).max(1440),
  activity: z.enum(Object.keys(points) as [string, ...string[]]).optional(),
  time: time.optional(),
})
const habit = z
  .strictObject({
    id,
    createdAt: stamp,
    archivedAt: stamp.optional(),
    title: z.string().trim().min(1).max(120),
    category: z.string().max(50),
    condition: z.enum(['always', 'workout', 'rest']),
    period: z.enum(['morning', 'evening']),
    offset: z.int().min(0).max(1439).optional(),
    time: time.optional(),
    steps: z.array(z.string().max(800)).max(400).optional(),
    kind: z.enum(['habit', 'exercise', 'supplement']).optional(),
    light: z.string().max(120).optional(),
  })
  .refine((h) => !(h.time && h.offset !== undefined))
const day = z.strictObject({
  localDate: date,
  water: z.int().nonnegative(),
  wake: stamp.optional(),
  training: z.boolean().optional(),
  pause: z.boolean().optional(),
  snooze: z.int().nonnegative().optional(),
})
const check = z.strictObject({
  localDate: date,
  habitId: id,
  updatedAt: stamp,
  done: z.boolean(),
  xp: z.union([z.literal(0), z.literal(5)]).optional(),
})
const schema = z
  .strictObject({
    formatVersion: z.literal(2),
    exportedAt: stamp,
    data: z.strictObject({
      preferences: z.array(preferences).length(1),
      tasks: z.array(task),
      habits: z.array(habit),
      days: z.array(day),
      checks: z.array(check),
      exercises: z.array(exercise),
      notes: z.array(note).default([]),
      attempts: z.array(attempt).default([]),
      words: z.array(word).default([]),
    }),
  })
  .refine(({ data: d }) => {
    const ids = new Set(d.habits.map((h) => h.id))
    return (
      unique(d.words.map((w) => w.id)) &&
      unique(d.attempts.map((a) => a.id)) &&
      unique(d.notes.map((n) => n.id)) &&
      unique(d.exercises.map((r) => r.id)) &&
      ids.size === d.habits.length &&
      unique(d.tasks.map((t) => t.id)) &&
      unique(d.days.map((r) => r.localDate)) &&
      unique(d.checks.map((r) => r.localDate + r.habitId)) &&
      d.checks.every((r) => ids.has(r.habitId))
    )
  })
export type Backup = z.infer<typeof schema>
export function parseBackup(value: unknown) {
  if (
    value &&
    typeof value === 'object' &&
    'formatVersion' in value &&
    value.formatVersion === 1 &&
    'data' in value &&
    value.data &&
    typeof value.data === 'object' &&
    !('exercises' in value.data)
  ) {
    return schema.parse({ ...value, formatVersion: 2, data: { ...value.data, exercises: [] } })
  }
  return schema.parse(value)
}
const names = [
  'preferences',
  'tasks',
  'habits',
  'days',
  'checks',
  'exercises',
  'notes',
  'attempts',
  'words',
] as const
export function snapshot() {
  return db.transaction('r', db.tables, async () => {
    const entries = await Promise.all(
      names.map(async (name) => [name, await db.table(name).toArray()]),
    )
    return parseBackup({
      formatVersion: 2,
      exportedAt: new Date().toISOString(),
      data: Object.fromEntries(entries),
    })
  })
}
export async function restore(value: unknown, mode: 'replace' | 'merge') {
  const { data } = parseBackup(value)
  await db.transaction('rw', db.tables, async () => {
    for (const name of names) {
      const table = db.table(name)
      if (mode === 'replace') {
        await table.clear()
        await table.bulkAdd(data[name])
      } else if (name !== 'preferences') {
        for (const row of data[name]) {
          const key =
            'id' in row ? row.id : 'habitId' in row ? [row.localDate, row.habitId] : row.localDate
          if (!(await table.get(key))) await table.add(row)
        }
      }
    }
  })
}
