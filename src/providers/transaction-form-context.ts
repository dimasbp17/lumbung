import { createContext, useContext } from "react"

import type { Transaction, TransactionType } from "@/types"

/** Starting values for a new transaction, still editable in the form. */
export interface TransactionDraft {
  type: TransactionType
  amount: number
  date: string
  note: string
  /** The shopping list this expense pays for */
  shoppingListId: string
}

export interface TransactionFormState {
  /** Opens the form to add (no argument) or edit (with a transaction). */
  openForm: (transaction?: Transaction) => void
  /** Opens the form for a new transaction of a given type, e.g. "transfer". */
  openFormWithType: (type: TransactionType) => void
  /** Opens the form for a new transaction that is already partly filled in. */
  openFormWithDraft: (draft: TransactionDraft) => void
}

export const TransactionFormContext = createContext<TransactionFormState | null>(null)

export function useTransactionForm() {
  const ctx = useContext(TransactionFormContext)
  if (!ctx) throw new Error("useTransactionForm must be used inside <TransactionFormProvider>")
  return ctx
}
