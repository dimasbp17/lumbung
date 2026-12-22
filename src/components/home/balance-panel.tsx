import { Link } from "react-router"
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, type LucideIcon } from "lucide-react"

import { useWallets } from "@/hooks/use-wallets"
import { formatRupiah } from "@/lib/format"
import { useTransactionForm } from "@/providers/transaction-form-context"
import type { TransactionType } from "@/types"

const quickActions: { type: TransactionType; label: string; icon: LucideIcon }[] = [
  { type: "expense", label: "Pengeluaran", icon: ArrowUpRight },
  { type: "income", label: "Pemasukan", icon: ArrowDownLeft },
  { type: "transfer", label: "Transfer", icon: ArrowLeftRight },
]

const MAX_WALLETS = 4

/**
 * The focal point of the home page, and the only dark surface in the app:
 * total balance, where the money sits, and the three ways to record something.
 */
export function BalancePanel() {
  const { data, isPending } = useWallets()
  const { openFormWithType } = useTransactionForm()
  const wallets = data ?? []
  const total = wallets.reduce((s, w) => s + w.balance, 0)
  const largest = [...wallets].sort((a, b) => b.balance - a.balance).slice(0, MAX_WALLETS)

  return (
    <section aria-label="Saldo" className="flex flex-col gap-5 rounded-2xl bg-ink p-5 text-ink-foreground sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-sans text-sm font-normal tracking-normal text-white/80">Total saldo</h2>
          <Link
            to="/dompet"
            className="-my-2 -mr-1 inline-flex min-h-11 items-center gap-0.5 rounded-lg px-1 text-sm text-white/80 underline-offset-4 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-lime"
          >
            {wallets.length > 0 ? `Lihat ${wallets.length} dompet` : "Buka dompet"}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
        <p className="mt-1 font-heading text-3xl leading-tight font-bold tracking-tight tabular-nums sm:text-[2.75rem]">
          {data ? formatRupiah(total) : isPending ? "…" : "Tidak tersedia"}
        </p>
      </div>

      {largest.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-5 gap-y-3 border-t border-white/15 pt-4">
          {largest.map((w) => (
            <div key={w.id} className="min-w-0">
              <dt className="truncate text-sm text-white/80">{w.name}</dt>
              <dd className="truncate font-semibold tabular-nums">{formatRupiah(w.balance)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div role="group" aria-label="Catat cepat" className="mt-auto grid grid-cols-3 gap-2">
        {quickActions.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => openFormWithType(type)}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl bg-white/10 px-1 text-xs font-medium transition-colors outline-none hover:bg-white/20 active:bg-white/25 focus-visible:ring-2 focus-visible:ring-lime sm:min-h-12 sm:flex-row sm:gap-2 sm:text-sm"
          >
            <Icon className="size-4.5 text-lime" strokeWidth={2.4} aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
