import { z } from 'zod'
import { db } from './preferences'
const field = z
  .union([
    z.number().nonnegative().max(100000),
    z
      .string()
      .max(20)
      .regex(/^\d*(?:[.,]\d+)?$/),
    z.null(),
  ])
  .optional()
const legacySet = z.strictObject({
  weight: field,
  reps: field,
  rir: field,
  done: z.boolean().optional(),
})
const source = z.object({
  start: z.iso.date(),
  week: z.int().min(1).max(12),
  day: z.int().min(0).max(2),
  settings: z.object({}),
  recovery: z.object({}),
  log: z.record(
    z.string().regex(/^(?:[1-9]|1[012])-[0-2]-\d{1,3}$/),
    z.strictObject({
      sets: z.array(legacySet).max(200),
      note: z.string().max(4000).optional(),
      done: z.boolean().optional(),
      setTracking: z.boolean().optional(),
    }),
  ),
})
const value = z.number().nonnegative().max(100000).nullable()
export const exercise = z.strictObject({
  id: z.union([z.uuid(), z.string().regex(/^ff:\d{4}-\d\d-\d\d:(?:[1-9]|1[012])-[0-2]-\d{1,3}$/)]),
  date: z.iso.date(),
  name: z.string().trim().min(1).max(120),
  note: z.string().max(4000),
  done: z.boolean(),
  session: z.enum(['gym', 'boxing', 'homeGym']).optional(),
  unit: z.enum(['reps', 'seconds', 'unknown']),
  sets: z
    .array(z.strictObject({ weight: value, reps: value, rir: value, done: z.boolean() }))
    .max(200),
})
export type Exercise = z.infer<typeof exercise>
export const exercises = db.table<Exercise, string>('exercises')
function numberOf(raw: z.infer<typeof field>) {
  return raw == null || raw === '' ? null : Number(String(raw).replace(',', '.'))
}
export function convert(value: unknown) {
  const { start, log } = source.parse(value)
  const rows = Object.entries(log).map(([key, entry]) => {
    const [week, day] = key.split('-').map(Number)
    const date = new Date(start + 'T12:00:00Z')
    date.setUTCDate(date.getUTCDate() + (week - 1) * 7 + day * 2)
    return exercise.parse({
      id: 'ff:' + start + ':' + key,
      date: date.toISOString().slice(0, 10),
      name: 'FightForm ' + key,
      note: entry.note ?? '',
      done: entry.done ?? false,
      unit: 'unknown',
      sets: entry.sets.map((s) => {
        const weight = numberOf(s.weight),
          reps = numberOf(s.reps),
          rir = numberOf(s.rir)
        return {
          weight,
          reps,
          rir,
          done:
            s.done ??
            (!entry.setTracking && !!entry.done && [weight, reps, rir].some((n) => n !== null)),
        }
      }),
    })
  })
  if (!rows.length) throw Error('Empty')
  return rows
}
export function importRows(rows: Exercise[]) {
  return db.transaction('rw', exercises, async () => {
    const existing = await exercises.bulkGet(rows.map((r) => r.id))
    const added = rows.filter((_, i) => !existing[i])
    await exercises.bulkAdd(added)
    const saved = await exercises.bulkGet(added.map((r) => r.id))
    if (saved.some((r, i) => !r || r.sets.length !== added[i].sets.length)) throw Error('Mismatch')
    return added.length
  })
}
