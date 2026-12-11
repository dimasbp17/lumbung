import type { Lookups } from "@/hooks/use-lookups"
import { summarizeTransactions } from "@/hooks/use-transactions"
import { addDays, fromIso, toIso } from "@/lib/format"
import { getPeriod, type Period } from "@/lib/period"
import type { CategoryType, Transaction } from "@/types"

export type Totals = ReturnType<typeof summarizeTransactions>

export interface CategoryShare {
  id: string
  name: string
  icon: string
  color: string
  total: number
  count: number
  /** 0..1 of the type's total */
  share: number
}

/** Totals per category of one type, largest first. */
export function totalsByCategory(
  transactions: Transaction[],
  type: CategoryType,
  lookups: Lookups
): CategoryShare[] {
  const sums = new Map<string, { total: number; count: number }>()
  let all = 0
  for (const t of transactions) {
    if (t.type !== type) continue
    const key = t.category_id ?? "none"
    const s = sums.get(key) ?? { total: 0, count: 0 }
    s.total += t.amount
    s.count += 1
    sums.set(key, s)
    all += t.amount
  }
  return [...sums.entries()]
    .map(([id, s]) => {
      const c = lookups.categories.get(id)
      return {
        id,
        name: c?.name ?? "Tanpa kategori",
        icon: c?.icon ?? "package",
        color: c?.color ?? "#64748b",
        total: s.total,
        count: s.count,
        share: all ? s.total / all : 0,
      }
    })
    .sort((a, b) => b.total - a.total)
}

export interface MemberTotals extends Totals {
  id: string
  name: string
  color: string
}

/** Income and expense per member who recorded them; unattributed rows are grouped last. */
export function totalsByMember(transactions: Transaction[], lookups: Lookups): MemberTotals[] {
  const sums = new Map<string, MemberTotals>()
  for (const t of transactions) {
    if (t.type === "transfer") continue
    const key = t.recorded_by && lookups.members.has(t.recorded_by) ? t.recorded_by : "none"
    let s = sums.get(key)
    if (!s) {
      const m = lookups.members.get(key)
      s = { id: key, name: m?.name ?? "Tanpa profil", color: m?.color ?? "#94a3b8", income: 0, expense: 0, net: 0 }
      sums.set(key, s)
    }
    if (t.type === "income") s.income += t.amount
    else s.expense += t.amount
    s.net = s.income - s.expense
  }
  return [...sums.values()].sort(
    (a, b) => Number(a.id === "none") - Number(b.id === "none") || b.expense - a.expense
  )
}

export interface DayTotals {
  date: string
  income: number
  expense: number
}

/** One entry per day from start to end (inclusive), including days with nothing recorded. */
export function totalsByDay(transactions: Transaction[], start: string, end: string): DayTotals[] {
  const days = new Map<string, DayTotals>()
  for (let d = start; d <= end; d = addDays(d, 1)) days.set(d, { date: d, income: 0, expense: 0 })
  for (const t of transactions) {
    const day = days.get(t.date)
    if (!day) continue
    if (t.type === "income") day.income += t.amount
    else if (t.type === "expense") day.expense += t.amount
  }
  return [...days.values()]
}

/**
 * The twelve monthly periods of a year: the ones that start in January through
 * December. With a start day of 1 that is the calendar year; with payday 25 the
 * year runs from 25 January to 24 January of the next year.
 */
export function periodsOfYear(startDay: number, year: number): Period[] {
  const day = Math.min(Math.max(Math.trunc(startDay) || 1, 1), 28)
  return Array.from({ length: 12 }, (_, month) =>
    getPeriod(day, 0, toIso(new Date(Date.UTC(year, month, day))))
  )
}

const shortMonth = new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" })
const longMonth = new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" })

export interface MonthTotals extends Totals {
  period: Period
  /** "Jan", "Feb", … — the month the period starts in */
  shortLabel: string
  /** "Januari", … */
  longLabel: string
}

export function totalsByPeriod(transactions: Transaction[], periods: Period[]): MonthTotals[] {
  return periods.map((period) => {
    const inPeriod = transactions.filter((t) => t.date >= period.start && t.date <= period.end)
    const start = fromIso(period.start)
    return {
      ...summarizeTransactions(inPeriod),
      period,
      shortLabel: shortMonth.format(start),
      longLabel: longMonth.format(start),
    }
  })
}

/** Everything a report shows, in the shape the export files are built from. */
export interface ReportData {
  kind: "month" | "year"
  /** "Laporan Desember 2026", "Laporan tahun 2026" */
  title: string
  /** "1 Des 2026 – 31 Des 2026" */
  rangeLabel: string
  start: string
  end: string
  totals: Totals
  expenseByCategory: CategoryShare[]
  incomeByCategory: CategoryShare[]
  byMember: MemberTotals[]
  /** Yearly reports only */
  months?: MonthTotals[]
  /** Newest first, as loaded */
  transactions: Transaction[]
}
