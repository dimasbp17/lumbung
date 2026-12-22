import { RiceSprig } from "@/components/landing/ornaments"
import { cn } from "@/lib/utils"

/** Top edges of the terraces, back to front, each with its own green. */
const terraces = [
  { edge: "M0 190 C 240 120, 420 210, 640 180 S 1080 90, 1440 150", fill: "color-mix(in oklch, var(--ink) 90%, var(--lime))" },
  { edge: "M0 260 C 220 200, 400 270, 620 250 S 1120 180, 1440 230", fill: "color-mix(in oklch, var(--ink) 80%, var(--lime))" },
  { edge: "M0 320 C 200 290, 420 345, 640 338 S 1140 280, 1440 310", fill: "color-mix(in oklch, var(--ink) 68%, var(--lime))" },
]
const FRONT = "M0 385 C 260 350, 520 400, 760 385 S 1240 350, 1440 380"

/** Contour steps below each edge; the terrace in front covers the rest. */
const STEPS = [0, 18, 38]

/** Rice in the foreground: position and size of each ear. */
const sprigs = [
  "left-[2%] h-36 -rotate-6",
  "left-[8%] h-28 rotate-6",
  "left-[15%] h-24 -rotate-3 max-sm:hidden",
  "right-[14%] h-24 -scale-x-100 max-sm:hidden",
  "right-[7%] h-28 -scale-x-100 rotate-3",
  "right-[1%] h-36 -scale-x-100 -rotate-6",
]

function Terraces() {
  return terraces.map((t) => (
    <g key={t.edge}>
      <path d={`${t.edge} V420 H0 Z`} fill={t.fill} />
      {STEPS.map((y) => (
        <path
          key={y}
          d={t.edge}
          transform={`translate(0 ${y})`}
          fill="none"
          stroke="var(--lime)"
          strokeOpacity={0.22}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  ))
}

/** The granary from the logo, in its 120x120 box (same paths as public/images/logo-lumbung.svg). */
function Granary() {
  return (
    <>
      <path d="M56 22C58 19 62 19 64 22C72 36 82 46 95 54C98 56 97 60 93 60H27C23 60 22 56 25 54C38 46 48 36 56 22Z" fill="var(--lime)" />
      <path
        d="M38 64H82V88H85C86.7 88 88 89.3 88 91S86.7 94 85 94H77V101C77 102.7 75.7 104 74 104H73C71.3 104 70 102.7 70 101V94H50V101C50 102.7 48.7 104 47 104H46C44.3 104 43 102.7 43 101V94H35C33.3 94 32 92.7 32 91S33.3 88 35 88H38Z"
        fill="oklch(0.97 0.03 115)"
      />
      <path d="M60 66C68 72 68 80 60 86C52 80 52 72 60 66Z" fill="var(--ink)" />
    </>
  )
}

const layouts = {
  // Wide: the sun sits behind the app sample on the right.
  hero: {
    viewBox: "0 0 1440 420",
    sun: "bottom-24 left-1/2 size-[34rem] -translate-x-1/2 lg:top-10 lg:bottom-auto lg:left-[54%] lg:size-[42rem] lg:translate-x-0",
  },
  // Tall and narrow: cropped so the granary stands in the middle, sun behind it.
  panel: { viewBox: "240 0 720 420", sun: "bottom-36 left-1/2 size-64 -translate-x-1/2" },
}

/**
 * A granary ("lumbung") on rice terraces at harvest, which is where the app
 * gets its name. Backdrop for the bottom of an ink surface: the landing hero
 * and the sign-in panel. Still, and dark enough for white text. Decorative.
 */
export function HarvestScene({ layout = "hero", className }: { layout?: keyof typeof layouts; className?: string }) {
  const { viewBox, sun } = layouts[layout]
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className={cn("absolute rounded-full bg-lime/15", sun)}>
        <div className="absolute inset-[10%] rounded-full bg-lime/15" />
      </div>
      <svg viewBox={viewBox} preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[26rem] w-full">
        <Terraces />
        <g transform="translate(519 202) scale(1.35)">
          <Granary />
        </g>
        <path d={`${FRONT} V420 H0 Z`} fill="color-mix(in oklch, var(--ink) 75%, black)" />
      </svg>
      {sprigs.map((s) => (
        <RiceSprig key={s} className={cn("absolute -bottom-3 origin-bottom text-lime", s)} />
      ))}
    </div>
  )
}

/** The same scene for a short banner: low terraces and a small granary on the right. */
export function HarvestBanner({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <svg viewBox="0 0 1440 420" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-36 w-full">
        <Terraces />
      </svg>
      <svg viewBox="0 0 120 120" className="absolute right-5 bottom-8 size-24">
        <Granary />
      </svg>
    </div>
  )
}
