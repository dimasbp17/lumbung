import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Car, CreditCard, House, Landmark, Receipt, ShoppingBag, type LucideIcon } from "lucide-react"

import { normalizeTransactions, TRANSACTION_COLUMNS } from "@/hooks/use-transactions"
import { addRecurrence } from "@/lib/recurrence"
import { supabase } from "@/lib/supabase"
import type { Loan, LoanKind, LoanWithProgress, RecurringTransaction } from "@/types"

const QUERY_KEY = ["loans"] as const

const LOAN_COLUMNS =
  "id, name, kind, lender, installment_amount, term_months, first_due_date, paid_before, wallet_id, category_id, note, created_at"

const RECURRING_COLUMNS =
  "id, name, type, amount, category_id, wallet_id, to_wallet_id, note, frequency, interval_count, start_date, next_date, end_date, is_active, loan_id"

export function useLoans() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<LoanWithProgress[]> => {
      const [loans, totals, bills] = await Promise.all([
        supabase.from("loans").select(LOAN_COLUMNS).order("first_due_date").order("name"),
        supabase.from("loan_totals").select("loan_id, payments"),
        supabase.from("recurring_transactions").select(RECURRING_COLUMNS).not("loan_id", "is", null),
      ])
      if (loans.error) throw loans.error
      if (totals.error) throw totals.error
      if (bills.error) throw bills.error

      const paymentsById = new Map(totals.data.map((t) => [t.loan_id as string, Number(t.payments)]))
      const billByLoan = new Map(
        (bills.data as RecurringTransaction[]).map((r) => [r.loan_id!, { ...r, amount: Number(r.amount) }])
      )
      return (loans.data as Loan[]).map((l) => {
        const installment = Number(l.installment_amount)
        const paidCount = Math.min(l.paid_before + (paymentsById.get(l.id) ?? 0), l.term_months)
        return {
          ...l,
          installment_amount: installment,
          paidCount,
          remaining: (l.term_months - paidCount) * installment,
          recurring: billByLoan.get(l.id) ?? null,
        }
      })
    },
  })
}

export function isLoanPaidOff(loan: Pick<LoanWithProgress, "paidCount" | "term_months">): boolean {
  return loan.paidCount >= loan.term_months
}

/** Due date of installment no. `n` (1-based). */
export function installmentDueDate(loan: Pick<Loan, "first_due_date">, n: number): string {
  return n <= 1 ? loan.first_due_date : addRecurrence(loan.first_due_date, "monthly", n - 1)
}

export type LoanInput = Omit<Loan, "id" | "created_at"> & { id?: string }

function useInvalidateLoans() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: QUERY_KEY })
    qc.invalidateQueries({ queryKey: ["recurring"] })
    qc.invalidateQueries({ queryKey: ["transactions"] })
    qc.invalidateQueries({ queryKey: ["net-worth"] })
  }
}

/** Creates or updates a loan; its bill is created or updated with it. */
export function useSaveLoan() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async ({ id, ...values }: LoanInput) => {
      const { error } = await supabase.rpc("save_loan", { p_id: id ?? null, p_loan: values })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Deletes a loan and its bill. Recorded payments stay as ordinary expenses. */
export function useDeleteLoan() {
  const invalidate = useInvalidateLoans()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("loans").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Payments of one loan recorded in Lumbung, newest first. */
export function useLoanPayments(loanId: string | null) {
  return useQuery({
    queryKey: ["transactions", "loan", loanId],
    enabled: Boolean(loanId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS)
        .eq("loan_id", loanId!)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
      if (error) throw error
      return normalizeTransactions(data)
    },
  })
}

export const loanKinds: { value: LoanKind; label: string; icon: LucideIcon }[] = [
  { value: "mortgage", label: "KPR", icon: House },
  { value: "vehicle", label: "Kendaraan", icon: Car },
  { value: "credit_card", label: "Kartu kredit", icon: CreditCard },
  { value: "paylater", label: "Paylater", icon: ShoppingBag },
  { value: "personal", label: "Pinjaman", icon: Landmark },
  { value: "other", label: "Lainnya", icon: Receipt },
]

export function loanKind(kind: LoanKind) {
  return loanKinds.find((k) => k.value === kind) ?? loanKinds[loanKinds.length - 1]
}
