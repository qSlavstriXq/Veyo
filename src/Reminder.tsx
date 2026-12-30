import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { useTranslation } from 'react-i18next'
import { quiet, reminderDue } from './domain/reminder'
import { applies, snooze, readRoutine } from './storage/routine'
import { localDate, tasks } from './storage/tasks'
import type { Preferences } from './storage/preferences'
async function readToday(date: string) {
  const [routine, planned] = await Promise.all([
    readRoutine(date),
    tasks.where('dueLocalDate').equals(date).toArray(),
  ])
  return { ...routine, planned }
}
export default function Reminder({ now, prefs }: { now: Date; prefs: Preferences }) {
  const { t } = useTranslation()
  const date = localDate(now)
  const [data, set] = useState<Awaited<ReturnType<typeof readToday>>>()
  const [error, fail] = useState(false)
  useEffect(() => {
    const sub = liveQuery(() => readToday(date)).subscribe({ next: set, error: () => fail(true) })
    return () => sub.unsubscribe()
  }, [date])
  if (error) return <p role="alert">{t('routineError')}</p>
  if (
    !data ||
    quiet(now, prefs.quietStart, prefs.quietEnd) ||
    Number(data.day?.snooze) > now.getTime()
  )
    return null
  const { day, done, templates } = data
  const active = templates.filter(
    (h) =>
      !done.has(h.id) &&
      applies(h, day?.training ?? prefs.trainingDays.includes((now.getDay() + 6) % 7)) &&
      (h.period === 'evening' || day?.wake) &&
      reminderDue(new Date(), h.time, h.offset, day?.wake),
  )
  const due = [
    ...active.map((h) => ({ title: h.title, href: '#routine' })),
    ...data.planned
      .filter((r) => !r.done && reminderDue(now, r.time))
      .map((r) => ({ title: r.title, href: '#planner' })),
  ]
  if (!due.length) return null
  return <Notice date={date} due={due} later={t('later')} onError={() => fail(true)} />
}
function Notice({
  date,
  due,
  later,
  onError,
}: {
  date: string
  due: { title: string; href: string }[]
  later: string
  onError: () => void
}) {
  const [repeat, advance] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => advance((n) => n + 1), 300000)
    return () => clearInterval(timer)
  }, [])
  const next = due[repeat % due.length]
  return (
    <aside className="bar">
      <a href={next.href}>
        <span role="status" key={repeat}>
          {next.title}
          {due.length > 1 ? ' +' + (due.length - 1) : ''}
        </span>
      </a>
      <button onClick={() => snooze(date).catch(onError)}>{later}</button>
    </aside>
  )
}
