import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import type { Preferences } from './storage/preferences'
import { week } from './domain/week'
const BackupPanel = lazy(() => import('./BackupPanel'))
export default function Settings({
  prefs,
  change,
  now,
}: {
  prefs: Preferences
  change: (values: Partial<Preferences>) => void
  now: Date
}) {
  const { t } = useTranslation()
  const { theme, locale, trainingDays } = prefs
  return (
    <>
      <h1>{t('settings')}</h1>
      <section className="options">
        <div role="group" aria-label={t('lang')}>
          <h2>{t('lang')}</h2>
          {(['ru', 'en'] as const).map((lang) => (
            <button
              lang={lang}
              key={lang}
              aria-pressed={lang === locale}
              onClick={() => change({ locale: lang })}
            >
              {lang === 'ru' ? 'Русский' : 'English'}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t('theme')}>
          <h2>{t('theme')}</h2>
          {(['light', 'dark'] as const).map((value) => (
            <button
              key={value}
              aria-pressed={theme === value}
              onClick={() => change({ theme: value })}
            >
              {t(value)}
            </button>
          ))}
        </div>
        <h2>{t('training')}</h2>
        <p>{t('description')}</p>
        <div className="days" role="group" aria-label={t('training')}>
          {week(now).map((day, index) => {
            const active = trainingDays.includes(index)
            return (
              <button
                key={index}
                aria-pressed={active}
                onClick={() =>
                  change({
                    trainingDays: active
                      ? trainingDays.filter((d) => d !== index)
                      : [...trainingDays, index],
                  })
                }
              >
                {day.toLocaleDateString(locale, { weekday: 'short' })}
              </button>
            )
          })}
        </div>
        <h2>{t('quiet')}</h2>
        <label>
          {t('startQuiet')}
          <input
            type="time"
            value={prefs.quietStart ?? ''}
            onChange={(e) => change({ quietStart: e.target.value })}
          />
        </label>
        <label>
          {t('endQuiet')}
          <input
            type="time"
            value={prefs.quietEnd ?? ''}
            onChange={(e) => change({ quietEnd: e.target.value })}
          />
        </label>
      </section>
      <p>{t('privacy')}</p>
      <Suspense fallback="…">
        <BackupPanel record={(lastExport) => change({ lastExport })} />
      </Suspense>
    </>
  )
}
