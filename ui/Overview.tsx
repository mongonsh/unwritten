import { CirclePlay } from 'lucide-react'
import {
  ArrowRight,
  Activity,
  BookOpenCheck,
  ChevronRight,
  CircleCheck,
  Clock3,
  FileText,
  Info,
  ScanLine,
  Ticket,
  UsersRound,
} from 'lucide-react'
import { useState } from 'react'
import { gap, offset, type Finding, type Snapshot } from '../src/core/model'
import { potential } from '../src/core/analysis'
import { pending, stage, closed } from '../src/core/review'
import { Empty, FindingRow, PanelTitle, useApp, shortDate } from './common'
import { Blueprint } from './Blueprint'
export const inQueue = (s: Snapshot) => s.findings.filter((f) => pending(stage(s.history, f.id)))
export const openGaps = (s: Snapshot) =>
  s.findings.filter((f) => potential(f) && !closed(stage(s.history, f.id)))
export const metrics = (s: Snapshot) => [
  s.tickets.length,
  s.pages.length,
  openGaps(s).length,
  s.failures.length,
  s.findings.filter((f) => stage(s.history, f.id) === 'Pending review').length,
  s.findings.filter((f) => ['Approved', 'Published'].includes(stage(s.history, f.id))).length,
]
function Stats() {
  const { s, go, show } = useApp()
  const nums = metrics(s)
  const cards = [
    [Ticket, 'Tickets analyzed', 'blue', () => show({ type: 'tickets' })],
    [FileText, 'SOPs reviewed', 'teal', () => show({ type: 'tickets', id: 'pages' })],
    [ScanLine, 'Potential gaps', 'amber', () => go('Discoveries', undefined, 'Active gaps')],
    [Activity, 'Recurring failures', 'red', () => go('Recurring Failures')],
    [Clock3, 'Pending reviews', 'blue', () => go('Review Queue', undefined, 'Pending review')],
    [CircleCheck, 'Approved updates', 'green', () => go('Review Queue', undefined, 'Approved updates')],
  ] as const
  return (
    <div className="card stats">
      {cards.map(([Icon, label, color, act], i) => (
        <button onClick={act} key={label}>
          <span className={'stat-icon ' + color}>
            <Icon size={19} />
          </span>
          <strong>{nums[i]}</strong>
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}
function Coverage() {
  const { s, go } = useApp()
  const [info, set] = useState(false)
  const total = s.findings.length
  const documented = s.findings.filter((f) => f.kind === 'Already documented').length
  const gaps = s.findings.filter(potential).length
  const data = [
    ['Documented', documented, '#0C8A91', 'Already documented'],
    ['Text discrepancies', gaps, '#F2A52B', 'All gaps'],
    ['Insufficient evidence', total - documented - gaps, '#C7D2E2', 'Insufficient evidence'],
  ] as const
  let start = 0
  return (
    <section className="card coverage">
      <PanelTitle title="Knowledge coverage">
        <button
          className="icon"
          aria-expanded={info}
          aria-label="How coverage is calculated"
          onClick={() => set(!info)}
        >
          <Info size={16} />
        </button>
      </PanelTitle>
      {info && (
        <p className="padded">
          Share of observed practices with a matching SOP step. Counts reflect text matches before expert
          decisions.
        </p>
      )}
      {total ? (
        <>
          <div className="coverage-body">
            <div className="donut">
              <svg viewBox="0 0 120 120" aria-hidden>
                {data.map(([title, n, color]) => {
                  const value = (n * 100) / total
                  const el = (
                    <circle
                      key={title}
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      stroke={color}
                      strokeWidth="12"
                      transform="rotate(-90 60 60)"
                      pathLength="100"
                      strokeDasharray={Math.max(0, value - (value < 100 ? 0.72 : 0)) + ' 100'}
                      strokeDashoffset={-start}
                    />
                  )
                  start += value
                  return el
                })}
              </svg>
              <div>
                <strong>{Math.round((documented / total) * 100)}%</strong>
                <span>Covered</span>
              </div>
            </div>
            <div className="legend">
              {data.map(([label, n, c, filter]) => (
                <button key={label} onClick={() => go('Discoveries', undefined, filter)}>
                  <i style={{ background: c }} />
                  {label}
                  <strong>{n}</strong>
                </button>
              ))}
            </div>
          </div>
          <button className="card-foot" onClick={() => go('Knowledge Map')}>
            <BookOpenCheck size={17} />
            <span className="flex1">{total} observed practices</span>
            <span>View map</span>
            <ArrowRight size={15} />
          </button>
        </>
      ) : (
        <Empty title="No observed practices" />
      )}
    </section>
  )
}
function Highlight({ f }: { f: Finding }) {
  const { s, go, show } = useApp()
  const sop = s.pages.find((p) => p.id === f.pageId)
  const first =
    s.mode === 'sample' &&
    f.kind === 'Potential missing step' &&
    f.title === 'Compare the first piece against the reference sample'
  const headline = first ? 'First-piece verification on ' + f.equipment : f.equipment + ' · ' + f.title
  const body = first
    ? `${f.authors.length} engineers reported comparing the first piece with a reference sample across ${f.keys.length} incidents. No matching step was found in ${sop?.id}.`
    : `${f.keys.length} incidents · ${f.authors.length} known contributors. ${f.explanation}`
  return (
    <section className="feature">
      <div className="grid-lines" />
      <Blueprint unit={f.equipment} />
      <div className="feature-body">
        <div className="eyebrow">
          <ScanLine size={16} />
          <b>Featured discovery</b>
          <span /> {f.kind}
        </div>
        <h2>{headline}</h2>
        <p>{body}</p>
        <div className="actions">
          <button className="btn white" onClick={() => go('Discoveries', f.id)}>
            Compare procedures <ArrowRight size={16} />
          </button>
          <button className="link pale" onClick={() => show({ type: 'trace', id: f.id })}>
            <CirclePlay size={16} />
            Replay incidents
          </button>
          <button className="link pale" onClick={() => show({ type: 'evidence', id: f.id })}>
            View evidence
          </button>
        </div>
      </div>
    </section>
  )
}
function Trend() {
  const { s, go } = useApp()
  const width = Math.max(1, Math.ceil((gap(s.scope.from, s.scope.to) + 1) / 12))
  const keys = new Set(s.failures.flatMap((f) => f.keys))
  const counts = Array.from(
    { length: Math.ceil((gap(s.scope.from, s.scope.to) + 1) / width) },
    (_, i) => {
      const from = offset(s.scope.from, i * width),
        end = offset(from, width)
      return { from, issues: s.tickets.filter((t) => keys.has(t.key) && t.date >= from && t.date < end) }
    },
  )
  const max = Math.max(1, ...counts.map((c) => c.issues.length))
  return (
    <section className="card">
      <PanelTitle
        title="Recurring incidents"
        action="View timeline"
        onClick={() => go('Recurring Failures')}
      />
      <div className="bars">
        {counts.map(({ from, issues }, i) => (
          <button
            key={from}
            disabled={!issues.length}
            title={shortDate(from) + ' · ' + issues.map((t) => t.key).join(', ')}
            onClick={() =>
              go('Recurring Failures', s.failures.find((g) => g.keys.includes(issues[0].key))?.id)
            }
          >
            <span>{issues.length}</span>
            <i style={{ height: (issues.length / max) * 76 + '%' }} />
            <small>{i % 2 === 0 ? shortDate(from) : ''}</small>
          </button>
        ))}
      </div>
      <p className="muted padded">Tickets in recurring groups per {width}-day interval</p>
    </section>
  )
}
export function Overview() {
  const { s, go, show } = useApp()
  const gaps = openGaps(s)
  const featured =
    gaps.find((g) => g.kind === 'Potential missing step' && stage(s.history, g.id) === 'Detected') ??
    gaps[0]
  const recent = [...gaps].sort((a, b) =>
    s.tickets
      .find((t) => t.key === b.keys.at(-1))!
      .date.localeCompare(s.tickets.find((t) => t.key === a.keys.at(-1))!.date),
  )
  if (!s.scope.project)
    return (
      <div className="card">
        <Empty title="Compare Jira maintenance records with Confluence" icon={UsersRound}>
          <p>Select a project and procedure to begin your first live analysis.</p>
          <button className="btn primary" onClick={() => show({ type: 'analysis' })}>
            Configure analysis
          </button>
        </Empty>
      </div>
    )
  return (
    <>
      <Stats />
      {featured ? (
        <Highlight f={featured} />
      ) : (
        <section className="card">
          <Empty title={s.warnings.length ? 'No conclusions available from incomplete analysis' : 'No open gaps in this scope'}>
            <button className="link" onClick={() => show({ type: 'analysis' })}>
              Adjust analysis scope
            </button>
          </Empty>
        </section>
      )}
      <div className="overview-grid">
        <section className="card recent">
          <PanelTitle title="Recent discoveries" action="View all" onClick={() => go('Discoveries')} />
          {recent.length ? (
            recent.slice(0, 4).map((f) => <FindingRow key={f.id} item={f} />)
          ) : (
            <Empty title="No new discoveries" />
          )}
        </section>
        <Coverage />
        <Trend />
        <section className="card">
          <PanelTitle title="Equipment requiring attention" />
          {s.failures.slice(0, 4).map((g) => (
            <button className="simple-row" key={g.id} onClick={() => go('Recurring Failures', g.id)}>
              <span className="flex1">{g.equipment}</span>
              <span>
                {g.returns} return{g.returns === 1 ? '' : 's'} after closure
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
          {!s.failures.length && <Empty title="No recurring groups" />}
        </section>
      </div>
    </>
  )
}
