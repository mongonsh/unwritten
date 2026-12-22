import { createHash } from 'node:crypto'
import { kvs } from '@forge/kvs'
import { UserError } from './core/model'
// Forge storage and REST responses need not retain the order of object properties.
// Array order remains significant for procedure steps, evidence and task previews.
export function digest(obj: unknown) {
  const serialized = JSON.stringify(obj, (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, value[key]]),
        )
      : value,
  )
  return createHash('sha256').update(serialized).digest('hex')
}
export const release = (key: string) => kvs.delete(key)
export const read = <T>(key: string) => kvs.get<T>(key)
export function ensureSize(value: unknown, bytes = 210000) {
  if (Buffer.byteLength(JSON.stringify(value)) > bytes)
    throw new UserError(
      'Workspace limit reached. Narrow the scope or archive the review log before continuing.',
    )
}
export async function write(key: string, value: object) {
  ensureSize(value)
  await kvs.set(key, JSON.parse(JSON.stringify(value)))
}
// Forge synchronous invocations finish before this lease expires. Conflicting writes fail closed.
export async function exclusive<T>(key: string, operation: () => Promise<T>): Promise<T> {
  const lock = 'lock-' + key
  try {
    await kvs.set(lock, true, { keyPolicy: 'FAIL_IF_EXISTS', ttl: { value: 60, unit: 'SECONDS' } })
  } catch {
    throw new UserError('Workspace busy or storage unavailable. Refresh and retry shortly.')
  }
  try {
    return await operation()
  } finally {
    await kvs.delete(lock)
  }
}
