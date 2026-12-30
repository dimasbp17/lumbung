import { TrendingDown, TrendingUp } from "lucide-react"

import { dueLabel, formatRupiah, formatShortDate } from "@/lib/format"
import { cn } from "@/lib/utils"

interface PeriodPanelProps {
  label: string
  /** 1-based day of the period, and its length */
  day: number
  length: number
  /** First day of the next period; left out while the period setting loads and in the landing page demo */
  nextPayday?: string
  income: number
  expense: number
  /** Totals of the previous period up to the same day; null while loading */
  previous: { income: number; expense: number } | null
  isPending: boolean
}

/** Change against the previous period, colored by whether the direction is good news. */
function Delta({ current, previous, higherIsGood }: { current: number; previous: number; higherIsGood: boolean }) {
  if (previous <= 0) return <span className="text-muted-foreground">Periode lalu belum ada catatan</span>
  const change = (current - previous) / previous
  const percent = Math.round(Math.abs(change) * 100)
  if (percent === 0) return <span className="text-muted-foreground">Sama dengan periode lalu</span>
  const up = change > 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        up === higherIsGood ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {up ? "Naik" : "Turun"} {percent}% dari periode lalu
    </span>
  )
}

/**
 * How much of this period's income is left. The gauge fills with spending and
 * carries a marker for today, so spending faster than time passes is visible
 * without reading a number.
 */
export function PeriodPanel({ label, day, length, nextPayday, income, expense, previous, isPending }: PeriodPanelProps) {
  const net = income - expense
  const over = net < 0
  const used = income > 0 ? expense / income : 0
  const elapsed = day / length
  const pending = isPending ? "…" : null

  return (
    <section aria-label="Periode ini" className="surface flex flex-col gap-5 p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
          <h2 className="font-sans font-normal tracking-normal">{over ? "Kurang periode ini" : "Sisa periode ini"}</h2>
          <span>{label}</span>
        </div>
        <p
          className={cn(
            "mt-1 font-heading text-2xl leading-tight font-bold tabular-nums sm:text-3xl",
            over && "text-red-600 dark:text-red-400"
          )}
        >
          {pending ?? formatRupiah(Math.abs(net))}
        </p>
      </div>

      {!isPending &&
        (income > 0 ? (
          <div>
            <div className="relative">
              <div
                role="progressbar"
                aria-label="Pemasukan yang sudah terpakai"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round(used * 100))}
                className="h-4 overflow-hidden rounded-md bg-accent"
              >
                <div
                  className={cn("h-full transition-[width] duration-500", over ? "bg-red-600 dark:bg-red-500" : "bg-primary")}
                  style={{ width: `${Math.min(1, used) * 100}%` }}
                />
              </div>
              <span
                aria-hidden
                className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
                style={{ left: `${elapsed * 100}%` }}
              />
            </div>
            <div aria-hidden className="relative mt-2 h-4 text-xs text-muted-foreground">
              <span
                className="absolute -translate-x-1/2 whitespace-nowrap"
                style={{ left: `clamp(1.5rem, ${elapsed * 100}%, calc(100% - 1.5rem))` }}
              >
                Hari ini
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {over
                ? "Pengeluaran sudah melebihi pemasukan periode ini."
                : `${Math.round(used * 100)}% pemasukan sudah terpakai pada hari ke-${day} dari ${length}.`}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada pemasukan yang dicatat. Hari ke-{day} dari {length}.
          </p>
        ))}

      {nextPayday && (
        <div className="mt-auto flex items-baseline justify-between gap-3 border-t pt-4">
          {/* The period starts on payday, so its first day is payday itself. */}
          <p className="text-sm text-muted-foreground">
            {day === 1 ? "Hari ini gajian. Berikutnya" : "Gajian berikutnya"} {formatShortDate(nextPayday)}
          </p>
          <p className="shrink-0 font-semibold tabular-nums sm:text-lg">{dueLabel(nextPayday)}</p>
        </div>
      )}

      <dl className={cn("grid grid-cols-2 gap-4 border-t pt-4", !nextPayday && "mt-auto")}>
        {[
          { title: "Pemasukan", value: income, before: previous?.income, higherIsGood: true },
          { title: "Pengeluaran", value: expense, before: previous?.expense, higherIsGood: false },
        ].map((r) => (
          <div key={r.title} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{r.title}</dt>
            <dd className="font-semibold tabular-nums sm:text-lg">{pending ?? formatRupiah(r.value)}</dd>
            {r.before !== undefined && !isPending && (
              <dd className="mt-0.5 text-xs">
                <Delta current={r.value} previous={r.before} higherIsGood={r.higherIsGood} />
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  )
}
