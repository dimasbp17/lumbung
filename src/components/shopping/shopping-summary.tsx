import { ProgressBar } from "@/components/common/progress-bar"
import { formatRupiah } from "@/lib/format"
import type { ShoppingItem } from "@/types"

const totalPrice = (items: ShoppingItem[]) => items.reduce((s, i) => s + (i.price ?? 0), 0)

export function ShoppingSummary({ items }: { items: ShoppingItem[] }) {
  const checked = items.filter((i) => i.is_checked)
  const total = totalPrice(items)
  const bought = totalPrice(checked)
  const unpriced = items.filter((i) => i.price === null).length

  return (
    <section aria-label="Ringkasan belanja" className="surface space-y-4 p-5">
      <div className="space-y-2">
        <p className="font-semibold tabular-nums">
          {checked.length} dari {items.length} barang sudah dibeli
        </p>
        <ProgressBar value={checked.length / items.length} label="Barang yang sudah dibeli" />
      </div>

      {total > 0 && (
        <dl className="space-y-2 border-t pt-4 text-sm tabular-nums">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Sudah dibeli</dt>
            <dd>{formatRupiah(bought)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Belum dibeli</dt>
            <dd>{formatRupiah(total - bought)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="font-semibold">Total</dt>
            <dd className="text-xl font-bold">{formatRupiah(total)}</dd>
          </div>
        </dl>
      )}

      <p className="text-sm text-muted-foreground">
        {total > 0 && unpriced > 0 && `${unpriced} barang belum diberi harga. `}
        Daftar ini tidak mengubah saldo dompet. Setelah membayar, catat belanjanya sebagai transaksi.
      </p>
    </section>
  )
}
