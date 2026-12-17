export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type Options = Omit<RequestInit, 'body'> & { json?: unknown; body?: BodyInit }

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { json, headers, ...rest } = options
  const finalHeaders = new Headers(headers)
  finalHeaders.set('accept', 'application/json')
  let body = rest.body
  if (json !== undefined) {
    finalHeaders.set('content-type', 'application/json')
    body = JSON.stringify(json)
  }
  let response: Response
  try {
    response = await fetch(path, { credentials: 'same-origin', ...rest, headers: finalHeaders, body })
  } catch {
    throw new ApiError('Network error. Check your connection and try again.', 0)
  }
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok) throw new ApiError(typeof data.error === 'string' ? data.error : 'Something went wrong. Please try again.', response.status)
  return data as T
}
