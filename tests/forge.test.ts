import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import api, { NeedsAuthenticationError } from '@forge/api'
import { kvs } from '@forge/kvs'
import { type Command, type Procedure, type Scope } from '../src/core/model'
import { append, proposal } from '../src/core/review'
import { analyze } from '../src/core/analysis'
import { sampleView } from '../src/core/workspace'
import { seed } from '../src/core/sample'
import { request, SourceError } from '../src/live/http'
import { loadTickets, plain } from '../src/live/jira'
import { loadPages, publish, storageText, validateUpdate } from '../src/live/confluence'
import { workspace } from '../src/service'
import { actionHandler } from '../src/agent'
const scope: Scope = {
  project: 'MNT',
  page: '22',
  equipment: 'CNC-04',
  space: '',
  from: '2026-01-01',
  to: '2026-12-01',
}
const storage = '<ol><li>Inspect the batch record</li></ol>'
const page = {
  id: '22',
  title: 'SOP CNC-04',
  status: 'current',
  version: { number: 3 },
  body: { storage: { value: storage } },
  operations: { results: [{ operation: 'update', targetType: 'page' }] },
}
const original: Procedure = {
  id: page.id,
  equipment: 'CNC-04',
  title: page.title,
  version: 3,
  steps: storageText(storage),
  storage,
}
const res = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'Retry-After': '0' } })
function fakeStore(t: TestContext) {
  const store = new Map<string, unknown>()
  t.mock.method(kvs, 'get', async (key: string) => structuredClone(store.get(key)))
  t.mock.method(kvs, 'set', async (key: string, value: unknown, opt?: { keyPolicy: string }) => {
    if (opt?.keyPolicy === 'FAIL_IF_EXISTS' && store.has(key)) throw new Error('exists')
    store.set(key, structuredClone(value))
  })
  t.mock.method(kvs, 'delete', async (key: string) => {
    store.delete(key)
  })
  return store
}
function fakeApi(
  t: TestContext,
  handler: (path: string, method: string, body: Record<string, unknown>) => Response,
) {
  function call(route: { value: string }, opts?: { method: string; body: string }) {
    return Promise.resolve(handler(route.value, opts?.method ?? 'GET', JSON.parse(opts?.body ?? '{}')))
  }
  t.mock.method(api, 'asUser', () => ({ requestJira: call, requestConfluence: call }))
  t.mock.method(api, 'asApp', () => {
    throw new Error('App context is forbidden')
  })
}
function issue(n: number) {
  const date = '2026-01-0' + n
  return {
    key: 'MNT-' + n,
    fields: {
      summary: 'CNC-04 · Dimensional drift',
      created: date,
      status: { name: 'Done' },
      description: 'Inspected the batch record.',
      resolutiondate: date,
      comment: {
        comments: [
          {
            id: String(n),
            body: 'Compared the first piece against the reference sample.',
            created: date,
            author: { accountId: 'acct-' + n, displayName: 'Expert ' + n },
          },
        ],
        total: 1,
        startAt: 0,
      },
      issuelinks: [],
    },
  }
}
test('rate limiting retries bounded reads, never repeats a write, and hides provider errors', async () => {
  let attempts = 0
  const read = await request('Jira', async () => (++attempts === 1 ? res({}, 429) : res('ok')))
  assert.equal(read, 'ok')
  assert.equal(attempts, 2)
  await assert.rejects(
    request(
      'Jira',
      async () => {
        attempts++
        return res('private', 429)
      },
      true,
    ),
    /rate limit/,
  )
  assert.equal(attempts, 3)
  await assert.rejects(
    request('Confluence', async () => res('private', 403)),
    (e: SourceError) => e.code === 403 && !e.message.includes('private'),
  )
})
test('unavailable and restricted pages produce incomplete analysis without exposing excerpts', async (t) => {
  fakeApi(t, (path) => res({ secret: 'restricted' }, path.includes('pages') ? 404 : 403))
  const warnings: string[] = []
  assert.deepEqual(await loadPages(scope, warnings), [])
  assert.match(warnings.join(), /unavailable/)
  await assert.rejects(loadTickets(scope, warnings), /access denied/)
  assert.doesNotMatch(warnings.join(), /restricted excerpt/)
})
test('Jira ADF and Confluence formatting stay plain, XML additions are escaped, original bytes survive', () => {
  assert.equal(
    plain({
      type: 'paragraph',
      content: [{ text: 'Checked the sample.' }, { type: 'hardBreak' }, { text: 'Second record' }],
    }),
    'Checked the sample.\nSecond record\n',
  )
  assert.deepEqual(storageText('<p>Check A &amp; B</p><script>malicious</script><p>Record C</p>'), [
    'Check A & B',
    'Record C',
  ])
  const payload = validateUpdate(original, page, '<tag>&', true)
  assert.equal(payload.body.value, append(storage, '<tag>&'))
  assert.ok(payload.body.value.startsWith(storage))
  assert.match(payload.body.value, /&lt;tag&gt;&amp;/)
  assert.equal(payload.version.number, 4)
  const annotated = append(
    storage,
    'Reported\nCompare the first piece against the reference sample. <tag>',
  )
  assert.deepEqual(storageText(annotated + '<p>Record results.</p>'), [
    ...original.steps,
    'Record results.',
  ])
  assert.throws(
    () => validateUpdate(original, { ...page, version: { number: 4 } }, 'note', true),
    /changed/,
  )
  assert.throws(
    () => validateUpdate(original, { ...page, operations: { results: [] } }, 'note', true),
    /edit permission/,
  )
  assert.throws(() => validateUpdate(original, page, 'note', false), /Confirm/)
})
test('publishing stops before PUT when a Confluence draft exists', async (t) => {
  let writes = 0
  fakeApi(t, (path, method) => {
    if (method === 'PUT') writes++
    return res(path.includes('get-draft=true') ? { ...page, status: 'draft' } : page)
  })
  await assert.rejects(publish(original, 'note', true), /unpublished/)
  assert.equal(writes, 0)
})
test('Jira search tokens and comment pages, space cursors and linked keys', async (t) => {
  const paths: string[] = []
  fakeApi(t, (path, _method, body) => {
    paths.push(path)
    if (path.includes('/search/jql')) {
      const item = issue(1)
      return body.nextPageToken
        ? res({ issues: [issue(2)] })
        : res({
            issues: [
              {
                ...item,
                fields: {
                  ...item.fields,
                  issuelinks: [{ outwardIssue: { key: 'MNT-2' } }],
                  comment: { comments: [], startAt: 0, total: 1 },
                },
              },
            ],
            nextPageToken: 'abc',
          })
    }
    if (path.includes('/comment')) return res(issue(1).fields.comment)
    if (path.includes('spaces?')) return res({ results: [{ id: '3' }] })
    if (path.includes('cursor=')) return res({ results: [{ ...page, id: '31' }] })
    return res({ results: [page], _links: { next: '/wiki/api/v2/spaces/3/pages?cursor=abcd' } })
  })
  const warnings: string[] = []
  const tickets = await loadTickets(scope, warnings)
  assert.equal(tickets.length, 2)
  assert.ok(tickets[0].sources.some((s) => s.kind === 'Comment'))
  assert.deepEqual(tickets[0].links, ['MNT-2'])
  assert.equal((await loadPages({ ...scope, page: '', space: 'PLANT' }, warnings)).length, 2)
  assert.ok(paths.some((p) => p.includes('cursor=abcd')))
  assert.deepEqual(warnings, [])
})
test('mock Forge user-context session handles live review, versioned update, duplicate tasks and later revocation', async (t) => {
  const store = fakeStore(t)
  let access = true,
    created = 0,
    writes = 0
  let current = page
  fakeApi(t, (path, method, body) => {
    if (path.includes('search/jql')) return res({ issues: access ? [issue(1), issue(2), issue(3)] : [] })
    if (path.includes('createmeta')) return res({ issueTypes: [{ id: '7', name: 'Task' }] })
    if (path.endsWith('/issue')) {
      created++
      return res({ key: 'MNT-444' })
    }
    if (path.includes('/issue/MNT-444')) return res({ key: 'MNT-444' })
    if (method === 'PUT') {
      writes++
      assert.deepEqual(body.version, {
        number: 4,
        message: 'UNWRITTEN · Approved engineering review note',
      })
      current = {
        ...current,
        version: { number: 4 },
        body: { storage: { value: (body.body as { value: string }).value } },
      }
    }
    if (path.includes('get-draft=true')) return res({}, 404)
    return res(current)
  })
  const previous = process.env.UNWRITTEN_EXPERTS
  process.env.UNWRITTEN_EXPERTS = 'expert'
  t.after(() => {
    if (previous === undefined) delete process.env.UNWRITTEN_EXPERTS
    else process.env.UNWRITTEN_EXPERTS = previous
  })
  let s = await workspace('expert', { mode: 'live', command: { type: 'run', scope } })
  const f = s.findings.find((f) => f.title.startsWith('Compare'))!
  assert.equal(f.keys.length, 3)
  async function act(command: Command) {
    s = await workspace('expert', { mode: 'live', command, proof: s.proof, revision: s.revision })
  }
  const task = { type: 'task', target: f.id, confirmed: true } as const
  await act(task)
  await assert.rejects(act(task), /already/)
  assert.equal(created, 1)
  for (const action of [
    'Pending review',
    'Verified',
    'Draft created',
    'Approved',
    'Published',
  ] as const) {
    await act({
      type: 'review',
      target: f.id,
      action,
      note: 'Quality approval',
      confirmed: true,
      version: 3,
      draft: proposal(f),
    })
  }
  assert.equal(writes, 1)
  assert.equal(s.pages[0].version, 4)
  assert.deepEqual(s.pages[0].steps, original.steps)
  assert.match(s.pages[0].storage!, /Engineering review note/)
  assert.equal(s.history.at(-1)?.action, 'Published')
  assert.ok(!JSON.stringify([...store.values()]).includes('Compared the first piece'))
  await act({ type: 'open' })
  assert.ok(s.history.some((e) => e.target === f.id && e.action === 'Published'))
  current = { ...current, version: { number: 5 } }
  await act({ type: 'open' })
  assert.ok(s.history.some((e) => e.target === 'archived-' + f.id && e.action === 'Published'))
  assert.ok(!s.history.some((e) => e.target === f.id && e.action === 'Approved'))
  access = false
  await act({ type: 'open' })
  assert.equal(
    s.history.some((e) => e.action === 'Approved'),
    false,
  )
  assert.equal(s.tickets.length, 0)
  await assert.rejects(act(task))
  assert.equal(created, 1)
})
test('live action proofs are scoped to both the actor and the configured project filters', async (t) => {
  fakeStore(t)
  fakeApi(t, (path) => (path.includes('search/jql') ? res({ issues: [issue(1), issue(2)] }) : res(page)))
  const run = (actor: string, from: string) =>
    workspace(actor, { mode: 'live', command: { type: 'run', scope: { ...scope, from } } })
  const first = await run('first', scope.from)
  const other = await run('other', scope.from)
  const changed = await run('first', '2025-12-31')
  assert.notEqual(first.proof, other.proof)
  assert.notEqual(first.proof, changed.proof)
  await assert.rejects(
    workspace('first', {
      mode: 'live',
      revision: changed.revision,
      proof: first.proof,
      command: { type: 'review', action: 'Pending review', target: first.findings[0].id, note: '' },
    }),
    /Sources or decisions changed/,
  )
})
test('a missing Jira comment field and a Link-only Confluence cursor still return all visible evidence', async (t) => {
  const warnings: string[] = []
  fakeApi(t, (path) => {
    if (path.includes('/search/jql'))
      return res({ issues: [{ key: 'MNT-1', fields: { ...issue(1).fields, comment: undefined } }] })
    if (path.includes('/comment')) {
      const startAt = path.includes('startAt=1') ? 1 : 0
      return res({ ...issue(startAt + 1).fields.comment, startAt, total: 2 })
    }
    if (path.includes('spaces?')) return res({ results: [{ id: '3' }] })
    if (path.includes('cursor=next')) return res({ results: [page, { ...page, id: '23' }] })
    const first = res({ results: [page] })
    first.headers.set('Link', '</wiki/api/v2/spaces/3/pages?cursor=next>; rel="next"')
    return first
  })
  const tickets = await loadTickets(scope, warnings)
  assert.deepEqual(
    tickets[0].sources.filter((s) => s.kind === 'Comment').map((s) => s.id),
    ['1', '2'],
  )
  const pages = await loadPages({ ...scope, page: '', space: 'KOBE' }, warnings)
  assert.deepEqual(
    pages.map((p) => p.id),
    ['22', '23'],
  )
  assert.deepEqual(warnings, [])
})
test('a repeated Jira search page cannot inflate evidence or hide an incomplete scan', async (t) => {
  let requests = 0
  fakeApi(t, () => {
    requests++
    return res({ issues: [issue(1)], nextPageToken: 'repeat' })
  })
  const warnings: string[] = []
  const tickets = await loadTickets(scope, warnings)
  assert.equal(tickets.length, 1)
  assert.equal(requests, 2)
  assert.match(warnings.join(), /pagination/)
})
test('live Jira timestamps distinguish overlapping same-day jobs from a true post-closure return', async (t) => {
  function job(key: number, starts: string, ends?: string) {
    return {
      key: 'MNT-' + key,
      fields: {
        ...issue(1).fields,
        created: '2026-01-05T' + starts + ':00.000+0900',
        resolutiondate: ends && '2026-01-05T' + ends + ':00.000+0900',
      },
    }
  }
  fakeApi(t, () =>
    res({ issues: [job(11, '10:30'), job(10, '09:15', '10:20'), job(9, '09:00', '10:00')] }),
  )
  const warnings: string[] = []
  const tickets = await loadTickets(scope, warnings)
  assert.deepEqual(
    tickets.map((t) => t.key),
    ['MNT-9', 'MNT-10', 'MNT-11'],
  )
  assert.equal(tickets[0].date, '2026-01-05')
  assert.equal(tickets[0].openedAt, '2026-01-05T00:00:00.000Z')
  assert.equal(tickets[0].closedAt, '2026-01-05T01:00:00.000Z')
  const report = (issues: typeof tickets) => analyze({ tickets: issues, pages: [original], warnings })
  assert.equal(report(tickets.slice(0, 2)).failures.length, 0)
  assert.equal(report(tickets).failures[0].returns, 1)
  assert.equal(report([tickets[0], { ...tickets[2], openedAt: tickets[0].closedAt }]).failures.length, 0)
})
test('Forge can prompt for consent when a user-context call needs authentication', async (t) => {
  const error = new NeedsAuthenticationError('Authentication Required', 'atlassian')
  const store = fakeStore(t)
  let signedIn = true
  fakeApi(t, (path) => {
    if (path.includes('/search/jql')) return res({ issues: [issue(1)] })
    if (!signedIn) throw error
    return res(page)
  })
  await workspace('reviewer', { mode: 'live', command: { type: 'run', scope } })
  signedIn = false
  await assert.rejects(
    actionHandler('getProcedure')({ mode: 'live' }, { principal: { accountId: 'reviewer' } }),
    (e) => e === error,
  )
  assert.ok(!store.has('lock-project-MNT'))
})
test('parallel Rovo GET actions read the same sample without writes or private identifiers', async (t) => {
  const store = fakeStore(t)
  const context = { principal: { accountId: 'reviewer' } }
  const [findings, failures, tickets] = await Promise.all(
    (['getKnowledgeFindings', 'getRecurringFailures', 'searchMaintenanceIssues'] as const).map((name) =>
      actionHandler(name)({ mode: 'sample', query: 'CNC-04' }, context),
    ),
  )
  assert.equal(store.size, 0)
  assert.ok('result' in findings && 'findings' in findings.result)
  const f = findings.result.findings.find((f) => f.kind === 'Potential missing step')!
  assert.equal(f.incidentCount, 6)
  assert.equal(f.contributors, 4)
  assert.equal(f.pageVersion, 3)
  assert.ok('result' in failures && Array.isArray(failures.result))
  const g = failures.result.find((r) => 'timeline' in r)
  assert.ok(g && 'timeline' in g)
  assert.equal(g.timeline[0].key, 'MNT-102')
  assert.equal(g.timeline.at(-1)?.key, 'MNT-369')
  assert.equal(g.relatedPractices[0].id, f.id)
  const evidence = await actionHandler('getFindingEvidence')({ mode: 'sample', target: f.id }, context)
  assert.ok('result' in evidence && 'taskPreview' in evidence.result)
  assert.match(evidence.result.taskPreview.previewId, /^[a-f0-9]{20}$/)
  assert.doesNotMatch(
    JSON.stringify({ evidence, tickets, findings, failures }),
    /engineer-\d|"proof"|"actor"/,
  )
  const spoofed = await actionHandler('getProcedure')({ mode: 'sample', accountId: 'reviewer' }, {})
  assert.match(spoofed.error!, /Sign in/)
})
test('Rovo requires a current live preview, resolves a paged Task type and creates exactly one references-only task', async (t) => {
  const store = fakeStore(t)
  const context = { principal: { accountId: 'reviewer' } }
  let changed = false,
    preflightFails = true
  const writes: unknown[] = []
  fakeApi(t, (path, method, body) => {
    if (path.includes('/search/jql'))
      return res({ issues: changed ? [issue(1), issue(2), issue(3)] : [issue(1), issue(2)] })
    if (path.includes('createmeta')) {
      if (preflightFails) return res({}, 503)
      const item = path.includes('startAt=1')
        ? { name: 'Task', id: '42' }
        : { name: 'Task', id: '12', subtask: true }
      return res({ issueTypes: [item], total: 2 })
    }
    if (path.endsWith('/issue') && method === 'POST') {
      writes.push(body.fields)
      return res({ key: 'MNT-444' })
    }
    if (path.includes('/issue/MNT-444')) return res({ key: 'MNT-444' })
    return res(page)
  })
  const start = await workspace('reviewer', { mode: 'live', command: { type: 'run', scope } })
  const target = start.findings.find((f) => f.title.startsWith('Compare'))!.id
  const getPreview = async () => {
    const out = await actionHandler('getFindingEvidence')({ mode: 'live', target }, context)
    assert.ok('result' in out && 'taskPreview' in out.result)
    assert.doesNotMatch(JSON.stringify(out), /acct-|<ol>|"proof"/)
    return out.result.taskPreview
  }
  const create = (previewId?: string) =>
    actionHandler('createReviewTask')({ mode: 'live', target, confirmed: true, previewId }, context)
  const older = await getPreview()
  assert.match((await create()).error!, /fresh/)
  changed = true
  assert.match((await create(older.previewId)).error!, /fresh/)
  const current = await getPreview()
  assert.notEqual(current.previewId, older.previewId)
  assert.match((await create(current.previewId)).error!, /request failed/)
  assert.ok(![...store.keys()].some((k) => k.startsWith('task-')))
  preflightFails = false
  const created = await create(current.previewId)
  assert.ok('task' in created)
  assert.equal(created.task, 'MNT-444')
  assert.equal(created.simulated, false)
  assert.match((await create(current.previewId)).error!, /already/)
  assert.equal(writes.length, 1)
  assert.match(JSON.stringify(writes), /"issuetype":\{"id":"42"\}/)
  assert.match(JSON.stringify(writes), /MNT-3/)
  assert.doesNotMatch(JSON.stringify(writes), /Compared the first piece|acct-|Expert /)
})
test('agent actions use account context, exact IDs and confirmed simulated task writes', async (t) => {
  fakeStore(t)
  const sample = sampleView(seed()),
    target = sample.failures[0].id
  const execute = actionHandler('createReviewTask')
  const context = { accountId: 'reviewer' }
  const req = { mode: 'sample', target }
  const denied = await execute(req, context)
  assert.ok('error' in denied)
  const noActor = await execute({ ...req, confirmed: true }, {})
  assert.ok('error' in noActor)
  const ok = await execute({ ...req, confirmed: true }, context)
  assert.ok('task' in ok && ok.simulated && ok.task === 'DEMO-1001')
  const again = await execute({ ...req, confirmed: true }, context)
  assert.ok('error' in again)
  for (const name of [
    'searchMaintenanceIssues',
    'getProcedure',
    'getKnowledgeFindings',
    'getRecurringFailures',
    'getFindingEvidence',
    'draftProcedureAmendment',
  ] as const) {
    const result = await actionHandler(name)({ ...req, target: sample.findings[0].id }, context)
    assert.ok('result' in result)
  }
  assert.ok(
    !(await workspace('another-user', { mode: 'sample', command: { type: 'open' } })).history.some(
      (h) => h.task,
    ),
  )
})
