import { analyze } from './core/analysis'
import {
  type Demo,
  type Entry,
  type Request,
  type Scope,
  type Snapshot,
  UserError,
  unique,
  defaultScope,
} from './core/model'
import { seed } from './core/sample'
import { sampleUpdate, sampleView } from './core/workspace'
import { draftOf, reviewEntry, taskContent, taskOf } from './core/review'
import { checkTask, createTask, loadTickets, taskTypeId } from './live/jira'
import { loadPages, publish, storageText } from './live/confluence'
import { needsConsent, SourceError } from './live/http'
import { digest, ensureSize, exclusive, read, release, write } from './store'

type Ledger = { revision: number; history: Entry[] }
type Settings = { scope: Scope; analyzed: string }
function evidenceProof(s: Snapshot, target: string) {
  const item = [...s.findings, ...s.failures].find((i) => i.id === target)
  if (!item) return ''
  return digest([
    target,
    'pageId' in item ? item.pageId : '',
    s.tickets.filter((t) => item.keys.includes(t.key)),
  ])
}
async function visibleLog(s: Snapshot, ledger: Ledger) {
  const proofs = new Map<string, string>()
  const current = ledger.history.filter((e) => {
    if (e.action === 'Analysis run') return e.actor === s.actor && e.proof === digest(s.scope)
    if (!proofs.has(e.target)) proofs.set(e.target, evidenceProof(s, e.target))
    return e.proof && e.proof === proofs.get(e.target)
  })
  const history: Entry[] = []
  // Publication increments the page version once. Keep that decision active for the
  // published version, then archive the full review chain on later external edits.
  const published = new Map(
    current.filter((e) => e.action === 'Published').map((e) => [e.target, e.version]),
  )
  const allowed = new Set<string>()
  await Promise.all(
    unique(current.flatMap((e) => (e.task ? [e.task] : [])))
      .slice(-15)
      .map(async (key) => {
        if (await checkTask(key)) allowed.add(key)
      }),
  )
  for (const e of current) {
    if (e.task && !allowed.has(e.task)) continue
    const f = s.findings.find((f) => f.id === e.target)
    const version = s.pages.find((p) => p.id === f?.pageId)?.version
    const justPublished =
      e.version !== undefined && published.get(e.target) === e.version && version === e.version + 1
    if (!e.task && e.version !== undefined && e.version !== version && !justPublished)
      history.push({ ...e, target: 'archived-' + e.target })
    else history.push(e)
  }
  return history
}
async function live(actor: string, request: Request) {
  const c = request.command
  const owner = 'settings-' + digest(actor)
  const prior = await read<Settings>(owner)
  const scope = c.type === 'run' ? c.scope : (prior?.scope ?? defaultScope())
  const expert = (process.env.UNWRITTEN_EXPERTS ?? '')
    .split(',')
    .map((v) => v.trim())
    .includes(actor)
  const now = new Date().toISOString()
  const empty: Snapshot = {
    mode: 'live',
    actor,
    expert,
    scope,
    history: [],
    analyzed: prior?.analyzed ?? '',
    revision: 0,
    pages: [],
    tickets: [],
    findings: [],
    failures: [],
    warnings: [],
  }
  if (!scope.project) {
    if (c.type === 'open') return empty
    throw new UserError('Configure live analysis in Jira first.')
  }
  const key = 'project-' + scope.project
  const perform = async (): Promise<Snapshot> => {
    const warnings: string[] = []
    const [tickets, pages, ledger] = await Promise.all([
      loadTickets(scope, warnings),
      loadPages(scope, warnings),
      read<Ledger>(key).then((l) => l ?? { revision: 0, history: [] }),
    ])
    const report = analyze({ tickets, pages, warnings: unique(warnings).sort() })
    const s: Snapshot = {
      ...empty,
      ...report,
      proof: digest([actor, scope, report]),
      revision: ledger.revision,
    }
    ensureSize(s, 1900000)
    s.history = await visibleLog(s, ledger)
    if (c.type === 'open') return s
    if (c.type !== 'run' && (request.revision !== s.revision || request.proof !== s.proof))
      throw new UserError('Sources or decisions changed. Refresh and inspect the new evidence.')
    let event: Entry
    ensureSize(ledger, 195000)
    if (c.type === 'run') {
      event = {
        id: now,
        target: '',
        actor,
        action: 'Analysis run',
        at: now,
        label: scope.project,
        proof: digest(scope),
        note: `${tickets.length} tickets · ${pages.length} procedures · ${report.findings.length} practices`,
      }
      s.analyzed = now
      await write(owner, { scope, analyzed: now })
    } else if (c.type === 'task') {
      const item = [...s.findings, ...s.failures].find((v) => v.id === c.target)
      if (!item || !c.confirmed) throw new UserError('Confirm the current task and evidence references.')
      const taskKey = 'task-' + digest([scope.project, item.id])
      if (taskOf(s.history, c.target) || (await read(taskKey)))
        throw new UserError(
          'This task is already recorded or awaiting reconciliation. Check Jira before retrying.',
        )
      const content = taskContent(s, item)
      const typeId = await taskTypeId(scope.project)
      // Durable reservation also protects against an ambiguous network failure after a successful creation.
      await write(taskKey, { reserved: now })
      let task: string
      try {
        task = await createTask(scope.project, content, typeId)
      } catch (e) {
        if (
          needsConsent(e) ||
          (e instanceof UserError &&
            (!(e instanceof SourceError) || [400, 401, 403, 404, 429].includes(e.code)))
        )
          await release(taskKey)
        throw e
      }
      await write(taskKey, { task })
      event = {
        id: now,
        target: item.id,
        actor,
        at: now,
        label: content.summary,
        note: 'Source references only.',
        action: 'Task created',
        task,
        proof: evidenceProof(s, item.id),
      }
    } else if (c.type === 'review') {
      event = { ...reviewEntry(s, c, now), proof: evidenceProof(s, c.target) }
      if (c.action === 'Published') {
        const f = s.findings.find((f) => f.id === c.target)!
        const page = s.pages.find((p) => p.id === f.pageId)!
        const draft = draftOf(s.history, c.target)!
        const storage = await publish(page, draft, !!c.confirmed)
        page.storage = storage
        page.steps = storageText(storage)
        page.version++
        const updated = analyze({ tickets: s.tickets, pages: s.pages, warnings: s.warnings })
        Object.assign(s, updated, { proof: digest([actor, scope, updated]) })
      }
    } else throw new UserError('This operation is for sample data only.')
    ledger.history.push(event)
    ledger.revision++
    await write(key, ledger)
    s.history.push(event)
    s.revision = ledger.revision
    return s
  }
  return c.type === 'open' ? perform() : exclusive(key, perform)
}
export async function workspace(actor: string | undefined, request: Request): Promise<Snapshot> {
  if (!actor) throw new UserError('Sign in to Atlassian before continuing.')
  if (request.mode === 'live') return live(actor, request)
  const key = 'demo-' + digest(actor)
  if (request.command.type === 'open') return sampleView((await read<Demo>(key)) ?? seed())
  const perform = async () => {
    const state = await read<Demo>(key)
    const next = sampleUpdate(state ?? seed(), request.command, request.revision)
    await write(key, next)
    return sampleView(next)
  }
  return exclusive(key, perform)
}
