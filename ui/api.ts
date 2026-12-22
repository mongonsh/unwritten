import { type Mode, type Request, type Snapshot, type Demo, UserError } from '../src/core/model'
import { sampleUpdate, sampleView } from '../src/core/workspace'
import { seed } from '../src/core/sample'
export const portable = import.meta.env.MODE === 'portable'
export const hosted = !portable && window.parent !== window
let session: Demo | undefined
const storeKey = 'unwritten.workshop.v1'
const bridge = () => import('@forge/bridge')
export async function start() {
  if (!hosted) return { mode: 'sample' as Mode, issue: undefined }
  const { view } = await bridge()
  const ctx = await view.getContext()
  const issue = ctx.moduleKey === 'unwritten-issue' ? ctx.extension.issue?.key : undefined
  let live = false
  try {
    live = localStorage.getItem('mode') === 'live'
  } catch {
    /* Optional preference in third-party iframes. */
  }
  return { mode: (issue || live ? 'live' : 'sample') as Mode, issue }
}
export async function load(req: Request): Promise<Snapshot> {
  if (hosted) {
    const { invoke } = await bridge()
    const response = await invoke<{ data?: Snapshot; error?: string }>('workspace', { ...req })
    const result = 'body' in response ? response.body : response
    if (!result.data) throw new UserError(result.error ?? 'Unable to load your workspace.')
    try {
      localStorage.setItem('mode', req.mode)
    } catch {
      /* Storage can be disabled by the browser. */
    }
    return result.data
  }
  if (req.mode !== 'sample') throw new UserError('Live analysis is available in the Jira installation.')
  if (portable) {
    session = sampleUpdate(session ?? seed(), req.command, req.revision)
    return sampleView(session)
  }
  const raw = localStorage.getItem(storeKey)
  const data = sampleUpdate(raw ? (JSON.parse(raw) as Demo) : seed(), req.command, req.revision)
  localStorage.setItem(storeKey, JSON.stringify(data))
  return sampleView(data)
}
export async function openSource(path: string) {
  await (await bridge()).router.open(path)
}
export async function ask(prompt: string) {
  if (!hosted) throw new UserError('Open UNWRITTEN in Jira to start the agent.')
  const { rovo } = await bridge()
  if (!(await rovo.isEnabled()))
    throw new UserError('Rovo is unavailable on this site. Check with your administrator.')
  await rovo.open({ type: 'forge', agentKey: 'unwritten-analyst', agentName: 'Unwritten', prompt })
}
