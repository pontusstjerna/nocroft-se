import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readMjpeg } from './mjpeg.ts'

const encoder = new TextEncoder()

function part(payload: Uint8Array): Uint8Array {
  const head = encoder.encode(
    `--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${payload.length}\r\n\r\n`
  )
  return concat([head, payload, encoder.encode('\r\n')])
}

function concat(pieces: Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(
    pieces.reduce((total, piece) => total + piece.length, 0)
  )
  let offset = 0
  for (const piece of pieces) {
    joined.set(piece, offset)
    offset += piece.length
  }
  return joined
}

function streamOf(
  bytes: Uint8Array,
  chunkSize: number
): ReadableStream<Uint8Array> {
  let offset = 0
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close()
      controller.enqueue(bytes.slice(offset, offset + chunkSize))
      offset += chunkSize
    },
  })
}

async function collect(
  stream: ReadableStream<Uint8Array>
): Promise<Uint8Array[]> {
  const frames: Uint8Array[] = []
  for await (const frame of readMjpeg(stream)) frames.push(frame)
  return frames
}

// Payloads that contain the byte patterns the parser looks for.
const frames = [
  Uint8Array.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]),
  encoder.encode('\r\n\r\n--frame\r\nContent-Length: 3\r\n\r\nxyz'),
  new Uint8Array(5000).fill(7),
  new Uint8Array(0),
]
const body = concat(frames.map(part))

test('frames come out whole however the network splits the stream', async () => {
  for (const chunkSize of [1, 2, 3, 7, 64, 1000, body.length]) {
    const received = await collect(streamOf(body, chunkSize))
    assert.equal(received.length, frames.length, `chunk size ${chunkSize}`)
    received.forEach((frame, index) =>
      assert.deepEqual([...frame], [...frames[index]!])
    )
  }
})

test('a stream cut off mid-frame yields only the complete frames', async () => {
  const cut = body.slice(0, part(frames[0]!).length + 20)
  assert.equal((await collect(streamOf(cut, 5))).length, 1)
})

test('something that is not MJPEG is an error instead of an endless wait', async () => {
  const html = encoder.encode('<html>'.repeat(2000))
  await assert.rejects(collect(streamOf(html, 512)), /not MJPEG/)
  const noLength = encoder.encode(
    '--frame\r\nContent-Type: image/jpeg\r\n\r\nabc'
  )
  await assert.rejects(collect(streamOf(noLength, 512)), /Content-Length/)
})
