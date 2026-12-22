// Render the submission artwork from the app's actual vector drawings and type.
import { chromium } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const browser = await chromium.launch({ channel: process.env.CHROMIUM_BUNDLED ? undefined : 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  await page.goto(pathToFileURL(resolve('docs/UNWRITTEN.html')).href)
  const blueprint = await page
    .locator('svg.blueprint')
    .first()
    .evaluate((el) => el.outerHTML)
  const logo = (await readFile('ui/public/mark.svg', 'utf8'))
    .replaceAll('#0C66E4', '#f0f7ff')
    .replaceAll('#084EB8', '#98d1ff')
    .replaceAll('#3897FE', '#5eafff')
    .replaceAll('#00A6B4', '#ffbf55')
  const font = (
    await readFile('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
  ).toString('base64')
  await page.setContent(`<!doctype html><html lang="en"><head><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box}
body{margin:0;overflow:hidden;font:500 28px Inter;letter-spacing:-.02em;color:#fff;background:radial-gradient(ellipse at 82% 45%,#163e69 0,#0c2442 52%,#081b35 88%);height:100vh}
.grid{position:absolute;inset:0;background:linear-gradient(90deg,#81bbff1e 1px,transparent 1px),linear-gradient(#81bbff1e 1px,transparent 1px);background-size:48px 48px;mask-image:linear-gradient(to right,#0000,#000 72%)}
header{display:flex;gap:21px;align-items:center;font-size:45px;font-weight:800;letter-spacing:.06em}
header svg{width:66px}
article{position:absolute;inset:79px 0 0 84px}
h1{font-size:101px;font-weight:730;line-height:1.03;letter-spacing:-.063em;margin:106px 0 32px}
h1 span{color:#ffca72}
p{font-size:35px;line-height:1.38;color:#d6eaff;max-width:630px;margin:0;font-weight:460;letter-spacing:-.028em}
.blueprint{position:absolute;width:90%;right:-21%;top:7%;mask-image:linear-gradient(90deg,transparent 16%,#000 27%);filter:drop-shadow(0 0 16px #4199f744)}
footer{position:absolute;left:84px;right:84px;bottom:66px;display:flex;align-items:center;gap:34px;padding-top:32px;border-top:1px solid #72a4d571;color:#bbd5f6;font-size:24px}
footer strong{font-weight:570;color:#eaf4ff}
footer i{display:block;width:6px;height:6px;border-radius:50%;background:#ffbd56}
footer b{font:22px monospace;letter-spacing:.08em;color:#a7cdff;margin-left:auto}
@media(max-aspect-ratio:1.45){.blueprint{top:22%;right:-23%;width:92%}article{top:126px}h1{margin:173px 0 44px}footer{bottom:110px}}
</style></head><body>
<div class="grid"></div>${blueprint}
<article><header>${logo}UNWRITTEN</header>
<h1>Six incidents.<br/><span>One missing<br/>step.</span></h1>
<p>Find the knowledge buried in Jira<br/>before it leaves the factory floor.</p></article>
<footer><strong>Manufacturing</strong><i></i>Built on Atlassian Forge<b>CNC-04 &nbsp; / &nbsp; SOP-104</b></footer></body></html>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'docs/media/cover.png' })
  await page.setViewportSize({ width: 1600, height: 1200 })
  await page.screenshot({ path: 'docs/media/gallery.png' })
} finally {
  await browser.close()
}
