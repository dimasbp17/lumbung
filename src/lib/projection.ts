import { isRecurringFinished } from "@/hooks/use-recurring"
import { addDays, daysBetween } from "@/lib/format"
import { nextRecurrenceDate } from "@/lib/recurrence"
import type { RecurringTransaction } from "@/types"

/**
 * Cash flow projection: today's total balance, moved day by day by
 *   - every scheduled bill and income (recurring items, loan installments
 *     included) on its due date; one that is overdue counts today
 *   - an estimated amount of everyday spending for every day after today
 * Transfers are left out: they move money between wallets, the total stays.
 */

export interface ProjectionEvent {
  recurringId: string
  name: string
  /** Day it is counted on (today for an overdue one) */
  date: string
  /** + income, − expense */
  amount: number
  overdue: boolean
  /** Balance right after this event */
  balanceAfter: number
}

export interface ProjectionDay {
  date: string
  /** Balance at the end of the day */
  balance: number
  events: ProjectionEvent[]
}

export interface Projection {
  days: ProjectionDay[]
  events: ProjectionEvent[]
  startBalance: number
  endBalance: number
  lowest: { date: string; balance: number }
  /** First day the balance is below zero, or null */
  firstNegative: string | null
  scheduledIncome: number
  scheduledExpense: number
  /** dailySpending × days after today */
  everydaySpending: number
}

interface ProjectionInput {
  startBalance: number
  today: string
  /** Last day projected (inclusive) */
  endDate: string
  recurring: RecurringTransaction[]
  /** Estimated everyday spending per day */
  dailySpending: number
}

function scheduledEvents(r: RecurringTransaction, today: string, endDate: string) {
  const dates: { date: string; overdue: boolean }[] = []
  if (!r.is_active || r.type === "transfer" || isRecurringFinished(r)) return dates
  const within = (d: string) => d <= endDate && (r.end_date === null || d <= r.end_date)

  let d = r.next_date
  if (d < today) {
    // Only the pending occurrence counts as overdue; older ones were skipped or paid outside the app.
    dates.push({ date: today, overdue: true })
    d = nextRecurrenceDate(r.start_date, r.frequency, r.interval_count, d)
    while (d < today) d = nextRecurrenceDate(r.start_date, r.frequency, r.interval_count, d)
  }
  for (let guard = 0; within(d) && guard < 400; guard++) {
    dates.push({ date: d, overdue: false })
    d = nextRecurrenceDate(r.start_date, r.frequency, r.interval_count, d)
  }
  return dates
}

export function projectCashFlow({ startBalance, today, endDate, recurring, dailySpending }: ProjectionInput): Projection {
  const byDate = new Map<string, Omit<ProjectionEvent, "balanceAfter">[]>()
  let scheduledIncome = 0
  let scheduledExpense = 0
  for (const r of recurring) {
    for (const { date, overdue } of scheduledEvents(r, today, endDate)) {
      const amount = r.type === "income" ? r.amount : -r.amount
      if (amount > 0) scheduledIncome += amount
      else scheduledExpense -= amount
      const list = byDate.get(date) ?? []
      list.push({ recurringId: r.id, name: r.name, date, amount, overdue })
      byDate.set(date, list)
    }
  }

  const days: ProjectionDay[] = []
  const events: ProjectionEvent[] = []
  const total = Math.max(daysBetween(today, endDate), 0)
  let balance = startBalance
  let lowest = { date: today, balance: startBalance }
  let firstNegative: string | null = startBalance < 0 ? today : null

  for (let i = 0; i <= total; i++) {
    const date = addDays(today, i)
    if (i > 0) balance -= dailySpending
    // Income first within a day, so a salary and a bill on the same date don't dip below zero.
    const dayEvents = (byDate.get(date) ?? [])
      .sort((a, b) => b.amount - a.amount)
      .map((e) => {
        balance += e.amount
        return { ...e, balanceAfter: balance }
      })
    events.push(...dayEvents)
    days.push({ date, balance, events: dayEvents })
    if (balance < lowest.balance) lowest = { date, balance }
    if (balance < 0 && firstNegative === null) firstNegative = date
  }

  return {
    days,
    events,
    startBalance,
    endBalance: balance,
    lowest,
    firstNegative,
    scheduledIncome,
    scheduledExpense,
    everydaySpending: dailySpending * total,
  }
}
