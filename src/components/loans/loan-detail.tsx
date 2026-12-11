import { useState } from "react"
import { Check, Pencil, Trash } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDelete } from "@/components/common/confirm-delete"
import { ProgressBar } from "@/components/common/progress-bar"
import { ErrorMessage, Loading } from "@/components/common/status"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { installmentDueDate, isLoanPaidOff, loanKind, useLoanPayments } from "@/hooks/use-loans"
import { useLookups } from "@/hooks/use-lookups"
import { useDeleteTransaction } from "@/hooks/use-transactions"
import { errorMessage } from "@/lib/error"
import { dueLabel, formatRupiah, formatShortDate, fromIso } from "@/lib/format"
import type { LoanWithProgress, Transaction } from "@/types"

interface LoanDetailProps {
  loan: LoanWithProgress
  onPay: () => void
  onEdit: () => void
}

const monthYear = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })

export function LoanDetail({ loan, onPay, onEdit }: LoanDetailProps) {
  const payments = useLoanPayments(loan.id)
  const remove = useDeleteTransaction()
  const { lookups } = useLookups()
  const [toDelete, setToDelete] = useState<Transaction | null>(null)

  const paidOff = isLoanPaidOff(loan)
  const next = loan.paidCount + 1
  const left = loan.term_months - loan.paidCount
  const wallet = lookups.wallets.get(loan.wallet_id)
  const category = lookups.categories.get(loan.category_id)
  const lastDue = installmentDueDate(loan, loan.term_months)

  const handleDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success("Pembayaran dihapus")
      setToDelete(null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="grid gap-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{paidOff ? "Lunas" : "Sisa yang harus dibayar"}</p>
          <p className="text-2xl font-bold tabular-nums">{formatRupiah(loan.remaining)}</p>
          <p className="text-sm text-muted-foreground">
            {[loanKind(loan.kind).label, loan.lender].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button variant="outline" size="icon" className="size-11" onClick={onEdit} aria-label="Ubah cicilan">
          <Pencil />
        </Button>
      </div>

      <div className="space-y-2">
        <ProgressBar value={loan.paidCount / loan.term_months} label="Cicilan yang sudah dibayar" />
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground tabular-nums">
          <span>
            {loan.paidCount} dari {loan.term_months} kali dibayar
          </span>
          {paidOff ? <Badge>Lunas</Badge> : <span>{left} kali lagi, terakhir {monthYear.format(fromIso(lastDue))}</span>}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-muted/50 p-3">
          <dt className="text-muted-foreground">Per bulan</dt>
          <dd className="font-semibold tabular-nums">{formatRupiah(loan.installment_amount)}</dd>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <dt className="text-muted-foreground">Total pinjaman</dt>
          <dd className="font-semibold tabular-nums">{formatRupiah(loan.installment_amount * loan.term_months)}</dd>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <dt className="text-muted-foreground">Dibayar dari</dt>
          <dd className="truncate font-semibold">{wallet?.name ?? "Dompet terhapus"}</dd>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <dt className="text-muted-foreground">Kategori</dt>
          <dd className="truncate font-semibold">{category?.name ?? "Kategori terhapus"}</dd>
        </div>
      </dl>
      {loan.note && <p className="text-sm text-muted-foreground">{loan.note}</p>}

      {!paidOff && loan.recurring && (
        <div className="grid gap-1.5">
          <Button size="lg" onClick={onPay}>
            <Check /> Bayar cicilan ke-{next}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Jatuh tempo {dueLabel(loan.recurring.next_date)}, {formatShortDate(loan.recurring.next_date, true)}
          </p>
        </div>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Pembayaran yang dicatat</h3>
        {payments.isPending ? (
          <Loading />
        ) : payments.error ? (
          <ErrorMessage message={errorMessage(payments.error)} />
        ) : !payments.data.length ? (
          <p className="rounded-xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">
            {loan.paid_before > 0
              ? `Belum ada pembayaran yang dicatat di Lumbung. ${loan.paid_before} kali sebelumnya dihitung lunas.`
              : "Belum ada pembayaran."}
          </p>
        ) : (
          <ul className="space-y-0.5 rounded-2xl bg-muted/40 p-1.5">
            {payments.data.map((p) => {
              const w = lookups.wallets.get(p.wallet_id)
              const details = [formatShortDate(p.date, true), w?.name].filter(Boolean).join(" · ")
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-xl py-1 pl-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold tabular-nums">{formatRupiah(p.amount)}</span>
                    <span className="block truncate text-xs text-muted-foreground">{details}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    onClick={() => setToDelete(p)}
                    aria-label={`Hapus pembayaran ${formatShortDate(p.date, true)}`}
                  >
                    <Trash className="text-muted-foreground" />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Hapus pembayaran ini?"
        description="Transaksinya ikut terhapus. Cicilan itu kembali belum dibayar dan saldo dompet dihitung ulang."
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </div>
  )
}
