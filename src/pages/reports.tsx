import { lazy, Suspense, useMemo, useState } from "react"
import { ChartColumn, Download } from "lucide-react"

import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { PeriodNavigator } from "@/components/period/period-navigator"
import { ExportSheet } from "@/components/reports/export-sheet"
import {
  CategoryBreakdown,
  DailyTable,
  MemberBreakdown,
  MonthTable,
  SummaryTiles,
} from "@/components/reports/report-sections"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLookups } from "@/hooks/use-lookups"
import { usePeriodStartDay } from "@/hooks/use-settings"
import { summarizeTransactions, useAllTransactionsBetween } from "@/hooks/use-transactions"
import { errorMessage } from "@/lib/error"
import { formatRupiah, formatShortDate, fromIso, todayWib } from "@/lib/format"
import { getPeriod } from "@/lib/period"
import {
  periodsOfYear,
  totalsByCategory,
  totalsByDay,
  totalsByMember,
  totalsByPeriod,
  type ReportData,
} from "@/lib/report"

// recharts is fairly large; load it separately, like the home page chart.
const DailyExpenseChart = lazy(() =>
  import("@/components/reports/report-charts").then((m) => ({ default: m.DailyExpenseChart }))
)
const MonthlyChart = lazy(() =>
  import("@/components/reports/report-charts").then((m) => ({ default: m.MonthlyChart }))
)

type Mode = "month" | "year"

/** The year whose twelve periods include today. */
function currentReportYear(startDay: number): number {
  return fromIso(getPeriod(startDay).start).getUTCFullYear()
}

export function ReportsPage() {
  const [mode, setMode] = useState<Mode>("month")
  const [monthOffset, setMonthOffset] = useState(0)
  const [yearOffset, setYearOffset] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)

  const startDay = usePeriodStartDay()
  const { lookups, isPending: lookupsPending } = useLookups()

  const period = getPeriod(startDay, monthOffset)
  const previousPeriod = getPeriod(startDay, monthOffset - 1)
  const year = currentReportYear(startDay) + yearOffset
  const periods = useMemo(() => periodsOfYear(startDay, year), [startDay, year])
  const yearRange = {
    start: periods[0].start,
    end: periods[11].end,
    label: String(year),
  }

  const range = mode === "month" ? period : yearRange
  const current = useAllTransactionsBetween(range.start, range.end)
  // Only the monthly report compares with the period before.
  const previous = useAllTransactionsBetween(previousPeriod.start, previousPeriod.end, mode === "month")

  const report = useMemo<ReportData | null>(() => {
    if (!current.data) return null
    const transactions = current.data
    const rangeLabel = `${formatShortDate(range.start, true)} – ${formatShortDate(range.end, true)}`
    return {
      kind: mode,
      title: mode === "month" ? `Laporan ${period.label}` : `Laporan tahun ${year}`,
      rangeLabel,
      start: range.start,
      end: range.end,
      totals: summarizeTransactions(transactions),
      expenseByCategory: totalsByCategory(transactions, "expense", lookups),
      incomeByCategory: totalsByCategory(transactions, "income", lookups),
      byMember: totalsByMember(transactions, lookups),
      months: mode === "year" ? totalsByPeriod(transactions, periods) : undefined,
      transactions,
    }
  }, [current.data, lookups, mode, period.label, periods, range.start, range.end, year])

  const days = useMemo(
    () => (mode === "month" && current.data ? totalsByDay(current.data, period.start, period.end) : []),
    [mode, current.data, period.start, period.end]
  )

  const today = todayWib()
  // Average per month over the months that have started, so a year in progress isn't diluted.
  const monthsElapsed = report?.months?.filter((m) => m.period.start <= today).length ?? 0
  const averageExpense = monthsElapsed ? Math.round((report?.totals.expense ?? 0) / monthsElapsed) : 0

  return (
    <>
      <PageHeader
        description="Ringkasan pemasukan dan pengeluaran keluarga."
        action={
          <Button variant="outline" onClick={() => setExportOpen(true)} disabled={!report?.transactions.length}>
            <Download /> Ekspor
          </Button>
        }
      />

      <div className="space-y-5">
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
          <TabsList className="w-full">
            <TabsTrigger value="month" className="h-9">Bulanan</TabsTrigger>
            <TabsTrigger value="year" className="h-9">Tahunan</TabsTrigger>
          </TabsList>
        </Tabs>

        {mode === "month" ? (
          <PeriodNavigator period={period} offset={monthOffset} onOffsetChange={setMonthOffset} />
        ) : (
          <div className="space-y-1.5">
            <PeriodNavigator period={yearRange} offset={yearOffset} onOffsetChange={setYearOffset} unit="year" />
            {startDay !== 1 && (
              <p className="px-1 text-center text-xs text-muted-foreground">
                Mengikuti periode bulanan Anda: {formatShortDate(yearRange.start, true)} –{" "}
                {formatShortDate(yearRange.end, true)}
              </p>
            )}
          </div>
        )}

        {current.error && <ErrorMessage message={errorMessage(current.error)} />}

        {current.isPending || lookupsPending || !report ? (
          <Loading />
        ) : report.totals.income === 0 && report.totals.expense === 0 ? (
          <EmptyState
            icon={ChartColumn}
            title={mode === "month" ? "Belum ada pemasukan atau pengeluaran di periode ini" : `Belum ada pemasukan atau pengeluaran di tahun ${year}`}
            description="Laporan terisi sendiri dari transaksi yang dicatat. Coba pindah ke periode lain dengan tombol panah."
            className="surface"
          />
        ) : (
          <>
            <SummaryTiles
              totals={report.totals}
              previous={mode === "month" && previous.data ? summarizeTransactions(previous.data) : undefined}
            />

            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">
                  {mode === "month" ? "Pengeluaran per hari" : "Pemasukan dan pengeluaran per bulan"}
                </CardTitle>
                {mode === "year" && monthsElapsed > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Rata-rata pengeluaran {formatRupiah(averageExpense)} per bulan
                  </p>
                )}
              </CardHeader>
              <CardContent className="space-y-5">
                <Suspense fallback={<Loading />}>
                  {mode === "month" ? <DailyExpenseChart days={days} /> : <MonthlyChart months={report.months ?? []} />}
                </Suspense>
                {mode === "month" && <DailyTable days={days} />}
                {mode === "year" && report.months && <MonthTable months={report.months} />}
              </CardContent>
            </Card>

            <div className="grid items-start gap-5 lg:grid-cols-2">
              <CategoryBreakdown expense={report.expenseByCategory} income={report.incomeByCategory} />
              <MemberBreakdown members={report.byMember} />
            </div>
          </>
        )}
      </div>

      <ExportSheet open={exportOpen} onOpenChange={setExportOpen} report={report} lookups={lookups} />
    </>
  )
}
