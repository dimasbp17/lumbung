import type { ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { formatLongDate, formatRupiah, fromIso } from "@/lib/format"
import type { DayTotals, MonthTotals } from "@/lib/report"

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
const axisTick = { fontSize: 12, fill: "var(--muted-foreground)" }

function TooltipBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-popover px-3 py-2 text-sm text-popover-foreground shadow-elevated ring-1 ring-foreground/10">
      <p className="mb-1 font-semibold">{title}</p>
      {children}
    </div>
  )
}

function TooltipRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <p className="flex items-center gap-2">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto pl-3 font-medium tabular-nums">{formatRupiah(value)}</span>
    </p>
  )
}

/** Expense per day of one period: one series, so no legend. */
export function DailyExpenseChart({ days }: { days: DayTotals[] }) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Grafik pengeluaran per hari">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={days} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => String(fromIso(d).getUTCDate())}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <YAxis
            tickFormatter={(v: number) => compact.format(v)}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload }) => {
              const day = payload?.[0]?.payload as DayTotals | undefined
              if (!active || !day) return null
              return (
                <TooltipBox title={formatLongDate(day.date)}>
                  <TooltipRow color="var(--chart-expense)" label="Pengeluaran" value={day.expense} />
                </TooltipBox>
              )
            }}
          />
          <Bar
            dataKey="expense"
            name="Pengeluaran"
            fill="var(--chart-expense)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Income and expense per month of a year, side by side. */
export function MonthlyChart({ months }: { months: MonthTotals[] }) {
  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground" aria-label="Keterangan">
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-[var(--chart-income)]" aria-hidden /> Pemasukan
        </li>
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-[var(--chart-expense)]" aria-hidden /> Pengeluaran
        </li>
      </ul>
      <div className="h-60 w-full" role="img" aria-label="Grafik pemasukan dan pengeluaran per bulan">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="shortLabel" tick={axisTick} tickLine={false} axisLine={false} interval={0} minTickGap={0} />
            <YAxis
              tickFormatter={(v: number) => compact.format(v)}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const month = payload?.[0]?.payload as MonthTotals | undefined
                if (!active || !month) return null
                return (
                  <TooltipBox title={month.period.label}>
                    <TooltipRow color="var(--chart-income)" label="Pemasukan" value={month.income} />
                    <TooltipRow color="var(--chart-expense)" label="Pengeluaran" value={month.expense} />
                  </TooltipBox>
                )
              }}
            />
            <Bar dataKey="income" name="Pemasukan" fill="var(--chart-income)" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
            <Bar dataKey="expense" name="Pengeluaran" fill="var(--chart-expense)" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
