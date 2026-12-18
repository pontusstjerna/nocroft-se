import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, RefObject } from 'react'
import { centreOf, fitView, FULL_VIEW, moveView, spreadOf } from './zoom.ts'
import type { Point, Size, View } from './zoom.ts'

/** A finger that moves less than this has tapped, not dragged. */
const TAP_MAX_PX = 10
/** How much one pixel of mouse wheel zooms, as an exponent. */
const WHEEL_ZOOM = 0.002
/** The same for a pinch on a trackpad, which arrives as small wheel steps with Ctrl held. */
const TRACKPAD_ZOOM = 0.01
/** Roughly a line of text in pixels, for mice that report the wheel in lines. */
const LINE_PX = 16

type StagePointer = PointerEvent<HTMLDivElement>

export interface PinchZoom {
  /** How to draw the picture right now. */
  view: View
  /** Go on the stage. */
  handlers: {
    onPointerDown: (event: StagePointer) => void
    onPointerMove: (event: StagePointer) => void
    onPointerUp: (event: StagePointer) => void
    onPointerCancel: (event: StagePointer) => void
  }
}

/**
 * Zooming and panning of a picture: two fingers pinch, one finger or the
 * mouse drags, and the mouse wheel zooms. A press that lets go without
 * moving is reported as a tap.
 *
 * `stage` is the element that holds the picture and takes the gestures.
 * `picture` is the pixel size of what is shown, if known. It keeps the
 * picture's own edges, not the empty bars beside it, at the edges of the stage.
 */
export function usePinchZoom(
  stage: RefObject<HTMLDivElement | null>,
  picture: Size | null,
  onTap: () => void
): PinchZoom {
  const [view, setView] = useState(FULL_VIEW)
  /** Where each finger on the stage is. */
  const held = useRef(new Map<number, Point>())
  /** Where the press that may still become a tap started. */
  const tap = useRef<Point | null>(null)

  useEffect(() => {
    const element = stage.current
    if (!element) return

    // Listened to directly: React's own wheel listener may not prevent the
    // default, which here is the browser zooming the whole page.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = element.getBoundingClientRect()
      const at = { x: event.clientX - box.left, y: event.clientY - box.top }
      const pixels =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? event.deltaY * LINE_PX
          : event.deltaY
      const factor = Math.exp(
        -pixels * (event.ctrlKey ? TRACKPAD_ZOOM : WHEEL_ZOOM)
      )
      setView(old => moveView(old, at, at, factor, box, picture))
    }
    element.addEventListener('wheel', onWheel, { passive: false })

    // A turned phone or a change to fullscreen gives the stage a new size.
    const observer = new ResizeObserver(() =>
      setView(old => fitView(old, element.getBoundingClientRect(), picture))
    )
    observer.observe(element)

    return () => {
      element.removeEventListener('wheel', onWheel)
      observer.disconnect()
    }
  }, [stage, picture])

  const onPointerDown = (event: StagePointer) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const at = placeOf(event)
    tap.current = held.current.size === 0 ? at : null
    held.current.set(event.pointerId, at)
    // Keeps the events coming when the finger slides onto the controls.
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: StagePointer) => {
    const fingers = held.current
    if (!fingers.has(event.pointerId)) return
    const at = placeOf(event)
    if (tap.current) {
      // A finger is never perfectly still. Until it has clearly moved, nothing does.
      const moved = Math.hypot(at.x - tap.current.x, at.y - tap.current.y)
      if (moved < TAP_MAX_PX) return
      tap.current = null
    }
    const before = [...fingers.values()]
    fingers.set(event.pointerId, at)
    const after = [...fingers.values()]
    const from = centreOf(before)
    const to = centreOf(after)
    const spread = spreadOf(before)
    const factor = spread > 0 ? spreadOf(after) / spread : 1
    const box = event.currentTarget.getBoundingClientRect()
    setView(old => moveView(old, from, to, factor, box, picture))
  }

  const letGo = (event: StagePointer, tapped: boolean) => {
    if (!held.current.delete(event.pointerId)) return
    const wasTap = tap.current !== null
    tap.current = null
    if (tapped && wasTap) onTap()
  }

  return {
    view,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: event => letGo(event, true),
      onPointerCancel: event => letGo(event, false),
    },
  }
}

/** Where on the stage a pointer event happened. */
function placeOf(event: StagePointer): Point {
  const box = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}
