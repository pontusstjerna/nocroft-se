/** Calls to the backend. The session lives in an HttpOnly cookie, so there is no token here. */

export interface User {
  username: string
  greeting: string
}

export interface CameraInfo {
  name: string
  /** Unix time in seconds when the device connected. */
  connected_at: number
  streaming: boolean
  viewers: number
  /** The last problem the device reported, for example a camera it could not open. */
  error: string | null
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const unauthorizedListeners = new Set<() => void>()

/** Run a callback whenever the backend says the session is gone. Returns the unsubscribe function. */
export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

export function notifyUnauthorized(): void {
  for (const listener of unauthorizedListeners) listener()
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  })
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    try {
      const body: unknown = await response.json()
      if (
        typeof body === 'object' &&
        body &&
        'detail' in body &&
        typeof body.detail === 'string'
      ) {
        message = body.detail
      }
    } catch {
      // Not JSON, for example a gateway error page. Keep the status line.
    }
    throw new ApiError(response.status, message)
  }
  return response.status === 204
    ? (undefined as T)
    : ((await response.json()) as T)
}

export function fetchMe(): Promise<User> {
  return request<User>('/me')
}

export async function login(username: string, password: string): Promise<void> {
  await request<unknown>('/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function logout(): Promise<void> {
  return request<void>('/logout', { method: 'POST' })
}

export async function fetchCameras(
  signal?: AbortSignal
): Promise<CameraInfo[]> {
  try {
    return await request<CameraInfo[]>('/cameras', { signal })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) notifyUnauthorized()
    throw error
  }
}

/**
 * The MJPEG stream of a camera, to read with `fetch`. `fps` limits the rate,
 * which is how previews stay cheap.
 *
 * `plain=1` asks for the stream labelled as `application/octet-stream`.
 * Safari, and so every browser on an iPhone, fails a `fetch` of the usual
 * `multipart/x-mixed-replace` label before any frame can be read.
 */
export function streamUrl(name: string, fps?: number): string {
  const query = fps ? `?plain=1&fps=${fps}` : '?plain=1'
  return `/api/cameras/${encodeURIComponent(name)}/stream${query}`
}
