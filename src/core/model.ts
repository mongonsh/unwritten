export type Mode = 'sample' | 'live'
export type Scope = {
  project: string
  equipment: string
  from: string
  to: string
  space: string
  page: string
}
export interface Author {
  id: string
  name: string
}
export interface Source {
  kind: 'Description' | 'Comment' | 'Resolution'
  text: string
  by?: Author
  date?: string
  id?: string
}
export interface Ticket {
  key: string
  equipment: string
  summary: string
  date: string
  closed?: string
  // Calendar dates drive reporting. Jira also supplies instants for ordering same-day events.
  openedAt?: string
  closedAt?: string
  status: string
  labels: string[]
  links: string[]
  sources: Source[]
}
export const ticketOrder = (a: Ticket, b: Ticket) =>
  (a.openedAt ?? a.date).localeCompare(b.openedAt ?? b.date) ||
  a.key.localeCompare(b.key, 'en', { numeric: true })
export interface Procedure {
  id: string
  title: string
  version: number
  equipment: string
  steps: string[]
  // Published sample addenda remain visible, outside the operating instructions.
  reviewNotes?: string[]
  line?: string
  storage?: string
}
export interface Dataset {
  tickets: Ticket[]
  pages: Procedure[]
  warnings: string[]
}
export const kinds = [
  'Potential missing step',
  'Conflicting instruction',
  'Outdated procedure',
  'Recurring workaround',
  'Insufficient evidence',
  'Already documented',
] as const
export type Kind = (typeof kinds)[number]
export interface Evidence extends Source {
  key: string
  position: number
  condition?: string
}
export interface Finding {
  id: string
  equipment: string
  title: string
  kind: Kind
  evidence: Evidence[]
  keys: string[]
  authors: Author[]
  pageId?: string
  match: number
  position: number
  strength: 'Strong' | 'Moderate' | 'Weak'
  explanation: string
  question: string
  next: string
}
export interface Failure {
  id: string
  equipment: string
  title: string
  keys: string[]
  intervals: number[]
  returns: number
  repairs: string[]
  unverified: string[]
  related: string[]
}
export interface Report extends Dataset {
  findings: Finding[]
  failures: Failure[]
}
export const stages = [
  'Detected',
  'Pending review',
  'Verified',
  'Draft created',
  'Approved',
  'Published',
] as const
export type Stage = (typeof stages)[number] | 'Rejected' | 'Dismissed' | 'Already documented'
export type EventKind = Exclude<Stage, 'Detected'> | 'Task created' | 'Analysis run' | 'Record edited'
export interface Entry {
  id: string
  target: string
  action: EventKind
  at: string
  actor: string
  note: string
  version?: number
  draft?: string
  task?: string
  proof?: string
  label: string
}
export interface State {
  scope: Scope
  history: Entry[]
  analyzed: string
  revision: number
}
export interface Demo extends State {
  data: Dataset
}
export interface Snapshot extends Report, State {
  mode: Mode
  actor: string
  expert: boolean
  edits?: Dataset
  proof?: string
  issue?: string
}
export type Command =
  | { type: 'open' }
  | { type: 'run'; scope: Scope }
  | { type: 'reset' }
  | {
      type: 'edit'
      ticket?: Pick<Ticket, 'summary' | 'key' | 'sources'>
      page?: Pick<Procedure, 'id' | 'steps'>
    }
  | {
      type: 'review'
      target: string
      action: Exclude<Stage, 'Detected'>
      note: string
      draft?: string
      confirmed?: boolean
      version?: number
    }
  | { type: 'task'; target: string; confirmed: boolean }
export type Request = { mode: Mode; command: Command; revision?: number; proof?: string }
export class UserError extends Error {}
export const unique = <T>(items: T[]) => [...new Set(items)]
export const isoDay = (date = new Date()) => date.toISOString().slice(0, 10)
export const offset = (day: string, amount: number) =>
  isoDay(new Date(Date.parse(day) + amount * 86400000))
export const gap = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
export const defaultScope = (to = isoDay()): Scope => ({
  project: '',
  equipment: '',
  from: offset(to, -89),
  to,
  space: '',
  page: '',
})
