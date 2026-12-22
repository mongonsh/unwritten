import {
  gap,
  ticketOrder,
  unique,
  type Kind,
  type Ticket,
  type Report,
  type Dataset,
  type Scope,
  type Evidence,
  type Finding,
  type Failure,
  type Procedure,
} from './model'

const variants: Record<string, string> = {
  inspected: 'inspect',
  checked: 'inspect',
  check: 'inspect',
  examined: 'inspect',
  reviewed: 'review',
  verified: 'verify',
  confirmed: 'verify',
  confirm: 'verify',
  compared: 'compare',
  comparing: 'compare',
  logged: 'record',
  recorded: 'record',
  documented: 'record',
  log: 'record',
  captured: 'capture',
  replaced: 'replace',
  repaired: 'repair',
  restored: 'restore',
  restarted: 'restart',
  resetting: 'reset',
  cleaned: 'clean',
  tested: 'test',
  measured: 'measure',
  adjusted: 'adjust',
  updated: 'update',
  attached: 'attach',
  photographed: 'photograph',
  used: 'use',
  validated: 'verify',
  validate: 'verify',
  scanned: 'scan',
  switched: 'switch',
  matched: 'match',
  noted: 'note',
  aligned: 'align',
  cleared: 'clear',
  calibrated: 'calibrate',
  saved: 'save',
  archived: 'archive',
  marked: 'mark',
  reran: 'rerun',
  ran: 'run',
  retested: 'retest',
  rechecked: 'recheck',
  tightened: 'tighten',
  flushed: 'flush',
  lubricated: 'lubricate',
  monitored: 'monitor',
  repeated: 'repeat',
  collected: 'collect',
  tagged: 'tag',
  flagged: 'flag',
  signed: 'sign',
  document: 'record',
  examine: 'inspect',
}
const stem = (word: string) => (Object.hasOwn(variants, word) ? variants[word] : word)
export const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const tokens = (s: string) =>
  normalize(s)
    .split(' ')
    .filter(
      (w) =>
        w &&
        !/^(a|an|and|in|the|from|to|for|of|with|on|against|vs|at|by|it|is|was|are|all|this|i|we|then)$/.test(
          w,
        ),
    )
    .map((w) => (w === '1st' ? 'first' : stem(w)))

// Token overlap alone can obscure different channels, dimensions, or sides of the same assembly.
function signature(text: string) {
  const normalized = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\b1st\b/g, 'first')
  const words = unique(tokens(normalized))
  const qualifiers =
    normalized.match(
      /\d+(?:\.\d+)?(?:\s*(?:mm|cm|ms|rpm|hz|kg|psi|bar|%|°[cf]))?|\b(?:left|right|upper|lower|inner|outer|inlet|outlet|front|rear|high|low|open|closed|upstream|downstream|before|after|during)\b/g,
    ) ?? []
  return { words, constraints: qualifiers.map((x) => x.replace(/\s+/g, '')).join('|') }
}
type Signature = ReturnType<typeof signature>
function overlap(a: Signature, b: Signature) {
  if (!a.words.length || !b.words.length || a.constraints !== b.constraints) return 0
  return (2 * a.words.filter((w) => b.words.includes(w)).length) / (a.words.length + b.words.length)
}
export function similarity(x: string, y: string) {
  return overlap(signature(x), signature(y))
}
const verbs = new Set([
  ...Object.values(variants),
  'reset',
  'repair',
  'replace',
  'flush',
  'compare',
  'review',
  'inspect',
  'verify',
  'restore',
  'test',
  'check',
  'record',
  'run',
  'measure',
  'tighten',
  'lubricate',
  'monitor',
  'repeat',
  'collect',
  'tag',
  'flag',
  'sign',
  'recheck',
  'retest',
])
const negative =
  /\b(?:no|not|never|avoid(?:ed)?|cannot|skip(?:ped)?|omitted|missing|prohibited|excluded|unverified|fail(?:ed)? to|unable to|without|[a-z]+n[’']t)\b/i
const uncertain =
  /\?|\b(?:should|could|might|may need|plans?|planned|planning|recommend(?:ed)?|please|needs? to|will|shall|suggest(?:ed)?|must|would|consider|requested|pending|propos(?:e|al|ed)|todo|to do|tbd|scheduled|deferred|postponed|unsure|attempted|trying to|if|unless|as needed|when necessary)\b/i
const temporary = /\b(temporary|temporarily|workaround|interim|stopgap|for now)\b/i
const obsolete = /\b(obsolete|deprecated|superseded|outdated|retired form|no longer used)\b/i
const verification =
  /\b(verified|confirmed|validated|compared|retested|tests? passed|passed (?:the )?inspection)\b/i
const beforeAction = /^((?:before|after|when|if|once|during|following|prior to)\b[^,]{1,100}),\s*/i
const afterAction = /\s+((?:before|after|during|prior to|following)\s+[^,]{2,90})$/i
const completed = /^(?:[a-z]+ed|ran|reran|reset)$/i
const performedWords = Object.keys(variants)
  .filter((v) => completed.test(v))
  .concat('reset')
const separator = new RegExp(
  `(?:,\\s*(?:and\\s+)?|\\s+(?:and\\s+)?then\\s+|\\s+and\\s+)(?=(?:(?:we|i)\\s+)?(?:${performedWords.join('|')})\\b)`,
  'i',
)

const dehyphenate = (s: string) => s.normalize('NFKC').replace(/[‐‑‒–—−]/g, '-')
export function equipmentIn(text: string) {
  return unique(
    dehyphenate(text)
      .toUpperCase()
      .match(/\b[A-Z][A-Z0-9]{1,19}-\d{1,8}\b/g) ?? [],
  )
}
// Turn “the batch record was inspected” into a comparable action, leaving the quoted evidence intact.
function activeVoice(body: string) {
  const passive = body.match(
    /^(.{1,90}?)\s+(?:was|were|is|are|has been|have been|must be|shall be)\s+([a-z]+)\b(.*)$/i,
  )
  if (!passive || !completed.test(passive[2]) || !verbs.has(stem(passive[2].toLowerCase()))) return body
  return passive[2] + ' ' + passive[1].replace(/^The /, 'the ') + passive[3]
}
function cleanAction(text: string) {
  return text
    .replace(/[,.!]+$/, '')
    .trim()
    .replace(/^\s*(?:[•*-]|\d+[.)])\s*/, '')
}
function phrase(text: string) {
  const leading = text.match(beforeAction)
  const body = text.slice(leading?.[0].length ?? 0)
  const trailing = body.match(afterAction)
  return {
    body: activeVoice(body.slice(0, trailing?.index ?? body.length)),
    condition: leading?.[1] ?? trailing?.[1],
  }
}
// “Inspected the batch, no defects found” still reports an inspection.
function withoutOutcome(text: string) {
  return text.replace(
    /[,–—:]\s*no (?:faults?|defects?|issues?|errors?|exceptions?|discrepancies|mismatches)(?: (?:were )?(?:observed|found|detected|noted))?[.!]?$/i,
    '',
  )
}
function reported(text: string) {
  return !!text && !negative.test(text) && !uncertain.test(text) && !/^(?:whether|to)\b/i.test(text)
}
export function actionIn(quote: string) {
  const text = cleanAction(withoutOutcome(quote))
  if (!reported(text)) return
  const { body, condition } = phrase(
    text.replace(/\s+(?:as a (?:temporary )?workaround|temporarily|for now)$/i, ''),
  )
  const words = [...body.matchAll(/[A-Za-z0-9-]+/g)]
  const index = words.findIndex((w) => verbs.has(stem(w[0].toLowerCase())))
  if (index < 0 || index > 6 || index >= words.length - 1) return
  const verb = words[index][0].toLowerCase()
  const prefix = body.slice(0, words[index].index)
  if (
    index > 0 &&
    !completed.test(verb) &&
    !/^(?:we|i|then|temporary workaround|workaround|technician)[: ,]+$/i.test(prefix)
  )
    return
  if (/^(archive link|record number|review date|test results?|inspection record)\b/i.test(body)) return
  const rest = body.slice(words[index].index! + verb.length).trim()
  if (rest.length > 160 || !tokens(rest).length) return
  const canonical = stem(verb)
  return { title: canonical[0].toUpperCase() + canonical.slice(1) + ' ' + rest, condition }
}
const sentences = (text: string) =>
  text
    .split(/(?:\r?\n|;|(?<=[.?!])\s+)/)
    .map((x) => x.trim())
    .filter(Boolean)
function observations(ticket: Ticket) {
  const list: { title: string; e: Evidence }[] = []
  for (const source of ticket.sources) {
    for (const text of sentences(source.text)) {
      // A suggested or negated action must not turn positive when its sentence is split.
      for (const clause of withoutOutcome(text).split(/,?\s+(?:but|however)\s+/i)) {
        if (!reported(clause)) continue
        const leading = clause.match(beforeAction)
        const actions = clause.slice(leading?.[0].length ?? 0).split(separator)
        for (const part of actions) {
          const found = actionIn(part)
          if (!found) continue
          list.push({
            title: found.title,
            e: {
              ...source,
              text,
              condition: leading?.[1] ?? found.condition,
              key: ticket.key,
              position: list.length,
            },
          })
        }
      }
    }
  }
  // Task headings are often instructions. Accept only explicit past-tense reports in the summary.
  const summary = activeVoice(symptom(ticket))
  const verb = summary.match(/^(?:(?:we|i)\s+)?([a-z]+)\b/i)?.[1]
  if (
    verb &&
    completed.test(verb) &&
    verb.toLowerCase() !== 'reset' &&
    verbs.has(stem(verb.toLowerCase()))
  ) {
    const found = actionIn(summary)
    if (found && !list.some((x) => similarity(x.title, found.title) >= 0.84))
      list.unshift({
        title: found.title,
        e: {
          kind: 'Description',
          text: ticket.summary,
          date: ticket.date,
          condition: found.condition,
          key: ticket.key,
          position: 0,
        },
      })
  }
  return list
}
export const slug = (s: string) => normalize(s).replace(/ /g, '-')
const prohibition = /^(?:do not|don[’']t|never|avoid|must not|shall not|skip)\s+/i
type Candidate = {
  page: Procedure
  index: number
  action: Signature
  prohibited: boolean
  condition?: string
}
function instructions(pages: Procedure[]) {
  const candidates: Candidate[] = []
  for (const page of pages)
    page.steps.forEach((step, index) => {
      for (const text of sentences(step)) {
        const raw = cleanAction(text)
        const { body, condition } = phrase(raw)
        const command = body
          .replace(/^(?:operator|engineer|technician|you)\s+/i, '')
          .replace(/^(?:must|shall) (?!not\b)/i, '')
        const prohibited = prohibition.test(command)
        const action = signature(command.replace(prohibition, '').replace(obsolete, ''))
        if (verbs.has(action.words[0])) candidates.push({ page, index, action, condition, prohibited })
      }
    })
  return candidates
}
function closest(title: Signature, candidates: Candidate[]) {
  let score = 0,
    best: Candidate | undefined
  for (const candidate of candidates) {
    if (candidate.action.words[0] !== title.words[0]) continue
    const value = overlap(title, candidate.action)
    if (value > score || (value === score && candidate.prohibited && !best?.prohibited)) {
      score = value
      best = candidate
    }
  }
  return score >= 0.78 ? best : undefined
}
function classify(
  title: string,
  ev: Evidence[],
  pages: Procedure[],
  candidates: Candidate[],
  incomplete: boolean,
): Finding {
  const closestStep = closest(signature(title), candidates)
  const page = closestStep?.page ?? pages[0]
  const match = closestStep?.index ?? -1
  const timing = closestStep?.condition
  const unresolvedCondition =
    timing && ev.some((e) => !e.condition || similarity(e.condition, timing) < 0.84)
  const keys = unique(ev.map((e) => e.key)),
    authors = [...new Map(ev.flatMap((e) => (e.by ? [[e.by.id, e.by] as const] : []))).values()]
  const step = page?.steps[match] ?? ''
  const count = keys.length
  let kind: Kind = 'Potential missing step'
  if (!page || !page.steps.length || incomplete) kind = 'Insufficient evidence'
  else if (unresolvedCondition) kind = 'Insufficient evidence'
  else if (closestStep?.prohibited) kind = 'Conflicting instruction'
  else if (match >= 0 && obsolete.test(step)) kind = 'Outdated procedure'
  else if (match >= 0) kind = 'Already documented'
  else if (count < 2) kind = 'Insufficient evidence'
  else if (unique(ev.filter((e) => temporary.test(e.text)).map((e) => e.key)).length >= 2)
    kind = 'Recurring workaround'
  const strength =
    kind === 'Insufficient evidence' || count === 1
      ? 'Weak'
      : count >= 3 && authors.length > 1
        ? 'Strong'
        : 'Moderate'
  const explanation = !page
    ? 'No accessible SOP matched this equipment.'
    : incomplete || !page.steps.length
      ? 'Source coverage is incomplete.'
      : unresolvedCondition
        ? 'The action matches text in the SOP, but the reported conditions differ or are missing.'
        : match < 0
          ? 'No comparable step found in the selected text.'
          : `Closest match in ${page.title}, step ${match + 1}.`
  const equipment = page?.equipment ?? ''
  return {
    id: '',
    title,
    equipment,
    kind,
    keys,
    evidence: ev,
    authors,
    pageId: page?.id,
    match,
    position: ev.reduce((n, e) => n + e.position, 0) / ev.length,
    strength,
    explanation,
    question:
      kind === 'Conflicting instruction'
        ? 'Why do the reports differ from the current instruction?'
        : `Does “${title}” apply to this equipment, and what approved evidence supports it?`,
    next:
      kind === 'Already documented'
        ? 'Confirm the procedure reference.'
        : kind === 'Insufficient evidence'
          ? 'Check the source scope and gather more observations.'
          : 'Ask a qualified engineer to review the evidence.',
  }
}
function symptom(t: Ticket) {
  const summary = dehyphenate(t.summary)
  const index = summary.toUpperCase().indexOf(t.equipment.toUpperCase())
  const text =
    index < 0 ? summary : summary.slice(0, index) + ' ' + summary.slice(index + t.equipment.length)
  return text
    .replace(/^[\s\[\]:|·–—-]+/, '')
    .replace(/\s*(?:\(#?\d+\)|[-–—·] (?:lot|shift|batch)\b.*)$/i, '')
    .trim()
}
function returnCount(incidents: Ticket[]) {
  // Overlapping tickets can close out of order. A closure supports only the first subsequent return.
  let closed: string[] = []
  let count = 0
  for (const t of incidents) {
    const opened = t.openedAt ?? t.date
    const resolved = t.closedAt ?? t.closed
    // A simultaneous timestamp cannot establish that the second incident followed closure.
    const priorClosure = (date: string) => date < opened || (!t.openedAt && date === opened)
    if (closed.some(priorClosure)) {
      count++
      closed = closed.filter((date) => !priorClosure(date))
    }
    if (resolved && resolved >= opened) closed.push(resolved)
  }
  return count
}
const repair =
  /^(repair|replace|restore|restart|reset|adjust|clean|clear|switch|align|calibrate|use|rerun)\b/i
function recurrences(tickets: Ticket[], findings: Finding[]): Failure[] {
  const groups: Ticket[][] = []
  for (const t of tickets) {
    if (!tokens(symptom(t)).length) continue
    const related = groups.find(([p]) => {
      if (p.equipment !== t.equipment) return false
      const score = similarity(symptom(p), symptom(t))
      const label = p.labels.some((l) => t.labels.includes(l) && !/maintenance|repair|^mnt$/i.test(l))
      const shared = findings.some(
        (f) => repair.test(f.title) && f.keys.includes(t.key) && f.keys.includes(p.key),
      )
      return (
        score >= 0.76 ||
        (score >= 0.54 && (label || shared || p.links.includes(t.key) || t.links.includes(p.key)))
      )
    })
    if (related) related.push(t)
    else groups.push([t])
  }
  return groups
    .flatMap((g) => {
      const first = g[0]
      const returns = returnCount(g)
      if (!returns) return []
      const keys = g.map((t) => t.key)
      const same = findings.filter((f) => f.keys.filter((k) => keys.includes(k)).length >= 2)
      return [
        {
          id: 'r-' + first.equipment + '-' + slug(symptom(first)),
          title: symptom(first),
          equipment: first.equipment,
          keys,
          returns,
          intervals: g.slice(1).map((t, i) => gap(g[i].date, t.date)),
          unverified: g
            .filter(
              (t) =>
                t.closed &&
                !t.sources.some((s) =>
                  sentences(s.text).some((x) => reported(withoutOutcome(x)) && verification.test(x)),
                ),
            )
            .map((t) => t.key),
          repairs: same.filter((f) => repair.test(f.title)).map((f) => f.title),
          related: same.filter((f) => f.kind !== 'Already documented').map((f) => f.id),
        },
      ]
    })
    .sort((a, b) => b.returns - a.returns)
}
export function analyze(data: Dataset, scope?: Scope): Report {
  const pages = data.pages.filter(
    (p) =>
      !scope ||
      ((!scope.page || p.id === scope.page) && (!scope.equipment || p.equipment === scope.equipment)),
  )
  const tickets = [...new Map(data.tickets.map((t) => [t.key, t])).values()]
    .filter(
      (t) =>
        !scope ||
        ((!scope.page || !pages.length || pages.some((p) => p.equipment === t.equipment)) &&
          t.key.startsWith(scope.project + '-') &&
          (!scope.equipment || scope.equipment === t.equipment) &&
          t.date >= scope.from &&
          t.date <= scope.to),
    )
    .sort(ticketOrder)
  const findings: Finding[] = []
  for (const eq of unique(tickets.map((t) => t.equipment)).filter(Boolean)) {
    const unitPages = pages.filter((p) => p.equipment === eq)
    const candidates = instructions(unitPages)
    const clusters: { title: string; ev: Evidence[]; action: Signature }[] = []
    for (const ticket of tickets.filter((t) => t.equipment === eq)) {
      for (const { title, e } of observations(ticket)) {
        const action = signature(title)
        const group = clusters.find(
          (g) => g.action.words[0] === action.words[0] && overlap(g.action, action) >= 0.84,
        )
        if (group) group.ev.push(e)
        else clusters.push({ title, ev: [e], action })
      }
    }
    for (const { title, ev } of clusters) {
      const f = classify(title, ev, unitPages, candidates, !!data.warnings.length)
      findings.push({ ...f, equipment: eq, id: `f-${eq}-${slug(title)}` })
    }
  }
  findings.sort((a, b) => b.keys.length - a.keys.length || a.title.localeCompare(b.title))
  return {
    tickets,
    pages,
    findings,
    failures: recurrences(
      tickets.filter((t) => t.equipment),
      findings,
    ),
    warnings: data.warnings,
  }
}
export const potential = (f: Finding) =>
  f.kind !== 'Already documented' && f.kind !== 'Insufficient evidence'
