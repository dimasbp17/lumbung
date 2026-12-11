import { createElement, type CSSProperties, type ReactNode } from "react"

import { useInView } from "@/hooks/use-in-view"
import { cn } from "@/lib/utils"

/** How the element enters: rise from below, slide in from a side, or grow into place. */
export type RevealEffect = "rise" | "left" | "right" | "pop" | "fade"

interface RevealProps {
  as?: "div" | "li" | "p" | "span"
  effect?: RevealEffect
  /** Delay in ms, for staggering siblings. */
  delay?: number
  className?: string
  style?: CSSProperties
  children?: ReactNode
}

/**
 * Plays a one-time entrance when the element scrolls into view. The styles
 * live in index.css under [data-reveal]. Once shown, the element carries
 * `data-shown`, so children can react with `group-data-shown:` classes.
 */
export function Reveal({ as = "div", effect = "rise", delay = 0, className, style, children }: RevealProps) {
  const [ref, inView] = useInView<HTMLElement>()
  return createElement(
    as,
    {
      ref,
      "data-reveal": effect,
      "data-shown": inView ? "" : undefined,
      className: cn(className),
      style: { ...style, "--reveal-delay": `${delay}ms` } as CSSProperties,
    },
    children
  )
}
