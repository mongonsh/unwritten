import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyze, actionIn, similarity, potential } from '../src/core/analysis'
import { seed } from '../src/core/sample'
import { type Command, kinds, unique, type Stage } from '../src/core/model'
import { sampleView, sampleUpdate } from '../src/core/workspace'
import { stage, proposal, reviewEntry, taskContent } from '../src/core/review'
import { parseRequest } from '../src/validation'
import { retrieve } from '../src/agent'
const state = seed(),
  s = sampleView(state)
const first = s.findings.find((f) => f.title.startsWith('Compare the first'))!
test('sample covers four lines, six assets, eight authors, 48 records and all classifications', () => {
  assert.equal(unique(s.pages.map((p) => p.line)).length, 4)
  assert.equal(unique(s.tickets.map((t) => t.equipment)).length, 6)
  assert.equal(unique(s.tickets.flatMap((t) => t.sources.map((e) => e.by?.id))).length, 8)
  assert.equal(s.tickets.length, 48)
  assert.equal(s.pages.length, 6)
  assert.deepEqual(new Set(s.findings.map((f) => f.kind)), new Set(kinds))
  assert.ok(s.findings.filter((f) => f.kind === 'Potential missing step').length >= 5)
})
test('missing practice links six exact comments from four contributors to the right page', () => {
  assert.equal(first.kind, 'Potential missing step')
  assert.equal(first.pageId, 'SOP-104')
  assert.equal(first.strength, 'Strong')
  assert.equal(first.authors.length, 4)
  assert.equal(first.keys.length, 6)
  assert.equal(first.position, 2)
  for (const e of first.evidence) {
    assert.ok(
      s.tickets
        .find((t) => t.key === e.key)
        ?.sources.some((x) => x.text.includes(e.text) && x.by?.id === e.by?.id),
    )
    assert.ok(e.condition)
  }
})
test('grouping requires a prior closure and calculates recurrence without duplicate keys', () => {
  const g = s.failures[0]
  assert.equal(g.equipment, 'CNC-04')
  assert.equal(g.returns, 5)
  assert.deepEqual(g.intervals, [14, 18, 13, 24, 20])
  assert.deepEqual(g.repairs, ['Restore the inspection profile'])
  assert.ok(g.related.includes(first.id))
  const one = analyze({ ...s, tickets: [...s.tickets, ...s.tickets] })
  assert.equal(one.tickets.length, s.tickets.length)
  assert.deepEqual(one.failures, s.failures)
  assert.equal(
    analyze({ ...s, tickets: s.tickets.map((t) => ({ ...t, closed: undefined })) }).failures.length,
    0,
  )
})
test('already documented actions match normalized tense and punctuation', () => {
  assert.equal(similarity('Inspected the batch record.', 'Check batch record'), 1)
  assert.ok(
    s.findings.some((f) => f.kind === 'Already documented' && f.title === 'Inspect the batch record'),
  )
})
test('negated, suggested and ambiguous phrases are not performed actions', () => {
  for (const text of [
    'No repeat exception on file.',
    'Did not check the sheet.',
    'Should we test the result?',
    'Please compare the report.',
    'We plan to record this.',
  ])
    assert.equal(actionIn(text), undefined)
})
test('unknown contributors do not inflate strength, isolated or unreadable observations are insufficient', () => {
  const one = analyze({ ...s, tickets: s.tickets.slice(0, 1) })
  assert.equal(one.findings.find((f) => f.id === first.id)?.kind, 'Insufficient evidence')
  assert.equal(analyze({ ...s, pages: [] }).findings.some(potential), false)
  assert.equal(
    analyze({ ...s, warnings: ['Comment access incomplete'] }).findings.some(potential),
    false,
  )
  const result = analyze({
    ...s,
    tickets: s.tickets.map((t) => ({ ...t, sources: t.sources.map((x) => ({ ...x, by: undefined })) })),
  })
  assert.equal(result.findings.find((f) => f.id === first.id)?.strength, 'Moderate')
})
test('empty and filtered datasets have no synthetic dashboard findings', () => {
  assert.deepEqual(analyze({ tickets: [], pages: [], warnings: [] }), {
    tickets: [],
    pages: [],
    warnings: [],
    findings: [],
    failures: [],
  })
  assert.equal(analyze(state.data, { ...s.scope, page: 'SOP-104' }).tickets.length, 10)
  assert.equal(analyze(state.data, { ...s.scope, to: '2026-09-01' }).tickets.length, 1)
})
test('sample edits really change the analysis, and reset restores the original', () => {
  const page = structuredClone(s.pages[0])
  page.steps.push(first.title)
  const changed = sampleUpdate(state, { type: 'edit', page }, 1)
  assert.equal(sampleView(changed).findings.find((f) => f.id === first.id)?.kind, 'Already documented')
  assert.equal(
    sampleView(sampleUpdate(changed, { type: 'reset' }, 2)).findings.find((f) => f.id === first.id)
      ?.kind,
    first.kind,
  )
  const ticket = structuredClone(s.tickets[0])
  ticket.sources[1].text = ''
  assert.equal(
    sampleView(sampleUpdate(state, { type: 'edit', ticket }, 1)).findings.find((f) => f.id === first.id)
      ?.keys.length,
    5,
  )
})
test('draft is unsaved, grounded in the selected action and expert-gated', () => {
  const result = retrieve('draftProcedureAmendment', s, '', first.id)
  assert.deepEqual(result, {
    unsaved: true,
    draft: proposal(first),
    sources: first.keys,
    requiresExpertReview: true,
  })
  assert.ok(proposal(first).includes(first.title))
  assert.equal(stage(s.history, first.id), 'Detected')
  assert.throws(() => retrieve('getFindingEvidence', s, '', 'unknown'))
  assert.ok(
    JSON.stringify(retrieve('getFindingEvidence', s, '', first.id)).includes(first.evidence[0].text),
  )
})
const cmd = (action: Exclude<Stage, 'Detected'>): Extract<Command, { type: 'review' }> => ({
  type: 'review',
  action,
  target: first.id,
  version: 3,
  note: 'Reviewed with engineering.',
  confirmed: true,
  draft: proposal(first),
})
test('expert workflow prevents skipped stages, stale versions, unapproved publication and self-asserted roles', () => {
  let d = structuredClone(state)
  assert.throws(() => sampleUpdate(d, cmd('Published'), 1))
  d = sampleUpdate(d, cmd('Pending review'), 1)
  assert.throws(() =>
    reviewEntry({ ...sampleView(d), expert: false }, cmd('Verified'), new Date().toISOString()),
  )
  assert.throws(() => sampleUpdate(d, cmd('Verified'), 1), /changed/)
  for (const name of ['Verified', 'Draft created', 'Approved'] as const)
    d = sampleUpdate(d, cmd(name), d.revision)
  assert.throws(() => sampleUpdate(d, { ...cmd('Published'), confirmed: false }, d.revision))
  assert.throws(() => sampleUpdate(d, { ...cmd('Published'), version: 4 }, d.revision))
  d = sampleUpdate(d, cmd('Published'), d.revision)
  assert.equal(d.data.pages[0].version, 4)
  assert.deepEqual(d.data.pages[0].steps, s.pages[0].steps)
  assert.deepEqual(d.data.pages[0].reviewNotes, [proposal(first)])
  assert.equal(sampleView(d).findings.find((f) => f.id === first.id)?.kind, 'Potential missing step')
  assert.equal(stage(d.history, first.id), 'Published')
  assert.throws(() => sampleUpdate(d, cmd('Published'), d.revision))
})
test('dismissal, rejection and duplicate task protections', () => {
  const c = { type: 'task', target: first.id, confirmed: true } as const
  assert.throws(() => sampleUpdate(state, { ...c, confirmed: false }, 1))
  const withTask = sampleUpdate(state, c, 1)
  assert.throws(() => sampleUpdate(withTask, c, 2), /exists/)
  const closed = sampleUpdate(withTask, cmd('Dismissed'), 2)
  assert.throws(() => sampleUpdate(closed, cmd('Pending review'), 3))
  const rejected = sampleUpdate(sampleUpdate(state, cmd('Pending review'), 1), cmd('Rejected'), 2)
  assert.equal(stage(rejected.history, first.id), 'Rejected')
  const g = s.failures[0],
    content = taskContent(s, g)
  for (const k of g.keys) assert.ok(content.lines.some((l) => l.includes(k)))
  assert.ok(!JSON.stringify(content).includes(first.evidence[0].text))
})
test('server input rejects JQL injection, invalid dates, live demo edits and unconfirmed writes', () => {
  for (const scope of [
    { ...s.scope, project: 'A OR B' },
    { ...s.scope, from: '2026-02-30' },
    { ...s.scope, to: '2025-10-10' },
  ])
    assert.throws(() => parseRequest({ mode: 'live', command: { type: 'run', scope } }))
  assert.throws(() => parseRequest({ mode: 'live', command: { type: 'reset' } }))
  assert.throws(() =>
    parseRequest({ mode: 'live', command: { type: 'task', target: first.id, confirmed: false } }),
  )
})

function compareReports(comments: string[], steps: string[]) {
  const page = { ...s.pages[0], steps }
  const tickets = comments.map((text, i) => ({
    ...s.tickets[0],
    key: 'MNT-' + (i + 1),
    date: '2026-11-0' + (i + 1),
    sources: [{ kind: 'Comment' as const, text, by: { id: 'person-' + i, name: 'Contributor ' + i } }],
  }))
  return analyze({ tickets, pages: [page], warnings: [] })
}

test('all nonempty subsets of the CNC evidence still match the added line without erasing recurrences', () => {
  const pages = s.pages.map((p) =>
    p.id === first.pageId ? { ...p, steps: [...p.steps, first.title] } : p,
  )
  for (let mask = 1; mask < 1 << first.keys.length; mask++) {
    const kept = first.keys.filter((_, i) => mask & (1 << i))
    const tickets = s.tickets
      .filter((t) => t.equipment === first.equipment)
      .map((t) => ({
        ...t,
        sources: t.sources.filter(
          (x) => kept.includes(t.key) || !first.evidence.some((e) => x.text.includes(e.text)),
        ),
      }))
    const report = analyze({ tickets, pages, warnings: [] })
    const observed = report.findings.find((f) =>
      f.evidence.some((e) => first.evidence.some((q) => e.text === q.text)),
    )
    assert.ok(observed)
    assert.deepEqual(observed.keys, kept)
    assert.equal(observed.kind, 'Already documented')
    assert.equal(report.failures[0].returns, 5)
  }
})

test('passive voice, variants and multiple actions preserve original sentences and conditions', () => {
  const one = 'Before handover, we checked the batch record, then photographed the witness mark.'
  const two = 'The batch record was examined before handover. The witness mark was photographed.'
  const r = compareReports([one, two], ['1. Before handover, inspect the batch record.'])
  assert.equal(r.findings.length, 2)
  const checked = r.findings.find((f) => f.title.startsWith('Inspect'))!
  const photo = r.findings.find((f) => f.title.startsWith('Photograph'))!
  assert.equal(checked.kind, 'Already documented')
  assert.equal(photo.kind, 'Potential missing step')
  assert.equal(photo.keys.length, 2)
  assert.equal(checked.evidence[0].text, one)
  assert.equal(photo.evidence[0].text, one)
  assert.equal(photo.evidence[0].condition, 'Before handover')
  assert.equal(checked.evidence[1].condition, 'before handover')
})

test('instructions, uncertain and unperformed checks cannot imply verification', () => {
  const skipped = [
    'If the fault returns, check the batch record.',
    'The sample comparison was not verified.',
    'We couldn’t verify the record.',
    'Skip the sample check.',
    'Verification pending.',
    'Inspect the sheet if necessary.',
    'We plan to inspect the batch and photographed the mark.',
  ]
  for (const phrase of skipped) assert.equal(actionIn(phrase), undefined, phrase)
  const r = compareReports(
    [...skipped, 'Verified the comparison, no defects found.'],
    ['Verify the comparison'],
  )
  assert.equal(r.findings.length, 1)
  assert.equal(r.findings[0].keys.length, 1)
  assert.equal(r.findings[0].kind, 'Already documented')
})

test('a different channel, side or measurement cannot silently pass a text match', () => {
  const cases = [
    ['Recorded the reading of reference channel 12', 'Record the reading of reference channel 13'],
    ['Checked the left assembly quality record', 'Inspect the right assembly quality record'],
    ['Recorded the batch reference value 1.5 mm', 'Record the batch reference value 1.5 cm'],
  ]
  for (const [observed, official] of cases) {
    const r = compareReports([observed, observed], [official])
    assert.equal(r.findings[0].match, -1)
    assert.equal(r.findings[0].kind, 'Potential missing step')
  }
})
test('conditional SOP matches stay uncertain until the conditions align, and prohibitions take precedence', () => {
  const action = 'Checked the batch record after handover.'
  const mismatched = compareReports([action, action], ['Before handover, inspect the batch record.'])
  assert.equal(mismatched.findings[0].kind, 'Insufficient evidence')
  const conflict = compareReports(
    [action, action],
    ['Inspect the batch record.', '2. Operator must not inspect the batch record.'],
  )
  assert.equal(conflict.findings[0].kind, 'Conflicting instruction')
  assert.equal(conflict.findings[0].match, 1)
})

test('recurrence uses as-yet uncounted closures in overlapping histories and ignores proposed verification', () => {
  const tickets = ['2026-11-03', undefined, undefined, undefined].map((closed, i) => ({
    ...s.tickets[0],
    key: 'MNT-' + i,
    date: '2026-11-0' + (i + 1),
    closed,
    summary: i % 2 ? 'cnc-04 · Dimensional drift' : '[CNC-04] Dimensional drift',
    sources: [{ kind: 'Comment' as const, text: 'We should verify the report.' }],
  }))
  const r = analyze({ tickets, pages: [], warnings: [] })
  assert.equal(r.failures.length, 1)
  assert.equal(r.failures[0].returns, 1)
  assert.deepEqual(r.failures[0].unverified, ['MNT-0'])
  const empty = analyze({ ...r, tickets: tickets.map((t) => ({ ...t, summary: 'CNC-04' })) })
  assert.equal(empty.failures.length, 0)
})

test('summary-only reports retain original text and never infer an author from the ticket', () => {
  const tickets = [
    '[CNC-04] Inspected the batch record',
    'CNC-04 · The batch record was checked',
    'CNC-04 · Check the batch record',
  ].map((summary, i) => ({ ...s.tickets[0], key: 'MNT-' + i, summary, sources: [] }))
  const r = analyze({ tickets, pages: [s.pages[0]], warnings: [] })
  assert.equal(r.findings.length, 1)
  assert.deepEqual(r.findings[0].keys, ['MNT-0', 'MNT-1'])
  assert.equal(r.findings[0].authors.length, 0)
  assert.equal(r.findings[0].evidence[0].text, tickets[0].summary)
})

test('an inaccessible selected page keeps authorized reports and refuses missing-step claims', () => {
  const report = analyze(
    { ...s, pages: [], warnings: ['Page unavailable.'] },
    { ...s.scope, page: '104', equipment: 'CNC-04' },
  )
  assert.equal(report.tickets.length, 10)
  assert.ok(report.findings.length > 0)
  assert.ok(report.findings.every((f) => f.kind === 'Insufficient evidence'))
})
