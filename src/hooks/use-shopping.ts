import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { normalizeTransactions, TRANSACTION_COLUMNS } from "@/hooks/use-transactions"
import { fetchAllPages } from "@/lib/fetch-all"
import { supabase } from "@/lib/supabase"
import type { ShoppingItem, ShoppingList, ShoppingListWithItems, Transaction } from "@/types"

const QUERY_KEY = ["shopping-lists"] as const
const TOGGLE_KEY = ["toggle-shopping-item"] as const

// Ticks are sent one at a time, in the order they were made; clearing the
// ticked items waits for them, so it never works from a half-sent list.
const CHECK_SCOPE = { id: "shopping-check" }

/** Every list with its items, so a list opened before can be read offline. */
export function useShoppingLists() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<ShoppingListWithItems[]> => {
      const lists = await fetchAllPages<ShoppingListWithItems>((from, to) =>
        supabase
          .from("shopping_lists")
          .select("id, title, date, created_at, items:shopping_items(id, list_id, name, quantity, price, is_checked, created_at)")
          .order("created_at")
          .order("id")
          .order("created_at", { referencedTable: "items" })
          .order("id", { referencedTable: "items" })
          .range(from, to)
      )
      return lists.map((l) => ({
        ...l,
        items: l.items.map((i) => ({ ...i, price: i.price === null ? null : Number(i.price) })),
      }))
    },
    // The copy kept on the device for offline use can miss the last few ticks,
    // so it is only a placeholder until the server answers.
    refetchOnMount: "always",
  })
}

export type ShoppingTransaction = Transaction & { shopping_list_id: string }

/**
 * Expenses linked to a shopping list. The key starts with "transactions", so
 * every change made on the Transaksi page reloads it as well.
 */
export function useShoppingTransactions() {
  return useQuery({
    queryKey: ["transactions", "shopping"],
    queryFn: async () => {
      const rows = await fetchAllPages<ShoppingTransaction>((from, to) =>
        supabase
          .from("transactions")
          .select(`${TRANSACTION_COLUMNS}, shopping_list_id`)
          .not("shopping_list_id", "is", null)
          .eq("type", "expense")
          .order("date")
          .order("id")
          .range(from, to)
          .returns<ShoppingTransaction[]>()
      )
      return normalizeTransactions(rows) as ShoppingTransaction[]
    },
  })
}

/**
 * Reloads the lists, unless ticks are still on their way: a reload now would
 * briefly undo them on screen. The last tick reloads the lists itself.
 */
function useRefreshLists() {
  const qc = useQueryClient()
  return () => {
    if (qc.isMutating({ mutationKey: TOGGLE_KEY }) > 0) return
    return qc.invalidateQueries({ queryKey: QUERY_KEY })
  }
}

type ShoppingListValues = Pick<ShoppingList, "title" | "date">

/** Creates a list and returns its id. */
export function useCreateShoppingList() {
  const refresh = useRefreshLists()
  return useMutation({
    mutationFn: async (values: ShoppingListValues): Promise<string> => {
      const { data, error } = await supabase.from("shopping_lists").insert(values).select("id").single()
      if (error) throw error
      return data.id
    },
    onSuccess: refresh,
  })
}

export function useUpdateShoppingList() {
  const refresh = useRefreshLists()
  return useMutation({
    mutationFn: async ({ id, ...values }: ShoppingListValues & { id: string }) => {
      const { error } = await supabase.from("shopping_lists").update(values).eq("id", id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

/** Deletes a list together with its items. */
export function useDeleteShoppingList() {
  const refresh = useRefreshLists()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shopping_lists").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

type ShoppingItemValues = Pick<ShoppingItem, "name" | "quantity" | "price">

export function useAddShoppingItem() {
  const refresh = useRefreshLists()
  return useMutation({
    mutationFn: async (values: Pick<ShoppingItem, "list_id" | "name">) => {
      const { error } = await supabase.from("shopping_items").insert(values)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

export function useUpdateShoppingItem() {
  const refresh = useRefreshLists()
  return useMutation({
    mutationFn: async ({ id, ...values }: ShoppingItemValues & { id: string }) => {
      const { error } = await supabase.from("shopping_items").update(values).eq("id", id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

/** Ticks or unticks an item; the screen changes right away and reverts on failure. */
export function useToggleShoppingItem() {
  const qc = useQueryClient()
  const setChecked = (id: string, isChecked: boolean) =>
    qc.setQueryData<ShoppingListWithItems[]>(QUERY_KEY, (lists) =>
      lists?.map((l) => ({
        ...l,
        items: l.items.map((i) => (i.id === id ? { ...i, is_checked: isChecked } : i)),
      }))
    )

  return useMutation({
    mutationKey: TOGGLE_KEY,
    scope: CHECK_SCOPE,
    mutationFn: async ({ id, isChecked }: { id: string; isChecked: boolean }) => {
      const { error } = await supabase.from("shopping_items").update({ is_checked: isChecked }).eq("id", id)
      if (error) throw error
    },
    onMutate: async ({ id, isChecked }) => {
      setChecked(id, isChecked)
      await qc.cancelQueries({ queryKey: QUERY_KEY })
    },
    onError: (_error, { id, isChecked }) => setChecked(id, !isChecked),
    onSettled: () => {
      // This mutation still counts as running here.
      if (qc.isMutating({ mutationKey: TOGGLE_KEY }) === 1) qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useDeleteShoppingItem() {
  const refresh = useRefreshLists()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shopping_items").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

/** Deletes the ticked items of one list. */
export function useClearCheckedItems() {
  const refresh = useRefreshLists()
  return useMutation({
    scope: CHECK_SCOPE,
    mutationFn: async (listId: string) => {
      const { error } = await supabase
        .from("shopping_items")
        .delete()
        .eq("list_id", listId)
        .eq("is_checked", true)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}
