import { useId, type CSSProperties } from "react"

import { cn } from "@/lib/utils"
import "./animated-logo.css"

export type AnimatedLogoVariant = "intro" | "idle" | "loading"

interface AnimatedLogoProps {
  variant?: AnimatedLogoVariant
  className?: string
  /** Accessible label; omit when the logo is decorative */
  label?: string
  /**
   * Intro only: how many times the rice grain sways after the build-up before it
   * rests. Keep this small so the logo is not animating forever. Default 3.
   */
  swayCount?: number | "infinite"
}

/**
 * The Lumbung logo (same shapes as public/images/logo-lumbung.svg) drawn
 * inline so each part can be animated. Change `key` to replay the intro.
 */
export function AnimatedLogo({ variant = "intro", className, label, swayCount = 3 }: AnimatedLogoProps) {
  // React ids contain characters like ":" or "«»" that can break url(#…) references.
  const id = `al${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const clipId = `${id}-clip`
  const shineId = `${id}-shine`

  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      data-variant={variant}
      className={cn("al size-24", className)}
      style={{ "--al-sway-count": String(swayCount) } as CSSProperties}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="120" height="120" rx="28" />
        </clipPath>
        <linearGradient id={shineId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g className="al-bg">
        <rect width="120" height="120" rx="28" fill="#27762f" />
        <g clipPath={`url(#${clipId})`}>
          <rect className="al-shine" x="0" y="-20" width="40" height="160" fill={`url(#${shineId})`} />
        </g>
      </g>

      <path className="al-roof" d="M56 22C58 19 62 19 64 22C72 36 82 46 95 54C98 56 97 60 93 60H27C23 60 22 56 25 54C38 46 48 36 56 22Z" fill="#d6f391" />
      <path
        className="al-body"
        d="M38 64H82V88H85C86.7 88 88 89.3 88 91S86.7 94 85 94H77V101C77 102.7 75.7 104 74 104H73C71.3 104 70 102.7 70 101V94H50V101C50 102.7 48.7 104 47 104H46C44.3 104 43 102.7 43 101V94H35C33.3 94 32 92.7 32 91S33.3 88 35 88H38Z"
        fill="#FFFFFF"
      />
      <path className="al-grain" d="M60 66C68 72 68 80 60 86C52 80 52 72 60 66Z" fill="#27762f" />
    </svg>
  )
}
