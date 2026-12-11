import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { formatLongDate, formatRupiah, fromIso } from "@/lib/format"
import type { ProjectionDay } from "@/lib/projection"
import type { NetWorthPoint } from "@/types"

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
const shortMonth = new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" })
const longMonth = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })
const dayMonth = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })
const axisTick = { fontSize: 12, fill: "var(--muted-foreground)" }

function TooltipBox({ title, value, note }: { title: string; value: number; note?: string }) {
  return (
    <div className="rounded-xl bg-popover px-3 py-2 text-sm text-popover-foreground shadow-elevated ring-1 ring-foreground/10">
      <p className="text-muted-foreground">{title}</p>
      <p className="font-semibold tabular-nums">{formatRupiah(value)}</p>
      {note && <p className="mt-0.5 max-w-56 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Net worth at the end of each month: one series, so no legend. */
export function NetWorthChart({ points }: { points: NetWorthPoint[] }) {
  const hasNegative = points.some((p) => p.total < 0)
  return (
    <div className="h-56 w-full" role="img" aria-label="Grafik kekayaan bersih per bulan">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="net-worth-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="month_end"
            tickFormatter={(d: string) => shortMonth.format(fromIso(d))}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis tickFormatter={(v: number) => compact.format(v)} tick={axisTick} tickLine={false} axisLine={false} width={48} />
          {hasNegative && <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as NetWorthPoint | undefined
              if (!active || !point) return null
              return <TooltipBox title={`Akhir ${longMonth.format(fromIso(point.month_end))}`} value={point.total} />
            }}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke="var(--chart-1)"
            strokeWidth={2}
            fill="url(#net-worth-fill)"
            dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Projected balance per day. A dashed line marks zero when the balance dips below it. */
export function ProjectionChart({ days }: { days: ProjectionDay[] }) {
  const dipsBelowZero = days.some((d) => d.balance < 0)
  return (
    <div className="h-56 w-full" role="img" aria-label="Grafik perkiraan saldo per hari">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={days} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="projection-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.25} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => dayMonth.format(fromIso(d))}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis tickFormatter={(v: number) => compact.format(v)} tick={axisTick} tickLine={false} axisLine={false} width={48} />
          {dipsBelowZero && (
            <ReferenceLine
              y={0}
              stroke="var(--chart-expense)"
              strokeDasharray="4 4"
              label={{ value: "Rp 0", position: "insideTopLeft", fill: "var(--chart-expense)", fontSize: 12 }}
            />
          )}
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const day = payload?.[0]?.payload as ProjectionDay | undefined
              if (!active || !day) return null
              return (
                <TooltipBox
                  title={formatLongDate(day.date)}
                  value={day.balance}
                  note={day.events.length ? day.events.map((e) => e.name).join(", ") : undefined}
                />
              )
            }}
          />
          <Area
            type="stepAfter"
            dataKey="balance"
            stroke="var(--chart-2)"
            strokeWidth={2}
            fill="url(#projection-fill)"
            dot={false}
            activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
