import { Check, Plus, X } from "lucide-react"

import { AmountInput } from "@/components/common/amount-input"
import { splitRemainder, type SplitPartDraft } from "@/components/transactions/split-values"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Category } from "@/types"

interface SplitEditorProps {
  parts: SplitPartDraft[]
  onChange: (parts: SplitPartDraft[]) => void
  categories: Category[]
  /** The transaction's total; the parts must add up to it */
  total: number
  invalid?: boolean
}

const MAX_SPLIT_PARTS = 10

/** One row per part: category and amount. The footer shows what is left to divide. */
export function SplitEditor({ parts, onChange, categories, total, invalid }: SplitEditorProps) {
  const remainder = splitRemainder(total, parts)

  const update = (id: string, change: Partial<SplitPartDraft>) =>
    onChange(parts.map((p) => (p.id === id ? { ...p, ...change } : p)))

  const add = () =>
    onChange([...parts, { id: crypto.randomUUID(), categoryId: null, amount: Math.max(remainder, 0) }])

  return (
    <div className="grid gap-2">
      <ul className="grid gap-2">
        {parts.map((part, i) => {
          const category = categories.find((c) => c.id === part.categoryId)
          return (
            <li
              key={part.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-2xl bg-muted/50 p-2 sm:grid-cols-[minmax(0,1fr)_11rem_auto]"
            >
              <Select value={part.categoryId} onValueChange={(v) => v && update(part.id, { categoryId: v })}>
                <SelectTrigger
                  className="w-full data-[size=default]:h-11"
                  aria-label={`Kategori bagian ${i + 1}`}
                  aria-invalid={(invalid && !part.categoryId) || undefined}
                >
                  <SelectValue placeholder="Pilih kategori">
                    {() =>
                      category ? (
                        <>
                          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: category.color }} aria-hidden />
                          <span className="truncate">{category.name}</span>
                        </>
                      ) : (
                        "Pilih kategori"
                      )
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <AmountInput
                value={part.amount}
                onChange={(amount) => update(part.id, { amount })}
                invalid={invalid && part.amount <= 0}
                aria-label={`Nominal bagian ${i + 1}`}
                className="col-span-2 row-start-2 h-11 sm:col-span-1 sm:col-start-2 sm:row-start-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="col-start-2 row-start-1 size-11 sm:col-start-3"
                onClick={() => onChange(parts.filter((p) => p.id !== part.id))}
                disabled={parts.length <= 2}
                aria-label={`Hapus bagian ${i + 1}`}
              >
                <X />
              </Button>
            </li>
          )
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm tabular-nums",
            remainder === 0
              ? "text-emerald-700 dark:text-emerald-400"
              : remainder < 0
                ? "text-destructive"
                : "text-muted-foreground"
          )}
          aria-live="polite"
        >
          {remainder === 0 && total > 0 ? (
            <>
              <Check className="size-4" aria-hidden /> Pas dengan nominal
            </>
          ) : remainder < 0 ? (
            `Lebih ${formatRupiah(-remainder)} dari nominal`
          ) : (
            `Belum dibagi: ${formatRupiah(remainder)}`
          )}
        </p>
        <Button type="button" variant="outline" className="h-11" onClick={add} disabled={parts.length >= MAX_SPLIT_PARTS}>
          <Plus /> Tambah bagian
        </Button>
      </div>
    </div>
  )
}
