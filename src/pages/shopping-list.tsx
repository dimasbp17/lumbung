import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router"
import { Pencil, ShoppingBasket, Trash } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDelete } from "@/components/common/confirm-delete"
import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { ShareListButton } from "@/components/shopping/share-list-button"
import { ShoppingItemForm } from "@/components/shopping/shopping-item-form"
import { ShoppingItemRow } from "@/components/shopping/shopping-item-row"
import { ShoppingListForm } from "@/components/shopping/shopping-list-form"
import { ShoppingPayment } from "@/components/shopping/shopping-payment"
import { ShoppingQuickAdd } from "@/components/shopping/shopping-quick-add"
import { ShoppingSummary } from "@/components/shopping/shopping-summary"
import { Button } from "@/components/ui/button"
import { useClearCheckedItems, useShoppingLists, useToggleShoppingItem } from "@/hooks/use-shopping"
import { errorMessage } from "@/lib/error"
import { shoppingDateLabel } from "@/lib/format"
import type { ShoppingItem, ShoppingListWithItems } from "@/types"

/** One list: its items to tick off, plus the title and date. */
export function ShoppingListPage() {
  const { listId } = useParams()
  const { data: lists, isPending, error } = useShoppingLists()
  const list = lists?.find((l) => l.id === listId)

  if (isPending) return <Loading />
  if (list) {
    return (
      <>
        {error && <ErrorMessage message={errorMessage(error)} />}
        <ShoppingListContent key={list.id} list={list} />
      </>
    )
  }
  if (error) return <ErrorMessage message={errorMessage(error)} />
  return (
    <EmptyState
      icon={ShoppingBasket}
      title="Daftar ini tidak ditemukan"
      description="Mungkin sudah dihapus, atau dibuat di akun keluarga lain."
      action={
        <Button nativeButton={false} render={<Link to="/belanja" />}>
          Lihat semua daftar
        </Button>
      }
    />
  )
}

function ShoppingListContent({ list }: { list: ShoppingListWithItems }) {
  const navigate = useNavigate()
  const { items } = list
  const toggle = useToggleShoppingItem()
  const clear = useClearCheckedItems()
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [confirmClear, setConfirmClear] = useState(false)
  const [listFormOpen, setListFormOpen] = useState(false)

  const checkedCount = items.filter((i) => i.is_checked).length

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
      await clear.mutateAsync(list.id)
      toast.success("Barang yang sudah dibeli dihapus")
      setConfirmClear(false)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words">{list.title}</h2>
          <p className="text-sm text-muted-foreground">{shoppingDateLabel(list.date)}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setFormKey((k) => k + 1)
              setListFormOpen(true)
            }}
          >
            <Pencil aria-hidden /> Ubah daftar
          </Button>
          <ShareListButton list={list} />
        </div>
      </div>

      <div className="space-y-5">
        <ShoppingQuickAdd listId={list.id} />

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {items.length === 0 ? (
            <EmptyState
              icon={ShoppingBasket}
              title="Belum ada barang"
              description="Tulis barang pertama di kolom di atas."
            />
          ) : (
            <div className="space-y-3">
              <ul aria-label={`Barang di ${list.title}`} className="surface space-y-0.5 p-2">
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
          )}
          <div className="space-y-4">
            {items.length > 0 && <ShoppingSummary items={items} />}
            <ShoppingPayment list={list} />
          </div>
        </div>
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

      <ResponsiveSheet
        open={listFormOpen}
        onOpenChange={setListFormOpen}
        title="Ubah daftar"
        description="Ubah judul atau tanggal, atau hapus daftar ini."
        width="md"
      >
        <ShoppingListForm
          key={formKey}
          list={list}
          onSaved={() => setListFormOpen(false)}
          onDeleted={() => navigate("/belanja", { replace: true })}
        />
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
