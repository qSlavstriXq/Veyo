import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
type TimerState = { duration: number; end: number | null; left: number }
function read(key: string, seconds: number): TimerState {
  try {
    const item = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      item &&
      Number.isInteger(item.duration) &&
      item.duration > 0 &&
      item.duration <= 86400 &&
      (item.end === null || Number.isSafeInteger(item.end)) &&
      Number.isFinite(item.left) &&
      item.left >= 0 &&
      item.left <= item.duration
    )
      return item
  } catch {
    return { duration: seconds, end: null, left: seconds }
  }
  return { duration: seconds, end: null, left: seconds }
}
export default function Timer({ id, seconds }: { id: string; seconds: number }) {
  const { t } = useTranslation()
  const key = 'veyo.timer.' + id
  const [timer, set] = useState(() => read(key, seconds))
  const [now, tick] = useState(Date.now)
  const [error, fail] = useState(false)
  const remaining =
    timer.end === null ? Math.ceil(timer.left) : Math.max(0, Math.ceil((timer.end - now) / 1000))
  const running = timer.end !== null && remaining > 0
  useEffect(() => {
    const sync = () => {
      tick(Date.now())
      set(read(key, seconds))
    }
    const refresh = () => tick(Date.now())
    const interval = running ? setInterval(refresh, 500) : undefined
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('storage', sync)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('storage', sync)
    }
  }, [running, key, seconds])
  function change(value: TimerState) {
    tick(Date.now())
    set(value)
    try {
      localStorage.setItem(key, JSON.stringify(value))
      fail(false)
    } catch {
      fail(true)
    }
  }
  return (
    <div className="timer">
      <output aria-live="off">
        {String(Math.floor(remaining / 60)).padStart(2, '0')}:
        {String(remaining % 60).padStart(2, '0')}
      </output>
      {!remaining && <span role="status">{t('finished')}</span>}
      <button
        onClick={() =>
          change(
            running
              ? { ...timer, left: Math.max(0, (timer.end! - Date.now()) / 1000), end: null }
              : {
                  ...timer,
                  end: Date.now() + (timer.left && remaining ? timer.left : timer.duration) * 1000,
                },
          )
        }
      >
        {t(running ? 'pause' : 'start')}
      </button>
      <button onClick={() => change({ ...timer, end: null, left: timer.duration })}>
        {t('reset')}
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const duration = Number(new FormData(e.currentTarget).get('duration'))
          change({ duration, end: null, left: duration })
        }}
      >
        <label>
          {t('seconds')}
          <input
            type="number"
            key={timer.duration}
            min="1"
            max="86400"
            name="duration"
            defaultValue={timer.duration}
            required
            disabled={running}
          />
        </label>
        <button disabled={running}>{t('applyTime')}</button>
      </form>
      {error && <p role="alert">{t('error')}</p>}
    </div>
  )
}
