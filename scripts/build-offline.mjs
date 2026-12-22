// A credential-free rehearsal copy. The distributable Forge resource remains in dist/.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'

const built = await build({
  mode: 'portable',
  build: { write: false, assetsInlineLimit: 200000, cssCodeSplit: false },
})
const { output } = Array.isArray(built) ? built[0] : built
const entry = output.find((o) => o.type === 'chunk' && o.isEntry)
if (!entry || entry.imports.length) throw Error('Expected a standalone app bundle.')
const css = output
  .filter((o) => o.type === 'asset' && o.fileName.endsWith('.css'))
  .map((o) => o.source)
  .join('\n')
const mark = 'data:image/svg+xml;base64,' + (await readFile('ui/public/mark.svg')).toString('base64')
const script = entry.code.replaceAll('./mark.svg', mark).replace(/<\/script/gi, '<\\/script')
const notices = await readFile('THIRD_PARTY_NOTICES.md', 'utf8')
if (!notices.trim() || /<!--|--!?>/.test(notices))
  throw Error('Expected third-party notices safe to embed in an HTML comment.')
// The application runs without a server, network requests or access to a Forge bridge.
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; font-src data:; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>UNWRITTEN · Offline sample</title>
<!--
${notices}-->
<link rel="icon" href="${mark}"/><style>${css}</style></head>
<body style="margin:0"><div id="root"></div><script type="module">${script}</script></body></html>`
await mkdir('docs', { recursive: true })
await writeFile('docs/UNWRITTEN.html', html)
console.log('Offline sample built in docs/UNWRITTEN.html')
