import { useState, type FormEvent } from "react"
import { Pencil, RefreshCw, Trash } from "lucide-react"
import { toast } from "sonner"

import { AmountInput } from "@/components/common/amount-input"
import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { ErrorMessage, Loading } from "@/components/common/status"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { assetKind, useAssetValues, useDeleteAssetValue, useRecordAssetValue } from "@/hooks/use-assets"
import { errorMessage } from "@/lib/error"
import { formatRupiah, formatShortDate, formatSignedRupiah, todayWib } from "@/lib/format"
import type { AssetValue, AssetWithValue } from "@/types"

interface AssetValueFormProps {
  asset: AssetWithValue
  onDone: () => void
}

/** New value of an asset, e.g. after checking today's gold price. */
export function AssetValueForm({ asset, onDone }: AssetValueFormProps) {
  const record = useRecordAssetValue()
  const [value, setValue] = useState(asset.value)
  const [date, setDate] = useState(todayWib())
  const [error, setError] = useState<string>()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (value < 0) return setError("Nilai tidak boleh negatif.")
    try {
      await record.mutateAsync({ assetId: asset.id, value, date })
      toast.success(`Nilai ${asset.name} diperbarui`)
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
        Isi perkiraan harga jual hari ini. Isi 0 jika aset sudah dijual. Nilai lama tetap tersimpan di riwayat.
      </p>
      <Field label="Nilai" htmlFor="asset-new-value" error={error}>
        <AmountInput
          id="asset-new-value"
          size="lg"
          value={value}
          onChange={(v) => {
            setValue(v)
            setError(undefined)
          }}
          invalid={Boolean(error)}
          autoFocus
        />
      </Field>
      <Field label="Per tanggal" htmlFor="asset-new-date">
        <Input id="asset-new-date" type="date" value={date} max={todayWib()} onChange={(e) => setDate(e.target.value)} className="h-12 text-base" />
      </Field>
      <Button type="submit" size="lg" disabled={record.isPending}>
        {record.isPending ? "Menyimpan…" : "Simpan nilai"}
      </Button>
    </form>
  )
}

interface AssetDetailProps {
  asset: AssetWithValue
  onUpdateValue: () => void
  onEdit: () => void
}

export function AssetDetail({ asset, onUpdateValue, onEdit }: AssetDetailProps) {
  const values = useAssetValues(asset.id)
  const remove = useDeleteAssetValue()
  const [toDelete, setToDelete] = useState<AssetValue | null>(null)
  const history = values.data ?? []
  const first = history[history.length - 1]
  const change = first && history.length > 1 ? asset.value - first.value : null

  const handleDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success("Nilai dihapus")
      setToDelete(null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="grid gap-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Nilai saat ini</p>
          <p className="text-2xl font-bold tabular-nums">{formatRupiah(asset.value)}</p>
          <p className="text-sm text-muted-foreground">
            {[assetKind(asset.kind).label, asset.valueDate ? `per ${formatShortDate(asset.valueDate, true)}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button variant="outline" size="icon" className="size-11" onClick={onEdit} aria-label="Ubah aset">
          <Pencil />
        </Button>
      </div>

      {change !== null && (
        <p className="text-sm text-muted-foreground tabular-nums">
          {formatSignedRupiah(change)} sejak {formatShortDate(first.date, true)}
        </p>
      )}
      {asset.note && <p className="text-sm text-muted-foreground">{asset.note}</p>}

      <Button size="lg" onClick={onUpdateValue}>
        <RefreshCw /> Perbarui nilai
      </Button>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Riwayat nilai</h3>
        {values.isPending ? (
          <Loading />
        ) : values.error ? (
          <ErrorMessage message={errorMessage(values.error)} />
        ) : history.length === 0 ? (
          <p className="rounded-xl bg-muted/60 p-4 text-center text-sm text-muted-foreground">Belum ada nilai.</p>
        ) : (
          <ul className="space-y-0.5 rounded-2xl bg-muted/40 p-1.5">
            {history.map((v) => (
              <li key={v.id} className="flex items-center gap-3 rounded-xl py-1 pl-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold tabular-nums">{formatRupiah(v.value)}</span>
                  <span className="block text-xs text-muted-foreground">{formatShortDate(v.date, true)}</span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  onClick={() => setToDelete(v)}
                  disabled={history.length === 1}
                  aria-label={`Hapus nilai ${formatShortDate(v.date, true)}`}
                >
                  <Trash className="text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Hapus nilai ini?"
        description="Grafik kekayaan bersih dihitung ulang tanpa nilai ini."
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </div>
  )
}
