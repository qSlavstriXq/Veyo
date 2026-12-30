import { test, expect } from '@playwright/test'
const url = 'http://127.0.0.1:4173/Veyo/'
test('restart offline', async ({ playwright }, info) => {
  const launch = (offline: boolean) =>
    playwright.chromium.launchPersistentContext(info.outputPath('profile'), {
      channel: process.env.CI ? undefined : 'chrome',
      offline,
    })
  const first = await launch(false)
  try {
    const page = await first.newPage()
    await page.goto(url)
    await expect(page.locator('footer')).toContainText('Готов')
    await page.locator('nav a[href="#settings"]').click()
    await page.getByText('English').click()
    await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false')
    await page.reload()
    await expect(page.getByText('Overview')).toBeVisible()
  } finally {
    await first.close()
  }
  const second = await launch(true)
  try {
    const page = await second.newPage()
    await page.goto(url)
    await expect(page.getByText('Overview')).toBeVisible()
    await expect(page.locator('footer')).toContainText('Ready')
  } finally {
    await second.close()
  }
})
test('activate replacement worker', async ({ page }) => {
  await page.goto(url)
  await expect(page.locator('footer')).toContainText('Готов')
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('./sw.js?update')
  })
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: 'Обновить' }).click(),
  ])
  await expect(page.locator('footer')).toContainText('Готов')
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
    .toBe(url + 'sw.js?update')
})
