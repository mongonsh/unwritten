import { NeedsAuthenticationError } from '@forge/api'
import { UserError } from '../core/model'
// Forge reacts to this exception at the function boundary by initiating user consent.
export const needsConsent = (error: unknown) => error instanceof NeedsAuthenticationError
export interface Reply {
  ok: boolean
  status: number
  headers: { get(key: string): string | null }
  json(): Promise<unknown>
}
export class SourceError extends UserError {
  constructor(
    public code: number,
    service: string,
  ) {
    super(
      service +
        ' ' +
        (code === 403 || code === 401
          ? 'access denied. Check your permissions and consent.'
          : code === 404
            ? 'record unavailable or restricted.'
            : code === 409 || code === 412
              ? 'version conflict. Refresh and review the new version.'
              : code === 429
                ? 'rate limit reached. Retry later.'
                : code === 400
                  ? 'rejected the request. Check the source settings or required fields.'
                  : 'request failed. Check the connection before retrying.'),
    )
  }
}
export async function request<T>(
  service: string,
  call: () => Promise<Reply>,
  write = false,
  onHeaders?: (headers: Reply['headers']) => void,
): Promise<T> {
  for (let i = 0; i < 2; i++) {
    let response: Reply
    try {
      response = await call()
      if (response.ok) {
        onHeaders?.(response.headers)
        return (await response.json()) as T
      }
    } catch (error) {
      if (needsConsent(error)) throw error
      throw new SourceError(0, service)
    }
    const seconds = Number(response.headers.get('Retry-After') ?? 1)
    if (!write && !i && response.status === 429 && seconds >= 0 && seconds <= 2) {
      await new Promise((r) => setTimeout(r, seconds * 1000))
      continue
    }
    throw new SourceError(response.status, service)
  }
  throw new SourceError(429, service)
}
export const json = (method: string, value: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify(value),
})
