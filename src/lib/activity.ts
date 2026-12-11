import type { Lookups } from "@/hooks/use-lookups"
import { formatRupiah, formatShortDate, formatSignedRupiah } from "@/lib/format"
import type { ActivityEntry } from "@/types"

/** Extra names the lookups don't hold: savings goals, debts and assets, by id. */
export interface ActivityNames {
  goals: Map<string, string>
  debts: Map<string, { person: string; direction: string }>
  assets: Map<string, string>
}

export interface ActivityText {
  /** "mencatat pengeluaran" */
  sentence: string
  /** "Rp 25.000 · Transportasi · 11 Des" */
  detail: string | null
  /** For changes: "Nominal: Rp 20.000 → Rp 25.000" */
  changes: string[]
}

type Row = Record<string, unknown>

const str = (v: unknown) => (typeof v === "string" ? v : null)
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v))
const money = (v: unknown) => {
  const n = num(v)
  return n === null ? null : formatRupiah(n)
}
const date = (v: unknown) => {
  const d = str(v)
  return d ? formatShortDate(d, true) : null
}

const verbs = { insert: "menambah", update: "mengubah", delete: "menghapus", restore: "memulihkan" } as const

function joinDetail(parts: (string | null | undefined)[]): string | null {
  const text = parts.filter(Boolean).join(" · ")
  return text || null
}

interface FieldSpec {
  label: string
  format: (v: unknown) => string | null
}

function describeChanges(oldRow: Row, newRow: Row, fields: Record<string, FieldSpec>): string[] {
  const changes: string[] = []
  for (const [key, spec] of Object.entries(fields)) {
    if (JSON.stringify(oldRow[key] ?? null) === JSON.stringify(newRow[key] ?? null)) continue
    const before = spec.format(oldRow[key]) ?? "kosong"
    const after = spec.format(newRow[key]) ?? "kosong"
    changes.push(`${spec.label}: ${before} → ${after}`)
  }
  return changes
}

export function describeActivity(entry: ActivityEntry, lookups: Lookups, names: ActivityNames): ActivityText {
  const row: Row = entry.new_data ?? entry.old_data ?? {}
  const verb = verbs[entry.action]
  const categoryName = (v: unknown) => (str(v) ? (lookups.categories.get(str(v)!)?.name ?? "kategori terhapus") : null)
  const walletName = (v: unknown) => (str(v) ? (lookups.wallets.get(str(v)!)?.name ?? "dompet terhapus") : null)
  const memberName = (v: unknown) => (str(v) ? (lookups.members.get(str(v)!)?.name ?? "profil terhapus") : null)
  const text = (v: unknown) => str(v) || null

  const changes = (fields: Record<string, FieldSpec>) =>
    entry.action === "update" && entry.old_data && entry.new_data
      ? describeChanges(entry.old_data, entry.new_data, fields)
      : []

  switch (entry.entity) {
    case "backup": {
      const n = num(row.transactions) ?? 0
      return { sentence: "memulihkan data dari cadangan", detail: `${n} transaksi`, changes: [] }
    }

    case "transactions": {
      const type = str(row.type)
      const noun = type === "income" ? "pemasukan" : type === "expense" ? "pengeluaran" : "transfer"
      const where =
        type === "transfer"
          ? `${walletName(row.wallet_id) ?? "?"} → ${walletName(row.to_wallet_id) ?? "?"}`
          : joinDetail([categoryName(row.category_id), walletName(row.wallet_id)])
      const receiptChange = (() => {
        if (entry.action !== "update") return []
        const before = str(entry.old_data?.receipt_path)
        const after = str(entry.new_data?.receipt_path)
        if (before === after) return []
        return [!before ? "Foto struk ditambahkan" : !after ? "Foto struk dihapus" : "Foto struk diganti"]
      })()
      return {
        sentence: `${entry.action === "insert" ? "mencatat" : verb} ${noun}${row.split_id ? " (dibagi)" : ""}${row.loan_id ? " cicilan" : ""}`,
        detail: joinDetail([money(row.amount), where, date(row.date)]),
        changes: [
          ...changes({
            type: { label: "Jenis", format: (v) => ({ income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" })[str(v) ?? ""] ?? null },
            amount: { label: "Nominal", format: money },
            category_id: { label: "Kategori", format: categoryName },
            wallet_id: { label: "Dompet", format: walletName },
            to_wallet_id: { label: "Ke dompet", format: walletName },
            date: { label: "Tanggal", format: date },
            note: { label: "Catatan", format: text },
            recorded_by: { label: "Dicatat oleh", format: memberName },
          }),
          ...receiptChange,
        ],
      }
    }

    case "wallets":
      return {
        sentence: `${verb} dompet`,
        detail: joinDetail([str(row.name), entry.action === "insert" ? `saldo awal ${money(row.initial_balance)}` : null]),
        changes: changes({
          name: { label: "Nama", format: text },
          initial_balance: { label: "Saldo awal", format: money },
        }),
      }

    case "categories": {
      const activeChange =
        entry.action === "update" && entry.old_data?.is_active !== entry.new_data?.is_active
          ? [entry.new_data?.is_active ? "Diaktifkan lagi" : "Dinonaktifkan"]
          : []
      return {
        sentence: `${verb} kategori`,
        detail: joinDetail([str(row.name), row.type === "income" ? "pemasukan" : "pengeluaran"]),
        changes: [...changes({ name: { label: "Nama", format: text } }), ...activeChange],
      }
    }

    case "members":
      return {
        sentence: `${verb} profil anggota`,
        detail: str(row.name),
        changes: changes({ name: { label: "Nama", format: text } }),
      }

    case "settings":
      return {
        sentence: "mengubah pengaturan",
        detail: null,
        changes: changes({ period_start_day: { label: "Awal periode", format: (v) => (num(v) ? `tanggal ${num(v)}` : null) } }),
      }

    case "budgets":
      return {
        sentence: `${verb} anggaran`,
        detail: joinDetail([categoryName(row.category_id), money(row.amount)]),
        changes: changes({ amount: { label: "Batas", format: money } }),
      }

    case "savings_goals":
      return {
        sentence: `${verb} tujuan tabungan`,
        detail: joinDetail([str(row.name), money(row.target_amount)]),
        changes: changes({
          name: { label: "Nama", format: text },
          target_amount: { label: "Target", format: money },
          target_date: { label: "Tanggal target", format: date },
        }),
      }

    case "savings_entries": {
      const amount = num(row.amount) ?? 0
      return {
        sentence: `${verb} ${amount < 0 ? "penarikan" : "setoran"} tabungan`,
        detail: joinDetail([
          formatRupiah(Math.abs(amount)),
          names.goals.get(str(row.goal_id) ?? ""),
          date(row.date),
        ]),
        changes: changes({
          amount: { label: "Nominal", format: (v) => (num(v) === null ? null : formatRupiah(Math.abs(num(v)!))) },
          date: { label: "Tanggal", format: date },
        }),
      }
    }

    case "recurring_transactions":
      return {
        sentence: `${verb} tagihan rutin`,
        detail: joinDetail([str(row.name), money(row.amount)]),
        changes: changes({
          name: { label: "Nama", format: text },
          amount: { label: "Nominal", format: money },
          next_date: { label: "Jatuh tempo", format: date },
          is_active: { label: "Status", format: (v) => (v === false ? "berhenti" : "aktif") },
        }),
      }

    case "debts": {
      const kind = row.direction === "receivable" ? "piutang" : "utang"
      return {
        sentence: `${verb} ${kind}`,
        detail: joinDetail([str(row.person_name), money(row.amount)]),
        changes: changes({
          person_name: { label: "Nama", format: text },
          amount: { label: "Nominal", format: money },
          due_date: { label: "Jatuh tempo", format: date },
        }),
      }
    }

    case "debt_payments": {
      const debt = names.debts.get(str(row.debt_id) ?? "")
      return {
        sentence: `${verb} pembayaran ${debt?.direction === "receivable" ? "piutang" : "utang"}`,
        detail: joinDetail([money(row.amount), debt?.person, date(row.date)]),
        changes: changes({ amount: { label: "Nominal", format: money }, date: { label: "Tanggal", format: date } }),
      }
    }

    case "balance_adjustments":
      return {
        sentence: `${verb} penyesuaian saldo`,
        detail: joinDetail([
          num(row.amount) === null ? null : formatSignedRupiah(num(row.amount)!),
          walletName(row.wallet_id),
        ]),
        changes: [],
      }

    case "loans":
      return {
        sentence: `${verb} cicilan`,
        detail: joinDetail([str(row.name), money(row.installment_amount) && `${money(row.installment_amount)}/bulan`]),
        changes: changes({
          name: { label: "Nama", format: text },
          installment_amount: { label: "Cicilan per bulan", format: money },
          term_months: { label: "Tenor", format: (v) => (num(v) === null ? null : `${num(v)} bulan`) },
          first_due_date: { label: "Cicilan ke-1", format: date },
          paid_before: { label: "Sudah dibayar sebelumnya", format: (v) => (num(v) === null ? null : `${num(v)} kali`) },
          wallet_id: { label: "Dompet", format: walletName },
          category_id: { label: "Kategori", format: categoryName },
        }),
      }

    case "assets":
      return {
        sentence: `${verb} aset`,
        detail: str(row.name),
        changes: changes({ name: { label: "Nama", format: text } }),
      }

    case "asset_values":
      return {
        sentence: entry.action === "delete" ? "menghapus nilai aset" : "memperbarui nilai aset",
        detail: joinDetail([names.assets.get(str(row.asset_id) ?? ""), money(row.value), date(row.date)]),
        changes: changes({ value: { label: "Nilai", format: money } }),
      }

    default:
      return { sentence: `${verb} data`, detail: null, changes: [] }
  }
}
