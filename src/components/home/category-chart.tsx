import { useMemo } from "react"

import { IconBadge } from "@/components/common/icon-badge"
import { ProgressBar } from "@/components/common/progress-bar"
import type { Lookups } from "@/hooks/use-lookups"
import { formatRupiah } from "@/lib/format"
import type { Transaction } from "@/types"

interface Row {
  id: string
  name: string
  value: number
  color: string
  icon: string
  /** 0..1 of all spending */
  share: number
}

const MAX_ROWS = 5
const OTHER_COLOR = "#64748b"

/**
 * Spending by category as ranked bars. Lengths on a shared baseline are easier
 * to compare than donut slices, and every row carries its own name and amount.
 * The 5 largest categories are listed; the rest are merged into one row.
 */
export function CategoryChart({ transactions, lookups }: { transactions: Transaction[]; lookups: Lookups }) {
  const rows = useMemo(() => {
    const byCategory = new Map<string, number>()
    let total = 0
    for (const t of transactions) {
      if (t.type !== "expense" || !t.category_id) continue
      byCategory.set(t.category_id, (byCategory.get(t.category_id) ?? 0) + t.amount)
      total += t.amount
    }
    const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1])
    const rows: Row[] = sorted.slice(0, MAX_ROWS).map(([id, value]) => {
      const c = lookups.categories.get(id)
      return {
        id,
        name: c?.name ?? "Tanpa kategori",
        value,
        color: c?.color ?? OTHER_COLOR,
        icon: c?.icon ?? "package",
        share: total ? value / total : 0,
      }
    })
    const rest = sorted.slice(MAX_ROWS).reduce((s, [, v]) => s + v, 0)
    if (rest > 0) {
      rows.push({
        id: "others",
        name: `${sorted.length - MAX_ROWS} kategori lainnya`,
        value: rest,
        color: OTHER_COLOR,
        icon: "package",
        share: rest / total,
      })
    }
    return rows
  }, [transactions, lookups])

  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Belum ada pengeluaran di periode ini.</p>
  }

  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3">
          <IconBadge icon={r.icon} color={r.color} size="sm" shape="square" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex justify-between gap-2 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="shrink-0 tabular-nums">
                {formatRupiah(r.value)}
                <span className="ml-2 inline-block w-9 text-right text-muted-foreground">
                  {Math.round(r.share * 100)}%
                </span>
              </span>
            </div>
            <ProgressBar value={r.share} className="h-1.5" label={`Porsi ${r.name}`} />
          </div>
        </li>
      ))}
    </ul>
  )
}
