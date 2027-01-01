import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { liveQuery } from 'dexie'
import { lessons, grammarStart, correct } from './domain/lessons'
import { attempts, type Attempt } from './storage/notes'
function Motion() {
  const { t } = useTranslation()
  const [a, accelerate] = useState(2)
  const [time, seek] = useState(3)
  const s = (a * time * time) / 2
  return (
    <details>
      <summary>{t('motion')}</summary>
      <label>
        a · {a} {t('acc')}
        <input
          type="range"
          min="0"
          max="4"
          step=".5"
          value={a}
          onChange={(e) => accelerate(+e.target.value)}
        />
      </label>
      <label>
        t · {time} {t('seconds')}
        <input
          type="range"
          min="0"
          max="5"
          step=".5"
          value={time}
          onChange={(e) => seek(+e.target.value)}
        />
      </label>
      <svg viewBox="0 0 280 42" width="100%" aria-hidden="true">
        <path stroke="currentColor" d="M12 30H268" />
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} stroke="currentColor" d={'M' + (12 + i * 51.2) + ' 30v6'} />
        ))}
        <circle cx={12 + s * 5.12} cy="19" r="10" fill="currentColor" />
      </svg>
      <p>
        s = at²/2 = {s} {t('metres')} · v = at = {a * time} {t('speed')}
      </p>
    </details>
  )
}
function Quiz({ english = false }: { english?: boolean }) {
  const start = english ? grammarStart : 0
  const questions = english ? lessons.slice(start) : lessons.slice(0, grammarStart)
  const topic = (id: number) => (english ? lessons[id].subject : t(lessons[id].subject))
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'ru' ? 0 : 1
  const [history, show] = useState<Attempt[]>([])
  const [index, select] = useState(start)
  const [result, set] = useState<string>()
  const [error, fail] = useState(false)
  const [busy, lock] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => attempts.orderBy('createdAt').reverse().toArray()).subscribe({
      next: show,
      error: () => fail(true),
    })
    return () => sub.unsubscribe()
  }, [])
  const last = questions.map((_, i) => history.find((row) => row.question === i + start))
  const errors = last.filter((row): row is Attempt => !!row && !correct(row.question, row.answer))
  const next = last.findIndex((row) => !row)
  const target = next < 0 ? errors[0]?.question : next + start
  const current = lessons[index]
  function open(i: number) {
    set(undefined)
    select(i)
  }
  return (
    <>
      <details>
        <summary>
          {t(english ? 'grammar' : 'diagnostic')} · {last.filter(Boolean).length}/{questions.length}
        </summary>
        {error && <p role="alert">{t('noteError')}</p>}
        <p>
          {t('right')} · {last.filter(Boolean).length - errors.length}/{questions.length}
        </p>
        <select
          aria-label={t('question')}
          disabled={busy}
          value={index}
          onChange={(e) => open(+e.target.value)}
        >
          {questions.map((_, i) => (
            <option value={i + start} key={i}>
              {i + 1} · {topic(i + start)}
            </option>
          ))}
        </select>
        <form
          key={index}
          onSubmit={async (e) => {
            e.preventDefault()
            const answer = String(new FormData(e.currentTarget).get('answer')).trim()
            if (!answer) return
            lock(true)
            try {
              await attempts.add({
                id: crypto.randomUUID(),
                question: index,
                answer,
                createdAt: new Date().toISOString(),
              })
              set(answer)
              fail(false)
            } catch {
              fail(true)
            } finally {
              lock(false)
            }
          }}
        >
          <label>
            {current.q[lang]}
            <input autoComplete="off" name="answer" required maxLength={60} />
          </label>
          <button disabled={busy}>{t('checkAnswer')}</button>
        </form>
        {result !== undefined && (
          <p role="status">
            {t(correct(index, result) ? 'right' : 'revisit')} · {current.why[lang]}
          </p>
        )}
        {target !== undefined && target !== index && (
          <button disabled={busy} onClick={() => open(target)}>
            {t('suggested')} · {topic(target)} {target - start + 1}
          </button>
        )}
        <h2>
          {t('mistakes')} · {errors.length}
        </h2>
        {errors.map((row) => (
          <article key={row.id}>
            <span>
              {lessons[row.question].q[lang]} · {row.answer}
            </span>
            <button disabled={busy} onClick={() => open(row.question)}>
              {t('retry')}
            </button>
          </article>
        ))}
      </details>
    </>
  )
}

export default function Practice() {
  return (
    <>
      <Quiz />
      <Motion />
      <Quiz english />
    </>
  )
}
