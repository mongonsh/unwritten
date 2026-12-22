import api, { route } from '@forge/api'
import { equipmentIn } from '../core/analysis'
import {
  offset,
  ticketOrder,
  unique,
  type Author,
  type Ticket,
  type Source,
  type Scope,
  UserError,
} from '../core/model'
import { json, needsConsent, request, SourceError } from './http'

type Rich = { type?: string; text?: string; content?: Rich[] }
type Person = { accountId?: string; displayName?: string }
type Comment = { id: string; author?: Person; body: Rich; created: string }
type Comments = { comments: Comment[]; total: number; startAt: number }
type Issue = {
  key: string
  fields: {
    summary: string
    description?: Rich
    creator?: Person
    created: string
    resolutiondate?: string
    statuscategorychangedate?: string
    resolution?: { name: string }
    status: { name: string; statusCategory?: { key: string } }
    labels?: string[]
    comment?: Comments
    issuelinks?: { inwardIssue?: { key: string }; outwardIssue?: { key: string } }[]
  }
}
export function plain(node?: Rich | string): string {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (node.type === 'hardBreak') return '\n'
  return (
    (node.text ?? '') +
    (node.content ?? []).map(plain).join('') +
    (['paragraph', 'heading', 'listItem'].includes(node.type ?? '') ? '\n' : '')
  )
}
function person(p?: Person): Author | undefined {
  if (p?.accountId) return { id: p.accountId, name: p.displayName ?? 'Contributor' }
}
function timestamp(value?: string) {
  if (!value?.includes('T')) return
  const instant = Date.parse(value)
  if (Number.isFinite(instant)) return new Date(instant).toISOString()
}
const linked = (issue: Issue) =>
  (issue.fields.issuelinks ?? []).flatMap((l) => l.inwardIssue?.key ?? l.outwardIssue?.key ?? [])
const fields = [
  'summary',
  'description',
  'creator',
  'created',
  'resolution',
  'resolutiondate',
  'statuscategorychangedate',
  'status',
  'labels',
  'comment',
  'issuelinks',
]
async function search(jql: string, limit: number, warnings: string[]) {
  const issues = new Map<string, Issue>()
  const tokens = new Set<string>()
  let nextPageToken: string | undefined
  for (let page = 0; page < 6 && issues.size < limit; page++) {
    const result: { issues: Issue[]; nextPageToken?: string; isLast?: boolean } = await request(
      'Jira',
      () =>
        api
          .asUser()
          .requestJira(
            route`/rest/api/3/search/jql`,
            json('POST', { jql, fields, maxResults: Math.min(limit - issues.size, 50), nextPageToken }),
          ),
    )
    for (const issue of result.issues) {
      if (issues.has(issue.key))
        warnings.push('Jira results changed during pagination. Refresh and review the source.')
      issues.set(issue.key, issue)
    }
    nextPageToken = result.nextPageToken
    if (!nextPageToken) {
      if (result.isLast === false) warnings.push('Jira pagination incomplete. Narrow the date range.')
      break
    }
    if (tokens.has(nextPageToken)) break
    tokens.add(nextPageToken)
  }
  if (nextPageToken) warnings.push('Jira scan limited. Narrow the date range.')
  return [...issues.values()]
}
export async function loadTickets(scope: Scope, warnings: string[]): Promise<Ticket[]> {
  const dates = `created >= "${scope.from}" AND created < "${offset(scope.to, 1)}"`
  const base = `project = "${scope.project}" AND ${dates} AND summary !~ "UNWRITTEN"`
  const issues = await search(base + ' ORDER BY created DESC, key DESC', 80, warnings)
  const keys = new Set(issues.map((i) => i.key))
  const extra = unique(issues.flatMap(linked)).filter(
    (k) => /^[A-Z][A-Z0-9_]*-\d+$/.test(k) && k.startsWith(scope.project + '-') && !keys.has(k),
  )
  if (extra.length) {
    if (extra.length > 15) warnings.push('Linked record limit reached.')
    issues.push(
      ...(await search(base + ' AND key in (' + extra.slice(0, 15).join(',') + ')', 15, warnings)),
    )
  }
  for (const record of issues) keys.add(record.key)
  const tickets: Ticket[] = []
  let budget = 16
  async function collect(i: Issue) {
    const f = i.fields
    const comments = f.comment?.startAt === 0 ? [...f.comment.comments] : []
    let next = comments.length
    let total = f.comment?.total ?? 1
    try {
      while (next < total) {
        if (--budget < 0) {
          warnings.push('Comment pagination limit reached. Narrow the period.')
          break
        }
        const result = await request<Comments>('Jira comments', () =>
          api
            .asUser()
            .requestJira(route`/rest/api/3/issue/${i.key}/comment?startAt=${next}&maxResults=50`),
        )
        total = result.total
        if (result.startAt !== next || (!result.comments.length && next < total)) {
          warnings.push('Jira comment pagination incomplete. Refresh and review the source.')
          break
        }
        comments.push(...result.comments)
        next += result.comments.length
      }
    } catch (error) {
      if (needsConsent(error)) throw error
      warnings.push('Some Jira comments could not be read.')
    }
    const date = f.created.slice(0, 10)
    const sources: Source[] = [
      { kind: 'Description', text: plain(f.description).trim(), by: person(f.creator), date },
      ...Array.from(new Map(comments.map((c) => [c.id, c])).values(), (c) => ({
        id: c.id,
        kind: 'Comment' as const,
        text: plain(c.body).trim(),
        date: c.created.slice(0, 10),
        by: person(c.author),
      })),
    ]
    if (f.resolution)
      sources.push({ kind: 'Resolution', text: f.resolution.name, date: f.resolutiondate?.slice(0, 10) })
    const ids = equipmentIn(
      [f.summary, ...(f.labels ?? []), ...sources.map((s) => s.text)].join(' '),
    ).filter(
      (id) => !id.startsWith(scope.project + '-') && !id.startsWith('SOP-') && !linked(i).includes(id),
    )
    const equipment =
      ids.length === 1 ? ids[0] : scope.equipment && ids.includes(scope.equipment) ? scope.equipment : ''
    if (!equipment || (scope.equipment && scope.equipment !== equipment)) return
    if (sources.length > 30 || sources.some((s) => s.text.length > 3000))
      warnings.push('Long Jira records truncated.')
    const resolved =
      f.resolutiondate ??
      (f.status.statusCategory?.key === 'done' ? f.statuscategorychangedate : undefined)
    tickets.push({
      key: i.key,
      equipment,
      date,
      summary: f.summary,
      status: f.status.name,
      closed: resolved?.slice(0, 10),
      openedAt: timestamp(f.created),
      closedAt: timestamp(resolved),
      labels: f.labels ?? [],
      sources: sources.slice(0, 30).map((s) => ({ ...s, text: s.text.slice(0, 3000) })),
      links: linked(i).filter((k) => keys.has(k)),
    })
  }
  for (let i = 0; i < issues.length; i += 5) await Promise.all(issues.slice(i, i + 5).map(collect))
  if (issues.length && !tickets.length)
    warnings.push('No unambiguous equipment IDs matched. Specify an equipment ID such as CNC-04.')
  return tickets.sort(ticketOrder)
}
export async function checkTask(key: string) {
  try {
    return !!(
      await request<{ key: string }>('Jira', () =>
        api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary`),
      )
    ).key
  } catch (error) {
    if (needsConsent(error)) throw error
    return false
  }
}
type IssueType = { id: string; name: string; subtask?: boolean }
export async function taskTypeId(project: string) {
  const configured = process.env.UNWRITTEN_TASK_TYPE_ID?.trim()
  let startAt = 0
  for (let page = 0; page < 5; page++) {
    const result = await request<{
      issueTypes?: IssueType[]
      values?: IssueType[]
      total?: number
    }>('Jira', () =>
      api
        .asUser()
        .requestJira(
          route`/rest/api/3/issue/createmeta/${project}/issuetypes?maxResults=100&startAt=${startAt}`,
        ),
    )
    const types = result.issueTypes ?? result.values ?? []
    const task = types.find(
      (t) => !t.subtask && (configured ? t.id === configured : t.name.toLowerCase() === 'task'),
    )
    if (task) return task.id
    startAt += types.length
    if (!types.length || startAt >= (result.total ?? 0)) break
  }
  throw new UserError(
    'Jira Task issue type unavailable. Check create permissions and the issue type configuration.',
  )
}
export async function createTask(
  project: string,
  content: { summary: string; lines: string[] },
  typeId?: string,
) {
  const id = typeId ?? (await taskTypeId(project))
  const description = {
    type: 'doc',
    version: 1,
    content: content.lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
  }
  const response = await request<{ key: string }>(
    'Jira',
    () =>
      api.asUser().requestJira(
        route`/rest/api/3/issue`,
        json('POST', {
          fields: {
            project: { key: project },
            issuetype: { id },
            summary: content.summary,
            description,
          },
        }),
      ),
    true,
  )
  if (!response.key) throw new SourceError(0, 'Jira')
  return response.key
}
