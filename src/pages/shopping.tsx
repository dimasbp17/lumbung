import { useState } from "react"
import { ShoppingBasket, Trash } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDelete } from "@/components/common/confirm-delete"
import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { ShareListButton } from "@/components/shopping/share-list-button"
import { ShoppingItemForm } from "@/components/shopping/shopping-item-form"
import { ShoppingItemRow } from "@/components/shopping/shopping-item-row"
import { ShoppingQuickAdd } from "@/components/shopping/shopping-quick-add"
import { ShoppingSummary } from "@/components/shopping/shopping-summary"
import { Button } from "@/components/ui/button"
import { useClearCheckedItems, useShoppingItems, useToggleShoppingItem } from "@/hooks/use-shopping"
import { errorMessage } from "@/lib/error"
import type { ShoppingItem } from "@/types"

export function ShoppingPage() {
  const { data: items, isPending, error } = useShoppingItems()
  const toggle = useToggleShoppingItem()
  const clear = useClearCheckedItems()
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [confirmClear, setConfirmClear] = useState(false)

  const checkedCount = items?.filter((i) => i.is_checked).length ?? 0

  const edit = (item: ShoppingItem) => {
    setEditing(item)
    setFormKey((k) => k + 1)
    setEditOpen(true)
  }

  const check = async (item: ShoppingItem, isChecked: boolean) => {
    try {
      await toggle.mutateAsync({ id: item.id, isChecked })
    } catch (err) {
      // One id: ticking a few items without a signal shows one message, not a pile.
      toast.error(`Centang tidak tersimpan. ${errorMessage(err)}`, { id: "shopping-check" })
    }
  }

  const clearChecked = async () => {
    try {
      await clear.mutateAsync()
      toast.success("Barang yang sudah dibeli dihapus")
      setConfirmClear(false)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <PageHeader
        description="Tulis yang mau dibeli, lalu centang saat barangnya sudah didapat."
        action={items && items.length > 0 ? <ShareListButton /> : undefined}
      />

      <div className="space-y-5">
        <ShoppingQuickAdd />

        {error && <ErrorMessage message={errorMessage(error)} />}

        {isPending ? (
          <Loading />
        ) : !items ? null : items.length === 0 ? (
          <EmptyState
            icon={ShoppingBasket}
            title="Daftar belanja masih kosong"
            description="Tulis barang pertama di kolom di atas. Semua anggota keluarga melihat daftar yang sama."
          />
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-3">
              <ul aria-label="Daftar belanja" className="surface space-y-0.5 p-2">
                {items.map((item) => (
                  <ShoppingItemRow
                    key={item.id}
                    item={item}
                    onToggle={(isChecked) => check(item, isChecked)}
                    onEdit={() => edit(item)}
                  />
                ))}
              </ul>
              {checkedCount > 0 && (
                <Button variant="ghost" onClick={() => setConfirmClear(true)}>
                  <Trash aria-hidden /> Hapus yang sudah dibeli ({checkedCount})
                </Button>
              )}
            </div>
            <ShoppingSummary items={items} />
          </div>
        )}
      </div>

      <ResponsiveSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Ubah barang"
        description="Ubah nama, jumlah, atau harga barang di daftar belanja."
        width="md"
      >
        {editing && <ShoppingItemForm key={formKey} item={editing} onDone={() => setEditOpen(false)} />}
      </ResponsiveSheet>

      <ConfirmDelete
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Hapus semua barang yang sudah dibeli?"
        description="Barang yang tercoret dihapus dari daftar. Yang belum dibeli tetap ada."
        onConfirm={clearChecked}
        pending={clear.isPending}
      />
    </>
  )
}
