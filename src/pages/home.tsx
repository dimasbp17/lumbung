import { lazy, Suspense } from "react"
import { Link } from "react-router"
import { ChevronRight, Receipt } from "lucide-react"

import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { BalancePanel } from "@/components/home/balance-panel"
import { BudgetSummary } from "@/components/home/budget-summary"
import { CategoryChart } from "@/components/home/category-chart"
import { MonthlyExpenses } from "@/components/home/monthly-expenses"
import { PeriodPanel } from "@/components/home/period-panel"
import { ProjectionSummary } from "@/components/home/projection-summary"
import type { PacePoint } from "@/components/home/spending-pace-chart"
import { UpcomingBills } from "@/components/home/upcoming-bills"
import { TransactionCard } from "@/components/transactions/transaction-card"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useLookups } from "@/hooks/use-lookups"
import { usePeriod, useSettings } from "@/hooks/use-settings"
import { useToday } from "@/hooks/use-today"
import {
  summarizeTransactions,
  useRecentTransactions,
  useTransactionsInRange,
} from "@/hooks/use-transactions"
import { useWallets } from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { addDays, daysBetween, formatRupiah } from "@/lib/format"
import { useTransactionForm } from "@/providers/transaction-form-context"
import type { Transaction } from "@/types"

// recharts is fairly large; load the chart separately so the first paint is faster.
const SpendingPaceChart = lazy(() =>
  import("@/components/home/spending-pace-chart").then((m) => ({ default: m.SpendingPaceChart }))
)

/** Sum of one transaction type up to and including `cutoff`. */
function sumUntil(transactions: Transaction[], type: "income" | "expense", cutoff: string) {
  let total = 0
  for (const t of transactions) if (t.type === type && t.date <= cutoff) total += t.amount
  return total
}

/** Expense per day of a period, keyed by 0-based day. */
function expenseByDay(list: Transaction[], start: string) {
  const days = new Map<number, number>()
  for (const t of list) {
    if (t.type !== "expense") continue
    const day = daysBetween(start, t.date)
    days.set(day, (days.get(day) ?? 0) + t.amount)
  }
  return days
}

/** Cumulative expense per day: this period up to today, the previous one for its whole span. */
function buildPace(
  current: Transaction[],
  previous: Transaction[],
  period: { start: string; end: string },
  previousPeriod: { start: string; end: string },
  dayIndex: number
): PacePoint[] {
  const now = expenseByDay(current, period.start)
  const before = expenseByDay(previous, previousPeriod.start)
  const length = daysBetween(period.start, period.end) + 1
  const previousLength = daysBetween(previousPeriod.start, previousPeriod.end) + 1
  const points: PacePoint[] = []
  let runNow = 0
  let runBefore = 0
  for (let day = 0; day < length; day++) {
    runNow += now.get(day) ?? 0
    runBefore += before.get(day) ?? 0
    points.push({
      day,
      date: addDays(period.start, day),
      current: day <= dayIndex ? runNow : undefined,
      previous: day < previousLength ? runBefore : undefined,
    })
  }
  return points
}

export function HomePage() {
  const today = useToday()
  const settings = useSettings()
  const period = usePeriod()
  const previousPeriod = usePeriod(-1)
  const { openForm } = useTransactionForm()
  const { lookups } = useLookups()
  const wallets = useWallets()
  const periodTransactions = useTransactionsInRange(period.start, period.end)
  const previousTransactions = useTransactionsInRange(previousPeriod.start, previousPeriod.end)
  const recent = useRecentTransactions(6)

  const periodLength = daysBetween(period.start, period.end) + 1
  const dayIndex = Math.min(Math.max(daysBetween(period.start, today), 0), periodLength - 1)
  // The same day of the previous period, for a like-for-like comparison.
  const previousCutoff = addDays(previousPeriod.start, dayIndex)

  const current = periodTransactions.data ?? []
  const previous = previousTransactions.data ?? []
  const summary = summarizeTransactions(current)
  const previousIncome = sumUntil(previous, "income", previousCutoff)
  const previousExpense = sumUntil(previous, "expense", previousCutoff)
  const error = wallets.error ?? periodTransactions.error ?? previousTransactions.error ?? recent.error

  const pace = buildPace(current, previous, period, previousPeriod, dayIndex)

  const hasExpenses = pace.some((p) => (p.current ?? 0) > 0 || (p.previous ?? 0) > 0)

  return (
    <div className="space-y-4 sm:space-y-6">
      {error && <ErrorMessage message={errorMessage(error)} />}

      {/* The two questions a visit starts with: how much is there, and how much is left. */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.35fr_1fr]">
        <BalancePanel />
        <PeriodPanel
          label={period.label}
          day={dayIndex + 1}
          length={periodLength}
          nextPayday={settings.data ? addDays(period.end, 1) : undefined}
          income={summary.income}
          expense={summary.expense}
          previous={previousTransactions.data ? { income: previousIncome, expense: previousExpense } : null}
          isPending={!periodTransactions.data}
        />
      </div>

      {/*
        Two independent columns on wide screens. Below that the column wrappers
        disappear (display: contents) and `order` puts what needs action first.
      */}
      <div className="flex flex-col gap-4 sm:gap-6 xl:grid xl:grid-cols-3 xl:items-start">
        <div className="contents xl:col-span-2 xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <Card className="order-2">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Transaksi terakhir</CardTitle>
              <CardAction>
                <Button variant="ghost" size="sm" className="text-primary" nativeButton={false} render={<Link to="/transaksi" />}>
                  Lihat semua <ChevronRight />
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="px-3">
              {recent.isPending ? (
                <Loading />
              ) : recent.data?.length ? (
                <div className="space-y-0.5">
                  {recent.data.map((entry) => (
                    <TransactionCard
                      key={entry.transaction.id}
                      entry={entry}
                      lookups={lookups}
                      onClick={openForm}
                      showDate
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Receipt}
                  title="Belum ada transaksi"
                  description="Mulai catat pemasukan dan pengeluaran keluarga."
                  action={<Button onClick={() => openForm()}>Catat transaksi pertama</Button>}
                />
              )}
            </CardContent>
          </Card>

          <Card className="order-4">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Pengeluaran berjalan</CardTitle>
              <CardDescription>Total pengeluaran sejak awal periode, dibanding periode lalu</CardDescription>
              <CardAction>
                <ul className="flex flex-col items-end gap-1 text-xs text-muted-foreground sm:flex-row sm:gap-4">
                  <li className="flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded-full bg-chart-1" aria-hidden />
                    Periode ini
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="h-0 w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden />
                    Periode lalu
                  </li>
                </ul>
              </CardAction>
            </CardHeader>
            <CardContent className="flex-1">
              {periodTransactions.isPending || previousTransactions.isPending ? (
                <Loading />
              ) : hasExpenses ? (
                <figure className="h-full">
                  <Suspense fallback={<Loading />}>
                    <SpendingPaceChart points={pace} />
                  </Suspense>
                  <figcaption className="sr-only">
                    Pengeluaran periode ini sampai hari ke-{dayIndex + 1}: {formatRupiah(summary.expense)}. Periode lalu
                    pada hari yang sama: {formatRupiah(previousExpense)}.
                  </figcaption>
                </figure>
              ) : (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Belum ada pengeluaran di periode ini maupun periode lalu.
                </p>
              )}
            </CardContent>
          </Card>

          <MonthlyExpenses className="order-4" />
        </div>

        <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
          <UpcomingBills lookups={lookups} className="order-1" />
          <BudgetSummary transactions={current} lookups={lookups} className="order-3" />

          <Card className="order-5">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Pengeluaran per kategori</CardTitle>
            </CardHeader>
            <CardContent>
              {periodTransactions.isPending ? (
                <Loading />
              ) : (
                <CategoryChart transactions={current} lookups={lookups} />
              )}
            </CardContent>
          </Card>

          <ProjectionSummary className="order-6" />
        </div>
      </div>
    </div>
  )
}
