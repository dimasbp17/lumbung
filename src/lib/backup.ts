import { downloadBlob } from "@/lib/download"
import { fetchAllPages } from "@/lib/fetch-all"
import { todayWib } from "@/lib/format"
import { supabase } from "@/lib/supabase"

/**
 * Backup file: every table of the account as JSON. Restoring it goes through
 * the restore_backup database function, which replaces all data in one
 * transaction. Receipt photos are files in storage and are not included.
 */

export const BACKUP_VERSION = 1

/** Columns per table; user_id and updated_at are left out (the database fills them in). */
const TABLES = {
  members: "id, name, color, created_at",
  wallets: "id, name, type, icon, color, initial_balance, created_at",
  categories: "id, name, type, icon, color, is_active, sort_order, created_at",
  transactions:
    "id, type, amount, date, category_id, wallet_id, to_wallet_id, note, recorded_by, receipt_path, split_id, loan_id, recurring_id, shopping_list_id, created_at",
  budgets: "id, category_id, amount, created_at",
  savings_goals: "id, name, target_amount, target_date, icon, color, note, created_at",
  savings_entries: "id, goal_id, amount, date, wallet_id, note, recorded_by, created_at",
  recurring_transactions:
    "id, name, type, amount, category_id, wallet_id, to_wallet_id, note, frequency, interval_count, start_date, next_date, end_date, is_active, loan_id, created_at",
  debts: "id, direction, person_name, amount, date, due_date, wallet_id, note, created_at",
  debt_payments: "id, debt_id, amount, date, wallet_id, note, created_at",
  balance_adjustments: "id, wallet_id, amount, date, note, recorded_by, created_at",
  loans:
    "id, name, kind, lender, installment_amount, term_months, first_due_date, paid_before, wallet_id, category_id, note, created_at",
  assets: "id, name, kind, note, created_at",
  asset_values: "id, asset_id, value, date, created_at",
  shopping_lists: "id, title, date, created_at",
  shopping_items: "id, list_id, name, quantity, price, is_checked, created_at",
} as const

type TableName = keyof typeof TABLES

export interface BackupFile {
  app: "lumbung"
  version: number
  exported_at: string
  tables: { settings: { period_start_day: number } | null } & Record<TableName, Record<string, unknown>[]>
}

export async function createBackup(): Promise<{ count: number }> {
  const entries = await Promise.all(
    (Object.keys(TABLES) as TableName[]).map(async (table) => {
      const rows = await fetchAllPages<Record<string, unknown>>((from, to) =>
        // A union of column lists defeats the typed select parser; the rows are passed through as-is.
        supabase.from(table).select(TABLES[table] as string).order("id").range(from, to).returns<Record<string, unknown>[]>()
      )
      return [table, rows] as const
    })
  )
  const { data: settings, error } = await supabase.from("settings").select("period_start_day").maybeSingle()
  if (error) throw error

  const backup: BackupFile = {
    app: "lumbung",
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    tables: { settings, ...Object.fromEntries(entries) } as BackupFile["tables"],
  }
  downloadBlob(
    new Blob([JSON.stringify(backup)], { type: "application/json" }),
    `lumbung-cadangan-${todayWib()}.json`
  )
  return { count: entries.reduce((s, [, rows]) => s + rows.length, 0) }
}

export class BackupFileError extends Error {}

export interface BackupPreview {
  data: BackupFile
  exportedAt: string
  transactions: number
  wallets: number
  categories: number
}

/** Reads and checks a backup file before anything is restored. */
export async function readBackupFile(file: File): Promise<BackupPreview> {
  let data: BackupFile
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new BackupFileError("File ini bukan cadangan Lumbung (bukan file JSON).")
  }
  if (data?.app !== "lumbung" || typeof data.tables !== "object" || data.tables === null) {
    throw new BackupFileError("File ini bukan cadangan Lumbung.")
  }
  if (data.version !== BACKUP_VERSION) {
    throw new BackupFileError("Versi file cadangan ini tidak dikenali. Perbarui aplikasi lalu coba lagi.")
  }
  const count = (rows: unknown) => (Array.isArray(rows) ? rows.length : 0)
  return {
    data,
    exportedAt: data.exported_at,
    transactions: count(data.tables.transactions),
    wallets: count(data.tables.wallets),
    categories: count(data.tables.categories),
  }
}

export async function restoreBackup(data: BackupFile, memberName: string | null) {
  const { error } = await supabase.rpc("restore_backup", { p_data: data, p_member_name: memberName })
  if (error) throw error
}
