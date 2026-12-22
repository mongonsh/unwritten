import { ActionPreview } from './ActionPreview'
import { Investigation } from './Investigation'
import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Cloud,
  Database,
  ExternalLink,
  LoaderCircle,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react'
import { append, draftOf, proposal, taskContent } from '../src/core/review'
import { gap, unique, type Finding, type Stage, type Ticket, type Procedure } from '../src/core/model'
import { hosted } from './api'
import { Badge, Dialog, Notice, ProductIcon, shortDate, stamp, useApp, type Modal } from './common'
import { labels, TaskButton } from './Pages'
function Submit({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  const { busy } = useApp()
  return (
    <button className="btn primary" disabled={busy || disabled} type="submit">
      {busy && <LoaderCircle size={15} className="spin" />}
      {busy ? 'Working…' : children}
    </button>
  )
}
function Analyze() {
  const { s, run } = useApp()
  const [scope, set] = useState(s.scope),
    sample = s.mode === 'sample'
  const field = (key: keyof typeof scope) => ({
    value: scope[key],
    onChange: (e: { target: { value: string } }) =>
      set({
        ...scope,
        [key]: ['project', 'equipment'].includes(key) ? e.target.value.toUpperCase() : e.target.value,
      }),
  })
  const invalid = scope.to < scope.from || gap(scope.from, scope.to) > 366
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void run({ type: 'run', scope })
      }}
    >
      <p>
        {sample
          ? 'Analyze Aozora’s fictional maintenance records from Sep 1 – Nov 29, 2026.'
          : 'Read Jira and Confluence as your signed-in user. Select a page ID to override the space.'}
      </p>
      <div className="fields">
        <label>
          Jira project key
          {sample ? (
            <select {...field('project')}>
              <option>MNT</option>
            </select>
          ) : (
            <input required pattern="[A-Z][A-Z0-9_]{0,29}" placeholder="MNT" {...field('project')} />
          )}
        </label>
        <label>
          Equipment
          {sample ? (
            <select {...field('equipment')}>
              <option value="">All equipment</option>
              {unique(s.edits!.tickets.map((t) => t.equipment)).map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
          ) : (
            <input
              {...field('equipment')}
              placeholder="All · e.g. CNC-04"
              pattern="[A-Z][A-Z0-9]{1,19}-[0-9]{1,8}"
            />
          )}
        </label>
        <label>
          From
          <input type="date" {...field('from')} required />
        </label>
        <label>
          Through
          <input type="date" {...field('to')} required />
        </label>
        <label>
          Confluence space key
          {sample ? (
            <select {...field('space')}>
              <option>KOBE</option>
            </select>
          ) : (
            <input {...field('space')} placeholder="Space key" required={!scope.page} />
          )}
        </label>
        <label>
          SOP page
          {sample ? (
            <select {...field('page')}>
              <option value="">All procedures</option>
              {s.edits!.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.equipment}
                </option>
              ))}
            </select>
          ) : (
            <input
              {...field('page')}
              pattern="[0-9]{1,24}"
              placeholder="Numeric page ID"
              required={!scope.space}
            />
          )}
        </label>
      </div>
      {invalid && <Notice>Select an ordered range up to one year.</Notice>}
      <div className="form-end">
        <Submit disabled={invalid}>
          <ScanSearch size={16} />
          Run analysis
        </Submit>
      </div>
    </form>
  )
}
function Evidence({ f }: { f: Finding }) {
  const { s, go, source } = useApp()
  const page = s.pages.find((p) => p.id === f.pageId)
  return (
    <div className="stack">
      <div className="actions">
        <Badge text={f.kind} full />
        <span className="mono">{f.equipment}</span>
      </div>
      <h2>{f.title}</h2>
      <div className="record">
        <strong>Interpretation · {f.strength} evidence</strong>
        <p>
          {f.explanation} {f.keys.length} distinct incidents from {f.authors.length} identified
          contributors.{' '}
          {f.authors.length === 1 ? 'One contributor accounts for all identified sources.' : ''}
        </p>
        {page && (
          <button className="link" onClick={() => source(page.id)}>
            {page.id} · {page.title} · v{page.version}
            <ExternalLink size={13} />
          </button>
        )}
      </div>
      <h3>Source excerpts · {f.evidence.length}</h3>
      {f.evidence.map((e, i) => (
        <div className="excerpt" key={i}>
          <div className="actions">
            <button className="link" onClick={() => source(e.key, e.id)}>
              <ProductIcon jira />
              {e.key}
              <ExternalLink size={13} />
            </button>
            <span className="spacer" />
            <small>{shortDate(e.date ?? s.tickets.find((t) => t.key === e.key)!.date, true)}</small>
          </div>
          <blockquote>“{e.text}”</blockquote>
          <small>
            {e.by?.name ?? 'Contributor unavailable'} ·{' '}
            {e.kind === 'Description' && s.tickets.find((t) => t.key === e.key)?.summary === e.text
              ? 'Summary'
              : e.kind}
          </small>
          <details>
            <summary>Source context</summary>
            <p>{s.tickets.find((t) => t.key === e.key)?.summary}</p>
            {e.condition && <p>Reported condition · {e.condition}</p>}
            <button className="link" onClick={() => source(e.key)}>
              Open record <ArrowRight size={14} />
            </button>
          </details>
        </div>
      ))}
      <button className="btn primary" onClick={() => go('Discoveries', f.id)}>
        Compare procedures
        <ArrowRight size={15} />
      </button>
    </div>
  )
}
function Review({ f, action }: { f: Finding; action: Exclude<Stage, 'Detected'> }) {
  const { s, run, source } = useApp()
  const [note, setNote] = useState(''),
    [confirmed, confirm] = useState(false)
  const [draft, edit] = useState(draftOf(s.history, f.id) ?? proposal(f))
  const page = s.pages.find((p) => p.id === f.pageId)
  const preview = ['Draft created', 'Approved', 'Published'].includes(action)
  const confirmRequired = ['Approved', 'Published'].includes(action)
  const required = ['Verified', 'Rejected', 'Dismissed', 'Approved', 'Already documented'].includes(
    action,
  )
  const blocked = preview && (!page || f.kind === 'Insufficient evidence' || s.warnings.length > 0)
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void run({
          type: 'review',
          target: f.id,
          action,
          note,
          draft,
          confirmed,
          version: page?.version,
        })
      }}
    >
      <div>
        <h3>
          {f.equipment} · {f.title}
        </h3>
        <p>{f.question}</p>
      </div>
      <div className="actions">
        {f.keys.map((key) => (
          <button type="button" className="link" key={key} onClick={() => source(key)}>
            {key}
            <ExternalLink size={12} />
          </button>
        ))}
      </div>
      {preview && page && (
        <>
          <div className="record">
            <h3>
              Original · {page.id} · v{page.version}
            </h3>
            <ol>
              {page.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            <PublishedNotes page={page} />
          </div>
          {action === 'Draft created' ? (
            <label>
              Proposed addition
              <textarea
                required
                maxLength={2400}
                rows={6}
                value={draft}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
          ) : (
            <div className="addition">
              <strong>+ Engineering review note · v{page.version + 1}</strong>
              <p className="pre">{draft}</p>
            </div>
          )}
          {page.storage && (
            <details open={action === 'Published'}>
              <summary>Complete proposed Confluence storage markup</summary>
              <pre>{append(page.storage, draft)}</pre>
            </details>
          )}
        </>
      )}
      {blocked ? (
        <>
          <Notice>
            Publishing requires complete sources, a matched procedure and sufficient evidence. Use a Jira
            review task instead.
          </Notice>
          <div>
            <TaskButton id={f.id} />
          </div>
        </>
      ) : (
        <>
          {action === 'Pending review' && (
            <p>
              This adds the finding to the {s.mode === 'sample' ? 'sample' : 'project'} expert queue. No
              external notification will be sent.
            </p>
          )}
          <label>
            Review notes{!required ? ' (optional)' : ''}
            <textarea
              rows={3}
              maxLength={1200}
              value={note}
              placeholder="Record the reason for this decision"
              onChange={(e) => setNote(e.target.value)}
              required={required}
            />
          </label>
          <small>
            Recorded as {s.actor} · {s.mode === 'sample' ? 'Sample role' : 'Atlassian account'}
          </small>
          {confirmRequired && (
            <label className="checkbox">
              <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
              {action === 'Published'
                ? s.mode === 'sample'
                  ? 'Apply the preview to the sample procedure only.'
                  : 'I have checked for unpublished edits and authorize appending this exact change to the live Confluence page.'
                : 'I am qualified to approve this exact amendment for publication.'}
            </label>
          )}
          <div className="form-end">
            <Submit
              disabled={
                (confirmRequired && !confirmed) ||
                (required && !note.trim()) ||
                (preview && !draft.trim())
              }
            >
              {action === 'Draft created'
                ? 'Save draft'
                : action === 'Published' && s.mode === 'sample'
                  ? 'Publish to sample'
                  : labels[action]}
            </Submit>
          </div>
        </>
      )}
    </form>
  )
}
function Task({ id }: { id: string }) {
  const { s, run } = useApp()
  const [confirmed, set] = useState(false)
  const item = [...s.findings, ...s.failures].find((i) => i.id === id)!
  const content = taskContent(s, item)
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void run({ type: 'task', target: id, confirmed })
      }}
    >
      <Notice>
        {s.mode === 'sample'
          ? 'This creates a simulated task in the sample history only.'
          : 'The new Jira task shares these references with its viewers. Check the destination project before confirming.'}
      </Notice>
      <h3>{content.summary}</h3>
      <div className="record">
        {content.lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={confirmed} onChange={(e) => set(e.target.checked)} />I confirm
        the references and destination ({s.scope.project}).
      </label>
      <div className="form-end">
        <Submit disabled={!confirmed}>
          {s.mode === 'sample' ? 'Create sample task' : 'Create Jira task'}
        </Submit>
      </div>
    </form>
  )
}
function Editor({ id }: { id?: string }) {
  const { s, run } = useApp()
  const data = s.edits!
  const [key, choose] = useState(id ?? data.tickets[0].key)
  const ticket = data.tickets.find((t) => t.key === key),
    page = data.pages.find((p) => p.id === key)
  const [t, edit] = useState<Ticket | undefined>(ticket),
    [p, update] = useState<Procedure | undefined>(page)
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        void run({
          type: 'edit',
          ticket: t,
          page: p && { ...p, steps: p.steps.map((x) => x.trim()).filter(Boolean) },
        })
      }}
    >
      <label>
        Sample record
        <select
          value={key}
          onChange={(e) => {
            choose(e.target.value)
            edit(data.tickets.find((t) => t.key === e.target.value))
            update(data.pages.find((p) => p.id === e.target.value))
          }}
        >
          {data.tickets.map((t) => (
            <option key={t.key} value={t.key}>
              {t.key} · {t.summary}
            </option>
          ))}
          {data.pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id} · {p.title}
            </option>
          ))}
        </select>
      </label>
      {t && (
        <>
          <label>
            Summary
            <input
              required
              value={t.summary}
              maxLength={220}
              onChange={(e) => edit({ ...t, summary: e.target.value })}
            />
          </label>
          {t.sources.map((source, i) => (
            <label key={i}>
              {source.kind} · {source.by?.name}
              <textarea
                maxLength={1800}
                value={source.text}
                onChange={(e) =>
                  edit({
                    ...t,
                    sources: t.sources.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)),
                  })
                }
              />
            </label>
          ))}
        </>
      )}
      {p && (
        <label>
          Procedure steps (one per line)
          <textarea
            rows={9}
            required
            value={p.steps.join('\n')}
            onChange={(e) => update({ ...p, steps: e.target.value.split('\n') })}
          />
        </label>
      )}
      <small>
        Saving reanalyzes this scope and archives earlier decisions for the affected equipment.
      </small>
      <div className="form-end">
        <Submit disabled={p && !p.steps.some((x) => x.trim())}>Save and rerun analysis</Submit>
      </div>
    </form>
  )
}
function PublishedNotes({ page }: { page: Procedure }) {
  return (
    <>
      {page.reviewNotes?.map((note, index) => (
        <div key={index} className="record">
          <strong>Engineering review note</strong>
          <p className="pre">{note}</p>
          <small>Published separately from the operating steps.</small>
        </div>
      ))}
    </>
  )
}
function Source({ id }: { id: string }) {
  const { s, show, source } = useApp()
  const t = s.edits?.tickets.find((t) => t.key === id),
    p = s.edits?.pages.find((p) => p.id === id),
    task = s.history.find((h) => h.task === id)
  return (
    <div className="stack">
      <Badge text="Fictional source" />
      <h2>
        {id} · {t?.summary ?? p?.title ?? task?.label}
      </h2>
      {t && (
        <>
          <small>
            {shortDate(t.date, true)} · {t.status} · {t.equipment}
          </small>
          {t.sources.map((x, i) => (
            <div className="record" key={i}>
              <strong>
                {x.kind} · {x.by?.name}
              </strong>
              <p>{x.text}</p>
            </div>
          ))}
          {t.links.map((k) => (
            <button key={k} className="link" onClick={() => source(k)}>
              Linked record · {k}
            </button>
          ))}
        </>
      )}
      {p && (
        <>
          <small>
            {p.equipment} · {p.line} · v{p.version}
          </small>
          <ol>
            {p.steps.map((x, i) => (
              <li className="pre" key={i}>
                {x}
              </li>
            ))}
          </ol>
          <PublishedNotes page={p} />
        </>
      )}
      {task ? (
        <p className="pre">{task.note}</p>
      ) : (
        <button className="btn" onClick={() => show({ type: 'editor', id })}>
          Edit sample record
        </button>
      )}
    </div>
  )
}
function Content({ modal: m }: { modal: Modal }) {
  const { s, go, run, source, show, agent } = useApp()
  const f = s.findings.find((f) => f.id === m.id)
  switch (m.type) {
    case 'range':
    case 'analysis':
      return <Analyze />
    case 'evidence':
      return <Evidence f={f!} />
    case 'review':
      return <Review action={m.action!} f={f!} />
    case 'task':
      return <Task id={m.id!} />
    case 'editor':
      return <Editor id={m.id} />
    case 'source':
      return <Source id={m.id!} />
    case 'entry': {
      const e = s.history.find((h) => h.id === m.id)!
      const current = s.findings.find((f) => f.id === e.target)
      return (
        <div className="stack">
          <Badge text={e.action} />
          <h2>{e.label}</h2>
          <small>
            {stamp(e.at)} · {e.actor} {e.version ? '· v' + e.version : ''}
          </small>
          <p className="pre">{e.note}</p>
          {e.draft && <div className="pre addition">{e.draft}</div>}
          {e.task && (
            <button className="link" onClick={() => source(e.task!)}>
              Open {e.task}
            </button>
          )}
          {current && (
            <button className="btn" onClick={() => go('Discoveries', e.target)}>
              View comparison
            </button>
          )}
        </div>
      )
    }
    case 'tickets':
      return (
        <div>
          {m.id === 'pages'
            ? s.pages.map((p) => (
                <button key={p.id} className="simple-row" onClick={() => source(p.id)}>
                  <ProductIcon />
                  <span className="flex1">
                    {p.id} · {p.title}
                  </span>
                  v{p.version}
                  <ChevronRight size={14} />
                </button>
              ))
            : s.tickets.map((t) => (
                <button key={t.key} className="simple-row" onClick={() => source(t.key)}>
                  <ProductIcon jira />
                  <span className="flex1">
                    {t.key} · {t.summary}
                  </span>
                  <small>{shortDate(t.date)}</small>
                </button>
              ))}
        </div>
      )
    case 'reset':
      return (
        <div className="stack">
          <p>
            Replace your edits and simulated review history with Aozora’s original fictional records?
            Live data is unaffected.
          </p>
          <div className="form-end">
            <button className="btn primary" onClick={() => run({ type: 'reset' })}>
              Reset demo data
            </button>
          </div>
        </div>
      )
    case 'modes':
      return (
        <div className="stack">
          {(['sample', 'live'] as const).map((mode) => (
            <button
              key={mode}
              className="setting mode-choice"
              disabled={!hosted && mode === 'live'}
              onClick={() => run({ type: 'open' }, mode)}
            >
              {mode === 'sample' ? <Database /> : <Cloud />}
              <div className="flex1">
                <strong>{mode === 'sample' ? 'Interactive sample workspace' : 'Live workspace'}</strong>
                <p>
                  {mode === 'sample'
                    ? 'Fictional Aozora data. All tasks and publications are simulated.'
                    : hosted
                      ? 'Use accessible Jira and Confluence records on this site.'
                      : 'Requires a Forge installation in Jira. See SETUP.md.'}
                </p>
              </div>
              {s.mode === mode ? <Check /> : <ChevronRight />}
            </button>
          ))}
        </div>
      )
    case 'account':
      return (
        <div className="stack">
          <ShieldCheck />
          <h2>{s.actor}</h2>
          <p>
            {s.mode === 'sample'
              ? 'Fictional quality engineer with full sample review access.'
              : s.expert
                ? 'Designated reviewer. Live edits also require Confluence page permissions.'
                : 'Analyst. A designated expert must verify each finding and approve publication.'}
          </p>
          <button className="btn" onClick={() => go('Settings')}>
            Workspace settings
          </button>
        </div>
      )
    case 'agent':
      return <ActionPreview initial={f} />
    case 'guide':
      return (
        <div className="stack">
          <p>
            UNWRITTEN compares reported maintenance practices with official procedures. Sample records
            are fictional and non-operational.
          </p>
          <ol>
            <li>Run analysis over the full Aozora workspace.</li>
            <li>Open the CNC-04 comparison and select the amber step to inspect its Jira sources.</li>
            <li>Check the timeline for repeat reports after closure.</li>
            <li>Request expert review, verify the evidence and save a proposed note.</li>
            <li>Approve and preview the amendment or create a review task.</li>
          </ol>
          <p>
            Strong evidence means at least three incidents and two known contributors. Moderate means
            repeated observations. An isolated report or incomplete scope is weak.
          </p>
          <div className="actions">
            <button className="btn primary" onClick={() => go('Discoveries')}>
              Find discoveries
            </button>
            <button className="btn" onClick={() => agent()}>
              Rovo guide
            </button>
            <button className="link" onClick={() => show({ type: 'analysis' })}>
              Run analysis
            </button>
          </div>
        </div>
      )
  }
}
export function Overlays({
  modal: m,
  error,
  close,
}: {
  modal: Modal
  error: string
  close: () => void
}) {
  const titles = {
    trace: 'Incident replay',
    trial: 'Test a change',
    range: 'Analysis date range',
    analysis: 'Run analysis',
    review: m.action ? labels[m.action] : 'Review',
    evidence: 'Finding evidence',
    task: 'Create Jira task',
    agent: 'Rovo action preview',
    guide: 'Workspace guide',
    modes: 'Choose workspace',
    editor: 'Edit sample data',
    source: 'Sample record',
    tickets: m.id === 'pages' ? 'Official procedures' : 'Analyzed tickets',
    entry: 'Audit event',
    account: 'Review access',
    reset: 'Reset demo data',
  }
  const { busy, run, s } = useApp()
  if (m.type === 'trace' || m.type === 'trial') {
    const f = s.findings.find((f) => f.id === m.id)
    if (f) return <Investigation f={f} testing={m.type === 'trial'} close={close} />
  }
  return (
    <Dialog
      title={titles[m.type]}
      sheet={['evidence', 'tickets', 'source', 'entry'].includes(m.type)}
      wide={['review', 'editor', 'agent'].includes(m.type)}
      close={close}
    >
      <div className="dialog-content">
        {error && (
          <Notice>
            {error}{' '}
            <button className="link" onClick={() => run({ type: 'open' })}>
              Refresh workspace
            </button>
          </Notice>
        )}
        <fieldset disabled={busy}>
          <Content modal={m} />
        </fieldset>
      </div>
    </Dialog>
  )
}
