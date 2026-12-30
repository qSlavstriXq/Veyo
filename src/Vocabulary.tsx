import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { liveQuery } from 'dexie'
import { addWord, review, words, type Word } from './storage/vocabulary'
import { localDate } from './storage/tasks'
const sample = [
  ['runway', 'взлётно-посадочная полоса'],
  ['altitude', 'высота'],
  ['headwind', 'встречный ветер'],
  ['take off', 'взлетать'],
  ['crew', 'экипаж'],
  ['landing gear', 'шасси'],
]
export default function Vocabulary() {
  const { t } = useTranslation()
  const [list, show] = useState<Word[]>([])
  const [revealed, reveal] = useState('')
  const [error, fail] = useState(false)
  const [busy, lock] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => words.orderBy('due').toArray()).subscribe({
      next: show,
      error: () => fail(true),
    })
    return () => sub.unsubscribe()
  }, [])
  async function run(action: () => Promise<unknown>) {
    lock(true)
    try {
      await action()
      fail(false)
      reveal('')
    } catch {
      fail(true)
    } finally {
      lock(false)
    }
  }
  const today = localDate(new Date())
  const due = list.filter((c) => c.due <= today)
  const current = due[0]
  return (
    <details className="vocab">
      <summary>
        {t('english')} · {due.length}/{list.length}
      </summary>
      {error && <p role="alert">{t('wordError')}</p>}
      {current ? (
        <section>
          <h2 lang="en">{current.term}</h2>
          {revealed === current.id ? (
            <>
              <p>{current.meaning}</p>
              <button disabled={busy} onClick={() => run(() => review(current, false, new Date()))}>
                {t('again')}
              </button>
              <button disabled={busy} onClick={() => run(() => review(current, true, new Date()))}>
                {t('remembered')}
              </button>
            </>
          ) : (
            <button onClick={() => reveal(current.id)}>{t('showMeaning')}</button>
          )}
        </section>
      ) : (
        <p>{list.length ? t('nextReview') + ' ' + list[0].due : t('emptyWords')}</p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const f = new FormData(form)
          void run(async () => {
            await addWord(String(f.get('term')), String(f.get('meaning')))
            form.reset()
          })
        }}
      >
        <input
          name="term"
          aria-label={t('term')}
          placeholder={t('term')}
          maxLength={100}
          required
        />
        <input
          name="meaning"
          aria-label={t('meaning')}
          placeholder={t('meaning')}
          maxLength={200}
          required
        />
        <button disabled={busy}>{t('addWord')}</button>
      </form>
      <button
        disabled={busy}
        onClick={() =>
          run(() => Promise.all(sample.map(([term, meaning]) => addWord(term, meaning))))
        }
      >
        {t('flightWords')}
      </button>
      <details>
        <summary>
          {t('dictionary')} · {list.length}
        </summary>
        {list.map((c) => (
          <article key={c.id}>
            <span>
              {c.term} · {c.meaning}
            </span>
            <small>
              {t('nextReview')} {c.due}
            </small>
          </article>
        ))}
      </details>
    </details>
  )
}
