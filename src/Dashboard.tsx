import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { useTranslation } from 'react-i18next'
import { widgets, type Widget, type Preferences } from './storage/preferences'
import { completeTask, tasks, points } from './storage/tasks'
import { checks, readRoutine, applies } from './storage/routine'
import { shift, weekday } from './domain/week'
import { localDate } from './storage/tasks'
import { progress } from './domain/progress'
async function overview(date: string) {
  const [list, history, routine] = await Promise.all([
    tasks.toArray(),
    checks.toArray(),
    readRoutine(date),
  ])
  const total =
    list.reduce((n, r) => n + (r.done ? points[r.activity ?? 'task'] : 0), 0) +
    history.reduce((n, c) => n + (c.done ? (c.xp ?? 0) : 0), 0)
  const agenda = list
    .filter((r) => r.dueLocalDate === date || (!r.done && r.dueLocalDate < date))
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        Number(b.high) - Number(a.high) ||
        a.dueLocalDate.localeCompare(b.dueLocalDate) ||
        a.createdAt.localeCompare(b.createdAt),
    )
  const now = new Date(date + 'T12:00:00')
  const weekStart = localDate(shift(now, -weekday(now)))
  const completed = list.filter((r) => r.done)
  const summary = (start: string) => {
    const items = completed.filter((r) => {
      const day = r.completedOn ?? r.dueLocalDate
      return day >= start && day <= date
    })
    return {
      tasks: items.length,
      minutes: items.reduce((n, r) => n + r.minutes, 0),
      habits: history.filter((c) => c.done && c.localDate >= start && c.localDate <= date).length,
    }
  }
  return { routine, agenda, xp: progress(total), daily: summary(date), weekly: summary(weekStart) }
}
export default function Dashboard({
  date,
  prefs,
  change,
  training,
}: {
  date: string
  prefs: Preferences
  change: (p: Partial<Preferences>) => void
  training: boolean
}) {
  const { t } = useTranslation()
  const [data, set] = useState<Awaited<ReturnType<typeof overview>>>()
  const [error, fail] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => overview(date)).subscribe({ next: set, error: () => fail(true) })
    return () => sub.unsubscribe()
  }, [date])
  if (!data) return <p role="status">{error ? t('problem') : '…'}</p>
  const { agenda, routine, xp } = data
  const active = routine.templates.filter(
    (h) => applies(h, training) && (h.period === 'evening' || routine.day?.wake),
  )
  const layout = prefs.layout ?? [...widgets]
  function move(i: number, by: number) {
    const next = [...layout]
    next.splice(i + by, 0, ...next.splice(i, 1))
    change({ layout: next })
  }
  function value(k: Widget) {
    if (k === 'water') return routine.day?.water ?? 0
    if (k === 'score') return xp.total + ' XP'
    const rows =
      k === 'habits'
        ? active.map((h) => ({ done: routine.done.has(h.id) }))
        : agenda.filter((r) => r.activity === k)
    return rows.length ? rows.filter((r) => r.done).length + ' / ' + rows.length : '—'
  }
  const pending = agenda.filter((r) => !r.done)
  return (
    <section className="dashboard">
      <h1>{t('agenda')}</h1>
      {error && <p role="alert">{t('problem')}</p>}
      {agenda.length ? (
        <p>
          {t('complete')} {agenda.length - pending.length}/{agenda.length} · {t('minutes')}{' '}
          {pending.reduce((n, r) => n + r.minutes, 0)}
        </p>
      ) : (
        <p>{t('noTasks')}</p>
      )}
      {agenda.map((r) => (
        <article key={r.id}>
          <label>
            <input
              type="checkbox"
              checked={r.done}
              onChange={(e) => completeTask(r.id, e.target.checked).catch(() => fail(true))}
            />
            <span>{r.title}</span>
          </label>
          {r.dueLocalDate < date ? t('late') : r.high ? t('high') : r.time}
        </article>
      ))}
      {pending.length > 1 && (
        <p>
          {t('smallStep')} ·{' '}
          {[...pending].sort((a, b) => (a.minutes || Infinity) - (b.minutes || Infinity))[0].title}
        </p>
      )}
      <a href="#planner">{t('todo')} →</a>
      <details className="report">
        <summary>{t('summary')}</summary>
        {(['daily', 'weekly'] as const).map((period) => (
          <p key={period}>
            <strong>{t(period === 'daily' ? 'today' : 'week')}</strong> · {t('complete')}{' '}
            {data[period].tasks} · {t('habits')} {data[period].habits} · {t('plannedTime')}{' '}
            {data[period].minutes}
          </p>
        ))}
      </details>
      {localDate(shift(new Date(date + 'T12:00:00'), -7)) >=
        (prefs.lastExport ?? localDate(new Date(prefs.createdAt))) && (
        <p>
          <a href="#settings">{t('backupDue')}</a>
        </p>
      )}
      <div className="stats">
        {layout.map((k) => (
          <section key={k} data-widget={k}>
            {t(k)}
            <b>{value(k)}</b>
            {k === 'score' && (
              <>
                <progress aria-label={t('level')} max={xp.target} value={xp.remaining} />
                <small>
                  {t('level')} {xp.level} · {xp.remaining}/{xp.target}
                </small>
              </>
            )}
          </section>
        ))}
      </div>
      <details>
        <summary>{t('widgets')}</summary>
        {[...layout, ...widgets.filter((k) => !layout.includes(k))].map((k, i) => (
          <article key={k}>
            <label>
              <input
                type="checkbox"
                checked={layout.includes(k)}
                onChange={(e) =>
                  change({
                    layout: e.target.checked ? [...layout, k] : layout.filter((x) => x !== k),
                  })
                }
              />
              {t(k)}
            </label>
            {i < layout.length && (
              <>
                <button aria-label={t('up') + ' ' + t(k)} disabled={!i} onClick={() => move(i, -1)}>
                  ↑
                </button>
                <button
                  aria-label={t('down') + ' ' + t(k)}
                  disabled={i === layout.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
              </>
            )}
          </article>
        ))}
        <button onClick={() => change({ layout: undefined })}>{t('reset')}</button>
      </details>
    </section>
  )
}
