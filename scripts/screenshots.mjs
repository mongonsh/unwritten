// After npm run build, run node scripts/screenshots.mjs to capture the built sample.
import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'docs', 'screenshots')
const viewport = { width: 1344, height: 896 }
const deviceScaleFactor = 1.5
const server = await preview({
  root,
  configFile: false,
  envDir: false,
  build: { outDir: 'dist' },
  preview: { host: '127.0.0.1', port: 4197, strictPort: true },
})
let browser
try {
  browser = await chromium.launch({ channel: process.env.CHROMIUM_BUNDLED ? undefined : 'chrome' })
  const page = await browser.newPage({ viewport, deviceScaleFactor, locale: 'en-US' })
  const dialog = page.getByRole('dialog')
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const images = []
  async function capture(name, subject) {
    await page.mouse.move(1, 1)
    await page.evaluate(() => document.fonts.ready)
    await expect(subject).toBeInViewport({ ratio: 0.999 })
    const png = await page.screenshot({ type: 'png', animations: 'disabled', scale: 'device' })
    const width = png.readUInt32BE(16)
    const height = png.readUInt32BE(20)
    if (width !== viewport.width * deviceScaleFactor || height !== viewport.height * deviceScaleFactor)
      throw new Error(`Unexpected dimensions for ${name}: ${width} × ${height}`)
    if (png.length >= 5_000_000) throw new Error(`${name} exceeds the upload limit`)
    images.push({ name, png })
    console.log(`${name}  ${width} × ${height}  ${png.length} bytes`)
  }

  await page.goto(server.resolvedUrls.local[0])
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await click('Compare procedures')
  const step = page.locator('.step-row.active.missing')
  await expect(step).toContainText('Compare the first piece against the reference sample')
  await capture('01-comparison.png', page.locator('.comparison'))

  await step.locator('.step-cell:last-child button').click()
  await expect(dialog.locator('.excerpt')).toHaveCount(6)
  for (const card of (await dialog.locator('.excerpt').all()).slice(0, 2))
    await card.locator('summary').click()
  // Return to the top after opening both source contexts, leaving their full cards in frame.
  await dialog.locator('.dialog-content').evaluate((panel) => panel.scrollTo(0, 13))
  await expect(dialog.locator('.excerpt').nth(1)).toBeInViewport({ ratio: 0.999 })
  await capture('02-evidence.png', dialog)
  await page.keyboard.press('Escape')

  await click('Replay incidents')
  await dialog.locator('.inc-nodes button').last().click()
  await expect(dialog.locator('.inc-record')).toContainText('Reopened')
  await expect(dialog.locator('.inc-metrics b')).toHaveText(['5', '6', '4'])
  await capture('03-replay.png', dialog)

  await click('Test a change')
  await click('Run test')
  await expect(dialog).toContainText('Already documented')
  await expect(dialog.locator('.result-row strong')).toHaveText(/5\s*5/)
  await capture('04-trial.png', dialog)
  await page.keyboard.press('Escape')

  await click('Knowledge Map')
  await click('ROBOT-07')
  await page.getByLabel('Exclude contributor').selectOption({ label: 'Exclude Aiko Yamamoto' })
  await expect(page.locator('.node.lost').first()).toContainText('backup event ledger')
  await capture('05-knowledge-map.png', page.locator('.map'))

  await mkdir(output, { recursive: true })
  for (const { name, png } of images) await writeFile(join(output, name), png)
} finally {
  await browser?.close()
  await server.close()
}
