import { analyze } from './analysis'
import { type Demo, type Snapshot, type Command, type Entry, UserError } from './model'
import { reviewEntry, draftOf, taskOf, taskContent } from './review'
import { demoActor, seed } from './sample'
export function sampleView(state: Demo): Snapshot {
  const { data, ...rest } = state
  return {
    ...analyze(data, state.scope),
    ...rest,
    mode: 'sample',
    expert: true,
    actor: demoActor,
    edits: data,
  }
}
export function sampleUpdate(
  prev: Demo,
  c: Command,
  revision?: number,
  now = new Date().toISOString(),
): Demo {
  if (c.type === 'open') return prev
  if (revision !== prev.revision)
    throw new UserError('Workspace changed. Refresh to see the current record.')
  if (c.type === 'reset') return { ...seed(now), revision: prev.revision + 1 }
  const s = sampleView(prev)
  const state = structuredClone(prev)
  state.revision++
  let event: Entry = {
    id: now + state.revision,
    target: '',
    action: 'Analysis run',
    actor: demoActor,
    note: '',
    label: 'Sample workspace',
    at: now,
  }
  if (c.type === 'run') {
    if (
      c.scope.project !== 'MNT' ||
      c.scope.space !== 'KOBE' ||
      (c.scope.page && !state.data.pages.some((p) => p.id === c.scope.page))
    )
      throw new UserError('Select an Aozora project and procedure.')
    state.scope = c.scope
    state.analyzed = now
    const result = analyze(state.data, c.scope)
    event.note = `${result.tickets.length} tickets · ${result.pages.length} procedures · ${result.findings.length} practices`
  } else if (c.type === 'edit') {
    const ticket = state.data.tickets.find((t) => t.key === c.ticket?.key)
    const page = state.data.pages.find((p) => p.id === c.page?.id)
    if (ticket && c.ticket && ticket.sources.length === c.ticket.sources.length) {
      ticket.summary = c.ticket.summary
      ticket.sources.forEach((source, i) => {
        source.text = c.ticket!.sources[i].text
      })
    } else if (page && c.page) {
      page.steps = c.page.steps
      page.version++
    } else throw new UserError('Select a valid sample record.')
    const unit = ticket?.equipment ?? page?.equipment
    for (const e of state.history) {
      if (e.target.startsWith('f-' + unit + '-') || e.target.startsWith('r-' + unit + '-'))
        e.target = 'archived-' + state.revision + '-' + e.target
    }
    state.analyzed = now
    event = {
      ...event,
      action: 'Record edited',
      label: ticket?.key ?? page!.id,
      note: 'Reanalyzed ' + unit + ' and archived earlier decisions.',
    }
  } else if (c.type === 'review') {
    event = reviewEntry(s, c, now)
    if (c.action === 'Published') {
      const f = s.findings.find((f) => f.id === c.target)!
      const page = state.data.pages.find((p) => p.id === f.pageId)!
      page.reviewNotes = [...(page.reviewNotes ?? []), draftOf(s.history, c.target)!]
      page.version++
    }
  } else if (c.type === 'task') {
    const item = [...s.findings, ...s.failures].find((v) => v.id === c.target)
    if (!item || !c.confirmed) throw new UserError('Confirm a current finding or investigation.')
    if (taskOf(s.history, c.target)) throw new UserError('A task already exists.')
    const content = taskContent(s, item)
    event = {
      ...event,
      action: 'Task created',
      target: item.id,
      label: content.summary,
      task: 'DEMO-' + (1001 + s.history.filter((h) => h.task).length),
      note: content.lines.join('\n'),
    }
  }
  state.history.push(event)
  return state
}
