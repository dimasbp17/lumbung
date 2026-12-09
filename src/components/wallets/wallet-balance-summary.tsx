import { Scale } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useWalletBreakdown } from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { formatRupiah, formatSignedRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { WalletWithBalance } from "@/types"

interface WalletBalanceSummaryProps {
  wallet: WalletWithBalance
  /** Opens "Cocokkan saldo" for this wallet */
  onReconcile?: () => void
  /** The surrounding form has unsaved changes; reconciling would close it and lose them */
  reconcileBlocked?: boolean
}

/**
 * Current balance of a wallet with the calculation behind it, so it is clear
 * that the initial balance stays the same while transactions move the total.
 */
export function WalletBalanceSummary({ wallet, onReconcile, reconcileBlocked }: WalletBalanceSummaryProps) {
  const { data: b, isPending, error } = useWalletBreakdown(wallet.id)

  const rows: { label: string; value: number; sign: boolean }[] = b
    ? [
        { label: "Saldo awal", value: wallet.initial_balance, sign: false },
        { label: "Pemasukan", value: b.income, sign: true },
        { label: "Pengeluaran", value: -b.expense, sign: true },
        { label: "Transfer masuk", value: b.transferIn, sign: true },
        { label: "Transfer keluar", value: -b.transferOut, sign: true },
        { label: "Tabungan", value: b.savings, sign: true },
        { label: "Utang-piutang", value: b.debts, sign: true },
        { label: "Penyesuaian saldo", value: b.adjustments, sign: true },
      ].filter((r, i) => i === 0 || r.value !== 0)
    : []

  return (
    <section className="rounded-2xl bg-muted/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Saldo saat ini</p>
          <p
            className={cn(
              "text-2xl font-bold tabular-nums",
              wallet.balance < 0 && "text-red-600 dark:text-red-400"
            )}
          >
            {formatRupiah(wallet.balance)}
          </p>
        </div>
        {onReconcile && (
          <div className="flex flex-col items-end gap-1">
            <Button
              type="button"
              variant="outline"
              onClick={onReconcile}
              disabled={reconcileBlocked}
              aria-describedby={reconcileBlocked ? "reconcile-blocked-hint" : undefined}
            >
              <Scale /> Cocokkan saldo
            </Button>
            {reconcileBlocked && (
              <p id="reconcile-blocked-hint" className="text-xs text-muted-foreground">
                Simpan perubahan dulu
              </p>
            )}
          </div>
        )}
      </div>

      <dl className="mt-3 space-y-1 border-t border-foreground/10 pt-3 text-sm">
        {isPending ? (
          <p className="text-muted-foreground">Menghitung rincian…</p>
        ) : error ? (
          <p className="text-destructive" role="alert">
            Rincian saldo gagal dimuat: {errorMessage(error)}
          </p>
        ) : (
          rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{r.label}</dt>
              <dd
                className={cn(
                  "tabular-nums",
                  r.sign && r.value > 0 && "text-emerald-700 dark:text-emerald-400",
                  r.sign && r.value < 0 && "text-red-600 dark:text-red-400"
                )}
              >
                {r.sign ? formatSignedRupiah(r.value) : formatRupiah(r.value)}
              </dd>
            </div>
          ))
        )}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Saldo berubah otomatis setiap kali Anda mencatat transaksi di dompet ini. Kalau berbeda dengan
        uang yang sebenarnya, pakai Cocokkan saldo.
      </p>
    </section>
  )
}
