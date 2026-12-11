import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { formatRupiah, formatShortDate } from "@/lib/format"

export interface PacePoint {
  /** 0-based day of the period */
  day: number
  /** Date of this day in the current period */
  date: string
  /** Cumulative expense this period; undefined after today */
  current?: number
  /** Cumulative expense on the same day of the previous period */
  previous?: number
}

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
const axisTick = { fontSize: 12, fill: "var(--muted-foreground)" }

/**
 * Cumulative spending since the start of the period, against the previous
 * period on the same day. One shared axis; the previous period is a neutral
 * dashed line so the current period carries the color. The legend lives in
 * the card header.
 */
export function SpendingPaceChart({ points }: { points: PacePoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="pace-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => formatShortDate(d)}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis
            tickFormatter={(v: number) => compact.format(v)}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as PacePoint | undefined
              if (!active || !point) return null
              return (
                <div className="rounded-xl bg-popover px-3 py-2 text-sm text-popover-foreground shadow-elevated ring-1 ring-foreground/10">
                  <p className="text-muted-foreground">
                    {formatShortDate(point.date)} (hari ke-{point.day + 1})
                  </p>
                  {point.current !== undefined && (
                    <p className="flex items-center gap-2 tabular-nums">
                      <span className="h-0.5 w-3 rounded-full bg-chart-1" aria-hidden />
                      Periode ini <span className="ml-auto pl-3 font-semibold">{formatRupiah(point.current)}</span>
                    </p>
                  )}
                  {point.previous !== undefined && (
                    <p className="flex items-center gap-2 tabular-nums">
                      <span className="h-0 w-3 border-t-2 border-dashed border-muted-foreground" aria-hidden />
                      Periode lalu <span className="ml-auto pl-3 font-semibold">{formatRupiah(point.previous)}</span>
                    </p>
                  )}
                </div>
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="previous"
            stroke="var(--muted-foreground)"
            strokeWidth={2}
            strokeDasharray="5 4"
            fill="none"
            dot={false}
            activeDot={{ r: 4, fill: "var(--muted-foreground)", stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="current"
            stroke="var(--chart-1)"
            strokeWidth={2}
            fill="url(#pace-fill)"
            dot={false}
            activeDot={{ r: 5, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
