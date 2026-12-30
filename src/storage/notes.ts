import { z } from 'zod'
import { lessons } from '../domain/lessons'
import { db } from './preferences'
export const note = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  title: z.string().trim().min(1).max(140),
  subject: z.enum(['physics', 'math', 'computing', 'russian']),
  blocks: z
    .array(
      z.discriminatedUnion('type', [
        z.strictObject({ type: z.literal('formula'), text: z.string().max(512) }),
        z.strictObject({ type: z.literal('heading'), text: z.string().max(200) }),
        z.strictObject({ type: z.literal('paragraph'), text: z.string().max(10000) }),
      ]),
    )
    .min(1)
    .max(100),
})
export const attempt = z.strictObject({
  id: z.uuid(),
  question: z
    .int()
    .min(0)
    .max(lessons.length - 1),
  answer: z.string().min(1).max(60),
  createdAt: z.iso.datetime(),
})
export type Attempt = z.infer<typeof attempt>
export const attempts = db.table<Attempt, string>('attempts')
export type Note = z.infer<typeof note>
export const notes = db.table<Note, string>('notes')
