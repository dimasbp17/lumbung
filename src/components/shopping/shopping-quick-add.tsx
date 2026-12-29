import { useRef, useState, type FormEvent } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import { Field } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAddShoppingItem } from "@/hooks/use-shopping"
import { errorMessage } from "@/lib/error"

/** One-line form that keeps the focus, so several items can be typed in a row. */
export function ShoppingQuickAdd({ listId }: { listId: string }) {
  const save = useAddShoppingItem()
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState("")
  const [error, setError] = useState<string>()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    inputRef.current?.focus()
    const value = name.trim()
    if (!value) {
      setError("Tulis nama barangnya dulu.")
      return
    }
    // Emptied before saving so the next item can be typed meanwhile.
    setName("")
    try {
      await save.mutateAsync({ list_id: listId, name: value })
    } catch (err) {
      setName((current) => current || value)
      toast.error(`"${value}" belum tersimpan. ${errorMessage(err)}`)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Tambah barang" htmlFor="shopping-new" error={error}>
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            id="shopping-new"
            value={name}
            maxLength={80}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="Misal: Beras, telur, sabun cuci"
            onChange={(e) => {
              setName(e.target.value)
              setError(undefined)
            }}
            aria-invalid={Boolean(error) || undefined}
            className="h-12 flex-1 md:text-base"
          />
          <Button type="submit" size="lg">
            <Plus aria-hidden /> Tambah
          </Button>
        </div>
      </Field>
    </form>
  )
}
