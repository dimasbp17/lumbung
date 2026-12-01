import { lazy, Suspense } from "react"
import { Link } from "react-router"
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Receipt,
  type LucideIcon,
} from "lucide-react"

import { MemberAvatar } from "@/components/common/member-avatar"
import { BudgetSummary } from "@/components/home/budget-summary"
import { UpcomingBills } from "@/components/home/upcoming-bills"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { TransactionCard } from "@/components/transactions/transaction-card"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { formatLongDate, formatRupiah, todayWib } from "@/lib/format"
import { timeGreeting } from "@/lib/greeting"
import { cn } from "@/lib/utils"
import { useTransactionForm } from "@/providers/transaction-form-context"
import type { TransactionType } from "@/types"

// recharts is fairly large; load it separately so the first page is faster.
const CategoryChart = lazy(() =>
  import("@/components/home/category-chart").then((m) => ({ default: m.CategoryChart }))
)

const quickActions: { type: TransactionType; label: string; icon: LucideIcon; className: string }[] = [
  {
    type: "expense",
    label: "Pengeluaran",
    icon: ArrowUpRight,
    className: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300",
  },
  {
    type: "income",
    label: "Pemasukan",
    icon: ArrowDownLeft,
    className: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    type: "transfer",
    label: "Transfer",
    icon: ArrowLeftRight,
    className: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  },
]

export function HomePage() {
  const period = usePeriod()
  const { openForm, openFormWithType } = useTransactionForm()
  const { lookups } = useLookups()
  const wallets = useWallets()
  const periodTransactions = useTransactionsInRange(period.start, period.end)
  const recent = useRecentTransactions(5)
  const { data: members = [] } = useMembers()
  const { memberId } = useLastMember()
  const member = members.find((m) => m.id === memberId)

  const totalBalance = (wallets.data ?? []).reduce((s, w) => s + w.balance, 0)
  const summary = summarizeTransactions(periodTransactions.data ?? [])
  const error = wallets.error ?? periodTransactions.error ?? recent.error

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <header className="flex animate-rise items-center gap-3">
        {member && <MemberAvatar name={member.name} color={member.color} size="lg" />}
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{formatLongDate(todayWib())}</p>
          <h2 className="truncate text-2xl font-extrabold">
            {timeGreeting()}
            {member ? `, ${member.name}` : ""}
          </h2>
        </div>
      </header>

      {error && <ErrorMessage message={errorMessage(error)} />}

      {/* Balance card */}
      <section
        aria-label="Ringkasan saldo"
        className="relative isolate animate-rise overflow-hidden rounded-[1.75rem] bg-hero p-5 shadow-elevated sm:p-7"
      >
        {/* Decoration */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-grid" />
        <div aria-hidden className="pointer-events-none absolute -top-20 -right-16 -z-10 size-56 animate-drift rounded-full bg-lime/25 blur-3xl" />

        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-white/70">Total saldo semua dompet</p>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lime px-2.5 py-1 text-xs font-semibold text-lime-foreground">
            <span className="relative flex size-1.5">
              <span className="absolute inset-0 animate-ping-soft rounded-full bg-lime-foreground/60" />
              <span className="relative size-1.5 rounded-full bg-lime-foreground" />
            </span>
            {period.label}
          </span>
        </div>
        <p className="mt-2 font-heading text-[2.25rem] leading-tight font-extrabold tracking-tight tabular-nums sm:text-5xl">
          {wallets.isPending ? "…" : formatRupiah(totalBalance)}
        </p>
        <Link
          to="/dompet"
          className="mt-1 inline-flex items-center gap-0.5 text-sm text-white/70 underline-offset-4 transition-colors hover:text-lime hover:underline"
        >
          {wallets.data?.length ?? 0} dompet <ChevronRight className="size-4" />
        </Link>

        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <div className="glass rounded-2xl p-3.5">
            <p className="flex items-center gap-1.5 text-xs text-white/70">
              <span className="flex size-6 items-center justify-center rounded-full bg-lime text-lime-foreground">
                <ArrowDownLeft className="size-3.5" strokeWidth={2.5} />
              </span>
              Pemasukan
            </p>
            <p className="mt-1.5 font-heading font-bold tabular-nums">{formatRupiah(summary.income)}</p>
          </div>
          <div className="glass rounded-2xl p-3.5">
            <p className="flex items-center gap-1.5 text-xs text-white/70">
              <span className="flex size-6 items-center justify-center rounded-full bg-white/15">
                <ArrowUpRight className="size-3.5" strokeWidth={2.5} />
              </span>
              Pengeluaran
            </p>
            <p className="mt-1.5 font-heading font-bold tabular-nums">{formatRupiah(summary.expense)}</p>
          </div>
        </div>
        <p className="mt-3 flex flex-wrap justify-end gap-x-3 text-sm text-white/70">
          <span>
            Selisih periode ini{" "}
            <span className={cn("font-semibold tabular-nums", summary.net >= 0 ? "text-lime" : "text-white")}>
              {summary.net > 0 ? "+" : summary.net < 0 ? "−" : ""}
              {formatRupiah(Math.abs(summary.net))}
            </span>
          </span>
        </p>
      </section>

      {/* Quick actions */}
      <section aria-label="Catat cepat" className="grid grid-cols-3 gap-3">
        {quickActions.map(({ type, label, icon: Icon, className }, i) => (
          <button
            key={type}
            type="button"
            onClick={() => openFormWithType(type)}
            style={{ animationDelay: `${120 + i * 70}ms` }}
            className="surface group flex animate-rise flex-col items-center gap-2 px-2 py-4 text-sm font-medium transition-transform duration-300 outline-none hover:-translate-y-0.5 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className={cn("flex size-11 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110", className)}>
              <Icon className="size-5.5" />
            </span>
            {label}
          </button>
        ))}
      </section>

      <UpcomingBills lookups={lookups} />

      <BudgetSummary transactions={periodTransactions.data ?? []} lookups={lookups} />

      {/* Expenses by category */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Pengeluaran per kategori</CardTitle>
        </CardHeader>
        <CardContent>
          {periodTransactions.isPending ? (
            <Loading />
          ) : (
            <Suspense fallback={<Loading />}>
              <CategoryChart transactions={periodTransactions.data ?? []} lookups={lookups} />
            </Suspense>
          )}
        </CardContent>
      </Card>

      {/* Recent transactions */}
      <Card>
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
              {recent.data.map((t) => (
                <TransactionCard
                  key={t.id}
                  transaction={t}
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
  )
}
