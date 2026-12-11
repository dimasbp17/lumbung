import { useQuery } from "@tanstack/react-query"

import { useRecurringTransactions } from "@/hooks/use-recurring"
import { useSettings } from "@/hooks/use-settings"
import { useWallets } from "@/hooks/use-wallets"
import { fetchAllPages } from "@/lib/fetch-all"
import { addDays, daysBetween, todayWib } from "@/lib/format"
import { getPeriod } from "@/lib/period"
import { projectCashFlow } from "@/lib/projection"
import { supabase } from "@/lib/supabase"

/** Days of history the everyday spending estimate is based on. */
export const SPENDING_WINDOW_DAYS = 90
/** Below this many days of history the estimate is flagged as rough. */
const MIN_RELIABLE_DAYS = 14

export interface DailySpending {
  /** Average per day, Rupiah */
  perDay: number
  /** Days the average covers (fewer than the window for a new account) */
  days: number
  rough: boolean
}

/**
 * Average everyday spending per day: expenses of the last 90 days that were
 * not recorded from a bill or as a loan installment (those are projected on
 * their own dates).
 */
export function useDailySpending() {
  return useQuery({
    queryKey: ["transactions", "daily-spending"],
    queryFn: async (): Promise<DailySpending> => {
      const today = todayWib()
      const windowStart = addDays(today, -(SPENDING_WINDOW_DAYS - 1))
      const [rows, first] = await Promise.all([
        fetchAllPages<{ amount: number }>((from, to) =>
          supabase
            .from("transactions")
            .select("amount")
            .eq("type", "expense")
            .is("recurring_id", null)
            .is("loan_id", null)
            .gte("date", windowStart)
            .lte("date", today)
            .order("id")
            .range(from, to)
        ),
        supabase.from("transactions").select("date").order("date").limit(1).maybeSingle(),
      ])
      if (first.error) throw first.error

      const since = first.data?.date && first.data.date > windowStart ? (first.data.date as string) : windowStart
      const days = Math.max(daysBetween(since, today) + 1, 1)
      const total = rows.reduce((s, r) => s + Number(r.amount), 0)
      return { perDay: Math.round(total / days), days, rough: days < MIN_RELIABLE_DAYS }
    },
  })
}

export type ProjectionHorizon = "period" | "30" | "90"

/** Last day projected for a horizon: the end of the monthly period, or 30/90 days ahead. */
export function horizonEnd(horizon: ProjectionHorizon, periodStartDay: number, today = todayWib()): string {
  if (horizon === "30") return addDays(today, 30)
  if (horizon === "90") return addDays(today, 90)
  const current = getPeriod(periodStartDay, 0, today)
  // With only a few days left, the next period says more.
  return daysBetween(today, current.end) < 3 ? getPeriod(periodStartDay, 1, today).end : current.end
}

/**
 * Everything the projection needs, combined. `dailyOverride` replaces the
 * average spending (for trying out "what if we spend less").
 */
export function useCashFlowProjection(horizon: ProjectionHorizon, dailyOverride: number | null = null) {
  const wallets = useWallets()
  const recurring = useRecurringTransactions()
  const spending = useDailySpending()
  const settings = useSettings()

  const isPending = wallets.isPending || recurring.isPending || spending.isPending || settings.isPending
  const error = wallets.error ?? recurring.error ?? spending.error ?? settings.error
  if (isPending || error || !wallets.data || !recurring.data || !spending.data) {
    return { isPending, error, projection: null, spending: spending.data ?? null, endDate: null, hasWallets: false }
  }

  const today = todayWib()
  const endDate = horizonEnd(horizon, settings.data?.period_start_day ?? 1, today)
  const projection = projectCashFlow({
    startBalance: wallets.data.reduce((s, w) => s + w.balance, 0),
    today,
    endDate,
    recurring: recurring.data,
    dailySpending: dailyOverride ?? spending.data.perDay,
  })
  return { isPending, error, projection, spending: spending.data, endDate, hasWallets: wallets.data.length > 0 }
}
