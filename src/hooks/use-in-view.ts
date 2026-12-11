import { useEffect, useRef, useState } from "react"

/**
 * true once the element has scrolled into view, and it stays true. Used for
 * one-time entrance animations, so nothing re-animates when scrolling back.
 */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null)
  // Without IntersectionObserver there is nothing to wait for: show right away.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined")

  useEffect(() => {
    const el = ref.current
    if (!el || inView) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [inView])

  return [ref, inView] as const
}
