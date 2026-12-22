import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  FileSearch,
  FlaskConical,
  History,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { type Finding, type Ticket, type Snapshot, unique, ticketOrder } from '../src/core/model'
import { canTest, insertionIndex, linkedSeries, trial } from '../src/core/trial'
import { Badge, Dialog, initials, ProductIcon, shortDate, useApp } from './common'
import { Blueprint } from './Blueprint'
import './investigation.css'

function ticketList(s: Snapshot, f: Finding) {
  const group = linkedSeries(s, f)
  const keys = group?.keys ?? f.keys
  return keys.map((key) => s.tickets.find((t) => t.key === key)!).sort(ticketOrder)
}

function Replay({ f, tickets }: { f: Finding; tickets: Ticket[] }) {
  const { s, source } = useApp()
  const [i, move] = useState(0)
  const [playing, play] = useState(
    tickets.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const selected = useRef<HTMLButtonElement>(null)
  const count = tickets.length
  useEffect(() => {
    const node = selected.current
    if (node && node.parentElement) {
      const strip = node.parentElement
      const offset = node.getBoundingClientRect().left - strip.getBoundingClientRect().left
      if (offset < 0 || offset + node.clientWidth > strip.clientWidth)
        strip.scrollLeft += offset + node.clientWidth / 2 - strip.clientWidth / 2
    }
    if (!playing) return
    const t = window.setTimeout(() => {
      if (i + 1 < count) move(i + 1)
      else play(false)
    }, 1800)
    return () => clearTimeout(t)
  }, [i, playing, count])
  const current = tickets[i]
  const group = linkedSeries(s, f)
  const page = s.pages.find((p) => p.id === f.pageId)
  const quote = f.evidence.find((e) => e.key === current.key)
  const seen = tickets.slice(0, i + 1)
  const closed = seen.filter((t) => t.closed).length
  const supporting = seen.filter((t) => f.keys.includes(t.key)).length
  const authors = unique(
    f.evidence.flatMap((e) => (e.by && seen.some((t) => t.key === e.key) ? [e.by.id] : [])),
  )
  const complete = i === count - 1
  return (
    <div className="replay">
      <div className="inc-hero">
        <div className="grid-lines" />
        {f.equipment.startsWith('CNC-') && <Blueprint unit={f.equipment} />}
        <div className="inc-copy">
          <small>
            {f.equipment} &nbsp;/&nbsp; {shortDate(tickets[0].date)} –{' '}
            {shortDate(tickets[count - 1].date, true)}
          </small>
          <h2>{group?.title ?? f.title}</h2>
          <div className="inc-metrics" aria-live="polite">
            {[
              [closed, 'Closed'],
              [supporting, 'With this practice'],
              [authors.length, 'Contributors'],
            ].map(([n, label]) => (
              <div key={label}>
                <b key={n}>{n}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="incident-strip">
        <button
          className="btn"
          onClick={() => {
            if (complete) {
              move(0)
              play(true)
            } else play(!playing)
          }}
          aria-label={complete ? 'Restart timeline' : playing ? 'Pause timeline' : 'Play timeline'}
        >
          {complete ? <RotateCcw /> : playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <div className="inc-nodes">
          {tickets.map((t, index) => (
            <button
              key={t.key}
              ref={i === index ? selected : null}
              className={index <= i ? 'seen' : ''}
              aria-pressed={index === i}
              onClick={() => {
                move(index)
                play(false)
              }}
            >
              <small>{shortDate(t.date)}</small>
              <i />
              {t.key}
            </button>
          ))}
        </div>
      </div>
      <section className="inc-record" key={current.key}>
        <div>
          <div className="actions">
            <button className="link" onClick={() => source(current.key, quote?.id)}>
              <ProductIcon jira />
              {current.key}
              <ArrowUpRight size={14} />
            </button>
            <span className={current.closed ? 'resolved' : 'opened'}>{current.status}</span>
          </div>
          <small>
            {current.closed
              ? 'Closed ' + shortDate(current.closed, true)
              : 'Opened ' + shortDate(current.date, true)}
          </small>
        </div>
        <div>
          {quote ? (
            <>
              <q>{quote.text}</q>
              <small>
                {quote.by?.name ?? 'Contributor unavailable'} · {quote.kind}
              </small>
            </>
          ) : (
            <p>No matching practice was identified in this report.</p>
          )}
        </div>
      </section>
      {page && (
        <div className="inc-verdict">
          <ProductIcon />
          <strong>
            {page.id} · v{page.version}
          </strong>
          <span className="flex1">{f.title}</span>
          <Badge text={f.kind} full />
        </div>
      )}
    </div>
  )
}

const ticketLabel = (n: number) => n + ' supporting ticket' + (n === 1 ? '' : 's')
function Challenge({ f }: { f: Finding }) {
  const { s, source } = useApp()
  const [omit, exclude] = useState<string[]>([])
  const current = useMemo(() => (omit.length ? trial(s, f, { omit }).finding : f), [s, f, omit])
  const left = f.evidence.filter((e) => !e.by || !omit.includes(e.by.id))
  return (
    <div className="challenge">
      <h2>Does the evidence depend on one person?</h2>
      <p>Exclude contributions and rerun the comparison. This only changes the simulation.</p>
      <div className="challenge-grid">
        <div>
          <div className="author-controls">
            <h3>Included sources</h3>
            <button className="link" disabled={!omit.length} onClick={() => exclude([])}>
              Restore all
            </button>
          </div>
          {f.authors.map((a) => (
            <label key={a.id} className={'author-option ' + (omit.includes(a.id) ? 'excluded' : '')}>
              <span className="avatar">{initials(a.name)}</span>
              <span className="flex1">
                {a.name}
                <small>
                  {ticketLabel(
                    unique(f.evidence.filter((e) => e.by?.id === a.id).map((e) => e.key)).length,
                  )}
                </small>
              </span>
              <input
                type="checkbox"
                aria-label={a.name}
                checked={!omit.includes(a.id)}
                onChange={() =>
                  exclude(omit.includes(a.id) ? omit.filter((id) => id !== a.id) : [...omit, a.id])
                }
              />
            </label>
          ))}
          {!f.authors.length && <p>These sources have no available author IDs.</p>}
          {f.evidence.some((e) => !e.by) && <small>Unattributed sources remain included.</small>}
        </div>
        <div className="trace-results">
          <div className="trace-summary" aria-live="polite">
            <div>
              <strong>
                {current?.keys.length ?? 0} of {f.keys.length}
              </strong>
              <small>incidents still supporting this finding</small>
            </div>
            <Badge text={current ? current.strength + ' evidence' : 'No evidence'} />
          </div>
          <div className="trace-excerpts">
            {left.map((e, i) => (
              <button key={i} onClick={() => source(e.key, e.id)}>
                <span>
                  <b>{e.key}</b>
                  <small>{e.by?.name ?? 'Unknown'}</small>
                </span>
                <span className="flex1">{e.text}</span>
                <ArrowUpRight size={14} />
              </button>
            ))}
            {!left.length && (
              <div className="trace-none">
                <FileSearch />
                <h3>No supporting excerpts remain</h3>
                <p>Restore a contributor to see their records again.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function ChangeTest({ f }: { f: Finding }) {
  const { s } = useApp()
  const page = s.pages.find((p) => p.id === f.pageId)!
  const [wording, edit] = useState(f.title)
  const [addition, test] = useState('')
  const projection = useMemo(() => (addition ? trial(s, f, { addition }) : undefined), [s, f, addition])
  const affected = linkedSeries(s, f)
  const after = projection?.finding
  const documented = after?.kind === 'Already documented'
  const index = insertionIndex(s, f)
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = field.current
    const box = el?.closest('.trial-rows')
    if (el && box && box.scrollHeight > box.clientHeight)
      box.scrollTop =
        el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2
  }, [])
  const rows = page.steps.slice()
  rows.splice(index, 0, '')
  return (
    <div className="trial">
      <h2>Would this change close the gap?</h2>
      <p>Try different wording on a temporary copy. Nothing is saved or sent to Confluence.</p>
      <div className="trial-grid">
        <section className="trial-page">
          <div className="trial-page-title">
            <ProductIcon />
            <strong>
              {page.id} · v{page.version}
            </strong>
            <span>Trial copy</span>
          </div>
          <div className="trial-rows">
            {rows.map((step, i) =>
              i === index ? (
                <label className="trial-line" key={i}>
                  <span>+ Test wording</span>
                  <textarea
                    ref={field}
                    rows={2}
                    maxLength={220}
                    value={wording}
                    onChange={(e) => {
                      edit(e.target.value)
                      test('')
                    }}
                  />
                </label>
              ) : (
                <div key={i}>
                  <span>{String((i > index ? i - 1 : i) + 1).padStart(2, '0')}</span>
                  {step}
                </div>
              ),
            )}
          </div>
        </section>
        <section className="trial-output">
          <div className="actions">
            <FlaskConical size={18} />
            <h3>Analysis result</h3>
          </div>
          <div className="trial-outcome" aria-live="polite">
            <div className="result-row">
              <span>Original</span>
              <Badge text={f.kind} full />
            </div>
            <div className="result-row">
              <span>Trial copy</span>
              {projection ? (
                <Badge text={after?.kind ?? 'No match'} full />
              ) : (
                <small>Awaiting test</small>
              )}
            </div>
            {affected && (
              <div className="result-row">
                <span>Returns after closure</span>
                <strong>
                  {affected.returns}
                  {projection && (
                    <>
                      {' '}
                      <ArrowRight size={14} /> {projection.series?.returns ?? 0}
                    </>
                  )}
                </strong>
              </div>
            )}
            {projection && (
              <div className={'trial-answer ' + (documented ? 'matched' : '')}>
                {documented ? <CircleCheck size={18} /> : <ScanSearch size={18} />}
                <div>
                  <strong>{documented ? 'The wording now matches.' : 'The gap is still open.'}</strong>
                  <p>
                    {documented
                      ? affected
                        ? 'The incident history is unchanged. A documentation match cannot establish that the failure is fixed.'
                        : 'A text match still needs expert review.'
                      : (after?.explanation ?? 'Check the original sources.')}
                  </p>
                </div>
              </div>
            )}
          </div>
          <div className="actions">
            <button
              className="btn primary"
              disabled={!wording.trim() || !!addition}
              onClick={() => test(wording.trim())}
            >
              <Play fill="currentColor" size={14} />
              Run test
            </button>
            <button
              className="link"
              disabled={!addition && wording === f.title}
              onClick={() => {
                edit(f.title)
                test('')
              }}
            >
              Reset wording
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}

type Step = { label: string; icon: LucideIcon }
const steps: Step[] = [
  { label: 'Incident replay', icon: History },
  { label: 'Check sources', icon: UsersRound },
  { label: 'Test a change', icon: FlaskConical },
]
export function Investigation({
  f,
  testing,
  close,
}: {
  f: Finding
  testing: boolean
  close: () => void
}) {
  const { s, go } = useApp()
  const testable = canTest(s, f)
  const [index, choose] = useState(testing && testable ? 2 : 0)
  const body = useRef<HTMLDivElement>(null)
  const tabs = testable ? steps : steps.slice(0, 2)
  const last = index === tabs.length - 1
  const tickets = ticketList(s, f)
  const series = linkedSeries(s, f)
  function select(i: number) {
    choose(i)
    body.current?.scrollTo(0, 0)
  }
  return (
    <Dialog title={f.equipment + '  /  Investigation'} immersive close={close}>
      <div className="trace-tabs">
        {tabs.map(({ label, icon: Icon }, i) => (
          <button key={i} aria-pressed={index === i} onClick={() => select(i)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
        <small>{s.mode === 'sample' ? 'Sample workspace' : 'Live workspace'}</small>
      </div>
      <div className="trace-body" ref={body}>
        {index === 0 ? (
          <Replay f={f} tickets={tickets} />
        ) : index === 1 ? (
          <Challenge f={f} />
        ) : (
          <ChangeTest f={f} />
        )}
      </div>
      <div className="trace-foot">
        {index > 0 ? (
          <button className="btn" onClick={() => select(index - 1)}>
            <ArrowLeft size={15} />
            Back
          </button>
        ) : (
          <small>
            {series
              ? series.returns + ' returns after closure · Cause unconfirmed'
              : 'Reported observations'}
          </small>
        )}
        <div className="spacer" />
        {!last && (
          <button className="link skip" onClick={() => go('Discoveries', f.id)}>
            Go to comparison
          </button>
        )}
        <button
          className="btn primary"
          onClick={() => (last ? go('Discoveries', f.id) : select(index + 1))}
        >
          {last ? (
            <>
              <ShieldCheck size={16} />
              Review original finding
            </>
          ) : (
            <>
              {tabs[index + 1].label}
              <ChevronRight size={15} />
            </>
          )}
        </button>
      </div>
    </Dialog>
  )
}
