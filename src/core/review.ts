import {
  type Entry,
  type Stage,
  type Finding,
  type Procedure,
  type Failure,
  type Report,
  type Command,
  UserError,
  type Snapshot,
} from './model'

export const stage = (history: Entry[], id: string): Stage =>
  (history.findLast(
    (h) => h.target === id && h.action !== 'Task created' && h.action !== 'Record edited',
  )?.action as Stage) ?? 'Detected'
export const draftOf = (history: Entry[], id: string) =>
  history.findLast((h) => h.target === id && h.draft)?.draft
export const taskOf = (history: Entry[], id: string) =>
  history.findLast((h) => h.target === id && h.task)?.task
export const pending = (s: Stage) =>
  ['Pending review', 'Verified', 'Draft created', 'Approved'].includes(s)
export const closed = (s: Stage) =>
  ['Published', 'Rejected', 'Dismissed', 'Already documented'].includes(s)
export function proposal(f: Finding) {
  return `Quality review • ${f.equipment}\nDocument the applicability, acceptance criteria and required records for the following reported practice under the site's approved change process.\n“${f.title}”\nObservation only. This note does not authorize any operating change.`
}
export function append(storage: string, draft: string) {
  const escaped = draft.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return storage + '<h3>Engineering review note</h3><p>' + escaped.replace(/\r?\n/g, '<br />') + '</p>'
}
export function taskContent(s: Report, item: Finding | Failure) {
  const recurrence = 'returns' in item
  const page = recurrence ? undefined : s.pages.find((p) => p.id === item.pageId)
  const summary = `[UNWRITTEN] ${recurrence ? 'Investigate recurrence' : 'Review documentation'} · ${item.equipment} · ${item.keys[0]}`
  const rows = item.keys
    .map((key) => s.tickets.find((t) => t.key === key)!)
    .map((t) => `${t.date} · ${t.key} · ${t.status}${t.closed ? ' ' + t.closed : ''}`)
  const lines = [
    recurrence
      ? 'Investigate the recurring reports. Correlation does not establish a root cause.'
      : 'Review the reported practice against the approved SOP with a qualified engineer.',
    'Open UNWRITTEN → ' +
      (recurrence ? 'Recurring Failures' : 'Discoveries') +
      ' for ' +
      item.equipment +
      '. Review these incident references with your own access.',
    ...(page ? ['Confluence page ' + page.id + ', version ' + page.version] : []),
    ...rows,
  ]
  return { summary, lines }
}
const transitions: Record<Stage, Stage[]> = {
  Detected: ['Pending review', 'Dismissed', 'Already documented'],
  'Pending review': ['Verified', 'Rejected', 'Dismissed', 'Already documented'],
  Verified: ['Draft created', 'Rejected', 'Dismissed', 'Already documented'],
  'Draft created': ['Approved', 'Rejected', 'Draft created', 'Dismissed', 'Already documented'],
  Approved: ['Published', 'Rejected', 'Dismissed', 'Already documented'],
  Published: [],
  Rejected: [],
  Dismissed: [],
  'Already documented': [],
}
export function checkPublication(
  page: Procedure | undefined,
  version: number | undefined,
  confirmed?: boolean,
) {
  if (!confirmed) throw new UserError('Confirm the full change preview first.')
  if (!page || version !== page.version)
    throw new UserError('Procedure changed or unavailable. Refresh and review the new version.')
}
export function reviewEntry(s: Snapshot, c: Extract<Command, { type: 'review' }>, now: string): Entry {
  const f = s.findings.find((f) => f.id === c.target)
  if (!f) throw new UserError('This finding is no longer visible. Run analysis again.')
  const current = stage(s.history, c.target)
  if (!transitions[current].includes(c.action))
    throw new UserError('Review state changed. Refresh before continuing.')
  if (c.action !== 'Pending review' && !s.expert)
    throw new UserError('A designated expert must make this decision.')
  const page = s.pages.find((p) => p.id === f.pageId)
  const draft = c.action === 'Draft created' ? c.draft?.trim() : draftOf(s.history, c.target)
  if (
    ['Verified', 'Rejected', 'Already documented', 'Approved', 'Dismissed'].includes(c.action) &&
    !c.note.trim()
  )
    throw new UserError('Explain the decision in your review notes.')
  if (['Draft created', 'Approved', 'Published'].includes(c.action)) {
    if (!draft || !page || s.warnings.length)
      throw new UserError(
        'A complete analysis, accessible page and draft are required. Create a Jira review task instead.',
      )
    if (f.kind === 'Insufficient evidence')
      throw new UserError('Gather additional evidence before amending a procedure.')
    const previous = s.history.findLast((h) => h.target === c.target && h.action !== 'Task created')
    if (previous?.version !== page.version || c.version !== page.version)
      throw new UserError('Version changed. Review the new evidence.')
  }
  if (c.action === 'Approved' && !c.confirmed) throw new UserError('Explicit approval is required.')
  if (c.action === 'Published') checkPublication(page, c.version, c.confirmed)
  return {
    id: now + c.target,
    target: c.target,
    label: f.title,
    action: c.action,
    note: c.note.trim(),
    draft: c.action === 'Draft created' ? draft : undefined,
    version: page?.version,
    actor: s.actor,
    at: now,
  }
}
