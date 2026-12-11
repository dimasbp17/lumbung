import { ArrowLeftRight, Paperclip, Split } from "lucide-react"

import { IconBadge } from "@/components/common/icon-badge"
import { MemberAvatar } from "@/components/common/member-avatar"
import { TransactionAmount } from "@/components/transactions/transaction-amount"
import type { Lookups } from "@/hooks/use-lookups"
import type { TransactionEntry } from "@/hooks/use-transactions"
import { formatShortDate } from "@/lib/format"
import type { Transaction } from "@/types"

interface TransactionCardProps {
  entry: TransactionEntry
  lookups: Lookups
  onClick?: (t: Transaction) => void
  showDate?: boolean
}

export function TransactionCard({ entry, lookups, onClick, showDate }: TransactionCardProps) {
  const { transaction: t, parts, amount } = entry
  const split = parts.length > 1
  const category = t.category_id ? lookups.categories.get(t.category_id) : undefined
  const wallet = lookups.wallets.get(t.wallet_id)
  const toWallet = t.to_wallet_id ? lookups.wallets.get(t.to_wallet_id) : undefined
  const member = t.recorded_by ? lookups.members.get(t.recorded_by) : undefined

  const partNames = [
    ...new Set(parts.map((p) => (p.category_id ? lookups.categories.get(p.category_id)?.name : null) ?? "Tanpa kategori")),
  ]
  const title =
    t.type === "transfer"
      ? "Transfer"
      : split
        ? partNames.join(", ")
        : (category?.name ?? "Tanpa kategori")
  const source =
    t.type === "transfer"
      ? `${wallet?.name ?? "?"} → ${toWallet?.name ?? "?"}`
      : (wallet?.name ?? "")
  const details = [showDate ? formatShortDate(t.date) : null, split ? `${parts.length} kategori` : null, t.note, source]
    .filter(Boolean)
    .join(" · ")

  return (
    <button
      type="button"
      onClick={() => onClick?.(t)}
      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-3 text-left transition-colors outline-none hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      {t.type === "transfer" ? (
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
          <ArrowLeftRight className="size-5" />
        </span>
      ) : split ? (
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <Split className="size-5" />
        </span>
      ) : (
        <IconBadge icon={category?.icon} color={category?.color ?? "#64748b"} shape="square" />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-semibold">{title}</span>
          {!split && t.split_id && (
            <Split className="size-3.5 shrink-0 text-muted-foreground" aria-label="Bagian dari belanja yang dibagi" />
          )}
          {t.receipt_path && (
            <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-label="Ada foto struk" />
          )}
        </span>
        <span className="block truncate text-sm text-muted-foreground">{details}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <TransactionAmount type={t.type} amount={amount} />
        {member && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <MemberAvatar name={member.name} color={member.color} size="sm" className="size-4 text-[0.6rem]" />
            {member.name}
          </span>
        )}
      </span>
    </button>
  )
}
