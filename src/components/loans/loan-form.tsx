import { useState, type FormEvent } from "react"
import { Trash } from "lucide-react"
import { toast } from "sonner"

import { AmountInput } from "@/components/common/amount-input"
import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { CategoryPicker } from "@/components/transactions/category-picker"
import { WalletPicker } from "@/components/transactions/wallet-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCategories } from "@/hooks/use-categories"
import { installmentDueDate, loanKinds, useDeleteLoan, useSaveLoan } from "@/hooks/use-loans"
import { lastWalletId, useWallets } from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { formatRupiah, fromIso, todayWib } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Loan, LoanKind } from "@/types"

interface LoanFormProps {
  loan?: Loan | null
  onDone: () => void
  onDeleted?: () => void
}

type FormErrors = Partial<Record<"name" | "amount" | "term" | "paidBefore" | "date" | "wallet" | "category", string>>

const monthYear = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })

/** Whole number typed into a text field, or null when empty or not a number. */
function wholeNumber(text: string): number | null {
  const n = Number(text.trim())
  return text.trim() !== "" && Number.isInteger(n) ? n : null
}

export function LoanForm({ loan, onDone, onDeleted }: LoanFormProps) {
  const save = useSaveLoan()
  const remove = useDeleteLoan()
  const { data: allCategories = [] } = useCategories()
  const { data: wallets = [] } = useWallets()

  const categories = allCategories.filter(
    (c) => c.type === "expense" && (c.is_active || c.id === loan?.category_id)
  )
  // A category that already reads like installments is the likely choice.
  const suggestedCategory = categories.find((c) => /cicilan|angsuran|kredit|utang|pinjam/i.test(c.name))?.id ?? null

  const [kind, setKind] = useState<LoanKind>(loan?.kind ?? "mortgage")
  const [name, setName] = useState(loan?.name ?? "")
  const [lender, setLender] = useState(loan?.lender ?? "")
  const [amount, setAmount] = useState(loan?.installment_amount ?? 0)
  const [termText, setTermText] = useState(loan ? String(loan.term_months) : "")
  const [paidBeforeText, setPaidBeforeText] = useState(loan ? String(loan.paid_before) : "0")
  const [firstDue, setFirstDue] = useState(loan?.first_due_date ?? todayWib())
  const [selectedWallet, setWalletId] = useState<string | null>(loan?.wallet_id ?? null)
  const [selectedCategory, setCategoryId] = useState<string | null>(loan?.category_id ?? null)
  const [note, setNote] = useState(loan?.note ?? "")
  const [errors, setErrors] = useState<FormErrors>({})
  const [confirmDelete, setConfirmDelete] = useState(false)

  const walletId = selectedWallet ?? lastWalletId(wallets) ?? wallets[0]?.id ?? null
  const categoryId = selectedCategory ?? suggestedCategory
  const term = wholeNumber(termText)
  const paidBefore = wholeNumber(paidBeforeText)

  const summary =
    term && term > 0 && amount > 0 && firstDue
      ? `Total ${formatRupiah(term * amount)} (${term} × ${formatRupiah(amount)}). Cicilan terakhir ${monthYear.format(fromIso(installmentDueDate({ first_due_date: firstDue }, term)))}.`
      : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found: FormErrors = {}
    if (!name.trim()) found.name = "Nama wajib diisi."
    if (amount <= 0) found.amount = "Cicilan per bulan harus lebih dari 0."
    if (term === null || term < 1 || term > 360) found.term = "Tenor antara 1 dan 360 bulan."
    if (paidBefore === null || paidBefore < 0) found.paidBefore = "Isi 0 jika belum pernah membayar."
    else if (term !== null && paidBefore > term) found.paidBefore = "Tidak boleh lebih dari tenor."
    if (!firstDue) found.date = "Tanggal wajib diisi."
    if (!walletId) found.wallet = "Pilih dompet."
    if (!categoryId) found.category = "Pilih kategori."
    setErrors(found)
    if (Object.keys(found).length > 0) return

    try {
      await save.mutateAsync({
        id: loan?.id,
        name: name.trim(),
        kind,
        lender: lender.trim() || null,
        installment_amount: amount,
        term_months: term!,
        first_due_date: firstDue,
        paid_before: paidBefore!,
        wallet_id: walletId!,
        category_id: categoryId!,
        note: note.trim() || null,
      })
      toast.success(loan ? "Cicilan diperbarui" : "Cicilan dicatat")
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!loan) return
    try {
      await remove.mutateAsync(loan.id)
      toast.success("Cicilan dihapus")
      setConfirmDelete(false)
      onDeleted?.()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <Field label="Jenis">
        <div role="radiogroup" aria-label="Jenis cicilan" className="grid grid-cols-3 gap-2">
          {loanKinds.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              onClick={() => setKind(value)}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                kind === value
                  ? "bg-accent font-semibold text-accent-foreground ring-1 ring-primary/30"
                  : "bg-muted/60 hover:bg-muted"
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama" htmlFor="loan-name" error={errors.name}>
          <Input
            id="loan-name"
            value={name}
            maxLength={60}
            placeholder="Misal: KPR rumah, Motor Vario"
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(errors.name) || undefined}
            className="h-11"
          />
        </Field>
        <Field label="Pemberi pinjaman (opsional)" htmlFor="loan-lender">
          <Input
            id="loan-lender"
            value={lender}
            maxLength={60}
            placeholder="Misal: Bank BTN, Adira"
            onChange={(e) => setLender(e.target.value)}
            className="h-11"
          />
        </Field>
      </div>

      <Field label="Cicilan per bulan" htmlFor="loan-amount" error={errors.amount}>
        <AmountInput id="loan-amount" size="lg" value={amount} onChange={setAmount} invalid={Boolean(errors.amount)} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tenor (bulan)" htmlFor="loan-term" error={errors.term}>
          <Input
            id="loan-term"
            inputMode="numeric"
            value={termText}
            placeholder="Misal: 24"
            onChange={(e) => setTermText(e.target.value.replace(/\D/g, ""))}
            aria-invalid={Boolean(errors.term) || undefined}
            className="h-11 text-base"
          />
        </Field>
        <Field label="Cicilan ke-1 jatuh tempo" htmlFor="loan-first-due" error={errors.date}>
          <Input
            id="loan-first-due"
            type="date"
            value={firstDue}
            onChange={(e) => setFirstDue(e.target.value)}
            aria-invalid={Boolean(errors.date) || undefined}
            className="h-11 text-base"
          />
        </Field>
      </div>

      <Field label="Sudah dibayar sebelum dicatat di Lumbung" htmlFor="loan-paid-before" error={errors.paidBefore}>
        <div className="flex items-center gap-2">
          <Input
            id="loan-paid-before"
            inputMode="numeric"
            value={paidBeforeText}
            onChange={(e) => setPaidBeforeText(e.target.value.replace(/\D/g, ""))}
            aria-invalid={Boolean(errors.paidBefore) || undefined}
            aria-describedby="loan-paid-before-hint"
            className="h-11 w-24 text-center text-base"
          />
          <span className="text-sm">kali</span>
        </div>
        <p id="loan-paid-before-hint" className="text-xs text-muted-foreground">
          Untuk cicilan yang sudah berjalan. Pembayaran ini tidak dicatat sebagai transaksi, jadi saldo dompet tidak berubah.
        </p>
      </Field>

      {summary && <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground tabular-nums">{summary}</p>}

      <Field label="Dibayar dari dompet" htmlFor="loan-wallet" error={errors.wallet}>
        <WalletPicker
          id="loan-wallet"
          wallets={wallets}
          value={walletId}
          onChange={setWalletId}
          invalid={Boolean(errors.wallet)}
        />
      </Field>

      <Field label="Dicatat sebagai kategori" error={errors.category}>
        <CategoryPicker
          categories={categories}
          value={categoryId}
          onChange={setCategoryId}
          invalid={Boolean(errors.category)}
        />
      </Field>

      <Field label="Catatan (opsional)" htmlFor="loan-note">
        <Textarea id="loan-note" value={note} maxLength={200} rows={2} onChange={(e) => setNote(e.target.value)} className="text-base" />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {loan ? (
          <Button type="button" variant="destructive" size="lg" onClick={() => setConfirmDelete(true)}>
            <Trash /> Hapus
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={save.isPending} className="sm:min-w-40">
          {save.isPending ? "Menyimpan…" : "Simpan"}
        </Button>
      </div>

      <ConfirmDelete
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Hapus cicilan ${loan?.name ?? ""}?`}
        description="Tagihan bulanannya ikut terhapus. Pembayaran yang sudah dicatat tetap ada sebagai pengeluaran biasa."
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </form>
  )
}
