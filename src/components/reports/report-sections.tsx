import { useState } from "react"
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Scale } from "lucide-react"

import { IconBadge } from "@/components/common/icon-badge"
import { MemberAvatar } from "@/components/common/member-avatar"
import { SignedAmount } from "@/components/transactions/transaction-amount"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatLongDate, formatRupiah } from "@/lib/format"
import type { CategoryShare, DayTotals, MemberTotals, MonthTotals, Totals } from "@/lib/report"
import { cn } from "@/lib/utils"

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 0 })

/** "12% lebih banyak dari periode lalu", or null when there is no earlier figure to compare with. */
function changeText(current: number, previous: number | undefined, against: string): string | null {
  if (previous === undefined || previous === 0) return null
  const ratio = (current - previous) / previous
  if (Math.abs(ratio) < 0.005) return `Sama dengan ${against}`
  return `${percent.format(Math.abs(ratio))} ${ratio > 0 ? "lebih banyak" : "lebih sedikit"} dari ${against}`
}

interface SummaryTilesProps {
  totals: Totals
  /** Totals of the period before, for the comparison line */
  previous?: Totals
  /** "periode lalu" */
  againstLabel?: string
}

export function SummaryTiles({ totals, previous, againstLabel = "periode lalu" }: SummaryTilesProps) {
  const tiles = [
    {
      label: "Pemasukan",
      icon: ArrowDownLeft,
      value: <span className="tabular-nums">{formatRupiah(totals.income)}</span>,
      change: changeText(totals.income, previous?.income, againstLabel),
      iconClass: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    },
    {
      label: "Pengeluaran",
      icon: ArrowUpRight,
      value: <span className="tabular-nums">{formatRupiah(totals.expense)}</span>,
      change: changeText(totals.expense, previous?.expense, againstLabel),
      iconClass: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300",
    },
    {
      label: "Selisih",
      icon: Scale,
      value: <SignedAmount value={totals.net} className="font-heading" />,
      change: totals.income > 0 && totals.net > 0 ? `${percent.format(totals.net / totals.income)} pemasukan tersisa` : null,
      iconClass: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {tiles.map(({ label, icon: Icon, value, change, iconClass }) => (
        <div key={label} className="surface p-4">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className={cn("flex size-7 items-center justify-center rounded-full", iconClass)}>
              <Icon className="size-4" />
            </span>
            {label}
          </p>
          <p className="mt-2 font-heading text-xl font-bold">{value}</p>
          {change && <p className="mt-0.5 text-xs text-muted-foreground">{change}</p>}
        </div>
      ))}
    </div>
  )
}

function CategoryRows({ rows, empty }: { rows: CategoryShare[]; empty: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3">
          <IconBadge icon={r.icon} color={r.color} size="sm" shape="square" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold">{formatRupiah(r.total)}</span>
                <span className="ml-2 inline-block w-9 text-right text-muted-foreground">
                  {percent.format(r.share)}
                </span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${Math.max(r.share * 100, 1)}%`, backgroundColor: r.color }} />
            </div>
            <p className="text-xs text-muted-foreground">{r.count} transaksi</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function CategoryBreakdown({ expense, income }: { expense: CategoryShare[]; income: CategoryShare[] }) {
  const [tab, setTab] = useState<"expense" | "income">("expense")
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Per kategori</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="w-full">
            <TabsTrigger value="expense" className="h-9">Pengeluaran</TabsTrigger>
            <TabsTrigger value="income" className="h-9">Pemasukan</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "expense" ? (
          <CategoryRows rows={expense} empty="Belum ada pengeluaran." />
        ) : (
          <CategoryRows rows={income} empty="Belum ada pemasukan." />
        )}
      </CardContent>
    </Card>
  )
}

export function MemberBreakdown({ members }: { members: MemberTotals[] }) {
  if (members.length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Per pencatat</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <MemberAvatar name={m.name} color={m.color} />
              <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
              <span className="text-right text-sm tabular-nums">
                {m.income > 0 && (
                  <span className="block text-emerald-600 dark:text-emerald-400">+{formatRupiah(m.income)}</span>
                )}
                {m.expense > 0 && (
                  <span className="block text-red-600 dark:text-red-400">−{formatRupiah(m.expense)}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

/**
 * The yearly chart's numbers, so nothing depends on reading bar heights.
 * A table from the small breakpoint up; on phones a list, because four Rupiah
 * columns don't fit a phone's width.
 */
export function MonthTable({ months }: { months: MonthTotals[] }) {
  return (
    <>
      <ul className="divide-y sm:hidden">
        {months.map((m) => (
          <li key={m.period.start} className="py-2.5 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{m.longLabel}</span>
              <SignedAmount value={m.net} className="text-sm" />
            </div>
            <p className="text-sm text-muted-foreground tabular-nums">
              Masuk {formatRupiah(m.income)} · Keluar {formatRupiah(m.expense)}
            </p>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th scope="col" className="px-1 py-2 font-medium">Bulan</th>
            <th scope="col" className="px-1 py-2 text-right font-medium">Pemasukan</th>
            <th scope="col" className="px-1 py-2 text-right font-medium">Pengeluaran</th>
            <th scope="col" className="px-1 py-2 text-right font-medium">Selisih</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {months.map((m) => (
            <tr key={m.period.start} className="border-b last:border-0">
              <th scope="row" className="px-1 py-2 text-left font-medium">{m.longLabel}</th>
              <td className="px-1 py-2 text-right">{formatRupiah(m.income)}</td>
              <td className="px-1 py-2 text-right">{formatRupiah(m.expense)}</td>
              <td className="px-1 py-2 text-right">
                <SignedAmount value={m.net} className="font-medium" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/**
 * The daily chart's numbers behind a disclosure: readable without hovering, by
 * keyboard, and by screen readers. Days without spending are left out.
 */
export function DailyTable({ days }: { days: DayTotals[] }) {
  const spent = days.filter((d) => d.expense > 0)
  if (spent.length === 0) return null
  return (
    <details className="group rounded-xl bg-muted/50 px-3">
      <summary className="flex h-11 cursor-pointer items-center justify-between rounded-xl text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Lihat angka per hari
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {spent.length} hari
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <ul className="divide-y pb-2 text-sm tabular-nums">
        {spent.map((d) => (
          <li key={d.date} className="flex justify-between gap-3 py-2">
            <span>{formatLongDate(d.date)}</span>
            <span className="font-medium">{formatRupiah(d.expense)}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}
