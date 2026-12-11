import { lazy, Suspense, type ReactNode } from "react"
import { Link } from "react-router"
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Receipt,
  Scale,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"

import { MemberAvatar } from "@/components/common/member-avatar"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { BudgetSummary } from "@/components/home/budget-summary"
import { ProjectionSummary } from "@/components/home/projection-summary"
import type { PacePoint } from "@/components/home/spending-pace-chart"
import { UpcomingBills } from "@/components/home/upcoming-bills"
import { TransactionCard } from "@/components/transactions/transaction-card"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useLookups } from "@/hooks/use-lookups"
import { useLastMember, useMembers } from "@/hooks/use-members"
import { usePeriod } from "@/hooks/use-settings"
import {
  summarizeTransactions,
  useRecentTransactions,
  useTransactionsInRange,
} from "@/hooks/use-transactions"
import { useWallets } from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { addDays, daysBetween, formatLongDate, formatRupiah, todayWib } from "@/lib/format"
import { timeGreeting } from "@/lib/greeting"
import { cn } from "@/lib/utils"
import { useTransactionForm } from "@/providers/transaction-form-context"
import type { Transaction, TransactionType } from "@/types"

// recharts is fairly large; load the charts separately so the first paint is faster.
const CategoryChart = lazy(() =>
  import("@/components/home/category-chart").then((m) => ({ default: m.CategoryChart }))
)
const SpendingPaceChart = lazy(() =>
  import("@/components/home/spending-pace-chart").then((m) => ({ default: m.SpendingPaceChart }))
)

const quickActions: { type: TransactionType; label: string; icon: LucideIcon; iconClass: string }[] = [
  { type: "expense", label: "Pengeluaran", icon: ArrowUpRight, iconClass: "text-red-600 dark:text-red-400" },
  { type: "income", label: "Pemasukan", icon: ArrowDownLeft, iconClass: "text-emerald-600 dark:text-emerald-400" },
  { type: "transfer", label: "Transfer", icon: ArrowLeftRight, iconClass: "text-sky-600 dark:text-sky-400" },
]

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
        "inline-flex items-center gap-1 font-medium",
        up === higherIsGood ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {up ? "Naik" : "Turun"} {percent}% dari periode lalu
    </span>
  )
}

function KpiTile({
  label,
  icon: Icon,
  iconClass,
  value,
  footer,
  className,
}: {
  label: string
  icon: LucideIcon
  iconClass: string
  value: ReactNode
  footer: ReactNode
  className?: string
}) {
  return (
    <div className={cn("surface @container flex flex-col gap-2.5 p-4 sm:p-5", className)}>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", iconClass)} aria-hidden>
          <Icon className="size-4" />
        </span>
        {label}
      </p>
      <p className="font-heading text-lg leading-tight font-bold tracking-tight tabular-nums @[13rem]:text-2xl">{value}</p>
      <p className="mt-auto text-xs @[13rem]:text-sm">{footer}</p>
    </div>
  )
}

export function HomePage() {
  const period = usePeriod()
  const previousPeriod = usePeriod(-1)
  const { openForm, openFormWithType } = useTransactionForm()
  const { lookups } = useLookups()
  const wallets = useWallets()
  const periodTransactions = useTransactionsInRange(period.start, period.end)
  const previousTransactions = useTransactionsInRange(previousPeriod.start, previousPeriod.end)
  const recent = useRecentTransactions(6)
  const { data: members = [] } = useMembers()
  const { memberId } = useLastMember()
  const member = members.find((m) => m.id === memberId)

  const today = todayWib()
  const periodLength = daysBetween(period.start, period.end) + 1
  const dayIndex = Math.min(Math.max(daysBetween(period.start, today), 0), periodLength - 1)
  // The same day of the previous period, for a like-for-like comparison.
  const previousCutoff = addDays(previousPeriod.start, dayIndex)

  const totalBalance = (wallets.data ?? []).reduce((s, w) => s + w.balance, 0)
  const current = periodTransactions.data ?? []
  const previous = previousTransactions.data ?? []
  const summary = summarizeTransactions(current)
  const previousIncome = sumUntil(previous, "income", previousCutoff)
  const previousExpense = sumUntil(previous, "expense", previousCutoff)
  const kept = summary.income > 0 ? Math.round((summary.net / summary.income) * 100) : null
  const error = wallets.error ?? periodTransactions.error ?? previousTransactions.error ?? recent.error

  const pace = buildPace(current, previous, period, previousPeriod, dayIndex)

  const hasExpenses = pace.some((p) => (p.current ?? 0) > 0 || (p.previous ?? 0) > 0)

  return (
    <div className="space-y-6">
      {/* Greeting and quick actions */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {member && <MemberAvatar name={member.name} color={member.color} size="lg" />}
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{formatLongDate(today)}</p>
            <h2 className="truncate text-2xl font-bold">
              {timeGreeting()}
              {member ? `, ${member.name}` : ""}
            </h2>
          </div>
        </div>
        <div role="group" aria-label="Catat cepat" className="grid grid-cols-3 gap-2 lg:flex">
          {quickActions.map(({ type, label, icon: Icon, iconClass }) => (
            <Button
              key={type}
              variant="outline"
              onClick={() => openFormWithType(type)}
              className="h-auto min-h-11 flex-col gap-1 bg-card px-2 py-2 text-xs sm:h-11 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm"
            >
              <Icon className={cn("size-4", iconClass)} strokeWidth={2.4} />
              {label}
            </Button>
          ))}
        </div>
      </header>

      {error && <ErrorMessage message={errorMessage(error)} />}

      {/* Key figures */}
      <section aria-label="Ringkasan" className="space-y-2">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="relative isolate col-span-2 flex flex-col overflow-hidden rounded-3xl bg-hero p-5 shadow-soft sm:col-span-3 sm:p-6 xl:col-span-1">
            <p className="text-sm text-white/70">Total saldo semua dompet</p>
            <p className="mt-1 font-heading text-3xl leading-tight font-bold tracking-tight tabular-nums sm:text-4xl">
              {wallets.isPending ? "…" : formatRupiah(totalBalance)}
            </p>
            <Link
              to="/dompet"
              className="mt-1 inline-flex min-h-11 w-fit items-center gap-0.5 text-sm text-white/75 underline-offset-4 transition-colors hover:text-lime hover:underline"
            >
              {wallets.data?.length ?? 0} dompet <ChevronRight className="size-4" />
            </Link>
            <div className="mt-auto pt-3">
              <div className="flex flex-wrap justify-between gap-x-3 text-xs text-white/75">
                <span>{period.label}</span>
                <span className="tabular-nums">
                  Hari ke-{dayIndex + 1} dari {periodLength}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Hari berjalan di periode ini"
                aria-valuemin={1}
                aria-valuemax={periodLength}
                aria-valuenow={dayIndex + 1}
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/12"
              >
                <div
                  className="h-full rounded-full bg-lime"
                  style={{ width: `${((dayIndex + 1) / periodLength) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <KpiTile
            label="Pemasukan"
            icon={ArrowDownLeft}
            iconClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
            value={periodTransactions.isPending ? "…" : formatRupiah(summary.income)}
            footer={
              previousTransactions.isPending ? null : (
                <Delta current={summary.income} previous={previousIncome} higherIsGood />
              )
            }
          />
          <KpiTile
            label="Pengeluaran"
            icon={ArrowUpRight}
            iconClass="bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300"
            value={periodTransactions.isPending ? "…" : formatRupiah(summary.expense)}
            footer={
              previousTransactions.isPending ? null : (
                <Delta current={summary.expense} previous={previousExpense} higherIsGood={false} />
              )
            }
          />
          <KpiTile
            className="col-span-2 sm:col-span-1"
            label="Selisih"
            icon={Scale}
            iconClass="bg-accent text-accent-foreground"
            value={
              periodTransactions.isPending ? (
                "…"
              ) : (
                <span className={cn(summary.net < 0 && "text-red-600 dark:text-red-400")}>
                  {summary.net > 0 ? "+" : summary.net < 0 ? "−" : ""}
                  {formatRupiah(Math.abs(summary.net))}
                </span>
              )
            }
            footer={
              <span className="text-muted-foreground">
                {kept === null
                  ? "Belum ada pemasukan periode ini"
                  : kept >= 0
                    ? `${kept}% pemasukan masih tersisa`
                    : `Pengeluaran melebihi pemasukan ${Math.abs(kept)}%`}
              </span>
            }
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Perbandingan dengan periode lalu dihitung sampai hari yang sama (hari ke-{dayIndex + 1}).
        </p>
      </section>

      {/*
        Dashboard grid. On wide screens: the spending chart and categories on
        top, recent transactions on the left with bills, projection and budgets
        stacked on the right. On phones, actionable cards (bills) come first.
      */}
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        <UpcomingBills lookups={lookups} className="order-1 xl:order-5" />
        <ProjectionSummary className="order-2 xl:order-4" />

        <Card className="order-3 xl:order-1 xl:col-span-2">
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

        <Card className="order-4 xl:order-2">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Pengeluaran per kategori</CardTitle>
          </CardHeader>
          <CardContent>
            {periodTransactions.isPending ? (
              <Loading />
            ) : (
              <Suspense fallback={<Loading />}>
                <CategoryChart transactions={current} lookups={lookups} />
              </Suspense>
            )}
          </CardContent>
        </Card>

        <BudgetSummary transactions={current} lookups={lookups} className="order-5 xl:order-6" />

        <Card className="order-6 xl:order-3 xl:col-span-2 xl:row-span-3">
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
      </div>
    </div>
  )
}
