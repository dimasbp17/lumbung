import { Link } from "react-router"
import { ChevronRight } from "lucide-react"

import { ProgressBar } from "@/components/common/progress-bar"
import { formatRupiah, shoppingDateLabel } from "@/lib/format"
import type { ShoppingListWithItems } from "@/types"

/** `paid`: total of the transactions linked to the list, 0 when none. */
export function ShoppingListCard({ list, paid }: { list: ShoppingListWithItems; paid: number }) {
  const count = list.items.length
  const checked = list.items.filter((i) => i.is_checked).length
  const total = list.items.reduce((s, i) => s + (i.price ?? 0), 0)

  return (
    <Link
      to={`/belanja/${list.id}`}
      className="surface flex h-full flex-col gap-4 p-5 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
    >
      <span className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words">{list.title}</span>
          <span className="block text-sm text-muted-foreground">{shoppingDateLabel(list.date)}</span>
        </span>
        <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
      </span>
      <span className="mt-auto space-y-2">
        <span className="flex flex-wrap justify-between gap-x-3 text-sm tabular-nums">
          <span className="text-muted-foreground">
            {count === 0 ? "Belum ada barang" : `${checked} dari ${count} sudah dibeli`}
          </span>
          {total > 0 && <span className="text-muted-foreground">Perkiraan {formatRupiah(total)}</span>}
        </span>
        {count > 0 && (
          <ProgressBar value={checked / count} label="Barang yang sudah dibeli" className="h-1.5" />
        )}
        {paid > 0 && (
          <span className="flex justify-between gap-3 text-sm font-medium tabular-nums">
            <span>Dibayar</span>
            {formatRupiah(paid)}
          </span>
        )}
      </span>
    </Link>
  )
}
