import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Factory,
  FileText,
  GitCompareArrows,
  Layers,
  Network,
  ScanSearch,
  SquareDashed,
  TriangleAlert,
  Workflow,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  type Stage,
  type Command,
  type Finding,
  type Mode,
  type Snapshot,
  type Kind,
} from '../src/core/model'
import { stage } from '../src/core/review'
export const routes = [
  'Overview',
  'Discoveries',
  'Recurring Failures',
  'Knowledge Map',
  'Review Queue',
  'History',
  'Settings',
] as const
export type Route = (typeof routes)[number]
export type Overlay =
  | 'trace'
  | 'trial'
  | 'analysis'
  | 'modes'
  | 'guide'
  | 'agent'
  | 'evidence'
  | 'task'
  | 'review'
  | 'source'
  | 'reset'
  | 'editor'
  | 'account'
  | 'entry'
  | 'range'
  | 'tickets'
export type Modal = { type: Overlay; id?: string; action?: Exclude<Stage, 'Detected'>; sheet?: boolean }
export type UI = {
  s: Snapshot
  go: (route: Route, id?: string, filter?: string) => void
  show: (m: Modal | null) => void
  run: (c: Command, mode?: Mode) => Promise<boolean>
  busy: boolean
  notify: (msg: string, bad?: boolean) => void
  source: (id: string, comment?: string) => void
  agent: (f?: Finding) => void
}
export const AppContext = createContext<UI>(null!)
export const useApp = () => useContext(AppContext)
export const shortDate = (value: string, year = false) =>
  value
    ? new Date(value.length === 10 ? value + 'T12:00:00' : value).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: year ? 'numeric' : undefined,
      })
    : '—'
export const stamp = (value: string) =>
  value
    ? new Date(value).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'No analysis yet'
export function ago(iso: string) {
  if (!iso) return 'Never'
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000)
  return minutes < 1
    ? 'Just now'
    : minutes < 60
      ? minutes + 'm ago'
      : minutes < 1440
        ? Math.floor(minutes / 60) + 'h ago'
        : shortDate(iso, true)
}
export const initials = (name: string) =>
  name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
const styles: Partial<Record<Kind | Stage, string>> = {
  'Potential missing step': 'amber',
  'Conflicting instruction': 'red',
  'Recurring workaround': 'blue',
  'Outdated procedure': 'red',
  'Already documented': 'teal',
  Verified: 'teal',
  'Pending review': 'blue',
  'Draft created': 'blue',
  Approved: 'green',
  Published: 'green',
  Rejected: 'red',
}
export function Badge({ text, full = false }: { text: string; full?: boolean }) {
  return (
    <span className={'badge ' + (styles[text as Kind] ?? 'gray')}>
      <i />
      {!full && text === 'Potential missing step'
        ? 'Missing step'
        : !full && text === 'Recurring workaround'
          ? 'Workaround'
          : text}
    </span>
  )
}
export function Unit({ id }: { id: string }) {
  const Icon =
    (
      {
        CNC: ScanSearch,
        PRESS: Layers,
        ROBOT: Workflow,
        CONVEYOR: Network,
        INSPECTION: SquareDashed,
        PACKAGING: ClipboardList,
      } as Record<string, LucideIcon>
    )[id.split('-')[0]] ?? Factory
  return (
    <span className="unit">
      <Icon size={19} />
    </span>
  )
}
export function Empty({
  title,
  children,
  icon: Icon = ScanSearch,
}: {
  title: string
  children?: ReactNode
  icon?: LucideIcon
}) {
  return (
    <div className="empty">
      <Icon size={28} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function PanelTitle({
  title,
  action,
  onClick,
  children,
}: {
  title: string
  action?: string
  onClick?: () => void
  children?: ReactNode
}) {
  return (
    <div className="panel-title">
      <h2>{title}</h2>
      {children}
      {action && (
        <button className="link" onClick={onClick}>
          {action}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  )
}
export function FindingRow({ item: f, review = false }: { item: Finding; review?: boolean }) {
  const { s, go } = useApp()
  return (
    <button className="finding-row" onClick={() => go('Discoveries', f.id)}>
      <Unit id={f.equipment} />
      <span className="flex1">
        <strong>{f.title}</strong>
        <small>
          {f.equipment}
          <b>·</b>
          {f.keys.length} incident{f.keys.length === 1 ? '' : 's'}
          <b>·</b>
          {f.authors.length || 'Unknown'} contributor{f.authors.length === 1 ? '' : 's'}
        </small>
      </span>
      <Badge text={review ? stage(s.history, f.id) : f.kind} />
      <ChevronRight size={16} />
    </button>
  )
}
export function Notice({ children, good = false }: { children: ReactNode; good?: boolean }) {
  return (
    <div className={'notice ' + (good ? 'good' : '')}>
      {good ? <CircleCheck /> : <TriangleAlert />}
      <div>{children}</div>
    </div>
  )
}
export function Dialog({
  title,
  children,
  immersive = false,
  wide = false,
  sheet = false,
  close,
}: {
  title: string
  children: ReactNode
  immersive?: boolean
  wide?: boolean
  sheet?: boolean
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={immersive ? 'immersive' : sheet ? 'sheet' : wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby="dialog-title"
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-head">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function ProductIcon({ jira = false }: { jira?: boolean }) {
  return jira ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#1868db" aria-hidden>
      <path d="M2 14h8v8a4 4 0 0 1-4-4 4 4 0 0 1-4-4Zm5-6h9v9a4 4 0 0 1-4-4 5 5 0 0 1-5-5ZM12 2h10v10a5 5 0 0 1-5-5 5 5 0 0 1-5-5Z" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#1868db" aria-hidden>
      <path d="M1 16c4-6 6-6 12-3s6 3 8-1l2 5c-3 6-6 5-12 2s-6-3-8 1Z" />
      <path transform="rotate(180 12 12)" d="M1 16c4-6 6-6 12-3s6 3 8-1l2 5c-3 6-6 5-12 2s-6-3-8 1Z" />
    </svg>
  )
}
export const topicIcon = { procedure: FileText, practice: Wrench, compare: GitCompareArrows }
