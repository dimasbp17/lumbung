export type TransactionType = "income" | "expense" | "transfer"
export type CategoryType = Exclude<TransactionType, "transfer">
export type WalletType = "cash" | "bank" | "ewallet" | "other"

export interface Settings {
  user_id: string
  /** Day of month the monthly period starts, 1..28 */
  period_start_day: number
  timezone: string
}

export interface Member {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Wallet {
  id: string
  name: string
  type: WalletType
  icon: string
  color: string
  /** Rupiah, integer */
  initial_balance: number
  created_at: string
}

export interface WalletWithBalance extends Wallet {
  /** Rupiah, integer — initial balance + transactions */
  balance: number
}

/** Brings a wallet back to its real balance; never counted as income or expense. */
export interface BalanceAdjustment {
  id: string
  wallet_id: string
  /** Real balance minus recorded balance at that moment, never 0 */
  amount: number
  date: string
  note: string | null
  recorded_by: string | null
  created_at: string
}

export interface Category {
  id: string
  name: string
  type: CategoryType
  icon: string
  color: string
  is_active: boolean
  sort_order: number
}

export interface Transaction {
  id: string
  type: TransactionType
  /** Rupiah, integer, always > 0 */
  amount: number
  /** "YYYY-MM-DD" (WIB date) */
  date: string
  category_id: string | null
  wallet_id: string
  to_wallet_id: string | null
  note: string | null
  recorded_by: string | null
  /** Path of the receipt photo in the "receipts" storage bucket */
  receipt_path: string | null
  /** Shared by the parts of one purchase split over several categories */
  split_id: string | null
  /** Set when this expense pays an installment of a loan */
  loan_id: string | null
  /** The bill this transaction was recorded from */
  recurring_id: string | null
  created_at: string
}

export type NewTransaction = Omit<Transaction, "id" | "created_at" | "split_id" | "loan_id" | "recurring_id"> & {
  /** Set when it pays for a shopping list; left out otherwise, so an update keeps the stored link */
  shopping_list_id?: string
}

// ---------------------------------------------------------------------------
// Phase 2
// ---------------------------------------------------------------------------

export interface Budget {
  id: string
  category_id: string
  /** Spending limit per period, Rupiah */
  amount: number
}

export interface SavingsGoal {
  id: string
  name: string
  target_amount: number
  /** "YYYY-MM-DD" or null */
  target_date: string | null
  icon: string
  color: string
  note: string | null
  created_at: string
}

export interface SavingsGoalWithProgress extends SavingsGoal {
  /** Sum of all entries (deposits − withdrawals) */
  saved: number
}

export interface SavingsEntry {
  id: string
  goal_id: string
  /** > 0 deposit, < 0 withdrawal */
  amount: number
  date: string
  wallet_id: string | null
  note: string | null
  recorded_by: string | null
  created_at: string
}

export type RecurrenceFrequency = "weekly" | "monthly" | "yearly"

export interface RecurringTransaction {
  id: string
  name: string
  type: TransactionType
  amount: number
  category_id: string | null
  wallet_id: string
  to_wallet_id: string | null
  note: string | null
  frequency: RecurrenceFrequency
  interval_count: number
  start_date: string
  next_date: string
  end_date: string | null
  is_active: boolean
  /** Set for the bill of an installment loan; managed from the Cicilan page */
  loan_id: string | null
}

export type DebtDirection = "payable" | "receivable"

export interface Debt {
  id: string
  direction: DebtDirection
  person_name: string
  amount: number
  date: string
  due_date: string | null
  wallet_id: string | null
  note: string | null
  created_at: string
}

export interface DebtWithProgress extends Debt {
  paid: number
}

export interface DebtPayment {
  id: string
  debt_id: string
  amount: number
  date: string
  wallet_id: string | null
  note: string | null
  created_at: string
}

// ---------------------------------------------------------------------------
// Phase 3
// ---------------------------------------------------------------------------

export type ActivityAction = "insert" | "update" | "delete" | "restore"

/** One change, written by a database trigger. Row data excludes user_id and timestamps. */
export interface ActivityEntry {
  id: string
  member_id: string | null
  /** Member name at the time of the change */
  member_name: string | null
  action: ActivityAction
  /** Table name of the changed row, or "backup" for a restore */
  entity: string
  entity_id: string | null
  old_data: Record<string, unknown> | null
  new_data: Record<string, unknown> | null
  created_at: string
}

// ---------------------------------------------------------------------------
// Phase 4
// ---------------------------------------------------------------------------

export type HouseholdRole = "owner" | "member"

/** The signed-in login's place in a family account. */
export interface Household {
  /** Auth user id of the account that owns the data (the owner's login) */
  householdId: string
  role: HouseholdRole
  /** Profile this login always records as, or null to choose per device */
  memberId: string | null
}

export interface HouseholdLogin {
  user_id: string
  email: string
  role: HouseholdRole
  member_id: string | null
  joined_at: string
}

export interface HouseholdInvite {
  id: string
  code: string
  member_id: string | null
  expires_at: string
}

// ---------------------------------------------------------------------------
// Phase 5
// ---------------------------------------------------------------------------

export type LoanKind = "mortgage" | "vehicle" | "credit_card" | "paylater" | "personal" | "other"

export interface Loan {
  id: string
  name: string
  kind: LoanKind
  lender: string | null
  installment_amount: number
  term_months: number
  /** Due date of installment no. 1 */
  first_due_date: string
  /** Installments paid before the loan was recorded in Lumbung */
  paid_before: number
  wallet_id: string
  category_id: string
  note: string | null
  created_at: string
}

export interface LoanWithProgress extends Loan {
  /** paid_before + payments recorded in Lumbung */
  paidCount: number
  /** Installment amount × installments still to pay */
  remaining: number
  /** The loan's bill, used to record payments */
  recurring: RecurringTransaction | null
}

export type AssetKind = "gold" | "investment" | "stock" | "deposit" | "property" | "vehicle" | "other"

export interface Asset {
  id: string
  name: string
  kind: AssetKind
  note: string | null
  created_at: string
}

export interface AssetWithValue extends Asset {
  /** Latest recorded value, 0 when none */
  value: number
  /** Date of that value */
  valueDate: string | null
}

export interface AssetValue {
  id: string
  asset_id: string
  value: number
  date: string
}

/** Net worth at the end of one month (the current month ends today). */
export interface NetWorthPoint {
  month_end: string
  wallets: number
  savings: number
  assets: number
  receivables: number
  payables: number
  loans: number
  /** wallets + savings + assets + receivables − payables − loans */
  total: number
}

// ---------------------------------------------------------------------------
// Shopping list
// ---------------------------------------------------------------------------

export interface ShoppingList {
  id: string
  title: string
  /** Planned shopping date, "YYYY-MM-DD" */
  date: string
  created_at: string
}

export interface ShoppingListWithItems extends ShoppingList {
  items: ShoppingItem[]
}

export interface ShoppingItem {
  id: string
  list_id: string
  name: string
  /** Free text, e.g. "2 kg" */
  quantity: string | null
  /** Rupiah for the whole line, not per unit */
  price: number | null
  is_checked: boolean
  created_at: string
}
