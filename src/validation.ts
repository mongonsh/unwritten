import { z } from 'zod'
import { gap, UserError, type Request } from './core/model'
const text = (n: number) =>
  z
    .string()
    .trim()
    .max(n)
    .refine((t) => !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(t))
const key = z.string().regex(/^[A-Z][A-Z0-9_]{0,29}$/)
const scope = z
  .object({
    project: key,
    equipment: z.string().regex(/^([A-Z][A-Z0-9]{1,19}-\d{1,8})?$/),
    from: z.iso.date(),
    to: z.iso.date(),
    space: z.string().regex(/^[a-zA-Z0-9_~-]{0,60}$/),
    page: z.string().regex(/^(\d{1,24}|SOP-\d+)?$/),
  })
  .refine((s) => (s.page || s.space) && s.to >= s.from && gap(s.from, s.to) <= 366)
const target = text(340)
const source = z.object({ kind: z.enum(['Description', 'Resolution', 'Comment']), text: text(1800) })
const ticket = z.object({ key: text(40), summary: text(220), sources: z.array(source).max(12) })
const page = z.object({ id: text(40), steps: z.array(text(600).refine(Boolean)).min(1).max(30) })
const schema = z.object({
  mode: z.enum(['sample', 'live']),
  revision: z.number().int().nonnegative().optional(),
  proof: text(80).optional(),
  command: z.discriminatedUnion('type', [
    z.object({ type: z.literal('open') }),
    z.object({ type: z.literal('run'), scope }),
    z.object({ type: z.literal('reset') }),
    z.object({ type: z.literal('edit'), ticket: ticket.optional(), page: page.optional() }),
    z.object({
      type: z.literal('review'),
      target,
      action: z.enum([
        'Pending review',
        'Verified',
        'Draft created',
        'Approved',
        'Published',
        'Rejected',
        'Dismissed',
        'Already documented',
      ]),
      note: text(1200),
      draft: text(2400).optional(),
      version: z.number().int().positive().optional(),
      confirmed: z.boolean().optional(),
    }),
    z.object({ type: z.literal('task'), target, confirmed: z.literal(true) }),
  ]),
})
export function parseRequest(data: unknown): Request {
  const result = schema.safeParse(data)
  if (!result.success)
    throw new UserError(
      'Invalid request. Check the project, equipment, dates (up to one year) and source fields.',
    )
  const { mode, command: c } = result.data
  if (
    mode === 'live' &&
    (c.type === 'reset' ||
      c.type === 'edit' ||
      (c.type === 'run' && !!c.scope.page && !/^\d+$/.test(c.scope.page)))
  )
    throw new UserError('Invalid operation for the live workspace.')
  // The sample editor accepts only the mutable fields and always merges them into a known record.
  return result.data
}
export const agentInput = z.object({
  mode: z.enum(['sample', 'live']),
  query: text(150).optional(),
  target: target.optional(),
  confirmed: z.boolean().optional(),
  previewId: z
    .string()
    .regex(/^[0-9a-f]{20}$/)
    .optional(),
})
