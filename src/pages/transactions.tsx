import { useMemo, useState } from "react"
import { CalendarDays, ChevronLeft, LayoutGrid, List, Receipt, Search, SlidersHorizontal, X } from "lucide-react"

import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PeriodNavigator } from "@/components/period/period-navigator"
import { TRANSFER_GROUP, type CategoryGroup } from "@/components/transactions/category-group-values"
import { CategoryGroupList, GroupIcon } from "@/components/transactions/category-groups"
import { SignedAmount, TransactionAmount } from "@/components/transactions/transaction-amount"
import {
  countFilters,
  emptyFilters,
  type TransactionFilterValues,
} from "@/components/transactions/transaction-filter-values"
import { TransactionFiltersForm } from "@/components/transactions/transaction-filters"
import { TransactionCalendar } from "@/components/transactions/transaction-calendar"
import { TransactionList } from "@/components/transactions/transaction-list"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useLookups } from "@/hooks/use-lookups"
import { usePeriod } from "@/hooks/use-settings"
import { useToday } from "@/hooks/use-today"
import {
  SEARCH_LIMIT,
  summarizeTransactions,
  useTransactionSearch,
  type TransactionFilters,
} from "@/hooks/use-transactions"
import { errorMessage } from "@/lib/error"
import { formatRupiah, formatShortDate } from "@/lib/format"
import { useTransactionForm } from "@/providers/transaction-form-context"

const typeLabels = { expense: "Pengeluaran", income: "Pemasukan", transfer: "Transfer" } as const

type ViewMode = "category" | "list" | "calendar"
const VIEW_STORAGE_KEY = "lumbung:transactions-view"

function readStoredView(): ViewMode {
  try {
    const stored = localStorage.getItem(VIEW_STORAGE_KEY)
    return stored === "list" || stored === "calendar" ? stored : "category"
  } catch {
    return "category"
  }
}

export function TransactionsPage() {
  const today = useToday()
  const [offset, setOffset] = useState(0)
  const period = usePeriod(offset)
  const { openForm } = useTransactionForm()
  const { lookups } = useLookups()

  const [query, setQuery] = useState("")
  const debouncedQuery = useDebouncedValue(query.trim())
  const [storedFilters, setFilters] = useState<TransactionFilterValues>(emptyFilters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filtersKey, setFiltersKey] = useState(0)
  const [view, setViewState] = useState<ViewMode>(readStoredView)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  // The calendar always shows one period; a wider time filter returns with the other views.
  const isCalendarView = view === "calendar"
  const filters: TransactionFilterValues = isCalendarView
    ? { ...storedFilters, scope: "period", start: undefined, end: undefined }
    : storedFilters

  const setView = (next: ViewMode) => {
    setViewState(next)
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next)
    } catch {
      // Storage unavailable (private mode): the choice just isn't remembered.
    }
  }

  // Categories whose name matches the search text also count as a match.
  const queryCategoryIds = useMemo(() => {
    if (!debouncedQuery) return undefined
    const q = debouncedQuery.toLowerCase()
    return [...lookups.categories.values()].filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.id)
  }, [debouncedQuery, lookups.categories])

  const searchFilters: TransactionFilters = {
    type: filters.type,
    categoryId: filters.categoryId,
    walletId: filters.walletId,
    memberId: filters.memberId,
    query: debouncedQuery || undefined,
    queryCategoryIds,
    ...(filters.scope === "period"
      ? { start: period.start, end: period.end }
      : filters.scope === "custom"
        ? { start: filters.start, end: filters.end }
        : {}),
  }

  const { data = [], isPending: isFirstLoad, isPlaceholderData, isFetching, error } = useTransactionSearch(
    searchFilters,
    isCalendarView
  )
  // Rows kept from the previous period would show this one's days as empty.
  const isPending = isFirstLoad || (isCalendarView && isPlaceholderData)
  const summary = summarizeTransactions(data)
  // The running period counts up to today; earlier ones are shown in full.
  const coveredEnd = today < period.end ? today : period.end
  const coveredRange =
    coveredEnd === period.start
      ? formatShortDate(period.start)
      : `${formatShortDate(period.start)} – ${formatShortDate(coveredEnd)}`
  const activeCount = countFilters(filters)
  const isFiltering = activeCount > 0 || Boolean(debouncedQuery)

  // In the category view, a chosen category (or transfers) opens its history.
  const isCategoryView = view === "category"
  const openedCategory = filters.categoryId ? lookups.categories.get(filters.categoryId) : undefined
  const openedGroup =
    !isCategoryView
      ? null
      : filters.categoryId
        ? {
            type: openedCategory?.type ?? "expense",
            name: openedCategory?.name ?? "Kategori",
            icon: openedCategory?.icon ?? null,
            color: openedCategory?.color ?? "#64748b",
          }
        : filters.type === "transfer"
          ? { type: "transfer" as const, name: "Transfer", icon: null, color: "#64748b" }
          : null

  const calendarType = filters.type ?? openedCategory?.type ?? "expense"

  const openGroup = (g: CategoryGroup) =>
    setFilters((f) =>
      g.key === TRANSFER_GROUP
        ? { ...f, type: "transfer", categoryId: undefined }
        : { ...f, categoryId: g.key }
    )
  const closeGroup = () =>
    setFilters((f) =>
      f.categoryId ? { ...f, categoryId: undefined } : { ...f, type: undefined }
    )

  const chips: { key: keyof TransactionFilterValues | "range"; label: string; clear: Partial<TransactionFilterValues> }[] = []
  if (filters.type && !(openedGroup && filters.type === "transfer"))
    chips.push({ key: "type", label: typeLabels[filters.type], clear: { type: undefined } })
  if (filters.categoryId && !openedGroup)
    chips.push({
      key: "categoryId",
      label: lookups.categories.get(filters.categoryId)?.name ?? "Kategori",
      clear: { categoryId: undefined },
    })
  if (filters.walletId)
    chips.push({
      key: "walletId",
      label: lookups.wallets.get(filters.walletId)?.name ?? "Dompet",
      clear: { walletId: undefined },
    })
  if (filters.memberId)
    chips.push({
      key: "memberId",
      label: `Oleh ${lookups.members.get(filters.memberId)?.name ?? "?"}`,
      clear: { memberId: undefined },
    })
  if (filters.scope === "all") chips.push({ key: "range", label: "Semua waktu", clear: { scope: "period" } })
  if (filters.scope === "custom")
    chips.push({
      key: "range",
      label: `${filters.start ? formatShortDate(filters.start, true) : "Awal"} – ${filters.end ? formatShortDate(filters.end, true) : "Sekarang"}`,
      clear: { scope: "period", start: undefined, end: undefined },
    })

  return (
    <>
      <div className="space-y-5">
        {/* Which period, and how to look at it */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {filters.scope === "period" && (
            <PeriodNavigator className="lg:w-96" period={period} offset={offset} onOffsetChange={setOffset} />
          )}
          <Tabs className="lg:w-96" value={view} onValueChange={(v) => setView(v as ViewMode)}>
            <TabsList className="w-full">
              <TabsTrigger value="category" className="h-9">
                <LayoutGrid /> Kategori
              </TabsTrigger>
              <TabsTrigger value="list" className="h-9">
                <List /> Daftar
              </TabsTrigger>
              <TabsTrigger value="calendar" className="h-9">
                <CalendarDays /> Kalender
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <dl className="surface grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:grid-cols-3 sm:p-5">
          <div>
            <dt className="text-sm text-muted-foreground">Pemasukan</dt>
            <dd className="font-semibold tabular-nums sm:text-xl">{formatRupiah(summary.income)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Pengeluaran</dt>
            <dd className="font-semibold tabular-nums sm:text-xl">{formatRupiah(summary.expense)}</dd>
            {filters.scope === "period" && (
              <dd className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{coveredRange}</dd>
            )}
          </div>
          <div className="col-span-2 flex items-baseline justify-between gap-3 border-t pt-3 sm:col-span-1 sm:block sm:border-t-0 sm:pt-0">
            <dt className="text-sm text-muted-foreground">Selisih</dt>
            <dd>
              <SignedAmount value={summary.net} className="sm:text-xl" />
            </dd>
          </div>
        </dl>

        {/* Search + filters */}
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari catatan atau kategori…"
                aria-label="Cari transaksi"
                className="h-12 rounded-xl bg-card pl-11 text-base"
              />
            </div>
            <Button
              variant="outline"
              className="relative h-12 rounded-xl px-4"
              onClick={() => {
                setFiltersKey((k) => k + 1)
                setFiltersOpen(true)
              }}
              aria-label="Filter"
            >
              <SlidersHorizontal className="size-5" />
              <span className="hidden sm:inline">Filter</span>
              {activeCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {activeCount}
                </span>
              )}
            </Button>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, ...c.clear }))}
                  className="flex h-8 items-center gap-1.5 rounded-full bg-accent pr-2 pl-3 text-sm text-accent-foreground outline-none hover:bg-accent/80 focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Hapus filter ${c.label}`}
                >
                  {c.label}
                  <X className="size-3.5" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFilters(emptyFilters)}
                className="text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Hapus semua
              </button>
            </div>
          )}
        </div>

        {error && <ErrorMessage message={errorMessage(error)} />}

        {openedGroup && (
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" className="size-11 shrink-0 rounded-xl" onClick={closeGroup} aria-label="Kembali ke semua kategori">
              <ChevronLeft className="size-5" />
            </Button>
            <GroupIcon group={openedGroup} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-semibold">{openedGroup.name}</h2>
              <p className="text-sm text-muted-foreground">
                {isPending ? "Memuat…" : `${data.length} transaksi`}
              </p>
            </div>
            {!isPending && (
              <TransactionAmount
                type={openedGroup.type}
                amount={data.reduce((s, t) => s + t.amount, 0)}
                className="text-lg"
              />
            )}
          </div>
        )}

        {isFiltering && !isPending && !openedGroup && (
          <p className="px-1 text-sm text-muted-foreground" aria-live="polite">
            {isFetching
              ? "Mencari…"
              : !isCalendarView && data.length >= SEARCH_LIMIT
                ? `Menampilkan ${SEARCH_LIMIT} transaksi terbaru. Persempit pencarian untuk hasil lebih tepat.`
                : `${data.length} transaksi ditemukan`}
          </p>
        )}

        {isPending ? (
          <Loading />
        ) : data.length === 0 ? (
          openedGroup ? (
            <EmptyState
              icon={Receipt}
              title="Belum ada transaksi"
              description={`Tidak ada transaksi ${openedGroup.name} yang cocok di rentang waktu ini.`}
              action={
                <Button variant="outline" onClick={closeGroup}>
                  Kembali ke semua kategori
                </Button>
              }
            />
          ) : isFiltering ? (
            <EmptyState
              icon={Search}
              title="Tidak ditemukan"
              description="Coba kata kunci lain atau longgarkan filter."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("")
                    setFilters(emptyFilters)
                  }}
                >
                  Hapus pencarian & filter
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Receipt}
              title="Tidak ada transaksi"
              description={`Belum ada transaksi di periode ${period.label}.`}
              action={<Button onClick={() => openForm()}>Catat transaksi</Button>}
            />
          )
        ) : (
          isCalendarView ? (
            <TransactionCalendar
              transactions={data}
              period={period}
              type={calendarType}
              lookups={lookups}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onSelectTransaction={openForm}
            />
          ) : isCategoryView && !openedGroup ? (
            <CategoryGroupList transactions={data} lookups={lookups} onSelect={openGroup} />
          ) : (
            <TransactionList transactions={data} lookups={lookups} onSelect={openForm} />
          )
        )}
      </div>

      <ResponsiveSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filter transaksi"
        description={
          isCalendarView
            ? "Saring transaksi berdasarkan jenis, kategori, dompet, dan pencatat."
            : "Saring transaksi berdasarkan jenis, kategori, dompet, pencatat, dan waktu."
        }
        width="md"
      >
        <TransactionFiltersForm
          key={filtersKey}
          value={storedFilters}
          showScope={!isCalendarView}
          onApply={(next) => {
            setFilters(next)
            setFiltersOpen(false)
          }}
        />
      </ResponsiveSheet>
    </>
  )
}
