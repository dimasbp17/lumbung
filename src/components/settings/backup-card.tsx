import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { DatabaseBackup, Upload } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useHousehold } from "@/hooks/use-household"
import { useLastMember, useMembers } from "@/hooks/use-members"
import { BackupFileError, createBackup, readBackupFile, restoreBackup, type BackupPreview } from "@/lib/backup"
import { errorMessage } from "@/lib/error"

const dateTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
})

export function BackupCard() {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const { data: members = [] } = useMembers()
  const { memberId } = useLastMember()
  const isOwner = useHousehold().data?.role !== "member"
  const [downloading, setDownloading] = useState(false)
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [restoring, setRestoring] = useState(false)

  const download = async () => {
    setDownloading(true)
    try {
      await createBackup()
      toast.success("Cadangan diunduh. Simpan file ini di tempat yang aman.")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setDownloading(false)
    }
  }

  const pick = async (file: File | undefined) => {
    if (inputRef.current) inputRef.current.value = ""
    if (!file) return
    try {
      setPreview(await readBackupFile(file))
    } catch (err) {
      toast.error(err instanceof BackupFileError ? err.message : "File tidak bisa dibaca.")
    }
  }

  const restore = async () => {
    if (!preview) return
    setRestoring(true)
    try {
      const memberName = members.find((m) => m.id === memberId)?.name ?? null
      await restoreBackup(preview.data, memberName)
      // Every cached list is now stale.
      await qc.invalidateQueries()
      toast.success("Data berhasil dipulihkan dari cadangan")
      setPreview(null)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setRestoring(false)
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Cadangan data</CardTitle>
          <CardDescription>
            Unduh semua catatan keluarga ke satu file, lalu pulihkan kapan saja, termasuk di akun
            lain. Foto struk tidak ikut di dalam file.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={download} disabled={downloading}>
            <DatabaseBackup /> {downloading ? "Menyiapkan…" : "Unduh cadangan"}
          </Button>
          {isOwner ? (
            <Button variant="ghost" onClick={() => inputRef.current?.click()}>
              <Upload /> Pulihkan dari file
            </Button>
          ) : (
            <p className="w-full text-sm text-muted-foreground">
              Memulihkan cadangan hanya bisa dilakukan oleh pemilik akun keluarga.
            </p>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </CardContent>
      </Card>

      <AlertDialog open={preview !== null} onOpenChange={(o) => !o && !restoring && setPreview(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ganti semua data dengan cadangan ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {preview && (
                <>
                  Cadangan tanggal {dateTime.format(new Date(preview.exportedAt))} berisi{" "}
                  {preview.transactions} transaksi, {preview.wallets} dompet, dan {preview.categories} kategori.
                  Semua data yang ada sekarang akan dihapus dan diganti isi cadangan. Jika ragu, unduh
                  cadangan data saat ini terlebih dahulu.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restoring}>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={restoring} onClick={restore}>
              {restoring ? "Memulihkan…" : "Ya, ganti data"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
