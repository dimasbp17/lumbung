import { lazy, Suspense, useState } from "react"
import { Link } from "react-router"
import { CircleAlert, RotateCcw, TrendingUp } from "lucide-react"

import { AmountInput } from "@/components/common/amount-input"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SPENDING_WINDOW_DAYS, useCashFlowProjection, type ProjectionHorizon } from "@/hooks/use-projection"
import { errorMessage } from "@/lib/error"
import { daysBetween, formatLongDate, formatRupiah, formatShortDate, formatSignedRupiah, todayWib } from "@/lib/format"
import { cn } from "@/lib/utils"

const ProjectionChart = lazy(() =>
  import("@/components/planning/planning-charts").then((m) => ({ default: m.ProjectionChart }))
)

const horizons: { value: ProjectionHorizon; label: string }[] = [
  { value: "period", label: "Akhir periode" },
  { value: "30", label: "30 hari" },
  { value: "90", label: "90 hari" },
]

export function ProjectionPage() {
  const [horizon, setHorizon] = useState<ProjectionHorizon>("period")
  const [dailyOverride, setDailyOverride] = useState<number | null>(null)
  const { isPending, error, projection, spending, endDate, hasWallets } = useCashFlowProjection(horizon, dailyOverride)

  const today = todayWib()
  const daily = dailyOverride ?? spending?.perDay ?? 0
  // How much less per day keeps the lowest point at zero.
  const cutPerDay =
    projection && projection.lowest.balance < 0
      ? Math.ceil(-projection.lowest.balance / Math.max(daysBetween(today, projection.lowest.date), 1))
      : 0

  return (
    <>
      <PageHeader description="Perkiraan saldo semua dompet ke depan, dari tagihan, cicilan, pemasukan rutin, dan kebiasaan belanja." />

      <div className="space-y-5">
        <div role="radiogroup" aria-label="Jangka waktu" className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1 sm:max-w-md">
          {horizons.map((h) => (
            <button
              key={h.value}
              type="button"
              role="radio"
              aria-checked={horizon === h.value}
              onClick={() => setHorizon(h.value)}
              className={cn(
                "h-11 rounded-xl text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                horizon === h.value ? "bg-card font-semibold ring-1 ring-foreground/10" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {h.label}
            </button>
          ))}
        </div>

        {error && <ErrorMessage message={errorMessage(error)} />}

        {isPending ? (
          <Loading />
        ) : !projection || !endDate ? null : !hasWallets ? (
          <EmptyState
            icon={TrendingUp}
            title="Belum ada dompet"
            description="Proyeksi dihitung dari saldo dompet. Tambahkan dompet dan saldo awalnya dulu."
            action={<Button nativeButton={false} render={<Link to="/dompet" />}>Buka Dompet</Button>}
          />
        ) : (
          <>
            <section aria-label="Ringkasan proyeksi" className="surface grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <div>
                <p className="text-sm text-muted-foreground">Perkiraan saldo {formatLongDate(endDate)}</p>
                <p
                  className={cn(
                    "font-heading text-4xl font-bold tracking-tight tabular-nums",
                    projection.endBalance < 0 && "text-red-600 dark:text-red-400"
                  )}
                >
                  {formatRupiah(projection.endBalance)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  Saldo sekarang {formatRupiah(projection.startBalance)}
                </p>
              </div>
              <div className="grid content-start gap-1 text-sm tabular-nums">
                <p className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Pemasukan terjadwal</span>
                  <span className="font-medium">{formatSignedRupiah(projection.scheduledIncome)}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Tagihan dan cicilan</span>
                  <span className="font-medium">{formatSignedRupiah(-projection.scheduledExpense)}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Belanja sehari-hari</span>
                  <span className="font-medium">{formatSignedRupiah(-projection.everydaySpending)}</span>
                </p>
                <p className="flex justify-between gap-3 border-t pt-1">
                  <span className="text-muted-foreground">Terendah ({formatShortDate(projection.lowest.date)})</span>
                  <span className={cn("font-semibold", projection.lowest.balance < 0 && "text-red-600 dark:text-red-400")}>
                    {formatRupiah(projection.lowest.balance)}
                  </span>
                </p>
              </div>
            </section>

            {projection.firstNegative && (
              <div role="alert" className="flex gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-300">
                <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
                <p>
                  Saldo diperkirakan minus mulai <strong>{formatLongDate(projection.firstNegative)}</strong>, paling rendah{" "}
                  <strong className="tabular-nums">{formatRupiah(projection.lowest.balance)}</strong>. Kurangi belanja sekitar{" "}
                  <strong className="tabular-nums">{formatRupiah(cutPerDay)}</strong> per hari, atau siapkan dana tambahan sebelum tanggal itu.
                </p>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Saldo per hari</CardTitle>
              </CardHeader>
              <CardContent>
                <Suspense fallback={<Loading />}>
                  <ProjectionChart days={projection.days} />
                </Suspense>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Belanja sehari-hari</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <p className="text-sm text-muted-foreground">
                  {spending?.rough
                    ? `Rata-rata dari ${spending.days} hari catatan. Datanya masih sedikit, jadi perkiraan bisa meleset.`
                    : `Rata-rata pengeluaran per hari selama ${SPENDING_WINDOW_DAYS} hari terakhir, di luar tagihan rutin dan cicilan.`}{" "}
                  Ubah angkanya untuk mencoba skenario lain.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <AmountInput
                    value={daily}
                    onChange={setDailyOverride}
                    aria-label="Belanja per hari"
                    className="h-11 w-48"
                  />
                  <span className="text-sm text-muted-foreground">per hari</span>
                  {dailyOverride !== null && dailyOverride !== spending?.perDay && (
                    <Button variant="ghost" className="h-11" onClick={() => setDailyOverride(null)}>
                      <RotateCcw /> Pakai rata-rata ({formatRupiah(spending?.perDay ?? 0)})
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Yang terjadwal</CardTitle>
              </CardHeader>
              <CardContent className="px-3">
                {projection.events.length === 0 ? (
                  <p className="px-2.5 text-sm text-muted-foreground">
                    Tidak ada tagihan, cicilan, atau pemasukan rutin sampai {formatLongDate(endDate)}.{" "}
                    <Link to="/tagihan" className="font-medium text-primary underline-offset-4 hover:underline">
                      Atur tagihan rutin
                    </Link>
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {projection.events.map((e, i) => (
                      <li key={`${e.recurringId}-${e.date}-${i}`} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
                        <span className="w-16 shrink-0 text-sm text-muted-foreground tabular-nums">{formatShortDate(e.date)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate font-medium">{e.name}</span>
                            {e.overdue && <Badge variant="destructive">Terlambat</Badge>}
                          </span>
                          <span className="block text-xs text-muted-foreground tabular-nums">
                            Saldo setelahnya {formatRupiah(e.balanceAfter)}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 font-semibold tabular-nums",
                            e.amount > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-foreground"
                          )}
                        >
                          {formatSignedRupiah(e.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <p className="text-xs text-muted-foreground">
              Transfer antar dompet tidak dihitung karena tidak mengubah total saldo. Tabungan dan utang-piutang hanya
              dihitung jika dicatat sebagai tagihan rutin.
            </p>
          </>
        )}
      </div>
    </>
  )
}
