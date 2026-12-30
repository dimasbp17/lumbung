import { useMemo, useRef } from "react"

import { TransactionList } from "@/components/transactions/transaction-list"
import type { Lookups } from "@/hooks/use-lookups"
import {
  addDays,
  formatCompactAmount,
  formatLongDate,
  formatRupiah,
  formatShortDate,
  fromIso,
  relativeDateLabel,
  todayWib,
} from "@/lib/format"
import type { Period } from "@/lib/period"
import { cn } from "@/lib/utils"
import type { Transaction, TransactionType } from "@/types"

const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
const typeLabels = { expense: "Pengeluaran", income: "Pemasukan", transfer: "Transfer" } as const

/** Cell backgrounds, from days without an amount to the highest quarter. */
const levelClasses = ["bg-muted/50", "bg-primary/10", "bg-primary/20", "bg-primary/30", "bg-primary/40"]

interface TransactionCalendarProps {
  transactions: Transaction[]
  period: Period
  /** Which amounts the cells add up */
  type: TransactionType
  lookups: Lookups
  selectedDay: string | null
  onSelectDay: (date: string) => void
  onSelectTransaction: (t: Transaction) => void
}

/** One period as a calendar with a total per day, and the chosen day's transactions. */
export function TransactionCalendar({
  transactions,
  period,
  type,
  lookups,
  selectedDay,
  onSelectDay,
  onSelectTransaction,
}: TransactionCalendarProps) {
  const detailTopRef = useRef<HTMLDivElement>(null)
  const today = todayWib()
  const inPeriod = (date: string) => date >= period.start && date <= period.end
  const activeDay =
    selectedDay && inPeriod(selectedDay) ? selectedDay : inPeriod(today) ? today : null

  const days = useMemo(() => {
    const totals = new Map<string, number>()
    for (const t of transactions) {
      if (t.type === type) totals.set(t.date, (totals.get(t.date) ?? 0) + t.amount)
    }
    // Ranked rather than scaled to the maximum: one rent payment would
    // otherwise make every ordinary day look equally pale.
    const amounts = [...totals.values()]
    const level = (total: number) =>
      total > 0 ? Math.ceil((4 * amounts.filter((a) => a <= total).length) / amounts.length) : 0

    const result: { date: string; total: number; level: number }[] = []
    for (let date = period.start; date <= period.end; date = addDays(date, 1)) {
      const total = totals.get(date) ?? 0
      result.push({ date, total, level: level(total) })
    }
    return result
  }, [transactions, type, period.start, period.end])

  const dayTransactions = activeDay ? transactions.filter((t) => t.date === activeDay) : []
  // Weeks start on Monday; getUTCDay() counts from Sunday.
  const leadingBlanks = (fromIso(period.start).getUTCDay() + 6) % 7

  const selectDay = (date: string) => {
    onSelectDay(date)
    // On a phone the list sits below the calendar, often out of view.
    requestAnimationFrame(() => detailTopRef.current?.scrollIntoView({ block: "nearest" }))
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
      <section className="surface p-2 sm:p-4" aria-label={`${typeLabels[type]} per hari`}>
        <h2 className="px-1 pt-1 pb-3 text-sm font-semibold">{typeLabels[type]} per hari</h2>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {weekdays.map((name) => (
            <span key={name} aria-hidden className="pb-1 text-center text-xs text-muted-foreground">
              {name}
            </span>
          ))}
          {days.map(({ date, total, level }, i) => {
            const dayOfMonth = fromIso(date).getUTCDate()
            return (
              <button
                key={date}
                type="button"
                onClick={() => selectDay(date)}
                aria-pressed={date === activeDay}
                aria-current={date === today ? "date" : undefined}
                aria-label={`${formatLongDate(date)}, ${typeLabels[type].toLowerCase()} ${formatRupiah(total)}`}
                style={i === 0 ? { gridColumnStart: leadingBlanks + 1 } : undefined}
                className={cn(
                  "flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring sm:h-16",
                  levelClasses[level],
                  date === activeDay && "ring-2 ring-foreground"
                )}
              >
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs leading-5 whitespace-nowrap",
                    level === 0 && "text-muted-foreground",
                    date === today && "bg-foreground font-semibold text-background"
                  )}
                >
                  {/* A period can span two months, so name the month where one begins. */}
                  {i === 0 || dayOfMonth === 1 ? formatShortDate(date) : dayOfMonth}
                </span>
                <span className="h-4 text-[0.6875rem] leading-4 font-semibold whitespace-nowrap tabular-nums sm:text-xs sm:leading-4">
                  {total > 0 && formatCompactAmount(total)}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="relative">
        {/* Only the top of the list is scrolled into view, so the calendar stays on screen. */}
        <div
          ref={detailTopRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-28 scroll-mb-28 lg:hidden"
        />
        <div aria-live="polite" className="sr-only">
          {activeDay && `${formatLongDate(activeDay)}, ${dayTransactions.length} transaksi`}
        </div>
        {!activeDay ? (
          <p className="surface p-5 text-center text-sm text-muted-foreground">
            Ketuk tanggal untuk melihat transaksinya.
          </p>
        ) : dayTransactions.length === 0 ? (
          <>
            <h3 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{relativeDateLabel(activeDay)}</h3>
            <p className="surface p-5 text-center text-sm text-muted-foreground">
              Tidak ada transaksi di tanggal ini.
            </p>
          </>
        ) : (
          <TransactionList transactions={dayTransactions} lookups={lookups} onSelect={onSelectTransaction} />
        )}
      </div>
    </div>
  )
}
