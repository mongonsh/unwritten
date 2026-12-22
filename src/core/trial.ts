import { analyze, similarity } from './analysis'
import type { Failure, Finding, Report } from './model'

export function linkedSeries(report: Report, f: Finding) {
  const keys = new Set(f.keys)
  let best: Failure | undefined
  let overlap = 0
  for (const group of report.failures) {
    if (group.equipment !== f.equipment) continue
    const count = group.keys.filter((key) => keys.has(key)).length
    if (count > overlap) {
      best = group
      overlap = count
    }
  }
  return best
}

export function canTest(s: Report, f: Finding) {
  return (
    !s.warnings.length &&
    !!f.pageId &&
    (f.kind === 'Potential missing step' || f.kind === 'Recurring workaround') &&
    s.pages.some((p) => p.id === f.pageId && p.equipment === f.equipment && p.steps.length > 0)
  )
}

export function insertionIndex(s: Report, f: Finding) {
  const length = s.pages.find((p) => p.id === f.pageId)?.steps.length ?? 0
  const following = s.findings.filter(
    (x) => x.pageId === f.pageId && x.match >= 0 && x.position > f.position,
  )
  return Math.min(length, ...following.map((x) => x.match))
}

function projectedFinding(findings: Finding[], f: Finding) {
  // The first retained report may phrase the action differently. A single excerpt can
  // describe several actions, so match both the original source and the action.
  const verb = f.title.split(' ', 1)[0]
  const supported = (other: Finding) =>
    other.evidence.some((e) =>
      f.evidence.some(
        (q) =>
          q.key === e.key &&
          q.kind === e.kind &&
          q.id === e.id &&
          q.by?.id === e.by?.id &&
          q.text === e.text,
      ),
    )
  return (
    findings.find((other) => other.id === f.id && supported(other)) ??
    findings.find(
      (other) =>
        other.title.split(' ', 1)[0] === verb &&
        similarity(other.title, f.title) >= 0.84 &&
        supported(other),
    )
  )
}

// Only the analytical snapshot is copied. Trial data never crosses the resolver boundary.
export function trial(s: Report, f: Finding, opts: { omit?: string[]; addition?: string }) {
  const excluded = new Set(opts.omit)
  const tickets = s.tickets
    .filter((t) => t.equipment === f.equipment)
    .map((t) => ({
      ...t,
      sources: t.sources.filter((e) => !e.by || !excluded.has(e.by.id)),
    }))
  const addition = opts.addition?.trim()
  const pages = s.pages
    .filter((p) => p.equipment === f.equipment)
    .map((p) => {
      const steps = [...p.steps]
      if (addition && p.id === f.pageId && canTest(s, f)) steps.splice(insertionIndex(s, f), 0, addition)
      return { ...p, steps }
    })
  const next = analyze({ pages, tickets, warnings: s.warnings })
  const finding = projectedFinding(next.findings, f)
  const original = linkedSeries(s, f)
  // A shared repair can be the only link between two reports. Excluding its author
  // changes the available evidence, but cannot undo the original incident history.
  const series =
    original &&
    (next.failures.find(
      (g) =>
        g.id === original.id &&
        g.keys.length === original.keys.length &&
        g.keys.every((key, i) => key === original.keys[i]),
    ) ??
      structuredClone(original))
  return { finding, series, steps: pages.find((p) => p.id === f.pageId)?.steps }
}
