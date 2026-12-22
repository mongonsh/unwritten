import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

test('portable sample runs offline and reload resets the rehearsal', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await context.setOffline(true)
  await page.goto(pathToFileURL(resolve('docs/UNWRITTEN.html')).href)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await expect(page.locator('.feature')).toContainText('6 incidents')
  await expect(page.locator('nav').first()).toBeVisible()
  expect(
    await page
      .locator('img')
      .first()
      .evaluate((img) => (img as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0)
  await click('Compare procedures')
  await click('Test this change')
  await click('Run test')
  await expect(page.getByRole('dialog')).toContainText('Already documented')
  await page.keyboard.press('Escape')
  await click('Request expert review')
  await page.getByRole('dialog').getByRole('button', { name: 'Request expert review' }).click()
  await expect(page.locator('.detail-heading')).toContainText('Pending review')
  await page.reload()
  await click('Compare procedures')
  await expect(page.locator('.detail-heading')).toContainText('Detected')
  await click('Ask Rovo')
  await expect(page.getByRole('dialog')).toContainText('getFindingEvidence')
  expect(errors).toEqual([])
})
