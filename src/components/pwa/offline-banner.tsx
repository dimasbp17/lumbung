import { useState } from "react"
import { CloudUpload, Trash, WifiOff } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDelete } from "@/components/common/confirm-delete"
import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { Button } from "@/components/ui/button"
import { useCategories } from "@/hooks/use-categories"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { useOutbox, useOutboxSync } from "@/hooks/use-outbox"
import { useWallets } from "@/hooks/use-wallets"
import { formatDate, formatRupiah } from "@/lib/format"
import { removeFromOutbox, type OutboxItem } from "@/lib/outbox"

const typeLabel = { expense: "Pengeluaran", income: "Pemasukan", transfer: "Transfer" } as const

function PendingList({ items, onSend, online }: { items: OutboxItem[]; onSend: () => Promise<void>; online: boolean }) {
  const { data: categories = [] } = useCategories()
  const { data: wallets = [] } = useWallets()
  const [sending, setSending] = useState(false)
  const [itemToRemove, setItemToRemove] = useState<OutboxItem | null>(null)
  const [removing, setRemoving] = useState(false)

  const label = (item: OutboxItem) => {
    const v = item.values
    if (v.type === "transfer") {
      const from = wallets.find((w) => w.id === v.wallet_id)?.name ?? "Dompet"
      const to = wallets.find((w) => w.id === v.to_wallet_id)?.name ?? "dompet"
      return `${from} ke ${to}`
    }
    const name = (id: string | null) => categories.find((c) => c.id === id)?.name
    if (item.split) return item.split.parts.map((p) => name(p.category_id) ?? "Tanpa kategori").join(", ")
    return name(v.category_id) ?? typeLabel[v.type]
  }

  const remove = async () => {
    if (!itemToRemove) return
    setRemoving(true)
    try {
      await removeFromOutbox(itemToRemove.id)
      setItemToRemove(null)
      toast.success("Transaksi offline dihapus")
    } catch {
      toast.error("Gagal menghapus. Coba lagi.")
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="grid gap-4">
      <ul className="divide-y rounded-2xl bg-muted/60 px-3">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{label(item)}</p>
              <p className="text-sm text-muted-foreground">
                {typeLabel[item.values.type]} · {formatRupiah(item.values.amount)} · {formatDate(item.values.date)}
                {item.receipt && " · dengan foto"}
              </p>
              {item.error && <p className="mt-1 text-sm text-destructive">Ditolak server: {item.error}</p>}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label="Hapus transaksi offline ini"
              onClick={() => setItemToRemove(item)}
            >
              <Trash aria-hidden className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      {items.some((i) => i.error) && (
        <p className="text-sm text-muted-foreground">
          Transaksi yang ditolak tidak dikirim ulang. Hapus, lalu catat lagi dengan data yang benar.
        </p>
      )}
      <Button
        disabled={!online || sending || items.every((i) => i.error)}
        onClick={async () => {
          setSending(true)
          await onSend()
          setSending(false)
        }}
      >
        <CloudUpload /> {online ? (sending ? "Mengirim…" : "Kirim sekarang") : "Menunggu koneksi"}
      </Button>
      <ConfirmDelete
        open={itemToRemove !== null}
        onOpenChange={(o) => !o && setItemToRemove(null)}
        title="Hapus transaksi offline ini?"
        description={
          itemToRemove
            ? `${label(itemToRemove)} ${formatRupiah(itemToRemove.values.amount)} belum terkirim, jadi akan hilang dari catatan keluarga.`
            : ""
        }
        onConfirm={remove}
        pending={removing}
      />
    </div>
  )
}

/**
 * Notice under the top bar while offline or while transactions recorded
 * offline are still waiting to be sent; also runs the sending.
 */
export function OfflineBanner() {
  const online = useOnlineStatus()
  const { items, stalled } = useOutbox()
  const flush = useOutboxSync()
  const [open, setOpen] = useState(false)

  if (online && items.length === 0) return null

  const pending = items.length
  const failed = items.filter((i) => i.error).length
  const waiting = pending - failed
  const message = !online
    ? "Anda sedang offline. Transaksi baru tetap bisa dicatat dan dikirim saat koneksi kembali."
    : failed > 0
      ? `${failed} transaksi offline ditolak server.`
      : stalled
        ? `${waiting} transaksi offline belum terkirim. Dicoba lagi otomatis setiap menit.`
        : `${waiting} transaksi offline sedang dikirim.`

  return (
    <>
      <div
        role="status"
        className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1 text-center text-sm text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
      >
        {online ? <CloudUpload aria-hidden className="size-4 shrink-0" /> : <WifiOff aria-hidden className="size-4 shrink-0" />}
        <span className="py-1">{message}</span>
        {pending > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 font-semibold underline underline-offset-2 transition-colors outline-none hover:bg-amber-200/70 focus-visible:ring-2 focus-visible:ring-amber-700 active:bg-amber-200 dark:hover:bg-amber-500/20 dark:focus-visible:ring-amber-300 dark:active:bg-amber-500/25"
          >
            {online ? "Lihat" : `${pending} menunggu`}
          </button>
        )}
      </div>
      <ResponsiveSheet
        open={open && pending > 0}
        onOpenChange={setOpen}
        title="Transaksi offline"
        description="Tersimpan di perangkat ini dan belum masuk ke data keluarga. Saldo dan laporan belum menghitungnya."
        width="md"
      >
        <PendingList items={items} onSend={flush} online={online} />
      </ResponsiveSheet>
    </>
  )
}
