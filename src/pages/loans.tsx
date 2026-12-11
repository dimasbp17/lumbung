import { useState } from "react"
import { CreditCard, Plus } from "lucide-react"

import { ProgressBar } from "@/components/common/progress-bar"
import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { LoanDetail } from "@/components/loans/loan-detail"
import { LoanForm } from "@/components/loans/loan-form"
import { RecordRecurringForm } from "@/components/recurring/record-recurring-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { isLoanPaidOff, loanKind, useLoans } from "@/hooks/use-loans"
import { errorMessage } from "@/lib/error"
import { daysBetween, dueLabel, formatRupiah, todayWib } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { LoanWithProgress } from "@/types"

type SheetView = { mode: "create" } | { mode: "detail" | "edit" | "pay"; loanId: string }

function LoanRow({ loan, onOpen }: { loan: LoanWithProgress; onOpen: () => void }) {
  const paidOff = isLoanPaidOff(loan)
  const { icon: Icon } = loanKind(loan.kind)
  const nextDate = loan.recurring?.next_date
  const days = nextDate ? daysBetween(todayWib(), nextDate) : null

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-2.5 py-3 text-left outline-none hover:bg-muted focus-visible:bg-muted",
        paidOff && "opacity-60"
      )}
    >
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate font-semibold">{loan.name}</span>
          <span className="shrink-0 font-semibold tabular-nums">
            {formatRupiah(loan.installment_amount)}
            <span className="text-xs font-normal text-muted-foreground">/bln</span>
          </span>
        </span>
        <ProgressBar value={loan.paidCount / loan.term_months} className="h-1.5" />
        <span className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
          <span>
            {loan.paidCount}/{loan.term_months} kali · sisa {formatRupiah(loan.remaining)}
          </span>
          {paidOff ? (
            <Badge variant="secondary">Lunas</Badge>
          ) : nextDate && days !== null ? (
            <span
              className={cn(
                days < 0
                  ? "font-semibold text-red-600 dark:text-red-400"
                  : days <= 3 && "font-semibold text-amber-600 dark:text-amber-400"
              )}
            >
              {dueLabel(nextDate)}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  )
}

export function LoansPage() {
  const { data = [], isPending, error } = useLoans()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<SheetView>({ mode: "create" })
  const [formKey, setFormKey] = useState(0)

  const show = (next: SheetView) => {
    setView(next)
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  const loan = view.mode === "create" ? null : (data.find((l) => l.id === view.loanId) ?? null)
  const backToDetail = () => loan && show({ mode: "detail", loanId: loan.id })

  const active = data.filter((l) => !isLoanPaidOff(l))
  const paidOff = data.filter((l) => isLoanPaidOff(l))
  const monthly = active.reduce((s, l) => s + l.installment_amount, 0)
  const remaining = active.reduce((s, l) => s + l.remaining, 0)

  return (
    <>
      <PageHeader
        description="KPR, kendaraan, kartu kredit, dan paylater. Tagihannya muncul otomatis setiap bulan."
        action={
          <Button onClick={() => show({ mode: "create" })}>
            <Plus /> Tambah cicilan
          </Button>
        }
      />

      <div className="space-y-5">
        {error && <ErrorMessage message={errorMessage(error)} />}

        {isPending ? (
          <Loading />
        ) : data.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="Belum ada cicilan"
            description="Catat cicilan rumah, kendaraan, atau belanja kartu kredit untuk melihat sisa dan kapan lunasnya."
            action={<Button onClick={() => show({ mode: "create" })}>Tambah cicilan</Button>}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="surface p-4">
                <p className="text-sm text-muted-foreground">Cicilan per bulan</p>
                <p className="text-xl font-semibold tabular-nums">{formatRupiah(monthly)}</p>
              </div>
              <div className="surface p-4">
                <p className="text-sm text-muted-foreground">Sisa semua cicilan</p>
                <p className="text-xl font-semibold text-red-600 tabular-nums dark:text-red-400">
                  {formatRupiah(remaining)}
                </p>
              </div>
            </div>

            {active.length > 0 && (
              <div className="surface space-y-0.5 p-2">
                {active.map((l) => (
                  <LoanRow key={l.id} loan={l} onOpen={() => show({ mode: "detail", loanId: l.id })} />
                ))}
              </div>
            )}
            {paidOff.length > 0 && (
              <section>
                <h3 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Sudah lunas</h3>
                <div className="surface space-y-0.5 p-2">
                  {paidOff.map((l) => (
                    <LoanRow key={l.id} loan={l} onOpen={() => show({ mode: "detail", loanId: l.id })} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <ResponsiveSheet
        open={open}
        onOpenChange={setOpen}
        title={
          view.mode === "create"
            ? "Tambah cicilan"
            : view.mode === "edit"
              ? "Ubah cicilan"
              : view.mode === "pay"
                ? `Bayar cicilan ke-${(loan?.paidCount ?? 0) + 1}`
                : (loan?.name ?? "Cicilan")
        }
        description="Kelola cicilan dan pembayarannya."
        width={view.mode === "detail" || view.mode === "create" || view.mode === "edit" ? "lg" : "md"}
      >
        {view.mode === "create" && <LoanForm key={formKey} onDone={() => setOpen(false)} />}
        {loan && view.mode === "detail" && (
          <LoanDetail
            loan={loan}
            onPay={() => show({ mode: "pay", loanId: loan.id })}
            onEdit={() => show({ mode: "edit", loanId: loan.id })}
          />
        )}
        {loan && view.mode === "edit" && (
          <LoanForm key={formKey} loan={loan} onDone={backToDetail} onDeleted={() => setOpen(false)} />
        )}
        {loan?.recurring && view.mode === "pay" && (
          <RecordRecurringForm key={formKey} recurring={loan.recurring} onDone={backToDetail} />
        )}
      </ResponsiveSheet>
    </>
  )
}
