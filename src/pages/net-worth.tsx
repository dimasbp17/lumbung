import { lazy, Suspense, useState } from "react"
import { Link } from "react-router"
import { ChevronRight, Gem, Plus } from "lucide-react"

import { AssetDetail, AssetValueForm } from "@/components/assets/asset-detail"
import { AssetForm } from "@/components/assets/asset-form"
import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { assetKind, useAssets, useNetWorthHistory } from "@/hooks/use-assets"
import { errorMessage } from "@/lib/error"
import { formatRupiah, formatShortDate, formatSignedRupiah, fromIso } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { AssetWithValue, NetWorthPoint } from "@/types"

const NetWorthChart = lazy(() =>
  import("@/components/planning/planning-charts").then((m) => ({ default: m.NetWorthChart }))
)

const longMonth = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })

type SheetView = { mode: "create" } | { mode: "detail" | "edit" | "value"; assetId: string }

function BreakdownRow({ label, value, to, negative }: { label: string; value: number; to: string; negative?: boolean }) {
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-2.5 py-2 outline-none hover:bg-muted focus-visible:bg-muted"
      >
        <span>{label}</span>
        <span className="flex items-center gap-1 font-medium tabular-nums">
          {negative && value > 0 ? "−" : ""}
          {formatRupiah(value)}
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </span>
      </Link>
    </li>
  )
}

function Breakdown({ point }: { point: NetWorthPoint }) {
  const owned = point.wallets + point.savings + point.assets + point.receivables
  const owed = point.payables + point.loans
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-baseline justify-between gap-2 text-lg font-semibold">
            Yang dimiliki <span className="text-base tabular-nums">{formatRupiah(owned)}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3">
          <ul className="space-y-0.5">
            <BreakdownRow label="Saldo dompet" value={point.wallets} to="/dompet" />
            <BreakdownRow label="Tabungan" value={point.savings} to="/tabungan" />
            <BreakdownRow label="Aset lain" value={point.assets} to="#aset" />
            <BreakdownRow label="Piutang" value={point.receivables} to="/utang" />
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-baseline justify-between gap-2 text-lg font-semibold">
            Kewajiban <span className="text-base tabular-nums">{owed > 0 ? "−" : ""}{formatRupiah(owed)}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3">
          <ul className="space-y-0.5">
            <BreakdownRow label="Utang" value={point.payables} to="/utang" negative />
            <BreakdownRow label="Sisa cicilan" value={point.loans} to="/cicilan" negative />
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

function AssetRow({ asset, onOpen }: { asset: AssetWithValue; onOpen: () => void }) {
  const { icon: Icon, label } = assetKind(asset.kind)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-3 text-left outline-none hover:bg-muted focus-visible:bg-muted"
    >
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{asset.name}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {[label, asset.valueDate ? `per ${formatShortDate(asset.valueDate, true)}` : null].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{formatRupiah(asset.value)}</span>
    </button>
  )
}

export function NetWorthPage() {
  const history = useNetWorthHistory(12)
  const assets = useAssets()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<SheetView>({ mode: "create" })
  const [formKey, setFormKey] = useState(0)

  const show = (next: SheetView) => {
    setView(next)
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  const asset = view.mode === "create" ? null : ((assets.data ?? []).find((a) => a.id === view.assetId) ?? null)
  const backToDetail = () => asset && show({ mode: "detail", assetId: asset.id })

  const points = history.data ?? []
  const current = points[points.length - 1]
  const previous = points[points.length - 2]
  const change = current && previous ? current.total - previous.total : null

  return (
    <>
      <PageHeader description="Semua yang dimiliki keluarga dikurangi utang dan sisa cicilan." />

      <div className="space-y-5">
        {history.error && <ErrorMessage message={errorMessage(history.error)} />}

        {history.isPending ? (
          <Loading />
        ) : current ? (
          <>
            <section aria-label="Kekayaan bersih" className="surface p-5 sm:p-6">
              <p className="text-sm text-muted-foreground">Kekayaan bersih hari ini</p>
              <p
                className={cn(
                  "font-heading text-4xl font-bold tracking-tight tabular-nums",
                  current.total < 0 && "text-red-600 dark:text-red-400"
                )}
              >
                {formatRupiah(current.total)}
              </p>
              {change !== null && previous && (
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  <span
                    className={cn(
                      "font-semibold",
                      change > 0 ? "text-emerald-700 dark:text-emerald-400" : change < 0 && "text-red-600 dark:text-red-400"
                    )}
                  >
                    {formatSignedRupiah(change)}
                  </span>{" "}
                  dari akhir {longMonth.format(fromIso(previous.month_end))}
                </p>
              )}
            </section>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">12 bulan terakhir</CardTitle>
              </CardHeader>
              <CardContent>
                <Suspense fallback={<Loading />}>
                  <NetWorthChart points={points} />
                </Suspense>
                <table className="sr-only">
                  <caption>Kekayaan bersih di akhir setiap bulan</caption>
                  <thead>
                    <tr>
                      <th scope="col">Bulan</th>
                      <th scope="col">Kekayaan bersih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.month_end}>
                        <td>{longMonth.format(fromIso(p.month_end))}</td>
                        <td>{formatRupiah(p.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-muted-foreground">
                  Nilai aset di bulan lalu memakai nilai terakhir yang tercatat sampai bulan itu.
                </p>
              </CardContent>
            </Card>

            <Breakdown point={current} />
          </>
        ) : null}

        <Card id="aset">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Aset lain</CardTitle>
            <CardAction>
              <Button variant="outline" className="h-11" onClick={() => show({ mode: "create" })}>
                <Plus /> Tambah aset
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-3">
            {assets.error ? (
              <ErrorMessage message={errorMessage(assets.error)} />
            ) : assets.isPending ? (
              <Loading />
            ) : assets.data.length === 0 ? (
              <EmptyState
                icon={Gem}
                title="Belum ada aset"
                description="Emas, reksa dana, saham, deposito, rumah, atau kendaraan. Perbarui nilainya sesekali agar grafik tetap akurat."
                action={<Button onClick={() => show({ mode: "create" })}>Tambah aset</Button>}
              />
            ) : (
              <div className="space-y-0.5">
                {assets.data.map((a) => (
                  <AssetRow key={a.id} asset={a} onOpen={() => show({ mode: "detail", assetId: a.id })} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ResponsiveSheet
        open={open}
        onOpenChange={setOpen}
        title={
          view.mode === "create"
            ? "Tambah aset"
            : view.mode === "edit"
              ? "Ubah aset"
              : view.mode === "value"
                ? "Perbarui nilai"
                : (asset?.name ?? "Aset")
        }
        description="Aset di luar dompet dan nilainya dari waktu ke waktu."
      >
        {view.mode === "create" && <AssetForm key={formKey} onDone={() => setOpen(false)} />}
        {asset && view.mode === "detail" && (
          <AssetDetail
            asset={asset}
            onUpdateValue={() => show({ mode: "value", assetId: asset.id })}
            onEdit={() => show({ mode: "edit", assetId: asset.id })}
          />
        )}
        {asset && view.mode === "edit" && (
          <AssetForm key={formKey} asset={asset} onDone={backToDetail} onDeleted={() => setOpen(false)} />
        )}
        {asset && view.mode === "value" && <AssetValueForm key={formKey} asset={asset} onDone={backToDetail} />}
      </ResponsiveSheet>
    </>
  )
}
