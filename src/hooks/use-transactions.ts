import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { fetchAllPages } from "@/lib/fetch-all"
import { supabase } from "@/lib/supabase"
import type { NewTransaction, Transaction, TransactionType } from "@/types"

export const TRANSACTION_COLUMNS =
  "id, type, amount, date, category_id, wallet_id, to_wallet_id, note, recorded_by, receipt_path, split_id, loan_id, recurring_id, created_at"

export function normalizeTransactions(rows: Transaction[]): Transaction[] {
  // bigint from PostgREST may arrive as a string; make sure it is a number.
  return rows.map((t) => ({ ...t, amount: Number(t.amount) }))
}

/** Transactions within a date range (inclusive), newest first. */
export function useTransactionsInRange(start: string, end: string) {
  return useQuery({
    queryKey: ["transactions", "range", start, end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS)
        .gte("date", start)
        .lte("date", end)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
      if (error) throw error
      return normalizeTransactions(data)
    },
  })
}

/**
 * Every transaction in a date range (inclusive), newest first, without the
 * server's row limit. For reports and exports, where a missing row would make
 * the totals wrong.
 */
export function fetchTransactionsBetween(start: string, end: string) {
  return fetchAllPages<Transaction>((from, to) =>
    supabase
      .from("transactions")
      .select(TRANSACTION_COLUMNS)
      .gte("date", start)
      .lte("date", end)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
  ).then(normalizeTransactions)
}

export function useAllTransactionsBetween(start: string, end: string, enabled = true) {
  return useQuery({
    queryKey: ["transactions", "all", start, end],
    queryFn: () => fetchTransactionsBetween(start, end),
    enabled,
  })
}

/** The latest `limit` entries; the parts of a split purchase count as one entry. */
export function useRecentTransactions(limit = 5) {
  return useQuery({
    queryKey: ["transactions", "recent", limit],
    queryFn: async () => {
      // Extra rows so that split purchases (several rows each) still fill the list.
      const { data, error } = await supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .limit(limit * 4)
      if (error) throw error
      return groupSplits(normalizeTransactions(data)).slice(0, limit)
    },
  })
}

/** One row of a list: a single transaction, or the parts of a split purchase. */
export interface TransactionEntry {
  /** First part; carries the shared fields (date, wallet, note, ...) */
  transaction: Transaction
  /** Every part present in the list, in list order (one for a plain transaction) */
  parts: Transaction[]
  /** Sum of the parts */
  amount: number
}

/** Puts the parts of each split purchase together, keeping the list order. */
export function groupSplits(transactions: Transaction[]): TransactionEntry[] {
  const entries: TransactionEntry[] = []
  const bySplit = new Map<string, TransactionEntry>()
  for (const t of transactions) {
    const existing = t.split_id ? bySplit.get(t.split_id) : undefined
    if (existing) {
      existing.parts.push(t)
      existing.amount += t.amount
      continue
    }
    const entry = { transaction: t, parts: [t], amount: t.amount }
    if (t.split_id) bySplit.set(t.split_id, entry)
    entries.push(entry)
  }
  return entries
}

/** Every part of one split purchase, largest first. */
export function useSplitParts(splitId: string | null) {
  return useQuery({
    queryKey: ["transactions", "split", splitId],
    enabled: Boolean(splitId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS)
        .eq("split_id", splitId!)
        .order("amount", { ascending: false })
        .order("id")
      if (error) throw error
      return normalizeTransactions(data)
    },
  })
}

function useInvalidateTransactions() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ["transactions"] })
    // Wallet balances change as well, and so may a loan's progress.
    qc.invalidateQueries({ queryKey: ["wallets"] })
    qc.invalidateQueries({ queryKey: ["loans"] })
    qc.invalidateQueries({ queryKey: ["recurring"] })
    qc.invalidateQueries({ queryKey: ["net-worth"] })
  }
}

export function useSaveTransaction() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    /** `newId`: id for a new transaction, so a retried insert can't create a copy. */
    mutationFn: async ({ id, newId, ...values }: NewTransaction & { id?: string; newId?: string }) => {
      const { error } = id
        ? await supabase.from("transactions").update(values).eq("id", id)
        : await supabase.from("transactions").insert({ id: newId ?? crypto.randomUUID(), ...values })
      // 23505 on our own id: an earlier attempt already arrived.
      if (error && !(newId && error.code === "23505")) throw error
    },
    onSuccess: invalidate,
  })
}

/** A transaction row as sent to save_transaction_group. */
export type TransactionRow = NewTransaction & { id: string; split_id: string | null }

/**
 * Saves a split purchase in one request: `rows` are the parts as they should
 * be, `oldIds` the rows stored before (those missing from `rows` are deleted).
 * Also turns a single transaction into a split one and back.
 */
export async function saveTransactionGroup(oldIds: string[], rows: TransactionRow[]) {
  const { error } = await supabase.rpc("save_transaction_group", { p_old_ids: oldIds, p_rows: rows })
  if (error) throw error
}

export function useSaveTransactionGroup() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: ({ oldIds, rows }: { oldIds: string[]; rows: TransactionRow[] }) => saveTransactionGroup(oldIds, rows),
    onSuccess: invalidate,
  })
}

/** Deletes every part of a split purchase. */
export function useDeleteTransactionGroup() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async (splitId: string) => {
      const { error } = await supabase.from("transactions").delete().eq("split_id", splitId)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateTransactions()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("transactions").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Total income & expense (transfers are not counted). */
export function summarizeTransactions(transactions: Transaction[]) {
  let income = 0
  let expense = 0
  for (const t of transactions) {
    if (t.type === "income") income += t.amount
    else if (t.type === "expense") expense += t.amount
  }
  return { income, expense, net: income - expense }
}

export interface TransactionFilters {
  /** Inclusive date range; omit both to search all dates */
  start?: string
  end?: string
  type?: TransactionType
  categoryId?: string
  /** Matches the source wallet or the transfer destination */
  walletId?: string
  memberId?: string
  /** Free text: matches the note, or any category whose name matches */
  query?: string
  /** Category ids whose name matches `query` (resolved by the caller) */
  queryCategoryIds?: string[]
}

/** Upper bound when searching across all dates. */
export const SEARCH_LIMIT = 500

/** Strips characters that have meaning in PostgREST filter syntax. */
function sanitize(text: string): string {
  return text.replace(/[,()*%\\"]/g, " ").trim()
}

/**
 * `complete` loads every match instead of the latest SEARCH_LIMIT, for views
 * whose daily totals must add up. Use it with a date range.
 */
export function useTransactionSearch(filters: TransactionFilters, complete = false) {
  return useQuery({
    queryKey: ["transactions", "search", filters, complete],
    queryFn: async () => {
      let q = supabase.from("transactions").select(TRANSACTION_COLUMNS)
      if (filters.start) q = q.gte("date", filters.start)
      if (filters.end) q = q.lte("date", filters.end)
      if (filters.type) q = q.eq("type", filters.type)
      if (filters.categoryId) q = q.eq("category_id", filters.categoryId)
      if (filters.memberId) q = q.eq("recorded_by", filters.memberId)
      if (filters.walletId)
        q = q.or(`wallet_id.eq.${filters.walletId},to_wallet_id.eq.${filters.walletId}`)

      const text = sanitize(filters.query ?? "")
      if (text) {
        const parts = [`note.ilike.*${text}*`]
        if (filters.queryCategoryIds?.length)
          parts.push(`category_id.in.(${filters.queryCategoryIds.join(",")})`)
        q = q.or(parts.join(","))
      }

      const ordered = q
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
      if (complete)
        return normalizeTransactions(await fetchAllPages<Transaction>((from, to) => ordered.range(from, to)))

      const { data, error } = await ordered.limit(SEARCH_LIMIT)
      if (error) throw error
      return normalizeTransactions(data)
    },
    placeholderData: (previous) => previous,
  })
}
