import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { liveQuery } from 'dexie'
import { localDate } from './storage/tasks'
import {
  overrideDay,
  applies,
  readRoutine,
  checks,
  habits,
  updateDay,
  type Habit,
} from './storage/routine'
export default function Routine({ now, training }: { now: Date; training: boolean }) {
  const { t, i18n } = useTranslation()
  const date = localDate(now)
  const [data, set] = useState<Awaited<ReturnType<typeof readRoutine>>>()
  const [error, fail] = useState(false)
  const [mode, choose] = useState('off')
  const [busy, lock] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => readRoutine(date)).subscribe({ next: set, error: () => fail(true) })
    return () => sub.unsubscribe()
  }, [date])
  async function run(action: Promise<unknown>) {
    try {
      await action
      fail(false)
      return true
    } catch {
      fail(true)
      return false
    }
  }
  if (!data) return <p role="status">{error ? t('routineError') : '…'}</p>
  const { day, templates, done } = data
  const water = day?.water ?? 0
  return (
    <>
      <h1>{t('routine')}</h1>
      {error && <p role="alert">{t('routineError')}</p>}
      <p>
        {now.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}{' '}
        · {t((day?.training ?? training) ? 'workout' : 'rest')}
      </p>
      <label>
        {t('today')}
        <select
          value={day?.training === undefined ? 'auto' : day.training ? 'workout' : 'rest'}
          onChange={(e) =>
            run(
              overrideDay(
                date,
                e.target.value === 'auto' ? undefined : e.target.value === 'workout',
              ),
            )
          }
        >
          {['auto', 'workout', 'rest'].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
      {day?.wake ? (
        <p>
          {t('awake')} ·{' '}
          {new Date(day.wake).toLocaleTimeString(i18n.language, {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      ) : (
        <button onClick={() => run(updateDay(new Date(), 'wake'))}>{t('wake')}</button>
      )}
      <div className="bar water">
        <span>{t('water')}</span>
        <button
          aria-label={'− ' + t('water')}
          disabled={!water}
          onClick={() => run(updateDay(new Date(), -1))}
        >
          −
        </button>
        <output>{water}</output>
        <button aria-label={'+ ' + t('water')} onClick={() => run(updateDay(new Date(), 1))}>
          +
        </button>
      </div>
      {(['morning', 'evening'] as const).map((period) => {
        if (period === 'morning' && !day?.wake) return null
        const entries = templates.filter(
          (h) => h.period === period && applies(h, day?.training ?? training),
        )
        return (
          <section key={period}>
            <h2>
              {t(period)} · {entries.filter((h) => done.has(h.id)).length}/{entries.length}
            </h2>
            {!entries.length && <p>{t('noneYet')}</p>}
            {entries.map((h) => (
              <article key={h.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={done.has(h.id)}
                    onChange={(e) =>
                      run(
                        checks.put({
                          habitId: h.id,
                          localDate: localDate(new Date()),
                          done: e.target.checked,
                          updatedAt: new Date().toISOString(),
                        }),
                      )
                    }
                  />
                  <span>{h.title}</span>
                </label>
                {h.category && <small>{h.category}</small>}
              </article>
            ))}
          </section>
        )
      })}
      <h2>{t('habit')}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          const fields = new FormData(form)
          const title = String(fields.get('title')).trim()
          if (!title) return
          lock(true)
          if (
            await run(
              habits.add({
                id: crypto.randomUUID(),
                createdAt: new Date().toISOString(),
                title,
                time: mode === 'time' ? String(fields.get('time')) : undefined,
                offset: mode === 'offset' ? Number(fields.get('offset')) : undefined,
                category: String(fields.get('category')).trim(),
                period: fields.get('period') as Habit['period'],
                condition: fields.get('condition') as Habit['condition'],
              }),
            )
          ) {
            form.reset()
            choose('off')
          }
          lock(false)
        }}
      >
        <input
          name="title"
          placeholder={t('habit')}
          aria-label={t('habit')}
          required
          maxLength={120}
          pattern=".*\S.*"
        />
        <input
          name="category"
          aria-label={t('category')}
          placeholder={t('category')}
          maxLength={50}
        />
        <select name="period" aria-label={t('period')}>
          {['morning', 'evening'].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        <select name="condition" aria-label={t('condition')}>
          {['always', 'workout', 'rest'].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        <label>
          {t('remind')}
          <select value={mode} onChange={(e) => choose(e.target.value)}>
            {['off', 'time', 'offset'].map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </label>
        {mode === 'time' && <input aria-label={t('time')} type="time" name="time" required />}
        {mode === 'offset' && (
          <label>
            {t('minutes')}
            <input type="number" name="offset" required min="0" max="1439" defaultValue="0" />
          </label>
        )}
        {mode !== 'off' && <small>{t('inApp')}</small>}
        <button disabled={busy}>{t('add')}</button>
      </form>
      {!!templates.length && (
        <details>
          <summary>
            {t('settings')} · {templates.length}
          </summary>
          {templates.map((h) => (
            <article key={h.id}>
              <span>
                {h.title} · {t(h.period)} · {t(h.condition)}{' '}
                {h.time ?? (h.offset !== undefined ? ' · ' + t('offset') + ' +' + h.offset : '')}
              </span>
              {(h.time || h.offset !== undefined) && (
                <button
                  onClick={() => run(habits.update(h.id, { time: undefined, offset: undefined }))}
                >
                  {t('disableReminder')}
                </button>
              )}
              <button
                onClick={() => run(habits.update(h.id, { archivedAt: new Date().toISOString() }))}
              >
                {t('archive')}
              </button>
            </article>
          ))}
        </details>
      )}
    </>
  )
}
