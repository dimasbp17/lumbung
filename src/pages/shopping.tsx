import { useState } from "react"
import { useNavigate } from "react-router"
import { Plus, ShoppingBasket } from "lucide-react"

import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { ShoppingListCard } from "@/components/shopping/shopping-list-card"
import { ShoppingListForm } from "@/components/shopping/shopping-list-form"
import { Button } from "@/components/ui/button"
import { useShoppingLists, useShoppingTransactions } from "@/hooks/use-shopping"
import { errorMessage } from "@/lib/error"
import { todayWib } from "@/lib/format"
import type { ShoppingList } from "@/types"

/** Today first, then upcoming dates (nearest first), then past ones (latest first). */
function byRelevance(today: string) {
  return (a: ShoppingList, b: ShoppingList) => {
    const aPast = a.date < today
    if (aPast !== b.date < today) return aPast ? 1 : -1
    return aPast ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  }
}

export function ShoppingPage() {
  const navigate = useNavigate()
  const { data: lists, isPending, error } = useShoppingLists()
  const { data: payments = [] } = useShoppingTransactions()
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)

  const create = () => {
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  return (
    <>
      <PageHeader
        description="Buat daftar per keperluan, isi barangnya, lalu centang saat belanja."
        action={
          <Button onClick={create}>
            <Plus aria-hidden /> Daftar baru
          </Button>
        }
      />

      {error && <ErrorMessage message={errorMessage(error)} />}

      {isPending ? (
        <Loading />
      ) : !lists ? null : lists.length === 0 ? (
        <EmptyState
          icon={ShoppingBasket}
          title="Belum ada daftar belanja"
          description="Beri judul dan tanggal, lalu isi barangnya. Semua anggota keluarga melihat daftar yang sama."
          action={<Button onClick={create}>Buat daftar pertama</Button>}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[...lists].sort(byRelevance(todayWib())).map((list) => (
            <li key={list.id}>
              <ShoppingListCard
                list={list}
                paid={payments.reduce((s, t) => (t.shopping_list_id === list.id ? s + t.amount : s), 0)}
              />
            </li>
          ))}
        </ul>
      )}

      <ResponsiveSheet
        open={open}
        onOpenChange={setOpen}
        title="Daftar belanja baru"
        description="Isi judul dan tanggal belanja."
        width="md"
      >
        <ShoppingListForm key={formKey} onSaved={(id) => navigate(`/belanja/${id}`)} />
      </ResponsiveSheet>
    </>
  )
}
