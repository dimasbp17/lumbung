import { useState, type FormEvent } from "react"
import { Trash } from "lucide-react"
import { toast } from "sonner"

import { AmountInput } from "@/components/common/amount-input"
import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useLastMember } from "@/hooks/use-members"
import {
  useBalanceAdjustments,
  useDeleteBalanceAdjustment,
  useReconcileWallet,
} from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { formatDate, formatRupiah, formatSignedRupiah, todayWib } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { BalanceAdjustment, WalletWithBalance } from "@/types"

interface ReconcileFormProps {
  wallet: WalletWithBalance
  onDone: () => void
}

/** "Cocokkan saldo": type the real balance, the difference is recorded as an adjustment. */
export function ReconcileForm({ wallet, onDone }: ReconcileFormProps) {
  const reconcile = useReconcileWallet()
  const { memberId } = useLastMember()
  const [actual, setActual] = useState(0)
  // AmountInput shows 0 as empty, so track whether the user typed anything (0 is a valid balance).
  const [entered, setEntered] = useState(false)
  const [note, setNote] = useState("")

  const diff = actual - wallet.balance

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!entered || diff === 0) return
    try {
      const recorded = await reconcile.mutateAsync({
        walletId: wallet.id,
        actualBalance: actual,
        date: todayWib(),
        note: note.trim() || null,
        recordedBy: memberId,
      })
      if (recorded === 0) toast.success("Saldo sudah cocok, tidak ada yang dicatat")
      else toast.success(`Saldo ${wallet.name} disesuaikan ${formatSignedRupiah(recorded)}`)
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="grid gap-8">
      <form onSubmit={submit} className="grid gap-5" noValidate>
        <div className="flex items-baseline justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-3">
          <span className="text-sm text-muted-foreground">Saldo menurut Lumbung</span>
          <span className="font-semibold tabular-nums">{formatRupiah(wallet.balance)}</span>
        </div>

        <Field label="Saldo sebenarnya" htmlFor="actual-balance">
          <AmountInput
            id="actual-balance"
            size="lg"
            calculator
            value={actual}
            onChange={(v) => {
              setActual(v)
              setEntered(true)
            }}
            aria-describedby="actual-balance-hint"
            autoFocus
          />
          <p id="actual-balance-hint" className="text-xs text-muted-foreground">
            Lihat di aplikasi bank atau e-wallet, atau hitung uang tunai yang ada.
          </p>
        </Field>

        <div aria-live="polite">
          {entered &&
            (diff === 0 ? (
              <p className="rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
                Saldo sudah cocok. Tidak ada yang perlu dicatat.
              </p>
            ) : (
              <div className="space-y-1 rounded-xl border px-4 py-3">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">Selisih</span>
                  <span
                    className={cn(
                      "text-lg font-bold tabular-nums",
                      diff > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                    )}
                  >
                    {formatSignedRupiah(diff)}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Dicatat sebagai penyesuaian saldo. Tidak dihitung sebagai pemasukan atau pengeluaran, jadi
                  ringkasan dan anggaran tidak berubah.
                </p>
              </div>
            ))}
        </div>

        <Field label="Catatan (opsional)" htmlFor="reconcile-note">
          <Textarea
            id="reconcile-note"
            value={note}
            maxLength={200}
            rows={2}
            placeholder="Misal: kembalian receh"
            onChange={(e) => setNote(e.target.value)}
            className="text-base"
          />
        </Field>

        <Button type="submit" size="lg" disabled={!entered || diff === 0 || reconcile.isPending}>
          {reconcile.isPending ? "Menyimpan…" : "Simpan penyesuaian"}
        </Button>
      </form>

      <AdjustmentHistory walletId={wallet.id} />
    </div>
  )
}

/** The latest adjustments of a wallet; a wrong one can be deleted to undo it. */
function AdjustmentHistory({ walletId }: { walletId: string }) {
  const { data = [], isPending, error } = useBalanceAdjustments(walletId)
  const remove = useDeleteBalanceAdjustment()
  const [pendingDelete, setPendingDelete] = useState<BalanceAdjustment | null>(null)

  const handleDelete = async () => {
    if (!pendingDelete) return
    try {
      await remove.mutateAsync(pendingDelete.id)
      toast.success("Penyesuaian dihapus")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setPendingDelete(null)
    }
  }

  if (isPending) return <p className="text-sm text-muted-foreground">Memuat riwayat penyesuaian…</p>

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">Penyesuaian terakhir</h3>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          Riwayat penyesuaian gagal dimuat: {errorMessage(error)}
        </p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada penyesuaian di dompet ini.</p>
      ) : (
        <ul className="divide-y rounded-2xl border">
          {data.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-1 pr-1 pl-4">
              <span className="min-w-0 flex-1 py-2">
                <span className="block text-sm">{formatDate(a.date)}</span>
                {a.note && <span className="block truncate text-xs text-muted-foreground">{a.note}</span>}
              </span>
              <span
                className={cn(
                  "text-sm font-semibold whitespace-nowrap tabular-nums",
                  a.amount > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                )}
              >
                {formatSignedRupiah(a.amount)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={`Hapus penyesuaian ${formatSignedRupiah(a.amount)} tanggal ${formatDate(a.date)}`}
                onClick={() => setPendingDelete(a)}
              >
                <Trash aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDelete
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Hapus penyesuaian ini?"
        description={
          pendingDelete ? `Saldo dompet akan berubah ${formatSignedRupiah(-pendingDelete.amount)}.` : ""
        }
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </section>
  )
}
