import { test, expect } from '@playwright/test'
test.use({ timezoneId: 'Europe/Berlin' })
test('rollover on overview after short DST day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-28T23:10:00Z') })
  await page.goto('http://127.0.0.1:4173/Veyo/#planner')
  await page.locator('[name=title]').fill('DST')
  await page.getByText('Добавить').click()
  await expect(page.locator('article')).toBeVisible()
  await page.getByText('Обзор', { exact: true }).click()
  await expect(page.locator('footer')).toBeVisible()
  await page.clock.fastForward(23 * 3600000)
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve) => {
          const req = indexedDB.open('veyo')
          req.onsuccess = () => resolve(req.result)
        })
        const read = db.transaction('tasks').objectStore('tasks').getAll()
        db.close()
        return new Promise<string>((resolve) => {
          read.onsuccess = () => resolve(read.result[0]?.dueLocalDate)
        })
      }),
    )
    .toBe('2026-03-30')
  await page.getByText('План', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'План', exact: true })).toBeVisible()
  await expect(page.locator('article')).toContainText('2026-03-29')
})
