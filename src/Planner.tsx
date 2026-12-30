import { points, type Activity } from './storage/tasks'
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { useTranslation } from 'react-i18next'
import {
  completeTask,
  tasks,
  createSeries,
  writeTask,
  rollover,
  localDate,
  type Task,
} from './storage/tasks'
export default function Planner({ now }: { now: Date }) {
  const { t } = useTranslation()
  const today = localDate(now)
  const [selected, select] = useState('')
  const day = selected || today
  const [rows, set] = useState<Task[]>([])
  const [edit, start] = useState<Task>()
  const [error, fail] = useState(false)
  const [busy, lock] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => tasks.toArray()).subscribe({ next: set, error: () => fail(true) })
    return () => sub.unsubscribe()
  }, [])
  useEffect(() => {
    if (rows.some((r) => !r.done && !r.fixed && r.dueLocalDate < today && r.rolledOn !== today))
      void rollover(today).catch(() => fail(true))
  }, [today, rows])
  const list = rows
    .filter(
      (r) =>
        r.dueLocalDate === day || (day === today && r.fixed && !r.done && r.dueLocalDate < today),
    )
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        Number(b.high) - Number(a.high) ||
        a.createdAt.localeCompare(b.createdAt),
    )
  return (
    <>
      <h1>{t('planner')}</h1>
      <div className="bar">
        <input
          aria-label={t('day')}
          type="date"
          value={day}
          onChange={(e) => select(e.target.value)}
        />
        <button onClick={() => select('')}>{t('today')}</button>
      </div>
      <form
        key={edit?.id || 'new'}
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          const data = new FormData(form)
          const dueLocalDate = String(data.get('due') || day)
          lock(true)
          try {
            const draft = {
              title: String(data.get('title')).trim(),
              dueLocalDate,
              fixed: data.has('fixed'),
              activity: data.get('activity') as Activity,
              time: String(data.get('time') || '') || undefined,
              minutes: Number(data.get('minutes')),
              high: data.has('high'),
            }
            if (edit) await writeTask(draft, edit.id)
            else await createSeries(draft, Number(data.get('count')), Number(data.get('interval')))
            form.reset()
            start(undefined)
            select(dueLocalDate === today ? '' : dueLocalDate)
            fail(false)
          } catch {
            fail(true)
          } finally {
            lock(false)
          }
        }}
      >
        <input
          name="title"
          aria-label={t('task')}
          placeholder={t('task')}
          required
          pattern=".*\S.*"
          maxLength={200}
          defaultValue={edit?.title}
        />
        {edit && (
          <input
            name="due"
            aria-label={t('task') + ' · ' + t('day')}
            type="date"
            required
            defaultValue={edit.dueLocalDate}
          />
        )}
        <label>
          {t('remind')}
          <input type="time" name="time" defaultValue={edit?.time ?? ''} />
        </label>
        <label>
          {t('minutes')}{' '}
          <input
            name="minutes"
            type="number"
            min="0"
            max="1440"
            defaultValue={edit?.minutes || ''}
          />
        </label>
        <label>
          <input name="high" type="checkbox" defaultChecked={edit?.high} />
          {t('priority')} · {t('high')}
        </label>
        <label>
          <select
            name="activity"
            aria-label={t('category')}
            defaultValue={edit?.activity ?? 'task'}
          >
            {Object.entries(points).map(([k, n]) => (
              <option key={k} value={k}>
                {t(k)} · {n} XP
              </option>
            ))}
          </select>
        </label>
        <label>
          <input name="fixed" type="checkbox" defaultChecked={edit?.fixed} />
          {t('fixed')}
        </label>
        {!edit && (
          <details>
            <summary>{t('repeat')}</summary>
            <label>
              {t('count')}{' '}
              <input type="number" name="count" required min="1" max="52" defaultValue="1" />
            </label>
            <select name="interval" aria-label={t('repeat')}>
              <option value="1">{t('daily')}</option>
              <option value="7">{t('weekly')}</option>
            </select>
            <p>{t('series')}</p>
          </details>
        )}
        <button disabled={busy}>{t(edit ? 'save' : 'add')}</button>
        {edit && (
          <button type="button" onClick={() => start(undefined)}>
            {t('cancel')}
          </button>
        )}
      </form>
      {error && <p role="alert">{t('problem')}</p>}
      <p>
        {list.length
          ? t('minutes') + ' · ' + list.reduce((sum, r) => sum + (r.done ? 0 : r.minutes), 0)
          : t('noTasks')}
      </p>
      {list.map((r) => (
        <article key={r.id}>
          <label>
            <input
              type="checkbox"
              checked={r.done}
              onChange={(e) => completeTask(r.id, e.target.checked).catch(() => fail(true))}
            />
            <span>{r.title}</span>
          </label>
          <button
            onClick={() => {
              start(r)
              requestAnimationFrame(() =>
                document.querySelector<HTMLInputElement>('input[name=title]')?.focus(),
              )
            }}
          >
            {t('modify')}
          </button>
          <small>
            {[
              r.high && t('high'),
              r.minutes > 0 && t('minutes') + ' ' + r.minutes,
              r.fixed && t('fixed'),
              r.time,
              !r.done && r.dueLocalDate < today && t('late') + ' ' + r.dueLocalDate,
              r.rolledOn && t('from') + ' ' + r.originalDueDate,
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </article>
      ))}
    </>
  )
}
