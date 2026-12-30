import { test, expect } from '@playwright/test'
test('dashboard XP, undo and layout persistence', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('http://127.0.0.1:4173/Veyo/#planner')
  await page.locator('[name=title]').fill('Study')
  await page.locator('[name=activity]').selectOption('study')
  await page.getByText('Добавить').click()
  await expect(page.locator('article')).toBeVisible()
  await page.locator('[href="#home"]').click()
  const score = page.locator('[data-widget=score] b')
  const task = page.getByRole('checkbox', { name: 'Study' })
  for (const value of [30, 0, 30]) {
    await task.click()
    await expect(score).toHaveText(value + ' XP')
  }
  await page.getByText('Виджеты', { exact: true }).click()
  await page.getByLabel('Ниже Опыт').click()
  await page.getByRole('checkbox', { name: 'Стаканы воды' }).click()
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false')
  await page.reload()
  await expect(page.locator('[data-widget]').first()).toHaveAttribute('data-widget', 'habits')
  await expect(page.locator('[data-widget=water]')).toHaveCount(0)
  await expect(score).toHaveText('30 XP')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})
test('export, preview and restore offline', async ({ page, context }, info) => {
  await page.goto('http://127.0.0.1:4173/Veyo/')
  await expect(page.locator('footer')).toContainText('Готов')
  await context.setOffline(true)
  await page.locator('nav [href="#settings"]').click()
  const download = page.waitForEvent('download')
  await page.getByText('Скачать JSON').click()
  const path = info.outputPath('copy.json')
  await (await download).saveAs(path)
  const file = page.locator('input[type=file]')
  await file.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByText('Светлая').click()
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false')
  await file.setInputFiles(path)
  page.once('dialog', (d) => d.accept())
  await page.getByText('Заменить', { exact: true }).click()
  await expect(page.getByText('Тёмная')).toHaveAttribute('aria-pressed', 'true')
})
