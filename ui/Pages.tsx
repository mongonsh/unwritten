import { useState, type ReactNode } from 'react'
import {
  CirclePlay,
  FlaskConical,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FilePenLine,
  FileText,
  GitPullRequest,
  History,
  Link2,
  MessageSquareText,
  PanelRightOpen,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  UsersRound,
  View,
} from 'lucide-react'
import { canTest } from '../src/core/trial'
import { kinds, stages, unique, type Finding, type Stage, type Failure } from '../src/core/model'
import { potential } from '../src/core/analysis'
import { stage, taskOf, pending, closed, draftOf } from '../src/core/review'
import {
  Badge,
  Empty,
  FindingRow,
  Notice,
  PanelTitle,
  ProductIcon,
  stamp,
  shortDate,
  Unit,
  useApp,
} from './common'
export function Discoveries({ review, initial }: { review: boolean; initial: string }) {
  const { s } = useApp()
  const [filter, choose] = useState(initial || (review ? 'In progress' : 'Active gaps')),
    [query, search] = useState(''),
    [unit, select] = useState('')
  const options = review
    ? [
        'In progress',
        'Approved updates',
        ...stages.slice(1),
        'Rejected',
        'Dismissed',
        'Already documented',
        'All reviews',
      ]
    : ['Active gaps', 'All gaps', ...kinds, 'All practices']
  const list = s.findings.filter((f) => {
    const status = stage(s.history, f.id)
    const show = review
      ? filter === 'In progress'
        ? pending(status)
        : filter === 'All reviews'
          ? status !== 'Detected'
          : filter === 'Approved updates'
            ? status === 'Approved' || status === 'Published'
            : status === filter
      : filter === 'Active gaps'
        ? potential(f) && !closed(status)
        : filter === 'All gaps'
          ? potential(f)
          : filter === 'All practices' || filter === f.kind
    return (
      show &&
      (!unit || f.equipment === unit) &&
      [f.title, f.equipment, ...f.keys, ...f.authors.map((a) => a.name)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase())
    )
  })
  return (
    <section className="card">
      <div className="tools">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search"
            placeholder="Search practices, people or tickets"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select aria-label="Equipment" value={unit} onChange={(e) => select(e.target.value)}>
          <option value="">All equipment</option>
          {unique(s.tickets.map((t) => t.equipment)).map((id) => (
            <option key={id}>{id}</option>
          ))}
        </select>
        <select aria-label="Filter" value={filter} onChange={(e) => choose(e.target.value)}>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>
      <div className="list-label">
        {list.length} {review ? 'reviews' : 'practices'}
        <span>{review ? 'Review status' : 'Classification'}</span>
      </div>
      {list.map((f) => (
        <FindingRow item={f} review={review} key={f.id} />
      ))}
      {!list.length && (
        <Empty title="No matching records">
          <button
            className="link"
            onClick={() => {
              search('')
              select('')
              choose(review ? 'All reviews' : 'All practices')
            }}
          >
            View all records
          </button>
        </Empty>
      )}
    </section>
  )
}
const next = {
  Detected: 'Pending review',
  'Pending review': 'Verified',
  Verified: 'Draft created',
  'Draft created': 'Approved',
  Approved: 'Published',
} as Partial<Record<Stage, Exclude<Stage, 'Detected'>>>
export const labels: Record<Exclude<Stage, 'Detected'>, string> = {
  'Pending review': 'Request expert review',
  Verified: 'Verify finding',
  'Draft created': 'Draft SOP amendment',
  Approved: 'Approve amendment',
  Published: 'Publish amendment',
  Rejected: 'Reject finding',
  Dismissed: 'Dismiss finding',
  'Already documented': 'Mark as already documented',
}
export function TaskButton({ id, full = false }: { id: string; full?: boolean }) {
  const { s, show, source } = useApp()
  const task = taskOf(s.history, id)
  return task ? (
    <button type="button" className="btn" onClick={() => source(task)}>
      <ProductIcon jira />
      {task}
      <ExternalLink size={14} />
    </button>
  ) : (
    <button type="button" className="btn" onClick={() => show({ type: 'task', id })}>
      <Plus size={16} />
      {full ? 'Create investigation task' : 'Create Jira task'}
    </button>
  )
}
function Comparison({ f }: { f: Finding }) {
  const { s, show, source } = useApp()
  const page = s.pages.find((p) => p.id === f.pageId)
  const group = s.findings.filter((x) => x.equipment === f.equipment && x.pageId === f.pageId)
  const lines: { step?: string; observed?: Finding; num?: number }[] = []
  const extras = group
    .filter((x) => x.match < 0 && (x.id === f.id || potential(x)))
    .sort((a, b) => a.position - b.position)
  page?.steps.forEach((step, i) => {
    const observed =
      group.find((x) => x.id === f.id && x.match === i) ?? group.find((x) => x.match === i)
    if (observed)
      while (extras.length && extras[0].position < observed.position)
        lines.push({ observed: extras.shift() })
    lines.push({ step, observed, num: i + 1 })
  })
  lines.push(...extras.map((observed) => ({ observed })))
  let number = 0
  return (
    <section className="card comparison">
      <div className="compare-head">
        <div>
          <ProductIcon />
          <div>
            <h3>Official procedure</h3>
            {page ? (
              <button className="link" onClick={() => source(page.id)}>
                {page.id} · v{page.version}
                <ExternalLink size={12} />
              </button>
            ) : (
              <small>No matching page</small>
            )}
          </div>
        </div>
        <div>
          <ProductIcon jira />
          <div>
            <h3>Observed practice</h3>
            <small>Jira · {unique(group.flatMap((g) => g.keys)).length} maintenance tickets</small>
          </div>
        </div>
      </div>
      <div className="compare-body">
        {lines.map(({ step, observed: o, num }, i) => {
          const active = o?.id === f.id
          const missing = !!o && potential(o)
          return (
            <div
              className={'step-row ' + (active ? 'active ' : '') + (missing ? 'missing' : '')}
              key={i}
            >
              <div className="step-cell">
                {step ? (
                  <>
                    <span className="number">{String(num).padStart(2, '0')}</span>
                    <span>{step}</span>
                  </>
                ) : (
                  <span className="placeholder">
                    {page ? 'No matching step' : 'Procedure unavailable'}
                    {o && canTest(s, o) && (
                      <button
                        className="link trial-launch"
                        onClick={() => show({ type: 'trial', id: o.id })}
                      >
                        <FlaskConical size={14} />
                        Test this change
                      </button>
                    )}
                  </span>
                )}
              </div>
              <span className="connector">{missing ? '!' : step && o ? <Check size={13} /> : null}</span>
              <div className="step-cell">
                {o ? (
                  <button onClick={() => show({ type: 'evidence', id: o.id })}>
                    <span className="number">{String(++number).padStart(2, '0')}</span>
                    <span className="flex1">
                      {o.title}
                      {missing && <small>{o.kind}</small>}
                    </span>
                    <span className="count" title="Show evidence">
                      <MessageSquareText size={14} />
                      {o.keys.length}
                    </span>
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <span className="placeholder">No matching observation</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <footer>
        Observed actions are grouped by textual similarity and aligned to SOP order. Reported frequency
        does not establish safety or correctness.
      </footer>
    </section>
  )
}
export function Detail({ f }: { f: Finding }) {
  const { s, go, show, agent } = useApp()
  const status = stage(s.history, f.id),
    action = next[status]
  const draft = draftOf(s.history, f.id)
  const events = s.history.filter((h) => h.target === f.id)
  const review = (action: Exclude<Stage, 'Detected'>) => show({ type: 'review', id: f.id, action })
  return (
    <>
      <div className="breadcrumb">
        <button className="link" onClick={() => go('Discoveries')}>
          <ArrowLeft size={15} />
          Discoveries
        </button>
        <ChevronRight size={14} />
        Procedure comparison
      </div>
      <div className="detail-heading">
        <div className="actions">
          <Badge text={f.kind} full />
          <span className="mono">{f.equipment}</span>
          <Badge text={status} />
        </div>
        <h1>{f.title}</h1>
        <div className="subline">
          <span>
            <ShieldCheck size={16} />
            {f.strength} evidence
          </span>
          <span>
            <FileText size={15} />
            {f.keys.length} incidents
          </span>
          <span>
            <UsersRound size={15} />
            {f.authors.length || 'Unknown'} contributors
          </span>
        </div>
      </div>
      <div className="actions workflow">
        {action && (s.expert || status === 'Detected') && (
          <button className="btn primary" onClick={() => review(action)}>
            <ClipboardCheck size={16} />
            {labels[action]}
          </button>
        )}
        <button className="btn" onClick={() => show({ type: 'evidence', id: f.id })}>
          <PanelRightOpen size={15} />
          View evidence
        </button>
        <button className="btn" onClick={() => show({ type: 'trace', id: f.id })}>
          <CirclePlay size={16} />
          Replay incidents
        </button>
        <TaskButton id={f.id} />
        <button className="btn" onClick={() => agent(f)}>
          <Sparkles size={15} />
          Ask Rovo
        </button>
      </div>
      {status !== 'Detected' && (
        <div className="steps">
          {stages.map((step, i) => (
            <span
              key={step}
              className={stages.indexOf(status as (typeof stages)[number]) >= i ? 'done' : ''}
            >
              {step}
            </span>
          ))}
          {['Rejected', 'Dismissed', 'Already documented'].includes(status) && <Badge text={status} />}
        </div>
      )}
      <Comparison f={f} />
      <section className="card detail-info">
        <div>
          <h3>Review question</h3>
          <p>{f.question}</p>
          <p>{f.next}</p>
        </div>
        <div>
          <h3>Evidence assessment</h3>
          <p>
            {f.explanation} {f.keys.length} distinct incidents, {f.authors.length} identified
            contributors.
          </p>
          <button className="link" onClick={() => show({ type: 'evidence', id: f.id })}>
            Inspect source excerpts <ArrowRight size={14} />
          </button>
        </div>
      </section>
      {draft && (
        <section className="card padded">
          <h3>Proposed amendment</h3>
          <p className="pre">{draft}</p>
          {status === 'Draft created' && s.expert && (
            <button className="link" onClick={() => review('Draft created')}>
              Edit draft
            </button>
          )}
        </section>
      )}
      {events.length > 0 && (
        <section className="card">
          <PanelTitle title="Review history" />
          {events.map((e) => (
            <button className="simple-row" key={e.id} onClick={() => show({ type: 'entry', id: e.id })}>
              <Badge text={e.action} />
              <span className="flex1 clip">
                {e.actor} · {e.note}
              </span>
              <small>{stamp(e.at)}</small>
              <ChevronRight size={15} />
            </button>
          ))}
        </section>
      )}
      {!closed(status) && s.expert && (
        <div className="actions decisions">
          {status !== 'Detected' && <button onClick={() => review('Rejected')}>Reject finding</button>}
          <button onClick={() => review('Dismissed')}>Dismiss finding</button>
          <button onClick={() => review('Already documented')}>Mark as already documented</button>
        </div>
      )}
      {!s.expert && <Notice>Ask a designated engineer to verify and approve this review.</Notice>}
    </>
  )
}
function Timeline({ g }: { g: Failure }) {
  const { s, source, go } = useApp()
  const [key, select] = useState(g.keys.at(-1))
  const tickets = g.keys.map((k) => s.tickets.find((t) => t.key === k)!)
  const ticket = tickets.find((t) => t.key === key)!
  const closed = tickets.filter((t) => t.closed).length
  return (
    <section className="card timeline">
      <div className="padded stack">
        <div className="actions">
          <span className="mono">{g.equipment}</span>
          <Badge text={g.returns + ' returns'} />
        </div>
        <h2>{g.title}</h2>
        <p>
          {closed} closed tickets. One potentially unresolved problem. A shared cause is unconfirmed.
        </p>
        <div className="track">
          {tickets.map((t, i) => (
            <button aria-pressed={t === ticket} onClick={() => select(t.key)} key={t.key}>
              <small>{shortDate(t.date)}</small>
              <i />
              {t.key}
              <small>{t.status}</small>
              {i > 0 && <em>+{g.intervals[i - 1]}d</em>}
            </button>
          ))}
        </div>
        <div className="record">
          <button className="link" onClick={() => source(ticket.key)}>
            {ticket.key}
            <ExternalLink size={13} />
          </button>
          <span>{ticket.closed ? 'Resolved ' + shortDate(ticket.closed) : ticket.status}</span>
          <p>{ticket.sources.find((t) => t.kind === 'Comment')?.text ?? ticket.summary}</p>
        </div>
        <h3>Repeated repairs and workarounds</h3>
        <p>{g.repairs.join(' · ') || 'No repeated repair phrases found.'}</p>
        <h3>Closures without verification language</h3>
        <p>
          {g.unverified.join(', ') || 'None identified.'} Missing language cannot establish whether
          verification took place.
        </p>
        <h3>Related discrepancies</h3>
        {g.related.map((id) => (
          <button className="link" key={id} onClick={() => go('Discoveries', id)}>
            {s.findings.find((f) => f.id === id)?.title}
            <ArrowRight size={15} />
          </button>
        ))}
        {!g.related.length && <p>No related findings in scope.</p>}
        <div>
          <TaskButton id={g.id} full />
        </div>
      </div>
    </section>
  )
}
export function Failures({ initial }: { initial?: string }) {
  const { s } = useApp()
  const [id, select] = useState(initial)
  const g = s.failures.find((x) => x.id === id) ?? s.failures[0]
  return g ? (
    <div className="split">
      <section className="card groups">
        {s.failures.map((x) => (
          <button key={x.id} onClick={() => select(x.id)} aria-pressed={x === g}>
            <span className="mono">{x.equipment}</span>
            <strong>{x.title}</strong>
            <small>
              {x.keys.length} incidents · {x.returns} returns after closure
            </small>
          </button>
        ))}
      </section>
      <Timeline g={g} key={g.id} />
    </div>
  ) : (
    <Empty title="No recurring failures in this scope" />
  )
}
export function KnowledgeMap() {
  const { s, go, show, source } = useApp()
  const units = unique(s.findings.map((f) => f.equipment))
  const [unit, set] = useState(units[0]),
    [focus, pick] = useState(''),
    [excluded, exclude] = useState('')
  const list = s.findings.filter((f) => f.equipment === unit)
  const item = list.find((f) => f.id === focus) ?? list.find(potential) ?? list[0]
  if (!item) return <Empty title="No observed practices to map" />
  const contributors = [
    ...new Map(list.flatMap((f) => f.authors.map((a) => [a.id, a.name] as const))).entries(),
  ]
  const loses = (f: Finding) => f.evidence.every((e) => e.by?.id === excluded)
  const lostCount = list.filter(loses).length
  const remaining = item.evidence.filter((e) => e.by?.id !== excluded)
  const reviewers = unique(
    s.history
      .filter((h) => h.target === item.id && ['Approved', 'Verified', 'Rejected'].includes(h.action))
      .map((h) => h.actor),
  )
  const page = s.pages.find((p) => p.id === item.pageId)
  return (
    <>
      <div className="actions">
        {units.map((u) => (
          <button
            key={u}
            className={'btn ' + (u === unit ? 'primary' : '')}
            onClick={() => {
              set(u)
              pick('')
              exclude('')
            }}
          >
            {u}
          </button>
        ))}
      </div>
      <section className="card map">
        <div className="tools">
          <h2 className="flex1">Knowledge continuity</h2>
          <label>
            Simulate source removal{' '}
            <select
              aria-label="Exclude contributor"
              value={excluded}
              onChange={(e) => exclude(e.target.value)}
            >
              <option value="">All contributors included</option>
              {contributors.map(([id, name]) => (
                <option key={id} value={id}>
                  Exclude {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {excluded && (
          <Notice>
            {lostCount === 1 ? '1 practice loses' : lostCount + ' practices lose'} all recorded support.
            This simulation changes the view only.
          </Notice>
        )}
        <div className="network">
          <div className="nodes">
            <button className="node eq" onClick={() => go('Discoveries', item.id)}>
              <Unit id={unit} />
              {unit}
            </button>
            <small>
              {item.match >= 0
                ? 'Documented in'
                : page
                  ? 'Missing from selected text'
                  : 'Procedure unavailable'}
            </small>
            {page && (
              <button className="node" onClick={() => source(page.id)}>
                <ProductIcon />
                {page.title} · v{page.version}
              </button>
            )}
          </div>
          <div className="edge">
            <Link2 size={16} />
            Associated with
          </div>
          <div className="nodes">
            <small>Observed practices</small>
            {list.map((f) => (
              <button
                className={'node ' + (f === item ? 'chosen ' : '') + (loses(f) ? 'lost' : '')}
                key={f.id}
                onClick={() => pick(f.id)}
              >
                {f.title}
                {loses(f) ? (
                  <small>No sources left</small>
                ) : f.authors.length === 1 ? (
                  <small>Single contributor</small>
                ) : null}
              </button>
            ))}
          </div>
          <div className="edge">
            <GitPullRequest size={16} />
            Reported in
          </div>
          <div className="nodes">
            <small>Mentioned by</small>
            {unique(remaining.map((e) => e.by?.id ?? 'unknown')).map((id) => (
              <div className="node person" key={id}>
                <strong>{contributors.find((c) => c[0] === id)?.[1] ?? 'Unknown contributor'}</strong>
                <div className="actions">
                  {unique(remaining.filter((e) => (e.by?.id ?? 'unknown') === id).map((e) => e.key)).map(
                    (k) => (
                      <button className="link" onClick={() => source(k)} key={k}>
                        {k}
                      </button>
                    ),
                  )}
                </div>
              </div>
            ))}
            {!remaining.length && <Badge text="No sources left" />}
            {reviewers.length > 0 && (
              <>
                <small>Reviewed by</small>
                <div className="node">{reviewers.join(', ')}</div>
              </>
            )}
          </div>
        </div>
        <div className="card-foot">
          <span className="flex1">Source coverage only. No employee assessments.</span>
          <button className="link" onClick={() => show({ type: 'evidence', id: item.id })}>
            Original evidence <ArrowRight size={14} />
          </button>
        </div>
      </section>
    </>
  )
}
export function HistoryPage() {
  const { s, show } = useApp()
  const [filter, set] = useState('')
  return (
    <section className="card">
      <PanelTitle title="Audit history">
        <select aria-label="Filter history" value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">All actions</option>
          {unique(s.history.map((e) => e.action)).map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </PanelTitle>
      {s.mode === 'live' && (
        <p className="padded">
          Only events whose sources are still accessible in this scope appear here.
        </p>
      )}
      {[...s.history]
        .reverse()
        .filter((e) => !filter || filter === e.action)
        .map((e) => (
          <button key={e.id} className="finding-row" onClick={() => show({ type: 'entry', id: e.id })}>
            <History size={18} />
            <span className="flex1">
              <strong>{e.label}</strong>
              <small>
                {stamp(e.at)} · {e.actor}
              </small>
            </span>
            <Badge text={e.action} />
            <ChevronRight size={16} />
          </button>
        ))}
      {!s.history.length && <Empty title="No events in scope" />}
    </section>
  )
}
export function SettingsPage() {
  const { s, show, run, agent } = useApp()
  const sample = s.mode === 'sample'
  const row = (icon: ReactNode, title: string, desc: string, action: string, click: () => void) => (
    <div className="setting">
      {icon}
      <div className="flex1">
        <strong>{title}</strong>
        <p>{desc}</p>
      </div>
      <button className="btn" onClick={click}>
        {action}
      </button>
    </div>
  )
  return (
    <>
      <section className="card">
        <PanelTitle title="Workspace" />
        {row(
          <Settings2 />,
          sample ? 'Interactive sample workspace' : 'Live workspace',
          sample
            ? 'Aozora Precision Manufacturing · Kobe, Japan · Fictional records only.'
            : 'Permissions follow your connected Atlassian account.',
          'Switch mode',
          () => show({ type: 'modes' }),
        )}
        {row(
          <ProductIcon jira />,
          s.scope.project || 'Jira project',
          s.scope.equipment || 'All recognized equipment',
          'Configure',
          () => show({ type: 'analysis' }),
        )}
        {row(
          <ProductIcon />,
          s.scope.page || s.scope.space || 'Confluence',
          'Select an SOP page or space. Every publication requires human approval.',
          'Analyze',
          () => show({ type: 'analysis' }),
        )}
        {row(
          <Sparkles />,
          'Unwritten for Rovo',
          'Investigate the latest scope and draft proposed amendments in Rovo Chat.',
          hostedLabel(),
          () => agent(),
        )}
        {row(
          <ShieldCheck />,
          'Review permissions',
          s.expert
            ? 'You can verify and approve reviews.'
            : 'A designated reviewer is required for verification.',
          'View access',
          () => show({ type: 'account' }),
        )}
      </section>
      {sample && (
        <section className="card">
          <PanelTitle title="Sample data" />
          {row(
            <FilePenLine />,
            'Edit records',
            'Change ticket excerpts or procedure steps. Affected decisions are archived.',
            'Edit sample data',
            () => show({ type: 'editor' }),
          )}
          {row(
            <RotateCcw />,
            'Restore original records',
            'Clear sample changes, simulated tasks and review decisions.',
            'Reset demo data',
            () => show({ type: 'reset' }),
          )}
        </section>
      )}
      <section className="card">
        {row(<View />, 'Analysis snapshot', stamp(s.analyzed), 'Refresh', () => run({ type: 'open' }))}
      </section>
    </>
  )
}
function hostedLabel() {
  return window.parent === window ? 'Test guide' : 'Open Rovo'
}
