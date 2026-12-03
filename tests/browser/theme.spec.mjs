import { test, expect } from '@playwright/test'

const accent = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-green-600').trim())
const sidebar = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-sidebar').trim())

test('a color theme picked in Settings applies everywhere and survives a reload', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Explore with demo data' }).click()
  await page.getByRole('link', { name: 'Settings' }).click()

  const evergreenAccent = await accent(page)
  await expect(page.getByRole('radio', { name: 'Evergreen' })).toHaveAttribute('aria-checked', 'true')

  await page.getByRole('radio', { name: 'Ocean' }).click()
  await expect(page.getByRole('radio', { name: 'Ocean' })).toHaveAttribute('aria-checked', 'true')
  expect(await accent(page)).not.toBe(evergreenAccent)
  expect(await sidebar(page)).toBe('#0b1220')

  await page.reload()
  await expect(page.getByRole('radio', { name: 'Ocean' })).toHaveAttribute('aria-checked', 'true')
  expect(await sidebar(page)).toBe('#0b1220')

  await page.getByRole('radio', { name: 'Evergreen' }).click()
  expect(await accent(page)).toBe(evergreenAccent)
  expect(await sidebar(page)).toBe('#0b1510')
})
