/**
 * Reads a `multipart/x-mixed-replace` response as a sequence of JPEG frames.
 *
 * Each part from the backend looks like:
 *
 *     --frame\r\n
 *     Content-Type: image/jpeg\r\n
 *     Content-Length: 12345\r\n
 *     \r\n
 *     <12345 bytes>\r\n
 *
 * The network delivers this in chunks that split anywhere, so bytes are
 * collected until a whole part is available.
 */

const HEADER_END = [13, 10, 13, 10] // \r\n\r\n
const MAX_HEADER_BYTES = 4096
const MAX_FRAME_BYTES = 8 * 1024 * 1024

export async function* readMjpeg(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<Uint8Array<ArrayBuffer>, void, void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = new Uint8Array(0)

  try {
    for (;;) {
      for (;;) {
        const headerEnd = indexOf(buffer, HEADER_END)
        if (headerEnd < 0) {
          if (buffer.length > MAX_HEADER_BYTES)
            throw new Error('Stream is not MJPEG.')
          break
        }
        const header = decoder.decode(buffer.subarray(0, headerEnd))
        const length = Number(/content-length:\s*(\d+)/i.exec(header)?.[1])
        if (!Number.isInteger(length) || length > MAX_FRAME_BYTES) {
          throw new Error('Stream part has no usable Content-Length.')
        }
        const start = headerEnd + HEADER_END.length
        if (buffer.length < start + length) break
        yield buffer.slice(start, start + length)
        buffer = buffer.subarray(start + length)
      }

      const { done, value } = await reader.read()
      if (done) return
      const joined = new Uint8Array(buffer.length + value.length)
      joined.set(buffer)
      joined.set(value, buffer.length)
      buffer = joined
    }
  } finally {
    reader.cancel().catch(() => undefined)
  }
}

function indexOf(haystack: Uint8Array, needle: number[]): number {
  const last = haystack.length - needle.length
  outer: for (let index = 0; index <= last; index++) {
    for (let offset = 0; offset < needle.length; offset++) {
      if (haystack[index + offset] !== needle[offset]) continue outer
    }
    return index
  }
  return -1
}
