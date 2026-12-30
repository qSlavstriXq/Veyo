import Timer from './Timer'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { liveQuery } from 'dexie'
import { localDate } from './storage/tasks'
import { exercise, exercises, convert, importRows, type Exercise } from './storage/workouts'
export default function Workouts() {
  const { t } = useTranslation()
  const [list, show] = useState<Exercise[]>([])
  const [edit, start] = useState<Exercise>()
  const [count, resize] = useState(1)
  const [preview, stage] = useState<Exercise[]>()
  const [added, report] = useState<number>()
  const [busy, lock] = useState(false)
  const [error, fail] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => exercises.orderBy('date').reverse().toArray()).subscribe({
      next: show,
      error: () => fail(true),
    })
    return () => sub.unsubscribe()
  }, [])
  async function run(action: () => Promise<void>) {
    lock(true)
    fail(false)
    report(undefined)
    try {
      await action()
    } catch {
      fail(true)
    } finally {
      lock(false)
    }
  }
  function open(item?: Exercise) {
    start(item)
    resize(item?.sets.length || 1)
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>('[name=exercise]')?.focus(),
    )
  }
  const records = new Map<string, number>()
  for (const item of list)
    for (const set of item.sets) {
      if (item.unit === 'unknown' || !set.done || !set.weight || !set.reps) continue
      const key = item.name + ' · ' + t(item.unit)
      records.set(key, Math.max(records.get(key) ?? 0, set.weight))
    }
  return (
    <>
      <h1>{t('logbook')}</h1>
      <details>
        <summary>{t('restTimer')}</summary>
        <Timer id="rest" seconds={90} />
      </details>
      {error && <p role="alert">{t('ffError')}</p>}
      <details>
        <summary>FightForm · JSON</summary>
        <p>{t('ffInfo')}</p>
        <input
          aria-label="FightForm JSON"
          type="file"
          accept=".json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            stage(undefined)
            if (file)
              void run(async () => {
                if (file.size > 10000000) throw Error('Size')
                stage(convert(JSON.parse(await file.text())))
              })
          }}
        />
        {preview && (
          <>
            <p>
              {t('total')} {preview.length} · {t('sets')}{' '}
              {preview.reduce((n, r) => n + r.sets.length, 0)}
            </p>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  report(await importRows(preview))
                  stage(undefined)
                })
              }
            >
              {t('importLog')}
            </button>
            <button disabled={busy} onClick={() => stage(undefined)}>
              {t('cancel')}
            </button>
          </>
        )}
        {added !== undefined && (
          <p role="status">
            {t('imported')} · {added}
          </p>
        )}
      </details>
      <form
        key={edit?.id ?? 'new'}
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const f = new FormData(form)
          const num = (name: string) => (f.get(name) ? Number(f.get(name)) : null)
          void run(async () => {
            const sets = Array.from({ length: count }, (_, i) => ({
              weight: num('w' + i),
              reps: num('r' + i),
              rir: num('i' + i),
              done: f.has('d' + i),
            }))
            const row = exercise.parse({
              id: edit?.id ?? crypto.randomUUID(),
              date: f.get('date'),
              name: f.get('exercise'),
              unit: f.get('unit'),
              session: f.get('session'),
              note: f.get('note'),
              sets,
              done: sets.every((s) => s.done),
            })
            await exercises.put(row)
            form.reset()
            open()
          })
        }}
      >
        <select name="session" aria-label={t('session')} defaultValue={edit?.session ?? 'gym'}>
          {['gym', 'boxing', 'homeGym'].map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        <input
          aria-label={t('exerciseName')}
          placeholder={t('exerciseName')}
          name="exercise"
          required
          maxLength={120}
          defaultValue={edit?.name}
        />
        <input
          type="date"
          name="date"
          aria-label={t('day')}
          required
          defaultValue={edit?.date ?? localDate(new Date())}
        />
        <select name="unit" aria-label={t('kind')} defaultValue={edit?.unit ?? 'reps'}>
          {(edit?.unit === 'unknown' ? ['unknown', 'reps', 'seconds'] : ['reps', 'seconds']).map(
            (u) => (
              <option key={u} value={u}>
                {t(u)}
              </option>
            ),
          )}
        </select>
        {Array.from({ length: count }, (_, i) => {
          const s = edit?.sets[i]
          return (
            <fieldset key={i}>
              <legend>
                {t('sets')} · {i + 1}
              </legend>
              <label>
                {t('kg')}
                <input
                  type="number"
                  step="any"
                  min="0"
                  name={'w' + i}
                  defaultValue={s?.weight ?? ''}
                />
              </label>
              <label>
                {t('unknown')}
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  name={'r' + i}
                  defaultValue={s?.reps ?? ''}
                  required={!s}
                />
              </label>
              <label>
                RIR
                <input
                  type="number"
                  min="0"
                  step="any"
                  name={'i' + i}
                  defaultValue={s?.rir ?? ''}
                />
              </label>
              <label>
                <input name={'d' + i} type="checkbox" defaultChecked={s?.done ?? true} />
                {t('complete')}
              </label>
            </fieldset>
          )
        })}
        <button type="button" disabled={count >= 200} onClick={() => resize(count + 1)}>
          {t('addSet')}
        </button>
        <textarea
          name="note"
          maxLength={4000}
          placeholder={t('note')}
          aria-label={t('note')}
          defaultValue={edit?.note}
        />
        <button disabled={busy}>{t('save')}</button>
        {edit && (
          <button type="button" onClick={() => open()}>
            {t('cancel')}
          </button>
        )}
      </form>
      {records.size > 0 && (
        <>
          <h2>{t('record')}</h2>
          {Array.from(records, ([name, n]) => (
            <p key={name}>
              {name} · {n}
            </p>
          ))}
        </>
      )}
      <h2>{t('history')}</h2>
      {!list.length && <p>{t('emptyLog')}</p>}
      {list.map((r) => (
        <article key={r.id}>
          <span>
            {r.name} · {r.date} · {t(r.session ?? 'gym')}
          </span>
          <button onClick={() => open(r)}>{t('modify')}</button>
          <small>
            {t(r.unit)} ·{' '}
            {r.sets
              .map(
                (s) =>
                  (s.done ? '✓ ' : '') +
                  (s.weight ?? '—') +
                  ' × ' +
                  (s.reps ?? '—') +
                  (s.rir === null ? '' : ' RIR ' + s.rir),
              )
              .join(' / ')}
          </small>
          {r.note && <small>{r.note}</small>}
        </article>
      ))}
    </>
  )
}
