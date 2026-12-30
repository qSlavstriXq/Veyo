import { localDate } from './storage/tasks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseBackup, restore, snapshot, type Backup } from './storage/backup'
export default function BackupPanel({ record }: { record: (date: string) => void }) {
  const { t, i18n } = useTranslation()
  const [preview, set] = useState<Backup>()
  const [busy, lock] = useState(false)
  const [error, fail] = useState(false)
  async function run(action: () => Promise<void>) {
    lock(true)
    fail(false)
    try {
      await action()
    } catch {
      fail(true)
    } finally {
      lock(false)
    }
  }
  return (
    <section>
      <h2>{t('backup')}</h2>
      <p>{t('privateFile')}</p>
      <button
        disabled={busy}
        onClick={() =>
          run(async () => {
            const doc = await snapshot()
            const a = document.createElement('a')
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(doc)], { type: 'application/json' }),
            )
            a.download = 'veyo-export-' + doc.exportedAt.slice(0, 10) + '.json'
            a.click()
            record(localDate(new Date()))
            setTimeout(() => URL.revokeObjectURL(a.href), 30000)
          })
        }
      >
        {t('download')}
      </button>
      <label>
        {t('upload')}
        <input
          disabled={busy}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            set(undefined)
            if (file)
              void run(async () => {
                if (file.size > 20 * 1024 * 1024) throw Error('size')
                set(parseBackup(JSON.parse(await file.text())))
              })
          }}
        />
      </label>
      {error && <p role="alert">{t('invalid')}</p>}
      {preview && (
        <div>
          <p>
            {new Date(preview.exportedAt).toLocaleString(i18n.language)} · {t('planner')}{' '}
            {preview.data.tasks.length} · {t('habits')} {preview.data.habits.length}
          </p>
          <p>{t('mergeHint')}</p>
          {(['merge', 'replace'] as const).map((mode) => (
            <button
              key={mode}
              disabled={busy}
              onClick={() => {
                if (window.confirm(t(mode === 'merge' ? 'confirmMerge' : 'confirmReplace')))
                  void run(async () => {
                    await restore(preview, mode)
                    location.reload()
                  })
              }}
            >
              {t(mode)}
            </button>
          ))}
          <button disabled={busy} onClick={() => set(undefined)}>
            {t('cancel')}
          </button>
        </div>
      )}
    </section>
  )
}
