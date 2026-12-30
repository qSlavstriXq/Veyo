import { z } from 'zod'
import { db } from './preferences'
import { localDate } from './tasks'
import { shift } from '../domain/week'
const intervals = [1, 3, 7, 14, 30, 60]
export const word = z.strictObject({
  id: z.uuid(),
  term: z.string().trim().min(1).max(100),
  meaning: z.string().trim().min(1).max(200),
  stage: z.int().min(0).max(intervals.length),
  due: z.iso.date(),
  updatedAt: z.iso.datetime(),
})
export type Word = z.infer<typeof word>
export const words = db.table<Word, string>('words')
export function review(card: Word, remembered: boolean, now: Date) {
  return db.transaction('rw', words, async () => {
    const current = await words.get(card.id)
    if (!current || current.updatedAt !== card.updatedAt || current.due > localDate(now)) return
    const stage = remembered ? Math.min(intervals.length, current.stage + 1) : 0
    await words.update(card.id, {
      stage,
      due: localDate(shift(now, stage ? intervals[stage - 1] : 1)),
      updatedAt: now.toISOString(),
    })
  })
}
export function addWord(term: string, meaning: string) {
  return db.transaction('rw', words, async () => {
    const now = new Date()
    const row = word.parse({
      id: crypto.randomUUID(),
      term,
      meaning,
      due: localDate(now),
      stage: 0,
      updatedAt: now.toISOString(),
    })
    if (
      await words
        .filter((w) => w.term.toLowerCase() === row.term.toLowerCase() && w.meaning === row.meaning)
        .count()
    )
      return
    await words.add(row)
  })
}
