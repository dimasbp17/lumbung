import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { supabase } from "@/lib/supabase"
import type { ShoppingItem } from "@/types"

const QUERY_KEY = ["shopping-items"] as const
const TOGGLE_KEY = ["toggle-shopping-item"] as const

// Ticks are sent one at a time, in the order they were made; clearing the
// ticked items waits for them, so it never works from a half-sent list.
const CHECK_SCOPE = { id: "shopping-check" }

export function useShoppingItems() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<ShoppingItem[]> => {
      const { data, error } = await supabase
        .from("shopping_items")
        .select("id, name, quantity, price, is_checked, created_at")
        .order("created_at")
        .order("id")
      if (error) throw error
      return data.map((i) => ({ ...i, price: i.price === null ? null : Number(i.price) }))
    },
    // The copy kept on the device for offline use can miss the last few ticks,
    // so it is only a placeholder until the server answers.
    refetchOnMount: "always",
  })
}

/**
 * Reloads the list, unless ticks are still on their way: a reload now would
 * briefly undo them on screen. The last tick reloads the list itself.
 */
function useRefreshItems() {
  const qc = useQueryClient()
  return () => {
    if (qc.isMutating({ mutationKey: TOGGLE_KEY }) > 0) return
    return qc.invalidateQueries({ queryKey: QUERY_KEY })
  }
}

export type ShoppingItemInput = Pick<ShoppingItem, "name" | "quantity" | "price"> & { id?: string }

export function useSaveShoppingItem() {
  const refresh = useRefreshItems()
  return useMutation({
    mutationFn: async ({ id, ...values }: ShoppingItemInput) => {
      const { error } = id
        ? await supabase.from("shopping_items").update(values).eq("id", id)
        : await supabase.from("shopping_items").insert(values)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

/** Ticks or unticks an item; the screen changes right away and reverts on failure. */
export function useToggleShoppingItem() {
  const qc = useQueryClient()
  const setChecked = (id: string, isChecked: boolean) =>
    qc.setQueryData<ShoppingItem[]>(QUERY_KEY, (items) =>
      items?.map((i) => (i.id === id ? { ...i, is_checked: isChecked } : i))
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
  const refresh = useRefreshItems()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shopping_items").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}

export function useClearCheckedItems() {
  const refresh = useRefreshItems()
  return useMutation({
    scope: CHECK_SCOPE,
    mutationFn: async () => {
      const { error } = await supabase.from("shopping_items").delete().eq("is_checked", true)
      if (error) throw error
    },
    onSuccess: refresh,
  })
}
