import { type Entry, type Snapshot, type Ticket, UserError } from './model'
import { proposal, stage, taskContent } from './review'

// Project only source material useful for the answer. Account IDs, storage proofs,
// private drafts and raw Confluence markup have no role in a Rovo investigation.
function ticketEvidence(ticket: Ticket) {
  return {
    ...ticket,
    sources: ticket.sources.map(({ by, ...source }) => ({ ...source, contributor: by?.name })),
  }
}
function eventSummary({ action, at, target, label, task, version }: Entry) {
  return { action, at, target, label, task, version }
}
function matches(query: string, ...fields: string[]) {
  return !query || fields.join(' ').toLowerCase().includes(query.toLowerCase())
}
function procedures(s: Snapshot) {
  return s.pages.map(({ storage, reviewNotes, ...page }) => page)
}
function unknownTarget(): never {
  throw new UserError('No matching current ID. Retrieve available IDs first.')
}
const reads = {
  searchMaintenanceIssues(s: Snapshot, query: string) {
    return s.tickets
      .filter((t) => matches(query, t.equipment, t.key, t.summary, ...t.sources.map((s) => s.text)))
      .map(ticketEvidence)
  },
  getProcedure(s: Snapshot, query: string) {
    return procedures(s).filter((p) => matches(query, p.equipment, p.id, p.title))
  },
  getKnowledgeFindings(s: Snapshot, query: string) {
    const findings = s.findings.filter((item) =>
      matches(
        query,
        item.id,
        item.title,
        item.kind,
        item.equipment,
        item.pageId ?? '',
        ...item.keys,
        item.authors.length === 1 && item.evidence.every((e) => e.by)
          ? 'single contributor one contributor'
          : '',
      ),
    )
    const targets = new Set(findings.map((item) => item.id))
    const history = s.history.filter(
      (h) => h.action !== 'Analysis run' && (!query || targets.has(h.target)),
    )
    const prior = history.findLast((h) =>
      ['Verified', 'Approved', 'Published', 'Rejected'].includes(h.action),
    )
    return {
      lastDecision: prior && eventSummary(prior),
      visibleIssuesOpenedAfterDecision: prior
        ? s.tickets
            .filter(
              (t) =>
                (t.openedAt ? t.openedAt > prior.at : t.date > prior.at.slice(0, 10)) &&
                (!query || findings.some((f) => f.keys.includes(t.key))),
            )
            .map((t) => t.key)
        : [],
      eventsSinceDecision: history.filter((h) => !prior || h.at > prior.at).map(eventSummary),
      findings: findings.map((f) => ({
        id: f.id,
        title: f.title,
        kind: f.kind,
        equipment: f.equipment,
        pageId: f.pageId,
        pageVersion: s.pages.find((p) => p.id === f.pageId)?.version,
        matchedStepNumber: f.match >= 0 ? f.match + 1 : null,
        issueKeys: f.keys,
        incidentCount: f.keys.length,
        contributors: f.authors.length,
        unknownAttribution: f.evidence.some((e) => !e.by),
        strength: f.strength,
        status: stage(s.history, f.id),
      })),
    }
  },
  getRecurringFailures(s: Snapshot, query: string) {
    return s.failures
      .filter((g) => matches(query, g.equipment, g.id, g.title, ...g.repairs, ...g.keys))
      .map((g) => ({
        ...g,
        timeline: g.keys
          .map((key) => s.tickets.find((t) => t.key === key)!)
          .map(({ key, date, closed, openedAt, closedAt, status }) => ({
            key,
            opened: date,
            closed,
            openedAt,
            closedAt,
            status,
          })),
        relatedPractices: s.findings
          .filter((f) => g.related.includes(f.id))
          .map(({ id, title, kind, pageId }) => ({ id, title, kind, pageId })),
      }))
  },
  getFindingEvidence(s: Snapshot, _query: string, target: string) {
    const item = [...s.findings, ...s.failures].find((i) => i.id === target)
    if (!item) return unknownTarget()
    const taskPreview = {
      target,
      project: s.scope.project,
      simulated: s.mode === 'sample',
      ...taskContent(s, item),
    }
    if ('evidence' in item) {
      const procedure = procedures(s).find((p) => p.id === item.pageId)
      return {
        finding: {
          ...item,
          authors: item.authors.map((a) => a.name),
          evidence: item.evidence.map(({ by, ...e }) => ({ ...e, contributor: by?.name })),
        },
        procedure,
        matchedStep:
          procedure && item.match >= 0
            ? { number: item.match + 1, text: procedure.steps[item.match] }
            : null,
        taskPreview,
      }
    }
    return {
      group: item,
      tickets: s.tickets.filter((t) => item.keys.includes(t.key)).map(ticketEvidence),
      taskPreview,
    }
  },
  draftProcedureAmendment(s: Snapshot, _query: string, target: string) {
    const f = s.findings.find((f) => f.id === target)
    if (!f) return unknownTarget()
    return { unsaved: true, draft: proposal(f), sources: f.keys, requiresExpertReview: true }
  },
}
export type ReadAction = keyof typeof reads
export function retrieve<A extends ReadAction>(
  action: A,
  s: Snapshot,
  query?: string,
  target?: string,
): ReturnType<(typeof reads)[A]>
export function retrieve(action: ReadAction, s: Snapshot, query = '', target = '') {
  return reads[action](s, query, target)
}
