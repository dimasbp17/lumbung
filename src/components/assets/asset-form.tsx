import { useState, type FormEvent } from "react"
import { Trash } from "lucide-react"
import { toast } from "sonner"

import { AmountInput } from "@/components/common/amount-input"
import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { assetKinds, useCreateAsset, useDeleteAsset, useUpdateAsset } from "@/hooks/use-assets"
import { errorMessage } from "@/lib/error"
import { todayWib } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Asset, AssetKind } from "@/types"

interface AssetFormProps {
  /** Set when editing; the value is then updated through "Perbarui nilai" */
  asset?: Asset | null
  onDone: () => void
  onDeleted?: () => void
}

export function AssetForm({ asset, onDone, onDeleted }: AssetFormProps) {
  const create = useCreateAsset()
  const update = useUpdateAsset()
  const remove = useDeleteAsset()
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? "gold")
  const [name, setName] = useState(asset?.name ?? "")
  const [value, setValue] = useState(0)
  const [date, setDate] = useState(todayWib())
  const [note, setNote] = useState(asset?.note ?? "")
  const [errors, setErrors] = useState<{ name?: string; value?: string }>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  const pending = create.isPending || update.isPending

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!name.trim()) found.name = "Nama wajib diisi."
    if (!asset && value <= 0) found.value = "Isi perkiraan nilainya saat ini."
    setErrors(found)
    if (Object.keys(found).length > 0) return

    try {
      if (asset) {
        await update.mutateAsync({ id: asset.id, name: name.trim(), kind, note: note.trim() || null })
        toast.success("Aset diperbarui")
      } else {
        await create.mutateAsync({ name: name.trim(), kind, note: note.trim() || null, value, date })
        toast.success("Aset dicatat")
      }
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!asset) return
    try {
      await remove.mutateAsync(asset.id)
      toast.success("Aset dihapus")
      setConfirmDelete(false)
      onDeleted?.()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Field label="Jenis">
        <div role="radiogroup" aria-label="Jenis aset" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {assetKinds.map(({ value: v, label, icon: Icon }) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={kind === v}
              onClick={() => setKind(v)}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                kind === v ? "bg-accent font-semibold text-accent-foreground ring-1 ring-primary/30" : "bg-muted/60 hover:bg-muted"
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Nama" htmlFor="asset-name" error={errors.name}>
        <Input
          id="asset-name"
          value={name}
          maxLength={60}
          placeholder="Misal: Emas Antam 10 gram, Rumah Bekasi"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(errors.name) || undefined}
          className="h-11"
        />
      </Field>

      {!asset && (
        <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
          <Field label="Nilai saat ini" htmlFor="asset-value" error={errors.value}>
            <AmountInput id="asset-value" size="lg" value={value} onChange={setValue} invalid={Boolean(errors.value)} />
          </Field>
          <Field label="Per tanggal" htmlFor="asset-date">
            <Input id="asset-date" type="date" value={date} max={todayWib()} onChange={(e) => setDate(e.target.value)} className="h-16 text-base" />
          </Field>
        </div>
      )}

      <Field label="Catatan (opsional)" htmlFor="asset-note">
        <Textarea id="asset-note" value={note} maxLength={200} rows={2} onChange={(e) => setNote(e.target.value)} className="text-base" />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {asset ? (
          <Button type="button" variant="destructive" size="lg" onClick={() => setConfirmDelete(true)}>
            <Trash /> Hapus
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={pending} className="sm:min-w-40">
          {pending ? "Menyimpan…" : "Simpan"}
        </Button>
      </div>

      <ConfirmDelete
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Hapus ${asset?.name ?? "aset"}?`}
        description="Riwayat nilainya ikut terhapus, dan grafik kekayaan bersih dihitung ulang tanpa aset ini."
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </form>
  )
}
