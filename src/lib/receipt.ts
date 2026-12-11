import { useQuery } from "@tanstack/react-query"

import { supabase } from "@/lib/supabase"

const BUCKET = "receipts"
/** Long side of the stored photo; enough to read a receipt, small enough to upload on mobile data. */
const MAX_SIDE = 1600
const QUALITY = 0.8

export class ReceiptImageError extends Error {}

/** What the transaction form will do with the photo when it is saved. */
export interface ReceiptChange {
  /** A new, already compressed photo to upload */
  file: Blob | null
  /** The stored photo is removed (and not replaced) */
  removed: boolean
}

export const noReceiptChange: ReceiptChange = { file: null, removed: false }

/**
 * Shrinks a photo to at most 1600 px on the long side and re-encodes it as
 * JPEG. A 4 MB phone photo usually ends up around 200–400 kB.
 */
export async function compressReceipt(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new ReceiptImageError("Pilih file foto.")
  let bitmap: ImageBitmap
  try {
    // Follows the photo's rotation tag, so portrait shots stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    throw new ReceiptImageError("Format foto ini tidak didukung. Coba foto JPG atau PNG.")
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new ReceiptImageError("Foto tidak bisa diproses di perangkat ini.")
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY))
  if (!blob) throw new ReceiptImageError("Foto tidak bisa diproses di perangkat ini.")
  return blob
}

/** Uploads into the family account's folder (required by the storage policies) and returns the path. */
export async function uploadReceipt(householdId: string, image: Blob): Promise<string> {
  const path = `${householdId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, image, {
    contentType: "image/jpeg",
    upsert: false,
  })
  if (error) throw error
  return path
}

/**
 * Best effort: a photo left behind only takes storage space, so a failed
 * delete must not undo the change the user just made.
 */
export async function deleteReceipt(path: string | null | undefined) {
  if (!path) return
  try {
    await supabase.storage.from(BUCKET).remove([path])
  } catch {
    // ignore
  }
}

/** A temporary link to view a stored photo (the bucket is private). */
export function useReceiptUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["receipt-url", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 60 * 60)
      if (error) throw error
      return data.signedUrl
    },
    enabled: Boolean(path),
    // The link lives an hour; refresh it well before that.
    staleTime: 45 * 60 * 1000,
  })
}
