// Interactive first installation. All credentials and product grants go to the official Forge CLI.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { resolve } from 'node:path'
import { parse } from 'yaml'

const placeholder = 'ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000000'
const appId = () => parse(readFileSync('manifest.yml', 'utf8')).app?.id
const environment = ['--environment', 'development']
const forgeCli = resolve('node_modules/@forge/cli/out/bin/cli.js')
const plan = process.argv.includes('--plan')
const ask = async (question) => {
  const cli = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await cli.question(question + ' ')).trim()
  } finally {
    cli.close()
  }
}
const yes = async (question) => /^y(es)?$/i.test(await ask(question + ' [y/N]'))
function run(tool, args, optional = false) {
  console.log('\n' + [tool, ...args].join(' '))
  if (plan) return true
  const command = tool === 'forge' ? forgeCli : process.env.npm_execpath
  if (!command) throw Error('Use npm run forge:setup to run this helper.')
  const child = spawnSync(process.execPath, [command, ...args], { stdio: 'inherit' })
  if (child.error) throw child.error
  if (child.status === 0) return true
  if (optional && !child.signal) return false
  throw Error('Command stopped. Resolve the message above and see SETUP.md to resume.')
}
async function setup() {
  if (!plan && (!process.stdin.isTTY || !process.stdout.isTTY))
    throw Error('Run in an interactive terminal or use --plan to preview.')
  const original = appId()
  if (typeof original !== 'string' || !original.startsWith('ari:cloud:ecosystem::app/'))
    throw Error('Check app.id in manifest.yml.')
  console.log('UNWRITTEN · Development installation only. Production and distribution are separate.')
  if (plan)
    console.log('Preview only. No commands will run. This example uses an existing Forge demo site.')
  run('npm', ['run', 'verify'])
  if (plan) console.log('\nIf needed, sign in privately with forge login.')
  if (!run('forge', ['whoami', '--non-interactive'], true)) {
    if (!(await yes('Sign in through the Forge CLI now?'))) return
    run('forge', ['login'])
    run('forge', ['whoami', '--non-interactive'])
  }
  if (original === placeholder) {
    if (!plan && !(await yes('Register a new UNWRITTEN app and save its ID in manifest.yml?'))) return
    run('forge', ['register', 'UNWRITTEN'])
    if (!plan && (!appId() || appId() === placeholder))
      throw Error('The Forge app ID was not updated. Check registration before continuing.')
  } else console.log('Using existing registration ' + original)
  run('forge', ['lint', ...environment])
  if (!plan && !(await yes('Deploy this build to your Forge development environment?'))) return
  run('forge', ['deploy', ...environment])
  const target = plan
    ? 'demo'
    : (
        await ask(
          'Enter your development site hostname, “demo” for an existing Forge demo site, “new” to provision one, or press Enter to skip installation.',
        )
      ).toLowerCase()
  if (!target) return
  const demo = ['demo', 'new'].includes(target)
  if (!demo && !/^[a-z0-9][a-z0-9-]{0,62}\.atlassian\.net$/.test(target))
    throw Error('Use a hostname such as example.atlassian.net. No installation was attempted.')
  if (target === 'new') run('forge', ['site', 'provision'])
  const site = demo ? ['--demo-site'] : ['--site', target]
  for (const product of ['Jira', 'Confluence']) {
    if (
      plan ||
      (await yes(
        'Install or connect ' + product + ' on ' + (demo ? 'your Forge demo site' : target) + '?',
      ))
    ) {
      run('forge', ['install', ...environment, ...site, '--product', product])
    }
  }
  run('forge', ['install', 'list', ...environment])
  if (!plan)
    console.log(
      'Check the installation list. Open Jira → Apps → UNWRITTEN and follow JUDGE_TESTING_GUIDE.md. Use SETUP.md section 6 for production and sharing.',
    )
}
try {
  await setup()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
