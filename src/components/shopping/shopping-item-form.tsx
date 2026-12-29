import { useState, type FormEvent } from "react"
import { Trash } from "lucide-react"
import { toast } from "sonner"

import { AmountInput } from "@/components/common/amount-input"
import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useDeleteShoppingItem, useUpdateShoppingItem } from "@/hooks/use-shopping"
import { errorMessage } from "@/lib/error"
import type { ShoppingItem } from "@/types"

interface ShoppingItemFormProps {
  item: ShoppingItem
  onDone: () => void
}

export function ShoppingItemForm({ item, onDone }: ShoppingItemFormProps) {
  const save = useUpdateShoppingItem()
  const remove = useDeleteShoppingItem()
  const [name, setName] = useState(item.name)
  const [quantity, setQuantity] = useState(item.quantity ?? "")
  const [price, setPrice] = useState(item.price ?? 0)
  const [nameError, setNameError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setNameError("Nama barang wajib diisi.")
      return
    }
    try {
      await save.mutateAsync({
        id: item.id,
        name: name.trim(),
        quantity: quantity.trim() || null,
        price: price || null,
      })
      toast.success("Barang diperbarui")
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(item.id)
      toast.success("Barang dihapus")
      setConfirmDelete(false)
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Field label="Nama barang" htmlFor="shopping-name" error={nameError}>
        <Input
          id="shopping-name"
          value={name}
          maxLength={80}
          onChange={(e) => {
            setName(e.target.value)
            setNameError(undefined)
          }}
          aria-invalid={Boolean(nameError) || undefined}
          className="h-12 md:text-base"
        />
      </Field>

      <Field label="Jumlah (opsional)" htmlFor="shopping-quantity">
        <Input
          id="shopping-quantity"
          value={quantity}
          maxLength={30}
          placeholder="Misal: 2 kg, 1 dus"
          onChange={(e) => setQuantity(e.target.value)}
          className="h-12 md:text-base"
        />
      </Field>

      <Field label="Total harga (opsional)" htmlFor="shopping-price">
        <AmountInput
          id="shopping-price"
          value={price}
          onChange={setPrice}
          className="h-12"
          aria-describedby="shopping-price-hint"
        />
        <p id="shopping-price-hint" className="text-sm text-muted-foreground">
          Harga untuk semua jumlahnya, bukan per satuan.
        </p>
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button type="button" variant="destructive" size="lg" onClick={() => setConfirmDelete(true)}>
          <Trash aria-hidden /> Hapus
        </Button>
        <Button type="submit" size="lg" disabled={save.isPending} className="sm:min-w-40">
          {save.isPending ? "Menyimpan…" : "Simpan"}
        </Button>
      </div>

      <ConfirmDelete
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Hapus "${item.name}"?`}
        description="Barang ini hilang dari daftar ini untuk semua anggota keluarga."
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </form>
  )
}
