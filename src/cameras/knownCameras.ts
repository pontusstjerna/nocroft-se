/**
 * The camera names this browser has seen, kept in localStorage.
 *
 * The server only knows the cameras connected right now. Remembering names
 * here lets the page say that a camera is offline instead of quietly not
 * showing it.
 */

const STORAGE_KEY = 'nocroft.cameras.known'
const listeners = new Set<() => void>()
let names: readonly string[] = read()

function read(): readonly string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? '[]'
    )
    if (Array.isArray(stored))
      return stored.filter(item => typeof item === 'string').sort()
  } catch {
    // Unreadable or blocked storage: start with an empty list.
  }
  return []
}

function update(next: string[]): void {
  names = next.sort()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(names))
  } catch {
    // Storage may be full or disabled. The list then lasts until the page closes.
  }
  for (const listener of listeners) listener()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getKnownCameras(): readonly string[] {
  return names
}

export function rememberCameras(seen: string[]): void {
  const added = seen.filter(name => !names.includes(name))
  if (added.length) update([...names, ...added])
}

export function forgetCamera(name: string): void {
  if (names.includes(name)) update(names.filter(known => known !== name))
}
