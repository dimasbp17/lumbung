import { useEffect, useRef, useState } from "react"
import { Camera, LoaderCircle, Trash, ZoomIn } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { compressReceipt, ReceiptImageError, useReceiptUrl, type ReceiptChange } from "@/lib/receipt"

interface ReceiptFieldProps {
  /** The photo stored on the transaction, if any */
  storedPath: string | null
  value: ReceiptChange
  onChange: (change: ReceiptChange) => void
}

export function ReceiptField({ storedPath, value, onChange }: ReceiptFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const showStored = Boolean(storedPath) && !value.file && !value.removed
  const stored = useReceiptUrl(showStored ? storedPath : null)

  // A local preview for a photo that is not uploaded yet, released when replaced or on unmount.
  const previewRef = useRef<string | null>(null)
  const setPreview = (blob: Blob | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = blob ? URL.createObjectURL(blob) : null
    setPreviewUrl(previewRef.current)
  }
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    []
  )

  const pick = async (file: File | undefined) => {
    if (!file) return
    setProcessing(true)
    try {
      const image = await compressReceipt(file)
      setPreview(image)
      onChange({ file: image, removed: false })
    } catch (err) {
      toast.error(err instanceof ReceiptImageError ? err.message : "Foto gagal diproses. Coba lagi.")
    } finally {
      setProcessing(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const imageUrl = previewUrl ?? (showStored ? stored.data : null)
  const hasPhoto = Boolean(value.file) || showStored

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {hasPhoto ? (
        <div className="flex items-center gap-3 rounded-2xl bg-muted/60 p-2">
          {imageUrl ? (
            <a
              href={imageUrl}
              target="_blank"
              rel="noreferrer"
              className="group relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Lihat foto struk ukuran penuh"
            >
              <img src={imageUrl} alt="" className="size-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white opacity-0 transition-opacity group-hover:opacity-100">
                <ZoomIn className="size-5" />
              </span>
            </a>
          ) : (
            <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <LoaderCircle className="size-5 animate-spin" />
            </span>
          )}
          <span className="min-w-0 flex-1 text-sm text-muted-foreground">
            {value.file ? "Foto baru, diunggah saat disimpan" : "Foto struk tersimpan"}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={() => inputRef.current?.click()} disabled={processing}>
            Ganti
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Hapus foto struk"
            onClick={() => {
              setPreview(null)
              onChange({ file: null, removed: Boolean(storedPath) })
            }}
          >
            <Trash className="size-4" />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full"
          onClick={() => inputRef.current?.click()}
          disabled={processing}
        >
          {processing ? <LoaderCircle className="animate-spin" /> : <Camera />}
          {processing ? "Memproses foto…" : "Lampirkan foto struk"}
        </Button>
      )}
    </div>
  )
}
