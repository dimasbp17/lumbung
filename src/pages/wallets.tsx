import { useState } from "react"
import { ArrowLeftRight, Plus, Wallet as WalletIcon } from "lucide-react"

import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ReconcileForm } from "@/components/wallets/reconcile-form"
import { WalletCard } from "@/components/wallets/wallet-card"
import { WalletForm } from "@/components/wallets/wallet-form"
import { useWallets } from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { formatRupiah } from "@/lib/format"
import { useTransactionForm } from "@/providers/transaction-form-context"
import type { WalletWithBalance } from "@/types"

export function WalletsPage() {
  const { data = [], isPending, error } = useWallets()
  const { openFormWithType } = useTransactionForm()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<WalletWithBalance | null>(null)
  const [formKey, setFormKey] = useState(0)
  // Read from the live list so the balance updates while the sheet is open (e.g. after deleting an adjustment).
  const [reconcileId, setReconcileId] = useState<string | null>(null)
  const reconcileWallet = data.find((w) => w.id === reconcileId) ?? null

  const openSheet = (w: WalletWithBalance | null) => {
    setSelected(w)
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  const openReconcile = (id: string) => {
    setOpen(false)
    setFormKey((k) => k + 1)
    setReconcileId(id)
  }

  const total = data.reduce((s, w) => s + w.balance, 0)

  return (
    <>
      <PageHeader
        description="Sumber dana keluarga: tunai, rekening, dan e-wallet."
        action={
          <Button onClick={() => openSheet(null)}>
            <Plus /> Tambah dompet
          </Button>
        }
      />

      {error && <ErrorMessage message={errorMessage(error)} />}

      {isPending ? (
        <Loading />
      ) : data.length === 0 ? (
        <EmptyState
          icon={WalletIcon}
          title="Belum ada dompet"
          action={<Button onClick={() => openSheet(null)}>Tambah dompet</Button>}
        />
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">Total saldo</p>
                <p className="font-heading text-3xl font-bold tabular-nums">{formatRupiah(total)}</p>
              </div>
              <Button variant="outline" onClick={() => openFormWithType("transfer")}>
                <ArrowLeftRight /> Transfer / tarik tunai
              </Button>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((w) => (
              <WalletCard key={w.id} wallet={w} onClick={openSheet} />
            ))}
          </div>
        </div>
      )}

      <ResponsiveSheet
        open={open}
        onOpenChange={setOpen}
        title={selected ? "Ubah dompet" : "Tambah dompet"}
        description="Atur nama, jenis, saldo awal, warna, dan ikon dompet."
      >
        <WalletForm
          key={formKey}
          wallet={selected}
          onDone={() => setOpen(false)}
          onReconcile={selected ? () => openReconcile(selected.id) : undefined}
        />
      </ResponsiveSheet>

      <ResponsiveSheet
        open={reconcileWallet !== null}
        onOpenChange={(next) => !next && setReconcileId(null)}
        title="Cocokkan saldo"
        description={
          reconcileWallet
            ? `Samakan saldo ${reconcileWallet.name} dengan jumlah uang yang sebenarnya.`
            : ""
        }
      >
        {reconcileWallet && (
          <ReconcileForm key={formKey} wallet={reconcileWallet} onDone={() => setReconcileId(null)} />
        )}
      </ResponsiveSheet>
    </>
  )
}
