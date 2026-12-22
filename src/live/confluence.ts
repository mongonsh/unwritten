import api, { route } from '@forge/api'
import { Parser } from 'htmlparser2'
import { equipmentIn } from '../core/analysis'
import { append, checkPublication } from '../core/review'
import { type Scope, type Procedure, UserError } from '../core/model'
import { json, needsConsent, request, SourceError } from './http'

type Page = {
  id: string
  status: string
  title: string
  version: { number: number }
  body?: { storage?: { value: string } }
  operations?: { results: { operation: string; targetType: string }[] }
}
export function storageText(xml: string) {
  const blocks = /^(p|li|tr|td|div|br|h[1-6])$/
  let result = '',
    hidden = 0
  const parser = new Parser(
    {
      onopentag(name) {
        if (hidden || /^(script|style|ac:structured-macro|ac:adf-extension)$/.test(name)) hidden++
        if (!hidden && blocks.test(name)) result += '\n'
      },
      onclosetag(name) {
        if (hidden) hidden--
        else if (blocks.test(name)) result += '\n'
      },
      ontext(text) {
        if (!hidden) result += text
      },
    },
    { decodeEntities: true },
  )
  // append() writes a heading and a single paragraph of escaped text with line
  // breaks. A reported practice inside that note is never a procedure step.
  parser.end(
    xml.replace(
      /<h3(?:\s[^>]*)?>\s*Engineering review note\s*<\/h3>\s*<p(?:\s[^>]*)?>(?:[^<]|<br\b[^>]*>)*<\/p>/gi,
      '\n',
    ),
  )
  return result
    .split(/\n/)
    .map((x) => x.trim().replace(/^\d+[.)]\s*/, ''))
    .filter(Boolean)
}
async function readPage(id: string, draft = false) {
  return request<Page>('Confluence', () =>
    api
      .asUser()
      .requestConfluence(
        route`/wiki/api/v2/pages/${id}?body-format=storage&include-operations=true&get-draft=${String(draft)}`,
      ),
  )
}
export async function loadPages(scope: Scope, warnings: string[]): Promise<Procedure[]> {
  const pages: Procedure[] = []
  const add = (page: Page) => {
    if (pages.some((p) => p.id === page.id)) return
    const body = page.body?.storage?.value
    if (!body || page.status !== 'current') {
      warnings.push('A procedure has no readable current text.')
      return
    }
    const storage = body.slice(0, 60000)
    const steps = storageText(storage)
    const ids = equipmentIn(page.title + ' ' + steps.join(' ')).filter(
      (x) => !x.startsWith('SOP-') && !x.startsWith(scope.project + '-'),
    )
    const equipment =
      scope.page && scope.equipment && (!ids.length || ids.includes(scope.equipment))
        ? scope.equipment
        : ids.length === 1
          ? ids[0]
          : ''
    if (!equipment) {
      warnings.push('A procedure has ambiguous equipment. Select a page and equipment together.')
      return
    }
    if (scope.equipment && equipment !== scope.equipment) return
    if (body.length > 60000 || !steps.length || /<ac:(structured-macro|adf-extension)\b/.test(body))
      warnings.push(
        'A procedure contains unsupported or oversized content. Review the original in Confluence.',
      )
    pages.push({
      id: page.id,
      title: page.title,
      equipment,
      steps,
      version: page.version.number,
      storage,
    })
  }
  try {
    if (scope.page) add(await readPage(scope.page))
    else {
      const spaces = await request<{ results: { id: string }[] }>('Confluence', () =>
        api.asUser().requestConfluence(route`/wiki/api/v2/spaces?keys=${scope.space}`),
      )
      const id = spaces.results[0]?.id
      if (!id) throw new SourceError(404, 'Confluence space')
      const params = new URLSearchParams({ 'body-format': 'storage', status: 'current', limit: '20' })
      const cursors = new Set<string>()
      for (let n = 0; n < 4; n++) {
        let nextLink: string | undefined
        const batch = await request<{ results: Page[]; _links?: { next?: string } }>(
          'Confluence',
          () => api.asUser().requestConfluence(route`/wiki/api/v2/spaces/${id}/pages?${params}`),
          false,
          (headers) => {
            nextLink = headers.get('Link')?.match(/<([^>]+)>\s*;\s*rel="?next"?/i)?.[1]
          },
        )
        for (const p of batch.results)
          if (/\b(sop|procedure|standard operating procedure)\b/i.test(p.title)) add(p)
        const next = batch._links?.next ?? nextLink
        if (!next) break
        const cursor = new URL(next, 'https://example.invalid').searchParams.get('cursor')
        if (!cursor || cursors.has(cursor) || n === 3) {
          warnings.push('Procedure pagination incomplete. Select a page.')
          break
        }
        cursors.add(cursor)
        params.set('cursor', cursor)
      }
    }
  } catch (err) {
    if (needsConsent(err)) throw err
    warnings.push(
      err instanceof UserError
        ? err.message
        : 'Confluence unavailable. Check the optional app connection.',
    )
  }
  if (!pages.length)
    warnings.push('No readable SOP in scope. Use a page ID or an SOP title containing the equipment ID.')
  return pages
}
export function validateUpdate(original: Procedure, page: Page, draft: string, confirmed: boolean) {
  checkPublication(original, page.version.number, confirmed)
  if (
    page.status !== 'current' ||
    page.id !== original.id ||
    page.body?.storage?.value !== original.storage ||
    original.title !== page.title ||
    !original.storage
  )
    throw new UserError('Procedure changed. Refresh and review again.')
  if (!page.operations?.results?.some((o) => o.operation === 'update' && o.targetType === 'page'))
    throw new UserError('Confluence edit permission unavailable. Create a Jira documentation task.')
  return {
    id: page.id,
    title: page.title,
    status: 'current',
    body: { representation: 'storage', value: append(original.storage, draft) },
    version: {
      number: page.version.number + 1,
      message: 'UNWRITTEN · Approved engineering review note',
    },
  }
}
export async function publish(original: Procedure, draft: string, confirmed: boolean) {
  const page = await readPage(original.id)
  const payload = validateUpdate(original, page, draft, confirmed)
  try {
    const pending = await readPage(original.id, true)
    if (
      pending.status !== 'current' ||
      pending.id !== page.id ||
      pending.title !== page.title ||
      pending.version?.number !== original.version ||
      pending.body?.storage?.value !== original.storage
    )
      throw new UserError(
        'An unpublished document change exists. Resolve it in Confluence or create a Jira task.',
      )
  } catch (e) {
    if (!(e instanceof SourceError && e.code === 404)) throw e
  }
  const updated = await request<Page>(
    'Confluence',
    () => api.asUser().requestConfluence(route`/wiki/api/v2/pages/${original.id}`, json('PUT', payload)),
    true,
  )
  if (updated.version?.number !== payload.version.number)
    throw new UserError('Check the page version in Confluence before continuing.')
  return payload.body.value
}
