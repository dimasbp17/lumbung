import { Link } from "react-router"
import { ChevronRight } from "lucide-react"

import { ErrorMessage, Loading } from "@/components/common/status"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useMonthlyExpenses } from "@/hooks/use-monthly-expenses"
import { errorMessage } from "@/lib/error"
import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Total expense per monthly period, newest first, with the average of the finished ones. */
export function MonthlyExpenses({ className }: { className?: string }) {
  const { data: months = [], isPending, error } = useMonthlyExpenses()

  // The current period is still running and would pull the average down.
  const finished = months.filter((m) => !m.isCurrent)
  const average = finished.length ? Math.round(finished.reduce((s, m) => s + m.total, 0) / finished.length) : null
  const highest = Math.max(...months.map((m) => m.total), 1)

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Pengeluaran per bulan</CardTitle>
        {average !== null && (
          <CardDescription className="tabular-nums">
            Rata-rata {formatRupiah(average)} per bulan, tanpa bulan berjalan
          </CardDescription>
        )}
        <CardAction>
          <Button variant="ghost" size="sm" className="text-primary" nativeButton={false} render={<Link to="/laporan" />}>
            Laporan <ChevronRight />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Loading />
        ) : error ? (
          <ErrorMessage message={errorMessage(error)} />
        ) : months.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Belum ada pengeluaran yang dicatat.</p>
        ) : (
          <ul className="space-y-4">
            {months.map((m) => (
              <li key={m.period.start} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-medium">
                    {m.period.label}
                    {m.isCurrent && <span className="ml-2 font-normal text-muted-foreground">Berjalan</span>}
                  </span>
                  <span className="ml-auto font-semibold tabular-nums">{formatRupiah(m.total)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className={cn("h-full rounded-full", m.isCurrent ? "bg-primary" : "bg-primary/50")}
                    style={{ width: `${(m.total / highest) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
