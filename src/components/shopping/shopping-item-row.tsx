import { Pencil } from "lucide-react"

import { Button } from "@/components/ui/button"
import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ShoppingItem } from "@/types"

interface ShoppingItemRowProps {
  item: ShoppingItem
  onToggle: (isChecked: boolean) => void
  onEdit: () => void
}

/** The whole row ticks the item, which is easier to hit in a store than the box alone. */
export function ShoppingItemRow({ item, onToggle, onEdit }: ShoppingItemRowProps) {
  const checked = item.is_checked
  return (
    <li className="flex items-center gap-1 rounded-xl pr-1 transition-colors hover:bg-muted">
      <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onToggle(e.target.checked)}
          className="size-5.5 shrink-0 cursor-pointer rounded accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring"
        />
        <span className={cn("min-w-0 flex-1", checked && "text-muted-foreground line-through")}>
          <span className="block font-medium break-words">{item.name}</span>
          {item.quantity && (
            <span className="block text-sm break-words text-muted-foreground">{item.quantity}</span>
          )}
        </span>
        {item.price !== null && (
          <span
            className={cn("shrink-0 text-sm font-medium tabular-nums", checked && "text-muted-foreground line-through")}
          >
            {formatRupiah(item.price)}
          </span>
        )}
      </label>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Ubah ${item.name}`}
        onClick={onEdit}
        className="text-muted-foreground"
      >
        <Pencil aria-hidden />
      </Button>
    </li>
  )
}
