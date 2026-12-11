import type { Lookups } from "@/hooks/use-lookups"
import { downloadBlob } from "@/lib/download"
import type { CellValue, Sheet } from "@/lib/export/xlsx"
import { formatDate, formatRupiah, formatShortDate, todayWib } from "@/lib/format"
import type { ReportData } from "@/lib/report"
import type { Transaction } from "@/types"

export type ExportFormat = "csv" | "xlsx" | "pdf"

const typeLabels = { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" } as const

interface TransactionRow {
  date: string
  type: string
  category: string
  wallet: string
  toWallet: string
  /** Positive for income, negative for expense, positive for transfers */
  amount: number
  note: string
  member: string
}

/** Oldest first, the order people read a statement in. */
function transactionRows(report: ReportData, lookups: Lookups): TransactionRow[] {
  const sorted = [...report.transactions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)
  )
  return sorted.map((t: Transaction) => ({
    date: t.date,
    type: typeLabels[t.type],
    category: t.type === "transfer" ? "" : (lookups.categories.get(t.category_id ?? "")?.name ?? "Tanpa kategori"),
    wallet: lookups.wallets.get(t.wallet_id)?.name ?? "",
    toWallet: t.to_wallet_id ? (lookups.wallets.get(t.to_wallet_id)?.name ?? "") : "",
    amount: t.type === "expense" ? -t.amount : t.amount,
    note: t.note ?? "",
    member: t.recorded_by ? (lookups.members.get(t.recorded_by)?.name ?? "") : "",
  }))
}

function fileName(report: ReportData, extension: string): string {
  return `lumbung-laporan-${report.start}_${report.end}.${extension}`
}

// ---------------------------------------------------------------------------
// CSV: the transactions only, for spreadsheets and other apps
// ---------------------------------------------------------------------------

function csvField(value: string | number): string {
  const text = String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function exportCsv(report: ReportData, lookups: Lookups) {
  const header = ["Tanggal", "Jenis", "Kategori", "Dompet", "Dompet tujuan", "Nominal", "Catatan", "Dicatat oleh"]
  const lines = transactionRows(report, lookups).map((r) =>
    [r.date, r.type, r.category, r.wallet, r.toWallet, r.amount, r.note, r.member].map(csvField).join(",")
  )
  // The byte order mark makes Excel read the file as UTF-8.
  const csv = "\uFEFF" + [header.join(","), ...lines].join("\r\n")
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), fileName(report, "csv"))
}

// ---------------------------------------------------------------------------
// Excel: summary, categories, (months), and transactions on separate sheets
// ---------------------------------------------------------------------------

async function exportXlsx(report: ReportData, lookups: Lookups) {
  const { buildXlsx } = await import("@/lib/export/xlsx")

  const summaryRows: CellValue[][] = [
    ["Laporan", report.title],
    ["Rentang", report.rangeLabel],
    ["Pemasukan", report.totals.income],
    ["Pengeluaran", report.totals.expense],
    ["Selisih", report.totals.net],
    // Text, so the money format of this column doesn't turn the count into Rupiah.
    ["Jumlah transaksi", String(report.transactions.length)],
  ]
  const summary: Sheet = {
    name: "Ringkasan",
    columns: [
      { header: "Keterangan", type: "text", width: 22 },
      { header: "Nilai", type: "money", width: 26 },
    ],
    rows: summaryRows,
  }

  const categoryRows: CellValue[][] = []
  const boldRows: number[] = []
  for (const [label, rows, total] of [
    ["Pengeluaran", report.expenseByCategory, report.totals.expense],
    ["Pemasukan", report.incomeByCategory, report.totals.income],
  ] as const) {
    if (rows.length === 0) continue
    for (const r of rows) categoryRows.push([label, r.name, r.count, r.total, Math.round(r.share * 1000) / 10])
    boldRows.push(categoryRows.length)
    categoryRows.push([`Total ${label.toLowerCase()}`, null, null, total, null])
    categoryRows.push([])
  }

  const sheets: Sheet[] = [
    summary,
    {
      name: "Per kategori",
      columns: [
        { header: "Jenis", type: "text", width: 14 },
        { header: "Kategori", type: "text", width: 26 },
        { header: "Transaksi", type: "number", width: 11 },
        { header: "Nominal", type: "money", width: 18 },
        { header: "Persen (%)", type: "number", width: 11 },
      ],
      rows: categoryRows,
      boldRows,
    },
  ]

  if (report.months) {
    const months = report.months
    sheets.push({
      name: "Per bulan",
      columns: [
        { header: "Bulan", type: "text", width: 14 },
        { header: "Periode", type: "text", width: 30 },
        { header: "Pemasukan", type: "money", width: 18 },
        { header: "Pengeluaran", type: "money", width: 18 },
        { header: "Selisih", type: "money", width: 18 },
      ],
      rows: [
        ...months.map((m) => [m.longLabel, m.period.label, m.income, m.expense, m.net]),
        ["Total", null, report.totals.income, report.totals.expense, report.totals.net],
      ],
      boldRows: [months.length],
    })
  }

  sheets.push({
    name: "Transaksi",
    columns: [
      { header: "Tanggal", type: "date", width: 12 },
      { header: "Jenis", type: "text", width: 13 },
      { header: "Kategori", type: "text", width: 22 },
      { header: "Dompet", type: "text", width: 20 },
      { header: "Dompet tujuan", type: "text", width: 20 },
      { header: "Nominal", type: "money", width: 18 },
      { header: "Catatan", type: "text", width: 36 },
      { header: "Dicatat oleh", type: "text", width: 14 },
    ],
    rows: transactionRows(report, lookups).map((r) => [
      r.date, r.type, r.category, r.wallet, r.toWallet, r.amount, r.note, r.member,
    ]),
  })

  const bytes = buildXlsx(sheets)
  downloadBlob(
    new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    fileName(report, "xlsx")
  )
}

// ---------------------------------------------------------------------------
// PDF: a printable report
// ---------------------------------------------------------------------------

/**
 * The built-in PDF fonts only cover Latin-1: swap the few other characters the
 * app uses and drop the rest (emoji in notes, for example).
 */
function pdfText(text: string): string {
  return text
    .replace(/[−–—]/g, "-")
    .replace(/→/g, "->")
    .replace(/…/g, "...")
    .replace(/\s+/g, " ")
    .replace(/[^ -ÿ]/g, "")
}

const pdfMoney = (value: number) => pdfText(formatRupiah(value))

async function exportPdf(report: ReportData, lookups: Lookups) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const margin = 14
  const green: [number, number, number] = [6, 95, 70]
  let y = 18

  doc.setFont("helvetica", "bold").setFontSize(16).text(pdfText(report.title), margin, y)
  y += 6
  doc
    .setFont("helvetica", "normal")
    .setFontSize(10)
    .setTextColor(90)
    .text(pdfText(`${report.rangeLabel} · dibuat ${formatDate(todayWib())} dengan Lumbung`), margin, y)
  doc.setTextColor(0)
  y += 6

  const table = (title: string, head: string[], body: string[][], options: { rightAlign?: number[]; foot?: string[] } = {}) => {
    if (body.length === 0) return
    if (y > 260) {
      doc.addPage()
      y = 18
    }
    doc.setFont("helvetica", "bold").setFontSize(12).text(pdfText(title), margin, y + 4)
    const columnStyles = Object.fromEntries((options.rightAlign ?? []).map((i) => [i, { halign: "right" as const }]))
    autoTable(doc, {
      startY: y + 7,
      head: [head.map(pdfText)],
      body: body.map((row) => row.map(pdfText)),
      foot: options.foot ? [options.foot.map(pdfText)] : undefined,
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 1.8 },
      headStyles: { fillColor: green },
      footStyles: { fillColor: [236, 245, 240], textColor: 20, fontStyle: "bold" },
      columnStyles,
      showFoot: "lastPage",
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  }

  table("Ringkasan", ["Keterangan", "Nominal"], [
    ["Pemasukan", pdfMoney(report.totals.income)],
    ["Pengeluaran", pdfMoney(report.totals.expense)],
    ["Selisih", pdfMoney(report.totals.net)],
  ], { rightAlign: [1] })

  const percent = (share: number) => `${Math.round(share * 100)}%`
  table(
    "Pengeluaran per kategori",
    ["Kategori", "Transaksi", "Nominal", "Persen"],
    report.expenseByCategory.map((r) => [r.name, String(r.count), pdfMoney(r.total), percent(r.share)]),
    { rightAlign: [1, 2, 3], foot: ["Total", "", pdfMoney(report.totals.expense), ""] }
  )
  table(
    "Pemasukan per kategori",
    ["Kategori", "Transaksi", "Nominal", "Persen"],
    report.incomeByCategory.map((r) => [r.name, String(r.count), pdfMoney(r.total), percent(r.share)]),
    { rightAlign: [1, 2, 3], foot: ["Total", "", pdfMoney(report.totals.income), ""] }
  )
  if (report.months) {
    table(
      "Per bulan",
      ["Bulan", "Pemasukan", "Pengeluaran", "Selisih"],
      report.months.map((m) => [m.longLabel, pdfMoney(m.income), pdfMoney(m.expense), pdfMoney(m.net)]),
      {
        rightAlign: [1, 2, 3],
        foot: ["Total", pdfMoney(report.totals.income), pdfMoney(report.totals.expense), pdfMoney(report.totals.net)],
      }
    )
  }
  table(
    "Per pencatat",
    ["Pencatat", "Pemasukan", "Pengeluaran"],
    report.byMember.map((m) => [m.name, pdfMoney(m.income), pdfMoney(m.expense)]),
    { rightAlign: [1, 2] }
  )
  table(
    "Transaksi",
    ["Tanggal", "Kategori", "Dompet", "Catatan", "Oleh", "Nominal"],
    transactionRows(report, lookups).map((r) => [
      formatShortDate(r.date, true),
      r.category || r.type,
      r.toWallet ? `${r.wallet} -> ${r.toWallet}` : r.wallet,
      r.note,
      r.member,
      r.type === "Transfer" ? pdfMoney(r.amount) : pdfText((r.amount > 0 ? "+" : "") + formatRupiah(r.amount)),
    ]),
    { rightAlign: [5] }
  )

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc
      .setFont("helvetica", "normal")
      .setFontSize(8)
      .setTextColor(120)
      .text(`Halaman ${i} dari ${pages}`, doc.internal.pageSize.getWidth() - margin, 290, { align: "right" })
  }

  doc.save(fileName(report, "pdf"))
}

export async function exportReport(format: ExportFormat, report: ReportData, lookups: Lookups) {
  if (format === "csv") exportCsv(report, lookups)
  else if (format === "xlsx") await exportXlsx(report, lookups)
  else await exportPdf(report, lookups)
}
