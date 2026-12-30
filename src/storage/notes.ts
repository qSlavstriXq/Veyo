import { z } from 'zod'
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
export type Note = z.infer<typeof note>
export const notes = db.table<Note, string>('notes')
