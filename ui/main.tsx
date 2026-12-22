import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronsUpDown,
  CircleHelp,
  ClipboardCheck,
  Clock3,
  Database,
  Factory,
  History,
  LayoutDashboard,
  LoaderCircle,
  MapPin,
  Menu,
  Network,
  PanelLeft,
  Play,
  ScanSearch,
  Settings,
  TriangleAlert,
  X,
} from 'lucide-react'
import { token } from '@atlaskit/tokens'
import { type Snapshot, type Command, type Finding, type Mode, UserError } from '../src/core/model'
import { load, start, ask, openSource, hosted, portable } from './api'
import {
  AppContext,
  ago,
  initials,
  Notice,
  routes,
  shortDate,
  stamp,
  type Modal,
  type Route,
  type UI,
  Empty,
  FindingRow,
} from './common'
import { Overview, metrics } from './Overview'
import { Detail, Discoveries, Failures, KnowledgeMap, HistoryPage, SettingsPage } from './Pages'
import { Overlays } from './Overlays'
import './style.css'
const icons = [LayoutDashboard, ScanSearch, Activity, Network, ClipboardCheck, History, Settings]
const intros = [
  '',
  'Compare reported maintenance practices with official procedures.',
  'Trace problems that return after a recorded resolution.',
  'Explore how equipment, practices and sources are connected.',
  'Verify evidence, review amendments and approve changes.',
  'Review decisions and analysis events in this workspace.',
  'Manage your analysis scope and data sources.',
]
function App() {
  const [s, set] = useState<Snapshot>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [collapsed, collapse] = useState(false),
    [mobile, menu] = useState(false)
  const [page, setPage] = useState<Route>('Overview'),
    [id, select] = useState<string>(),
    [filter, change] = useState('')
  const [modal, show] = useState<Modal | null>(null),
    [message, toast] = useState({ msg: '', bad: false })
  const issue = useRef<string>(undefined)
  const main = useRef<HTMLElement>(null)
  const [, tick] = useState(0)
  useEffect(() => {
    if (portable) toast({ msg: 'Offline sample · Reload to reset all changes.', bad: false })
  }, [])
  const notify = (msg: string, bad = false) => toast({ msg, bad })
  useEffect(() => {
    if (message.msg) {
      const t = setTimeout(() => toast({ msg: '', bad: false }), 5000)
      return () => clearTimeout(t)
    }
  }, [message])
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [])
  const navigate: UI['go'] = (route, id, filter = '') => {
    setPage(route)
    select(id)
    change(filter)
    menu(false)
    show(null)
    setError('')
    main.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }
  // Never redisplay evidence or review decisions from a stale live snapshot.
  async function fresh(then: () => void) {
    if (busy) return
    if (s?.mode !== 'live' || !s.scope.project) {
      then()
      return
    }
    setBusy(true)
    try {
      const data = await load({ mode: 'live', command: { type: 'open' } })
      set(data)
      if (
        s.proof !== data.proof ||
        s.revision !== data.revision ||
        s.expert !== data.expert ||
        JSON.stringify(s.history) !== JSON.stringify(data.history)
      ) {
        navigate('Overview')
        notify('Sources or access changed. Review the refreshed results.', true)
      } else then()
    } catch (e) {
      set(undefined)
      show(null)
      setError(
        e instanceof UserError ? e.message : 'Cannot verify current access. Refresh and try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  const go: UI['go'] = (route, id, filter) => {
    void fresh(() => navigate(route, id, filter))
  }
  const run: UI['run'] = async (command: Command, mode: Mode = s?.mode ?? 'sample') => {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      const data = await load({ mode, command, revision: s?.revision, proof: s?.proof })
      set(data)
      if (mode !== s?.mode || ['run', 'reset'].includes(command.type)) navigate('Overview')
      show(null)
      if (command.type !== 'open')
        notify(
          command.type === 'task'
            ? (mode === 'sample' ? 'Sample task ' : 'Created ') + data.history.at(-1)?.task
            : command.type === 'review'
              ? command.action + ' · Decision recorded'
              : command.type === 'reset'
                ? 'Sample data restored'
                : command.type === 'edit'
                  ? 'Sample updated and reanalyzed'
                  : (data.warnings.length ? 'Analysis incomplete · ' : 'Analysis complete · ') + data.tickets.length + ' tickets reviewed',
        )
      return true
    } catch (e) {
      setError(
        e instanceof UserError
          ? e.message
          : 'Could not load this workspace. Refresh to check your access.',
      )
      return false
    } finally {
      setBusy(false)
    }
  }
  const init = async () => {
    try {
      const context = await start()
      issue.current = context.issue
      await run({ type: 'open' }, context.mode)
    } catch {
      setError('Could not open the workspace. Check the Forge installation.')
    }
  }
  useEffect(() => {
    void init()
  }, [])
  const source = (key: string, comment?: string) => {
    if (s?.mode === 'sample') {
      show({ type: 'source', id: key })
      return
    }
    const path = /^\d+$/.test(key)
      ? '/wiki/pages/viewpage.action?pageId=' + key
      : '/browse/' + key + (comment ? '?focusedCommentId=' + encodeURIComponent(comment) : '')
    void openSource(path).catch(() => notify('Unable to open the source.', true))
  }
  const agent = (f?: Finding) => {
    if (!hosted) {
      show({ type: 'agent', id: f?.id })
      return
    }
    void ask(
      f
        ? `Show the evidence for ${s?.mode} finding ${f.id}. Separate observations from interpretation.`
        : `Which ${s?.mode} maintenance practices are missing from our SOPs? Cite the evidence.`,
    ).catch((e) =>
      notify(e instanceof UserError ? e.message : 'Open Unwritten from Rovo Chat in Jira.', true),
    )
  }
  if (!s)
    return error ? (
      <Empty title="Workspace unavailable">
        <p>{error}</p>
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
        {!issue.current && (
          <button className="btn" onClick={() => run({ type: 'open' }, 'sample')}>
            Open sample
          </button>
        )}
      </Empty>
    ) : (
      <div className="skeleton" aria-label="Loading workspace">
        <i />
        <i />
        <i />
        <i />
      </div>
    )
  const sample = s.mode === 'sample'
  const finding = s.findings.find(
    (f) => f.id === id && (!issue.current || f.keys.includes(issue.current)),
  )
  const current = page === 'Discoveries' && finding ? 'Procedure comparison' : page
  const nav = (i: number) => {
    const Icon = icons[i],
      route = routes[i]
    return (
      <button
        key={route}
        title={route}
        className={page === route ? 'selected' : ''}
        aria-current={page === route ? 'page' : undefined}
        onClick={() => go(route)}
      >
        <Icon size={18} />
        <span>{route}</span>
        {i === 4 && metrics(s)[4] > 0 && <b>{metrics(s)[4]}</b>}
      </button>
    )
  }
  const overlay = modal && (
    <Overlays
      key={modal.type + modal.id + modal.action}
      modal={modal}
      error={error}
      close={() => {
        if (!busy) {
          show(null)
          setError('')
        }
      }}
    />
  )
  const context = {
    s,
    go,
    run,
    show: (m: Modal | null) => {
      setError('')
      if (m && ['review', 'evidence', 'tickets', 'entry', 'task', 'trace', 'trial'].includes(m.type))
        void fresh(() => show(m))
      else show(m)
    },
    busy,
    notify,
    source,
    agent,
  }
  const feedback = (
    <>
      {busy && (
        <div className="progress" role="status">
          <LoaderCircle size={16} className="spin" />
          Working…
        </div>
      )}
      {message.msg && (
        <div className={'toast ' + (message.bad ? 'err' : '')} role="status">
          {message.bad ? <TriangleAlert size={17} /> : <Check size={17} />}
          {message.msg}
        </div>
      )}
    </>
  )
  if (issue.current) {
    const items = s.findings.filter((f) => f.keys.includes(issue.current!))
    return (
      <AppContext.Provider value={context}>
        <div className="issue-panel">
          {finding ? (
            <Detail f={finding} />
          ) : items.length ? (
            items.map((f) => <FindingRow key={f.id} item={f} />)
          ) : (
            <Empty title="No matching findings">
              <p>Run a live analysis that includes {issue.current} from Apps → UNWRITTEN.</p>
              <button className="btn" onClick={() => run({ type: 'open' })}>
                Refresh
              </button>
            </Empty>
          )}
          {error && <Notice>{error}</Notice>}
          {overlay}
          {feedback}
        </div>
      </AppContext.Provider>
    )
  }
  return (
    <AppContext.Provider value={context}>
      <div className={'shell ' + (collapsed ? 'collapsed ' : '') + (mobile ? 'mobile-open' : '')}>
        {mobile && (
          <button className="scrim" aria-label="Close navigation" onClick={() => menu(false)} />
        )}
        <aside className="sidebar">
          <button className="brand" onClick={() => go('Overview')}>
            <img alt="" src="./mark.svg" />
            <span>UNWRITTEN</span>
          </button>
          <nav aria-label="Application">
            <small>Workspace</small>
            {[0, 1, 2, 3].map(nav)}
            <small>Management</small>
            {[4, 5, 6].map(nav)}
          </nav>
          <div className="sidebar-end">
            <button className="help-row" title="Judge guide" onClick={() => show({ type: 'guide' })}>
              <BookOpen size={18} />
              <span>{sample ? 'Demo guide' : 'Workspace guide'}</span>
            </button>
            <button
              className="profile"
              title="Current reviewer"
              onClick={() => show({ type: 'account' })}
            >
              <span className="avatar">{sample ? initials(s.actor) : 'U'}</span>
              <span className="flex1">
                <strong>{sample ? s.actor : 'Atlassian user'}</strong>
                <small>{s.expert ? 'Quality engineer' : 'Analyst'}</small>
              </span>
              <ChevronsUpDown size={15} />
            </button>
          </div>
        </aside>
        <main ref={main}>
          <header className="topbar">
            <button
              className="icon desktop"
              aria-label="Toggle sidebar"
              onClick={() => collapse(!collapsed)}
            >
              <PanelLeft size={18} />
            </button>
            <button className="icon mobile" aria-label="Open navigation" onClick={() => menu(true)}>
              <Menu />
            </button>
            <i className="divider" />
            <Factory size={17} />
            <strong>
              {sample ? 'Aozora Precision Manufacturing' : s.scope.project || 'Jira workspace'}
            </strong>
            {sample && (
              <span className="location">
                <MapPin size={14} />
                Kobe, Japan
              </span>
            )}
            <div className="spacer" />
            <button
              className={'mode-switch ' + (sample ? '' : 'live')}
              onClick={() => show({ type: 'modes' })}
            >
              <Database size={14} />
              {sample ? 'Sample' : 'Live'}
              <span> workspace</span>
              <ChevronDown size={14} />
            </button>
            <i className="divider" />
            <button className="icon" aria-label="Help" onClick={() => show({ type: 'guide' })}>
              <CircleHelp size={19} />
            </button>
          </header>
          <div className="content">
            {!finding && (
              <div className="page-heading">
                <div>
                  <h1>{current}</h1>
                  {page === 'Overview' ? (
                    <button
                      className="last-run"
                      onClick={() => run({ type: 'open' })}
                      title={stamp(s.analyzed) + ' · Refresh workspace'}
                    >
                      <Clock3 size={14} />
                      Last analyzed <span>{ago(s.analyzed)}</span>
                    </button>
                  ) : (
                    <p>{intros[routes.indexOf(page)]}</p>
                  )}
                </div>
                <div className="actions">
                  {page === 'Overview' && (
                    <button className="btn date" onClick={() => show({ type: 'range' })}>
                      <CalendarDays size={16} />
                      {shortDate(s.scope.from)} – {shortDate(s.scope.to, true)}
                      <ChevronDown size={14} />
                    </button>
                  )}
                  {['Overview', 'Discoveries', 'Recurring Failures'].includes(page) ? (
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() => show({ type: 'analysis' })}
                    >
                      <Play size={15} fill="currentColor" />
                      Run analysis
                    </button>
                  ) : page === 'Review Queue' ? (
                    <button className="btn" onClick={() => run({ type: 'open' })}>
                      Refresh queue
                    </button>
                  ) : null}
                </div>
              </div>
            )}
            {error && !modal && (
              <Notice>
                {error}{' '}
                <button className="link" onClick={() => run({ type: 'open' })}>
                  Refresh
                </button>
                <button className="icon" onClick={() => setError('')} aria-label="Dismiss error">
                  <X size={14} />
                </button>
              </Notice>
            )}
            {s.warnings.length > 0 && (
              <Notice>
                <strong>Incomplete analysis. </strong>
                {s.warnings.join(' ')}
              </Notice>
            )}
            {page === 'Overview' ? (
              <Overview />
            ) : page === 'Discoveries' && finding ? (
              <Detail f={finding} />
            ) : page === 'Discoveries' || page === 'Review Queue' ? (
              <Discoveries key={page + filter} review={page === 'Review Queue'} initial={filter} />
            ) : page === 'Recurring Failures' ? (
              <Failures initial={id} />
            ) : page === 'Knowledge Map' ? (
              <KnowledgeMap />
            ) : page === 'History' ? (
              <HistoryPage />
            ) : (
              <SettingsPage />
            )}
          </div>
        </main>
        {overlay}
        {feedback}
      </div>
    </AppContext.Provider>
  )
}
document.documentElement.style.setProperty('--blue', token('color.background.brand.bold', '#0C66E4'))
createRoot(document.getElementById('root')!).render(<App />)
