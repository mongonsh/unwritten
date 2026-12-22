// Run offline checks from the pinned CLI package. This does not run Atlassian's server-side lint.
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import { parse } from 'yaml'
const cli = createRequire(new URL('../node_modules/@forge/cli/package.json', import.meta.url))
const { validate } = cli('@forge/manifest')
const { lint, reportLintResults } = cli('@forge/lint')
const { getNodeBundler, getWrapperProvider } = cli('@forge/bundler')
const { FileSystemReader, FileSystemWriter, ConfigFile } = cli('@forge/cli-shared')
const result = await validate()
if (!result.success) {
  console.error(result.errors)
  process.exit(1)
}
console.log('Forge manifest and resources validated.')
const manifest = parse(readFileSync('manifest.yml', 'utf8'))
const files = readdirSync('./src', { recursive: true })
  .filter((x) => x.endsWith('.ts'))
  .map((f) => 'src/' + f)
const logger = { ...console, verbose: () => {}, debug: () => {} }
const issues = await lint(
  files,
  manifest,
  'development',
  logger,
  { getDeprecatedRuntimes: async () => [] },
  { linter: { mode: 'client-side' } },
)
reportLintResults(logger, issues)
if (process.argv.includes('--bundle')) {
  const fileSystemReader = new FileSystemReader()
  const config = new ConfigFile(fileSystemReader, new FileSystemWriter())
  const bundler = getNodeBundler(logger, getWrapperProvider({ fileSystemReader }), config)
  const out = await bundler.bundle({
    appDirectory: process.cwd(),
    entryPoints: [{ name: 'index', path: 'src/index.ts' }],
  })
  console.log(
    'Forge functions built:',
    out.metadata?.tsFiles,
    'TS files,',
    out.metadata?.errors,
    'errors',
  )
}
