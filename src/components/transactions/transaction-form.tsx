import { useState, type FormEvent } from "react"
import { ArrowDown, Check, ChevronDown, Split, Trash } from "lucide-react"
import { toast } from "sonner"

import { AmountInput } from "@/components/common/amount-input"
import { ConfirmDelete } from "@/components/common/confirm-delete"
import { Field } from "@/components/common/field"
import { ErrorMessage, Loading } from "@/components/common/status"
import { CategoryPicker } from "@/components/transactions/category-picker"
import { MemberPicker } from "@/components/transactions/member-picker"
import { ReceiptField } from "@/components/transactions/receipt-field"
import { SplitEditor } from "@/components/transactions/split-editor"
import { splitRemainder, type SplitPartDraft } from "@/components/transactions/split-values"
import { WalletPicker } from "@/components/transactions/wallet-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCategories } from "@/hooks/use-categories"
import { useHousehold } from "@/hooks/use-household"
import { useLastMember, useMembers } from "@/hooks/use-members"
import {
  useDeleteTransaction,
  useDeleteTransactionGroup,
  useSaveTransaction,
  useSaveTransactionGroup,
  useSplitParts,
  type TransactionRow,
} from "@/hooks/use-transactions"
import { lastWalletId, rememberWallet, useWallets } from "@/hooks/use-wallets"
import { errorMessage } from "@/lib/error"
import { addToOutbox, isNetworkError } from "@/lib/outbox"
import { addDays, todayWib } from "@/lib/format"
import { deleteReceipt, noReceiptChange, uploadReceipt, type ReceiptChange } from "@/lib/receipt"
import { useAuth } from "@/providers/auth-context"
import type { TransactionDraft } from "@/providers/transaction-form-context"
import { cn } from "@/lib/utils"
import type { Transaction, TransactionType } from "@/types"

interface TransactionFormProps {
  /** Set when editing an existing transaction */
  transaction?: Transaction | null
  /** Initial type for a new transaction (e.g. "transfer" from the Wallets page) */
  initialType?: TransactionType
  /** Starting values for a new transaction */
  draft?: TransactionDraft
  onDone: () => void
}

const typeOptions: { value: TransactionType; label: string; className: string }[] = [
  {
    value: "expense",
    label: "Pengeluaran",
    className: "data-[active=true]:bg-red-600 data-[active=true]:text-white",
  },
  {
    value: "income",
    label: "Pemasukan",
    className: "data-[active=true]:bg-emerald-600 data-[active=true]:text-white",
  },
  {
    value: "transfer",
    label: "Transfer",
    className: "data-[active=true]:bg-sky-600 data-[active=true]:text-white",
  },
]

type FormErrors = Partial<Record<"amount" | "date" | "category" | "wallet" | "toWallet", string>>

/** Loads every part first when the transaction is part of a split purchase. */
export function TransactionForm(props: TransactionFormProps) {
  const splitId = props.transaction?.split_id ?? null
  const parts = useSplitParts(splitId)
  if (!splitId) return <TransactionFields {...props} storedParts={null} />
  if (parts.isPending) return <Loading />
  if (parts.error) return <ErrorMessage message={errorMessage(parts.error)} />
  if (parts.data.length === 0) return <ErrorMessage message="Transaksi ini sudah dihapus." />
  return <TransactionFields {...props} storedParts={parts.data} />
}

interface TransactionFieldsProps extends TransactionFormProps {
  /** Every stored part when editing a split purchase, otherwise null */
  storedParts: Transaction[] | null
}

function TransactionFields({ transaction, initialType, draft, onDone, storedParts }: TransactionFieldsProps) {
  const { data: allCategories = [] } = useCategories()
  const { data: wallets = [] } = useWallets()
  const { data: members = [] } = useMembers()
  const { memberId: lastMemberId, setLastMember } = useLastMember()
  const { session } = useAuth()
  const { data: household } = useHousehold()
  const save = useSaveTransaction()
  const saveGroup = useSaveTransactionGroup()
  const remove = useDeleteTransaction()
  const removeGroup = useDeleteTransactionGroup()
  const [receipt, setReceipt] = useState<ReceiptChange>(noReceiptChange)
  const [uploading, setUploading] = useState(false)

  const [type, setType] = useState<TransactionType>(
    transaction?.type ?? initialType ?? "expense"
  )
  const [amount, setAmountState] = useState(
    storedParts ? storedParts.reduce((s, p) => s + p.amount, 0) : (transaction?.amount ?? draft?.amount ?? 0)
  )
  const [date, setDateState] = useState(transaction?.date ?? draft?.date ?? todayWib())
  const [categoryId, setCategoryIdState] = useState<string | null>(transaction?.category_id ?? null)
  const [splitting, setSplitting] = useState(Boolean(storedParts && storedParts.length > 1))
  const [parts, setPartsState] = useState<SplitPartDraft[]>(
    storedParts && storedParts.length > 1
      ? storedParts.map((p) => ({ id: p.id, categoryId: p.category_id, amount: p.amount }))
      : []
  )
  const [selectedWalletId, setWalletIdState] = useState<string | null>(transaction?.wallet_id ?? null)
  const [toWalletId, setToWalletIdState] = useState<string | null>(transaction?.to_wallet_id ?? null)
  const [note, setNote] = useState(transaction?.note ?? draft?.note ?? "")
  const [selectedRecorder, setRecorder] = useState<string | null | undefined>(
    transaction ? transaction.recorded_by : undefined
  )
  const [errors, setErrors] = useState<FormErrors>({})
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Chosen up front so a save that is retried (or sent later from the outbox)
  // is still the same transaction.
  const [newId] = useState(() => crypto.randomUUID())
  const [newSplitId] = useState(() => crypto.randomUUID())

  // A field's error message disappears as soon as that field changes.
  const clearingErrors =
    <T,>(set: (v: T) => void, ...keys: (keyof FormErrors)[]) =>
    (v: T) => {
      set(v)
      setErrors((prev) => {
        const next = { ...prev }
        for (const k of keys) delete next[k]
        return next
      })
    }
  const setAmount = clearingErrors(setAmountState, "amount")
  const setDate = clearingErrors(setDateState, "date")
  const setCategoryId = clearingErrors(setCategoryIdState, "category")
  const setWalletId = clearingErrors((id: string | null) => {
    setWalletIdState(id)
    // A transfer can't go to the same wallet: drop the destination if it now matches.
    if (id && id === toWalletId) setToWalletIdState(null)
  }, "wallet", "toWallet")
  const setToWalletId = clearingErrors(setToWalletIdState, "toWallet")
  const setParts = clearingErrors(setPartsState, "category")

  // A loan payment stays a single expense: its count drives the loan's schedule.
  const isLoanPayment = Boolean(transaction?.loan_id)
  const canSplit = type !== "transfer" && !isLoanPayment

  const startSplit = () => {
    // The first part keeps this transaction's id, so editing updates the row in place.
    const firstId = storedParts?.[0]?.id ?? transaction?.id ?? newId
    setParts([
      { id: firstId, categoryId, amount },
      { id: crypto.randomUUID(), categoryId: null, amount: 0 },
    ])
    setSplitting(true)
  }

  const stopSplit = () => {
    setCategoryIdState(parts[0]?.categoryId ?? categoryId)
    setSplitting(false)
    setErrors((prev) => ({ ...prev, category: undefined }))
  }

  // Defaults follow the latest data until the user picks something
  // (wallet/member data may finish loading after the form opens).
  // Wallet: the one last used on this device, otherwise the first wallet.
  const walletId = selectedWalletId ?? lastWalletId(wallets) ?? wallets[0]?.id ?? null
  const recorder = selectedRecorder === undefined ? lastMemberId : selectedRecorder

  // Categories shown: active and of the current type. When editing, an old
  // category that has since been deactivated stays visible so it isn't lost.
  const categories = allCategories.filter(
    (c) => c.type === type && (c.is_active || c.id === transaction?.category_id)
  )

  const changeType = (next: TransactionType) => {
    setType(next)
    setErrors({})
    const current = allCategories.find((c) => c.id === categoryId)
    if (current && current.type !== next) setCategoryIdState(null)
    if (next === "transfer") setSplitting(false)
    else setPartsState((prev) => prev.map((p) => ({ ...p, categoryId: null })))
  }

  const today = todayWib()
  const quickDates = [
    { label: "Hari ini", value: today },
    { label: "Kemarin", value: addDays(today, -1) },
  ]

  const validate = (): FormErrors => {
    const e: FormErrors = {}
    if (!Number.isInteger(amount) || amount <= 0) e.amount = "Nominal harus lebih dari 0."
    if (!date) e.date = "Tanggal wajib diisi."
    if (!walletId) e.wallet = "Pilih dompet."
    if (type === "transfer") {
      if (!toWalletId) e.toWallet = "Pilih dompet tujuan."
      else if (toWalletId === walletId) e.toWallet = "Dompet tujuan harus berbeda."
    } else if (splitting) {
      const chosen = parts.map((p) => p.categoryId)
      if (parts.length < 2) e.category = "Bagi ke paling sedikit 2 kategori."
      else if (chosen.some((c) => !c)) e.category = "Pilih kategori untuk setiap bagian."
      else if (new Set(chosen).size < chosen.length) e.category = "Kategori tiap bagian harus berbeda."
      else if (parts.some((p) => p.amount <= 0)) e.category = "Nominal tiap bagian harus lebih dari 0."
      else if (splitRemainder(amount, parts) !== 0) e.category = "Jumlah semua bagian harus sama dengan nominal."
    } else if (!categoryId) {
      e.category = "Pilih kategori."
    }
    return e
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const split = splitting && type !== "transfer"
    const values = {
      type,
      amount,
      date,
      category_id: type === "transfer" ? null : split ? parts[0].categoryId : categoryId,
      wallet_id: walletId!,
      to_wallet_id: type === "transfer" ? toWalletId : null,
      note: note.trim() || null,
      recorded_by: recorder,
      ...(draft && type === "expense" && { shopping_list_id: draft.shoppingListId }),
    }
    const afterSave = (message: string) => {
      if (recorder) setLastMember(recorder)
      if (type !== "transfer") rememberWallet(walletId!)
      toast.success(message)
      onDone()
    }
    const splitParts = split
      ? parts.map((p) => ({ id: p.id, category_id: p.categoryId!, amount: p.amount }))
      : null
    // Without a connection a new transaction waits on the device (lib/outbox.ts).
    const queue = async () => {
      if (!session) return false
      try {
        await addToOutbox({
          id: splitParts ? splitParts[0].id : newId,
          userId: session.user.id,
          values,
          split: splitParts ? { splitId: newSplitId, parts: splitParts } : null,
          receipt: receipt.file,
        })
        afterSave("Tersimpan di perangkat. Dikirim otomatis saat online.")
        return true
      } catch {
        return false
      }
    }

    if (!transaction && !navigator.onLine) {
      if (!(await queue())) toast.error("Tidak bisa menyimpan di perangkat ini. Coba lagi saat online.")
      return
    }
    if (transaction && !navigator.onLine) {
      toast.error("Mengubah transaksi perlu koneksi internet.")
      return
    }

    const storedPath = transaction?.receipt_path ?? null
    let receiptPath = receipt.removed ? null : storedPath
    let uploadedPath: string | null = null
    try {
      if (receipt.file && session) {
        setUploading(true)
        uploadedPath = await uploadReceipt(household?.householdId ?? session.user.id, receipt.file)
        receiptPath = uploadedPath
      }
      if (splitParts || storedParts) {
        // Split purchases, and a split one turned back into a single transaction,
        // are saved as a group in one request.
        const oldIds = storedParts ? storedParts.map((p) => p.id) : transaction ? [transaction.id] : []
        const rows: TransactionRow[] = splitParts
          ? splitParts.map((p) => ({
              ...values,
              ...p,
              receipt_path: receiptPath,
              split_id: transaction?.split_id ?? newSplitId,
            }))
          : [{ ...values, id: oldIds[0], receipt_path: receiptPath, split_id: null }]
        await saveGroup.mutateAsync({ oldIds, rows })
      } else {
        await save.mutateAsync({ id: transaction?.id, newId, ...values, receipt_path: receiptPath })
      }
      // The old photo is only removed once the transaction no longer points to it.
      if (storedPath && storedPath !== receiptPath) void deleteReceipt(storedPath)
      afterSave(transaction ? "Transaksi diperbarui" : "Transaksi dicatat")
    } catch (err) {
      // The connection dropped while saving a new one: keep it on the device.
      // Same id, so if the insert did arrive, sending it again changes nothing.
      if (!transaction && isNetworkError(err) && (await queue())) {
        if (uploadedPath) void deleteReceipt(uploadedPath)
        return
      }
      // The transaction was not saved, so the photo just uploaded belongs to nothing.
      if (uploadedPath) void deleteReceipt(uploadedPath)
      toast.error(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async () => {
    if (!transaction) return
    try {
      if (transaction.split_id) await removeGroup.mutateAsync(transaction.split_id)
      else await remove.mutateAsync(transaction.id)
      void deleteReceipt(transaction.receipt_path)
      toast.success("Transaksi dihapus")
      setConfirmDelete(false)
      onDone()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <div
        role="radiogroup"
        aria-label="Jenis transaksi"
        className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1"
      >
        {typeOptions.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={type === o.value}
            data-active={type === o.value}
            onClick={() => changeType(o.value)}
            disabled={isLoanPayment && o.value !== "expense"}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40",
              o.className
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {isLoanPayment && (
        <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
          Ini pembayaran cicilan. Menghapusnya membuat cicilan itu kembali belum dibayar.
        </p>
      )}

      <Field label="Nominal" htmlFor="amount" error={errors.amount}>
        <AmountInput
          id="amount"
          size="lg"
          value={amount}
          onChange={setAmount}
          invalid={Boolean(errors.amount)}
          autoFocus={!transaction}
          calculator
        />
      </Field>

      {type === "transfer" ? (
        <div className="grid gap-2">
          <Field label="Dari dompet" htmlFor="wallet" error={errors.wallet}>
            <WalletPicker
              id="wallet"
              wallets={wallets}
              value={walletId}
              onChange={setWalletId}
              invalid={Boolean(errors.wallet)}
            />
          </Field>
          <ArrowDown className="mx-auto size-5 text-muted-foreground" aria-hidden />
          <Field label="Ke dompet" htmlFor="to-wallet" error={errors.toWallet}>
            <WalletPicker
              id="to-wallet"
              wallets={wallets}
              value={toWalletId}
              onChange={setToWalletId}
              exclude={walletId}
              invalid={Boolean(errors.toWallet)}
              placeholder="Pilih dompet tujuan"
            />
          </Field>
        </div>
      ) : (
        <>
          <Field label="Dompet" htmlFor="wallet" error={errors.wallet}>
            <WalletPicker
              id="wallet"
              wallets={wallets}
              value={walletId}
              onChange={setWalletId}
              invalid={Boolean(errors.wallet)}
            />
          </Field>
          {splitting ? (
            <Field label="Dibagi ke beberapa kategori" error={errors.category}>
              <SplitEditor
                parts={parts}
                onChange={setParts}
                categories={categories}
                total={amount}
                invalid={Boolean(errors.category)}
              />
              <Button type="button" variant="ghost" className="h-11 justify-self-start" onClick={stopSplit}>
                Pakai satu kategori saja
              </Button>
            </Field>
          ) : (
            <Field label="Kategori" error={errors.category}>
              <CategoryPicker
                categories={categories}
                value={categoryId}
                onChange={setCategoryId}
                invalid={Boolean(errors.category)}
              />
              {canSplit && categories.length >= 2 && (
                <Button type="button" variant="outline" className="h-11 justify-self-start" onClick={startSplit}>
                  <Split /> Bagi ke beberapa kategori
                </Button>
              )}
            </Field>
          )}
        </>
      )}

      <Field label="Tanggal" htmlFor="date" error={errors.date}>
        <Input
          id="date"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-invalid={Boolean(errors.date) || undefined}
          className="h-12 text-base"
        />
        <div className="flex gap-2">
          {quickDates.map((d) => (
            <Button
              key={d.label}
              type="button"
              variant={date === d.value ? "secondary" : "outline"}
              aria-pressed={date === d.value}
              className="h-11 flex-1"
              onClick={() => setDate(d.value)}
            >
              {date === d.value && <Check aria-hidden />}
              {d.label}
            </Button>
          ))}
        </div>
      </Field>

      <Field label="Catatan (opsional)" htmlFor="note">
        <Textarea
          id="note"
          value={note}
          maxLength={200}
          rows={2}
          placeholder="Misal: belanja di pasar"
          onChange={(e) => setNote(e.target.value)}
          className="text-base"
        />
      </Field>

      {/* Rarely changed, so folded away; the current recorder stays visible. */}
      <details className="group rounded-xl border" open={Boolean(transaction?.receipt_path) || undefined}>
        <summary className="flex min-h-12 list-none items-center gap-2 rounded-xl px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">Foto struk dan pencatat</span>
          <span className="max-w-32 truncate font-normal text-muted-foreground">
            {receipt.file ? "Foto dilampirkan" : members.find((m) => m.id === recorder)?.name}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="grid gap-5 px-3 pt-2 pb-4">
          <Field label="Foto struk (opsional)">
            <ReceiptField storedPath={transaction?.receipt_path ?? null} value={receipt} onChange={setReceipt} />
          </Field>
          {members.length > 0 && (
            <Field label="Dicatat oleh">
              <MemberPicker members={members} value={recorder} onChange={setRecorder} />
            </Field>
          )}
        </div>
      </details>

      {/* Stays at the bottom of the sheet while the form scrolls. Offsets cancel the sheet body padding. */}
      <div className="sticky -bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-10 -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] flex justify-between gap-2 border-t bg-popover px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-4">
        {transaction ? (
          <Button
            type="button"
            variant="destructive"
            size="lg"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash /> Hapus
          </Button>
        ) : (
          <span />
        )}
        <Button
          type="submit"
          size="lg"
          disabled={save.isPending || saveGroup.isPending || uploading}
          className="flex-1 sm:min-w-40 sm:flex-none"
        >
          {uploading ? "Mengunggah foto…" : save.isPending || saveGroup.isPending ? "Menyimpan…" : "Simpan"}
        </Button>
      </div>

      <ConfirmDelete
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Hapus transaksi ini?"
        description={[
          storedParts && storedParts.length > 1 ? `Semua ${storedParts.length} bagiannya ikut terhapus.` : null,
          transaction?.receipt_path
            ? "Transaksi dan foto struknya tidak bisa dikembalikan. Saldo dompet akan dihitung ulang."
            : "Transaksi yang dihapus tidak bisa dikembalikan. Saldo dompet akan dihitung ulang.",
        ]
          .filter(Boolean)
          .join(" ")}
        onConfirm={handleDelete}
        pending={remove.isPending || removeGroup.isPending}
      />
    </form>
  )
}
