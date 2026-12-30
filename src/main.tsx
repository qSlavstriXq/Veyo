import { lazy, Suspense, useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Dumbbell } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'
import { liveQuery } from 'dexie'
import { days as dailyRecords } from './storage/routine'
import Dashboard from './Dashboard'
import Reminder from './Reminder'
import i18n from './content'
import { load, save, type Preferences } from './storage/preferences'
import { week, shift, same } from './domain/week'
import { localDate, rollover } from './storage/tasks'
import { useShell } from './pwa'
const Routine = lazy(() => import('./Routine'))
const Academy = lazy(() => import('./Academy'))
const Workouts = lazy(() => import('./Workouts'))
const Planner = lazy(() => import('./Planner'))
const Settings = lazy(() => import('./Settings'))
function App({ initial }: { initial: Preferences }) {
  const { t } = useTranslation()
  const [prefs, set] = useState(initial)
  const [error, fail] = useState(false)
  const [saving, setSaving] = useState(false)
  const version = useRef(0)
  const [now, tick] = useState(() => new Date())
  const [rollError, setRollError] = useState(false)
  const today = localDate(now)
  const [override, setOverride] = useState<{ localDate: string; training?: boolean }>()
  useEffect(() => {
    const sub = liveQuery(() => dailyRecords.get(today)).subscribe({
      next: setOverride,
      error: () => setRollError(true),
    })
    return () => sub.unsubscribe()
  }, [today])
  const todayTraining = override?.localDate === today ? override.training : undefined

  useEffect(() => {
    void rollover(today).then(
      () => setRollError(false),
      () => setRollError(true),
    )
  }, [today])
  const [offset, move] = useState(0)
  const [hash, route] = useState(location.hash)
  const settings = hash === '#settings'
  const { state, waiting } = useShell()
  useEffect(() => {
    const update = () => {
      if (
        location.hash !== '#academy' &&
        document.querySelector('.editor[data-dirty=true]') &&
        !window.confirm(i18n.t('discard'))
      ) {
        history.replaceState(null, '', '#academy')
        return
      }
      route(location.hash)
    }
    window.addEventListener('hashchange', update)
    const refresh = () => tick(new Date())
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 15000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
      window.removeEventListener('hashchange', update)
    }
  }, [])
  function change(values: Partial<Preferences>) {
    const next = { ...prefs, ...values }
    set(next)
    document.documentElement.lang = next.locale
    void i18n.changeLanguage(next.locale)
    const id = ++version.current
    setSaving(true)
    save(next).then(
      () => {
        if (id === version.current) {
          setSaving(false)
          fail(false)
        }
      },
      () => {
        if (id === version.current) {
          setSaving(false)
          fail(true)
        }
      },
    )
  }
  const days = week(shift(now, offset * 7))
  const { locale, trainingDays } = prefs
  const range = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <div data-theme={prefs.theme}>
      <main aria-busy={saving}>
        <header>
          <strong>VEYO</strong>
          <nav>
            {(['home', 'planner', 'routine', 'workouts', 'academy', 'settings'] as const).map(
              (key) => (
                <a
                  key={key}
                  href={'#' + key}
                  aria-current={
                    key ===
                    (hash === '#academy'
                      ? 'academy'
                      : hash === '#workouts'
                        ? 'workouts'
                        : hash === '#routine'
                          ? 'routine'
                          : settings
                            ? 'settings'
                            : hash === '#planner'
                              ? 'planner'
                              : 'home')
                      ? 'page'
                      : undefined
                  }
                >
                  {t(key)}
                </a>
              ),
            )}
          </nav>
        </header>
        <Reminder key={today} now={now} prefs={prefs} />
        {saving && <small role="status">{t('saving')}</small>}
        {rollError && <p role="alert">{t('problem')}</p>}
        {waiting && (
          <p>
            {t('update')}{' '}
            <button disabled={saving} onClick={() => waiting.postMessage('activate')}>
              {t('apply')}
            </button>
          </p>
        )}
        {error && (
          <p role="alert">
            {t('error')} <button onClick={() => change({})}>{t('retry')}</button>
          </p>
        )}
        {hash === '#academy' ? (
          <Suspense fallback="…">
            <Academy />
          </Suspense>
        ) : hash === '#workouts' ? (
          <Suspense fallback="…">
            <Workouts />
          </Suspense>
        ) : hash === '#routine' ? (
          <Suspense fallback="…">
            <Routine
              key={today}
              now={now}
              training={trainingDays.includes((now.getDay() + 6) % 7)}
            />
          </Suspense>
        ) : hash === '#planner' ? (
          <Suspense fallback="…">
            <Planner now={now} />
          </Suspense>
        ) : settings ? (
          <Suspense fallback="…">
            <Settings prefs={prefs} change={change} now={now} />
          </Suspense>
        ) : (
          <>
            <Dashboard
              key={today}
              date={today}
              evening={now.getHours() >= 21}
              prefs={prefs}
              change={change}
              training={todayTraining ?? trainingDays.includes((now.getDay() + 6) % 7)}
            />
            <h2>{t('week')}</h2>
            <div className="bar">
              <span>{range.formatRange(days[0], days[6])}</span>
              <button aria-label={t('previous')} onClick={() => move(offset - 1)}>
                <ChevronLeft />
              </button>
              <button onClick={() => move(0)}>{t('today')}</button>
              <button aria-label={t('next')} onClick={() => move(offset + 1)}>
                <ChevronRight />
              </button>
            </div>
            <div className="days">
              {days.map((day, i) => (
                <div key={i} aria-current={same(day, now) ? 'date' : undefined}>
                  {day.toLocaleDateString(locale, { weekday: 'short' })}
                  <b>{day.getDate()}</b>
                  {((same(day, now) ? todayTraining : undefined) ?? trainingDays.includes(i)) ? (
                    <Dumbbell size={18} aria-label={t('workout')} role="img" />
                  ) : (
                    '–'
                  )}
                </div>
              ))}
            </div>
            <p>
              {trainingDays.length || (todayTraining && offset === 0) ? (
                <>
                  <Dumbbell size={16} /> {t('workout')}
                </>
              ) : (
                t('empty')
              )}
            </p>
            <a href="#settings">{t(trainingDays.length ? 'edit' : 'setup')} →</a>
            <footer>
              {t('shell')} · {t(state)}
            </footer>
          </>
        )}
      </main>
    </div>
  )
}
const root = createRoot(document.getElementById('root')!)
load()
  .then(async (initial) => {
    document.documentElement.lang = initial.locale
    await i18n.changeLanguage(initial.locale)
    root.render(<App initial={initial} />)
  })
  .catch(() =>
    root.render(
      <main role="alert">
        {i18n.t('loadError')} <button onClick={() => location.reload()}>{i18n.t('reload')}</button>
      </main>,
    ),
  )
