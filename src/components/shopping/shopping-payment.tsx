import { ChevronRight, Plus } from "lucide-react"

import { ErrorMessage, Loading } from "@/components/common/status"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import { useShoppingTransactions } from "@/hooks/use-shopping"
import { groupSplits } from "@/hooks/use-transactions"
import { errorMessage } from "@/lib/error"
import { formatRupiah, formatShortDate, todayWib } from "@/lib/format"
import { useTransactionForm } from "@/providers/transaction-form-context"
import type { ShoppingListWithItems } from "@/types"

/** What was actually paid for this list: the transactions linked to it. */
export function ShoppingPayment({ list }: { list: ShoppingListWithItems }) {
  const { data = [], isPending, error } = useShoppingTransactions()
  const { lookups } = useLookups()
  const { openForm, openFormWithDraft } = useTransactionForm()

  const entries = groupSplits(data.filter((t) => t.shopping_list_id === list.id))
  const paid = entries.reduce((s, e) => s + e.amount, 0)

  const record = () => {
    const sum = (items: typeof list.items) => items.reduce((s, i) => s + (i.price ?? 0), 0)
    const today = todayWib()
    openFormWithDraft({
      type: "expense",
      // A further transaction pays for something else, so its amount starts empty.
      amount: entries.length > 0 ? 0 : sum(list.items.filter((i) => i.is_checked)) || sum(list.items),
      date: list.date > today ? today : list.date,
      note: list.title,
      shoppingListId: list.id,
    })
  }

  return (
    <section aria-label="Transaksi belanja" className="surface space-y-4 p-5">
      {error ? (
        <ErrorMessage message={errorMessage(error)} />
      ) : isPending ? (
        <Loading className="py-4" />
      ) : entries.length === 0 ? (
        <>
          <div className="space-y-1">
            <p className="font-semibold">Sudah membayar?</p>
            <p className="text-sm text-muted-foreground">
              Catat totalnya agar masuk ke Transaksi dan saldo dompet ikut berkurang.
            </p>
          </div>
          <Button size="lg" className="w-full" onClick={record}>
            Catat total belanja
          </Button>
        </>
      ) : (
        <>
          <div>
            <p className="text-sm text-muted-foreground">Total dibayar</p>
            <p className="text-xl font-bold tabular-nums">{formatRupiah(paid)}</p>
          </div>
          <ul className="-mx-2 space-y-0.5">
            {entries.map(({ transaction: t, parts, amount }) => (
              <li key={t.id}>
                <button
                  type="button"
                  aria-label={`Ubah transaksi ${formatRupiah(amount)}`}
                  onClick={() => openForm(t)}
                  className="flex min-h-12 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium tabular-nums">{formatRupiah(amount)}</span>
                    <span className="block break-words text-muted-foreground">
                      {[
                        formatShortDate(t.date),
                        parts.length > 1
                          ? `${parts.length} kategori`
                          : t.category_id && lookups.categories.get(t.category_id)?.name,
                        lookups.wallets.get(t.wallet_id)?.name,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={record}>
            <Plus aria-hidden /> Tambah transaksi lain
          </Button>
        </>
      )}
    </section>
  )
}
