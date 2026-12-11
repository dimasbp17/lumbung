import { useMemo } from "react"

import { DayTotal } from "@/components/transactions/transaction-amount"
import { TransactionCard } from "@/components/transactions/transaction-card"
import type { Lookups } from "@/hooks/use-lookups"
import { groupSplits, summarizeTransactions } from "@/hooks/use-transactions"
import { relativeDateLabel } from "@/lib/format"
import type { Transaction } from "@/types"

interface TransactionListProps {
  transactions: Transaction[]
  lookups: Lookups
  onSelect: (t: Transaction) => void
}

/** Transactions grouped by date, with a daily total. Split purchases show as one row. */
export function TransactionList({ transactions, lookups, onSelect }: TransactionListProps) {
  const groups = useMemo(() => {
    const byDate = new Map<string, Transaction[]>()
    for (const t of transactions) {
      const items = byDate.get(t.date)
      if (items) items.push(t)
      else byDate.set(t.date, [t])
    }
    return [...byDate.entries()]
  }, [transactions])

  return (
    <div className="space-y-5">
      {groups.map(([date, items]) => {
        const { income, expense } = summarizeTransactions(items)
        return (
          <section key={date}>
            <header className="mb-2 flex items-center justify-between gap-2 px-1">
              <h3 className="min-w-0 truncate text-sm font-semibold text-muted-foreground">{relativeDateLabel(date)}</h3>
              <DayTotal income={income} expense={expense} className="shrink-0 text-sm" />
            </header>
            <div className="surface space-y-0.5 p-2">
              {groupSplits(items).map((entry) => (
                <TransactionCard
                  key={entry.transaction.id}
                  entry={entry}
                  lookups={lookups}
                  onClick={onSelect}
                />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
