import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/** True while the element is on screen or close to it. */
export function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      entries => setInView(entries.some(entry => entry.isIntersecting)),
      { rootMargin: '150px' }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return inView
}
