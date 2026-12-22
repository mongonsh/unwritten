import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../src/core/analysis'
import { seed } from '../src/core/sample'
import { canTest, insertionIndex, linkedSeries, trial } from '../src/core/trial'

const report = analyze(seed().data)
const first = report.findings.find((f) => f.title.startsWith('Compare the first'))!
const page = report.pages.find((p) => p.id === first.pageId)!

test('only gaps and workarounds with a complete, accessible SOP allow a wording trial', () => {
  for (const f of report.findings) {
    const eligible = f.kind === 'Potential missing step' || f.kind === 'Recurring workaround'
    assert.equal(canTest(report, f), eligible, f.title)
    if (!eligible) {
      assert.deepEqual(
        trial(report, f, { addition: f.title }).steps,
        report.pages.find((p) => p.id === f.pageId)?.steps,
      )
    }
  }
  const incomplete = { ...report, warnings: ['Access incomplete'] }
  assert.equal(canTest(incomplete, first), false)
  assert.deepEqual(trial(incomplete, first, { addition: first.title }).steps, page.steps)
  assert.equal(canTest({ ...report, pages: [] }, first), false)
  assert.equal(canTest({ ...report, pages: [{ ...page, steps: [] }] }, first), false)
  assert.equal(canTest(report, { ...first, pageId: report.pages[1].id }), false)
})

test('eligible sample trials match the inserted line and preserve the original report and historical returns', () => {
  const snapshot = structuredClone(report)
  const eligible = report.findings.filter((f) => canTest(report, f))
  assert.equal(eligible.length, 6)
  assert.equal(insertionIndex(report, first), 2)
  for (const f of eligible) {
    const original = linkedSeries(report, f)!
    const index = insertionIndex(report, f)
    const projected = trial(report, f, { addition: '  ' + f.title + '  ' })
    assert.equal(projected.finding?.kind, 'Already documented')
    assert.equal(projected.finding?.match, index)
    assert.equal(projected.steps?.[index], f.title)
    assert.deepEqual(
      projected.steps?.filter((_, i) => i !== index),
      report.pages.find((p) => p.id === f.pageId)?.steps,
    )
    assert.equal(projected.series?.returns, original.returns)
    assert.deepEqual(projected.series?.intervals, original.intervals)
    assert.deepEqual(projected.series?.keys, original.keys)
    assert.equal(projected.series?.related.includes(f.id), false)
  }
  assert.deepEqual(report, snapshot)
})

test('whitespace, unrelated edits and explicit prohibitions never close the gap', () => {
  const blank = trial(report, first, { addition: '   ' })
  assert.deepEqual(blank.steps, page.steps)
  assert.equal(blank.finding?.kind, 'Potential missing step')
  assert.equal(
    trial(report, first, { addition: 'Record the current date.' }).finding?.kind,
    'Potential missing step',
  )
  assert.equal(
    trial(report, first, { addition: 'Never ' + first.title }).finding?.kind,
    'Conflicting instruction',
  )
})

test('every combination of the four CNC contributors recomputes support and leaves five historical returns', () => {
  for (let mask = 0; mask < 1 << first.authors.length; mask++) {
    const omit = first.authors.filter((_, i) => mask & (1 << i)).map((a) => a.id)
    const retained = first.evidence.filter((e) => !omit.includes(e.by!.id))
    const expected = retained.map((e) => e.key)
    const actual = trial(report, first, { omit })
    assert.deepEqual(actual.finding?.keys ?? [], expected)
    assert.deepEqual(
      actual.finding?.authors,
      expected.length ? first.authors.filter((a) => !omit.includes(a.id)) : undefined,
    )
    assert.equal(actual.series?.returns, 5)
    const projected = trial(report, first, { omit, addition: first.title })
    assert.equal(projected.series?.returns, 5)
    if (!expected.length) {
      assert.equal(projected.finding, undefined)
      continue
    }
    const authors = first.authors.length - omit.length
    assert.equal(
      actual.finding?.strength,
      expected.length === 1 ? 'Weak' : expected.length >= 3 && authors > 1 ? 'Strong' : 'Moderate',
    )
    assert.equal(projected.finding?.kind, 'Already documented')
    assert.deepEqual(projected.finding?.keys, expected)
  }
})

test('wording fallback follows the same action in a multi-action excerpt and retains unattributed sources', () => {
  const tickets = first.keys.slice(0, 2).map((key, i) => ({
    ...report.tickets.find((t) => t.key === key)!,
    sources: [
      {
        kind: 'Comment' as const,
        by: i ? undefined : first.authors[0],
        text: i
          ? 'Checked the batch record and reviewed a dimensional report.'
          : 'Reviewed the dimensional report.',
      },
    ],
  }))
  const s = analyze({ tickets, pages: [page], warnings: [] })
  const f = s.findings.find((x) => x.title === 'Review the dimensional report')!
  const { finding } = trial(s, f, { omit: [first.authors[0].id] })
  assert.equal(finding?.title, 'Review a dimensional report')
  assert.deepEqual(finding?.keys, [tickets[1].key])
  assert.deepEqual(finding?.authors, [])
})

test('withdrawing the only shared repair cannot erase a historical return', () => {
  const tickets = first.keys.slice(0, 2).map((key, i) => ({
    ...report.tickets.find((t) => t.key === key)!,
    labels: [],
    links: [],
    summary: i ? 'CNC-04 · housing inspection drift' : 'CNC-04 · housing dimensional drift',
    sources: [
      { kind: 'Comment' as const, by: first.authors[0], text: 'Restored the inspection profile.' },
    ],
  }))
  const s = analyze({ tickets, pages: [page], warnings: [] })
  const f = s.findings[0]
  assert.equal(linkedSeries(s, f)?.returns, 1)
  assert.equal(linkedSeries(s, { ...f, keys: ['unrelated'] }), undefined)
  const result = trial(s, f, { omit: [f.authors[0].id] })
  assert.equal(result.finding, undefined)
  assert.equal(result.series?.returns, 1)
})
