import { useState, type FormEvent } from "react"
import { Trash } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCreateShoppingList, useDeleteShoppingList, useUpdateShoppingList } from "@/hooks/use-shopping"
import { errorMessage } from "@/lib/error"
import { todayWib } from "@/lib/format"
import type { ShoppingList } from "@/types"

interface ShoppingListFormProps {
  /** Set when editing an existing list */
  list?: ShoppingList
  /** Receives the list's id, so a new list can be opened right away */
  onSaved: (id: string) => void
  onDeleted?: () => void
}

export function ShoppingListForm({ list, onSaved, onDeleted }: ShoppingListFormProps) {
  const create = useCreateShoppingList()
  const update = useUpdateShoppingList()
  const remove = useDeleteShoppingList()
  const [title, setTitle] = useState(list?.title ?? "")
  const [date, setDate] = useState(list?.date ?? todayWib)
  const [errors, setErrors] = useState<{ title?: string; date?: string }>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const saving = create.isPending || update.isPending

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!title.trim()) found.title = "Judul wajib diisi."
    if (!date) found.date = "Tanggal wajib diisi."
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const values = { title: title.trim(), date }
    try {
      if (list) {
        await update.mutateAsync({ id: list.id, ...values })
        toast.success("Daftar diperbarui")
        onSaved(list.id)
      } else {
        onSaved(await create.mutateAsync(values))
      }
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!list) return
    try {
      await remove.mutateAsync(list.id)
      toast.success("Daftar belanja dihapus")
      setConfirmDelete(false)
      onDeleted?.()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Field label="Judul" htmlFor="shopping-list-title" error={errors.title}>
        <Input
          id="shopping-list-title"
          value={title}
          maxLength={60}
          autoComplete="off"
          placeholder="Misal: Pasar mingguan, Kebutuhan bayi"
          onChange={(e) => {
            setTitle(e.target.value)
            setErrors((prev) => ({ ...prev, title: undefined }))
          }}
          aria-invalid={Boolean(errors.title) || undefined}
          className="h-12 md:text-base"
        />
      </Field>

      <Field label="Tanggal" htmlFor="shopping-list-date" error={errors.date}>
        <Input
          id="shopping-list-date"
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value)
            setErrors((prev) => ({ ...prev, date: undefined }))
          }}
          aria-invalid={Boolean(errors.date) || undefined}
          className="h-12 md:text-base"
        />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {list ? (
          <Button type="button" variant="destructive" size="lg" onClick={() => setConfirmDelete(true)}>
            <Trash aria-hidden /> Hapus daftar
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={saving} className="sm:min-w-40">
          {saving ? "Menyimpan…" : list ? "Simpan" : "Buat dan isi barang"}
        </Button>
      </div>

      <ConfirmDelete
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Hapus daftar "${list?.title ?? ""}"?`}
        description="Semua barang di dalamnya ikut terhapus untuk semua anggota keluarga. Transaksi yang sudah dicatat tetap ada."
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </form>
  )
}
