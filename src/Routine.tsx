import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { liveQuery } from 'dexie'
import { localDate } from './storage/tasks'
import {
  pauseDay,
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
  const [edit, start] = useState<Habit>()
  const [kind, pick] = useState<NonNullable<Habit['kind']>>('habit')
  function open(h?: Habit) {
    start(h)
    choose(h?.time ? 'time' : h?.offset !== undefined ? 'offset' : 'off')
    pick(h?.kind ?? 'habit')
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>('input[name=title]')?.focus(),
    )
  }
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
      <label>
        <input
          type="checkbox"
          checked={day?.pause ?? false}
          onChange={(e) => run(pauseDay(date, e.target.checked))}
        />
        {t('pauseDay')}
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
                          xp: e.target.checked && h.kind !== 'supplement' ? 5 : 0,
                          updatedAt: new Date().toISOString(),
                        }),
                      )
                    }
                  />
                  <span>{h.title}</span>
                </label>
                {h.kind === 'exercise' && h.steps?.length ? (
                  <small>
                    {(day?.training ?? training)
                      ? h.light
                      : h.steps[Math.min(data.past.get(h.id) ?? 0, h.steps.length - 1)]}
                  </small>
                ) : null}
                {h.category && <small>{h.category}</small>}
              </article>
            ))}
          </section>
        )
      })}
      <h2>{t('habit')}</h2>
      <form
        key={edit?.id ?? 'create'}
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          const fields = new FormData(form)
          const title = String(fields.get('title')).trim()
          if (!title) return
          lock(true)
          if (
            await run(
              habits.put({
                id: edit?.id ?? crypto.randomUUID(),
                createdAt: edit?.createdAt ?? new Date().toISOString(),
                kind,
                steps:
                  kind === 'exercise'
                    ? String(fields.get('steps'))
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : undefined,
                light: kind === 'exercise' ? String(fields.get('light')).trim() : undefined,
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
            open()
          }
          lock(false)
        }}
      >
        <input
          name="title"
          defaultValue={edit?.title}
          placeholder={t('habit')}
          aria-label={t('habit')}
          required
          maxLength={120}
          pattern=".*\S.*"
        />
        <input
          name="category"
          defaultValue={edit?.category}
          aria-label={t('category')}
          placeholder={t('category')}
          maxLength={50}
        />
        <select
          aria-label={t('kind')}
          value={kind}
          onChange={(e) => pick(e.target.value as typeof kind)}
        >
          {['habit', 'exercise', 'supplement'].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        {kind === 'exercise' && (
          <>
            <label>
              {t('steps')}
              <textarea
                name="steps"
                maxLength={800}
                required
                defaultValue={edit?.steps?.join('\n')}
              />
            </label>
            <input
              name="light"
              aria-label={t('lightStep')}
              placeholder={t('lightStep')}
              maxLength={120}
              required
              defaultValue={edit?.light}
            />
          </>
        )}
        <select defaultValue={edit?.period} name="period" aria-label={t('period')}>
          {['morning', 'evening'].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        <select name="condition" defaultValue={edit?.condition} aria-label={t('condition')}>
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
        {mode === 'time' && (
          <input
            aria-label={t('time')}
            type="time"
            name="time"
            defaultValue={edit?.time}
            required
          />
        )}
        {mode === 'offset' && (
          <label>
            {t('minutes')}
            <input
              type="number"
              name="offset"
              required
              min="0"
              max="1439"
              defaultValue={edit?.offset ?? 0}
            />
          </label>
        )}
        {mode !== 'off' && <small>{t('inApp')}</small>}
        <button disabled={busy}>{t(edit ? 'save' : 'add')}</button>
        {edit && (
          <button type="button" onClick={() => open()}>
            {t('cancel')}
          </button>
        )}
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
              <button onClick={() => open(h)}>{t('modify')}</button>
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
