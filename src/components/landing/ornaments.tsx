import type { CSSProperties } from "react"

import { useInView } from "@/hooks/use-in-view"
import { cn } from "@/lib/utils"

/** Contour rows of a rice terrace, drawn in the current text color. */
const TERRACE_ROWS = 9

/**
 * Rice-terrace contour lines: the landing page's identity motif (a lumbung
 * stores the rice those terraces grow). Each line draws itself once when the
 * ornament scrolls into view. Decorative only.
 */
export function TerraceLines({ className }: { className?: string }) {
  const [ref, inView] = useInView<SVGSVGElement>()
  return (
    <svg
      ref={ref}
      aria-hidden
      data-shown={inView ? "" : undefined}
      viewBox="0 0 600 420"
      preserveAspectRatio="xMaxYMax slice"
      fill="none"
      className={cn("pointer-events-none", className)}
    >
      {Array.from({ length: TERRACE_ROWS }, (_, i) => {
        const y = 40 + i * 44
        const sway = 26 + i * 3
        return (
          <path
            key={i}
            pathLength={1}
            className="draw-path"
            style={{ "--reveal-delay": `${200 + i * 90}ms` } as CSSProperties}
            d={`M -20 ${y + sway} C 110 ${y - sway}, 230 ${y + sway * 1.4}, 360 ${y} S 540 ${y - sway}, 640 ${y + sway * 0.6}`}
            stroke="currentColor"
            strokeWidth={1.25}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
    </svg>
  )
}

/** Point and tangent angle on the sprig's stem (a cubic Bézier). */
function stemAt(t: number) {
  const p = [
    [58, 196],
    [60, 140],
    [70, 86],
    [104, 26],
  ]
  const u = 1 - t
  const x = u ** 3 * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t ** 3 * p[3][0]
  const y = u ** 3 * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t ** 3 * p[3][1]
  const dx = 3 * u * u * (p[1][0] - p[0][0]) + 6 * u * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0])
  const dy = 3 * u * u * (p[1][1] - p[0][1]) + 6 * u * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1])
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI }
}

const GRAINS = Array.from({ length: 12 }, (_, i) => {
  const t = 0.38 + i * 0.054
  const { x, y, angle } = stemAt(t)
  const side = i % 2 === 0 ? 1 : -1
  const rad = ((angle + 90 * side) * Math.PI) / 180
  return { x: x + Math.cos(rad) * 7, y: y + Math.sin(rad) * 7, rotate: angle + 90 - side * 28 }
})

/** A single ear of rice, the other half of the "lumbung" motif. Decorative only. */
export function RiceSprig({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 140 200" fill="none" className={cn("pointer-events-none", className)}>
      <path d="M58 196 C 60 140, 70 86, 104 26" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <path d="M60 150 C 40 128, 26 120, 8 118" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      {GRAINS.map((g, i) => (
        <ellipse
          key={i}
          cx={g.x}
          cy={g.y}
          rx={4.5}
          ry={9}
          fill="currentColor"
          transform={`rotate(${g.rotate} ${g.x} ${g.y})`}
        />
      ))}
    </svg>
  )
}
