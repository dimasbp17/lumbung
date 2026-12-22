import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { TransactionType } from "@/types"

/**
 * Amount with a +/− sign; transfers have no sign. Only income is colored: most
 * rows are expenses, and a list full of red makes nothing stand out.
 */
export function TransactionAmount({
  type,
  amount,
  className,
}: {
  type: TransactionType
  amount: number
  className?: string
}) {
  const sign = type === "income" ? "+" : type === "expense" ? "−" : ""
  return (
    <span
      className={cn(
        "font-semibold whitespace-nowrap tabular-nums",
        type === "income" && "text-emerald-600 dark:text-emerald-400",
        type === "transfer" && "text-muted-foreground",
        className
      )}
    >
      {sign}
      {formatRupiah(amount)}
    </span>
  )
}

/** Signed number for totals (net). */
export function SignedAmount({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn(
        "font-semibold whitespace-nowrap tabular-nums",
        value > 0 && "text-emerald-600 dark:text-emerald-400",
        value < 0 && "text-red-600 dark:text-red-400",
        className
      )}
    >
      {value > 0 ? "+" : value < 0 ? "−" : ""}
      {formatRupiah(Math.abs(value))}
    </span>
  )
}

/**
 * A day's total for list headers: income and expense side by side, so a day
 * with income still shows what was spent. Days with neither (transfers only)
 * show Rp 0.
 */
export function DayTotal({
  income,
  expense,
  className,
}: {
  income: number
  expense: number
  className?: string
}) {
  if (income === 0 && expense === 0) return <SignedAmount value={0} className={className} />
  return (
    <span className={cn("flex items-center gap-3", className)}>
      {income > 0 && <TransactionAmount type="income" amount={income} />}
      {expense > 0 && <TransactionAmount type="expense" amount={expense} />}
    </span>
  )
}
