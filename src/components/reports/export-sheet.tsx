import { useState } from "react"
import { FileSpreadsheet, FileText, Sheet as SheetIcon, type LucideIcon } from "lucide-react"
import { toast } from "sonner"

import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import type { Lookups } from "@/hooks/use-lookups"
import type { ExportFormat } from "@/lib/export/report-export"
import type { ReportData } from "@/lib/report"
import { cn } from "@/lib/utils"

const formats: { value: ExportFormat; label: string; description: string; icon: LucideIcon }[] = [
  {
    value: "pdf",
    label: "PDF",
    description: "Laporan siap cetak atau kirim: ringkasan, kategori, dan daftar transaksi.",
    icon: FileText,
  },
  {
    value: "xlsx",
    label: "Excel",
    description: "Ringkasan, per kategori, dan transaksi di lembar terpisah. Bisa diolah lagi.",
    icon: FileSpreadsheet,
  },
  {
    value: "csv",
    label: "CSV",
    description: "Daftar transaksi saja, untuk Google Sheets atau aplikasi lain.",
    icon: SheetIcon,
  },
]

interface ExportSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  report: ReportData | null
  lookups: Lookups
}

export function ExportSheet({ open, onOpenChange, report, lookups }: ExportSheetProps) {
  const [pending, setPending] = useState<ExportFormat | null>(null)

  const run = async (format: ExportFormat) => {
    if (!report) return
    setPending(format)
    try {
      // Loaded on demand: the PDF library is large and most visits never export.
      const { exportReport } = await import("@/lib/export/report-export")
      await exportReport(format, report, lookups)
      onOpenChange(false)
    } catch {
      toast.error("File gagal dibuat. Coba lagi.")
    } finally {
      setPending(null)
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Ekspor laporan"
      description={report ? `${report.title} · ${report.rangeLabel}` : "Ekspor laporan"}
      showDescription
      width="md"
    >
      <div className="grid gap-2">
        {formats.map(({ value, label, description, icon: Icon }) => (
          <button
            key={value}
            type="button"
            disabled={!report || pending !== null}
            onClick={() => run(value)}
            className={cn(
              "flex items-start gap-3 rounded-2xl bg-muted/60 p-3.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
              pending === value && "ring-1 ring-primary/40"
            )}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{pending === value ? `Membuat ${label}…` : label}</span>
              <span className="block text-sm text-muted-foreground">{description}</span>
            </span>
          </button>
        ))}
        {report && (
          <p className="pt-1 text-sm text-muted-foreground">
            Berisi {report.transactions.length} transaksi. Foto struk tidak ikut diekspor.
          </p>
        )}
      </div>
    </ResponsiveSheet>
  )
}
