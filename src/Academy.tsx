import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { liveQuery } from 'dexie'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import Vocabulary from './Vocabulary'
import Practice from './Practice'
import Timer from './Timer'
import { notes, note, type Note } from './storage/notes'
function Formula({ value }: { value: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { t } = useTranslation()
  useEffect(() => {
    const el = ref.current!
    try {
      katex.render(value, el, {
        displayMode: true,
        trust: false,
        strict: 'error',
        throwOnError: true,
        maxSize: 20,
        maxExpand: 200,
      })
    } catch {
      el.textContent = t('invalidMath')
    }
  }, [value, t])
  return <div ref={ref} className="formula" />
}
type Block = Note['blocks'][number]
const subjects = ['physics', 'math', 'computing', 'russian'] as const
function create(): Note {
  const stamp = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    title: '',
    subject: 'physics',
    createdAt: stamp,
    updatedAt: stamp,
    blocks: [{ type: 'paragraph', text: '' }],
  }
}
export default function Academy() {
  const { t } = useTranslation()
  const [list, show] = useState<Note[]>([])
  const [draft, set] = useState(create)
  const [error, fail] = useState(false)
  const [dirty, mark] = useState(false)
  const [busy, lock] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => notes.orderBy('updatedAt').reverse().toArray()).subscribe({
      next: show,
      error: () => fail(true),
    })
    return () => sub.unsubscribe()
  }, [])
  useEffect(() => {
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function open(value: Note) {
    if (!dirty || window.confirm(t('discard'))) {
      set(value)
      mark(false)
    }
  }
  function change(patch: Partial<Note>) {
    mark(true)
    set({ ...draft, ...patch })
  }
  function insert(type: Block['type']) {
    change({ blocks: [...draft.blocks, { type, text: '' }] })
  }
  return (
    <>
      <h1>{t('academy')}</h1>
      <Practice />
      <Vocabulary />
      <details>
        <summary>{t('studyTimer')}</summary>
        <Timer id="study" seconds={1500} />
      </details>
      <details>
        <summary>Pomodoro</summary>
        <Timer id="pomodoro" seconds={1500} />
        <h2>{t('break')}</h2>
        <Timer id="break" seconds={300} />
      </details>
      <h2>{t('notes')}</h2>
      <div className="bar">
        <button disabled={busy} onClick={() => open(create())}>
          + {t('newNote')}
        </button>
        {list.map((n) => (
          <button
            disabled={busy}
            key={n.id}
            aria-pressed={draft.id === n.id}
            onClick={() => open(n)}
          >
            {n.title}
          </button>
        ))}
      </div>
      {error && <p role="alert">{t('noteError')}</p>}
      <form
        className="editor"
        data-dirty={dirty}
        onSubmit={async (e) => {
          e.preventDefault()
          lock(true)
          try {
            const next = note.parse({ ...draft, updatedAt: new Date().toISOString() })
            await notes.put(next)
            set(next)
            mark(false)
            fail(false)
          } catch {
            fail(true)
          } finally {
            lock(false)
          }
        }}
      >
        <fieldset disabled={busy}>
          <input
            name="title"
            placeholder={t('noteTitle')}
            aria-label={t('noteTitle')}
            required
            maxLength={140}
            value={draft.title}
            onChange={(e) => change({ title: e.target.value })}
          />
          <select
            aria-label={t('subject')}
            value={draft.subject}
            onChange={(e) => change({ subject: e.target.value as Note['subject'] })}
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {t(s)}
              </option>
            ))}
          </select>
          {draft.blocks.map((block, i) => (
            <div className="block" key={i}>
              <label>
                {t(block.type)}
                <textarea
                  rows={block.type === 'paragraph' ? 4 : 2}
                  maxLength={
                    block.type === 'formula' ? 512 : block.type === 'heading' ? 200 : 10000
                  }
                  value={block.text}
                  onChange={(e) =>
                    change({
                      blocks: draft.blocks.map((b, j) =>
                        i === j ? { ...b, text: e.target.value } : b,
                      ),
                    })
                  }
                />
              </label>
              {block.type === 'formula' ? (
                <Formula value={block.text} />
              ) : block.type === 'heading' ? (
                <h3>{block.text}</h3>
              ) : null}
              {draft.blocks.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!block.text || window.confirm(t('removeBlock')))
                      change({ blocks: draft.blocks.filter((_, j) => j !== i) })
                  }}
                >
                  {t('remove')}
                </button>
              )}
            </div>
          ))}
          {(['heading', 'paragraph', 'formula'] as const).map((type) => (
            <button
              type="button"
              key={type}
              disabled={draft.blocks.length >= 100}
              onClick={() => insert(type)}
            >
              + {t(type)}
            </button>
          ))}
          <button disabled={!dirty}>{t('save')}</button>
        </fieldset>
      </form>
    </>
  )
}
