import { useQuery } from "@tanstack/react-query"

import { usePeriodStartDay } from "@/hooks/use-settings"
import { fetchAllPages } from "@/lib/fetch-all"
import { getPeriod, type Period } from "@/lib/period"
import { supabase } from "@/lib/supabase"

export interface MonthlyExpense {
  period: Period
  total: number
  /** The period that includes today, so its total is still growing */
  isCurrent: boolean
}

/**
 * Total expense of the last `count` monthly periods, newest first. Periods
 * before the first recorded expense are left out, so a new account doesn't
 * start with a row of zeros.
 */
export function useMonthlyExpenses(count = 6) {
  const startDay = usePeriodStartDay()
  const periods = Array.from({ length: count }, (_, i) => getPeriod(startDay, -i))
  const start = periods[count - 1].start
  const end = periods[0].end

  return useQuery({
    queryKey: ["transactions", "monthly-expenses", start, end],
    queryFn: async (): Promise<MonthlyExpense[]> => {
      const rows = await fetchAllPages<{ amount: number; date: string }>((from, to) =>
        supabase
          .from("transactions")
          .select("amount, date")
          .eq("type", "expense")
          .gte("date", start)
          .lte("date", end)
          .order("id")
          .range(from, to)
      )
      const months = periods.map((period, i) => ({ period, total: 0, isCurrent: i === 0 }))
      for (const r of rows) {
        const month = months.find((m) => r.date >= m.period.start)
        if (month) month.total += Number(r.amount)
      }
      return months.slice(0, months.findLastIndex((m) => m.total > 0) + 1)
    },
  })
}
