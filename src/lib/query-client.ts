import { QueryClient } from "@tanstack/react-query"
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister"
import type { PersistQueryClientProviderProps } from "@tanstack/react-query-persist-client"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: true,
      // Long enough that the data kept for offline use (below) isn't dropped.
      gcTime: 24 * 60 * 60 * 1000,
    },
    mutations: {
      // Fail right away when offline instead of waiting silently for a
      // connection; new transactions go to the outbox instead (lib/outbox.ts).
      networkMode: "always",
    },
  },
})

/**
 * What the transaction form needs to open without a connection: categories,
 * wallets, members, settings, and the family account. The shopping lists are kept
 * too, so they can be read in a store without a signal. Saved on the device and
 * restored on the next start; everything else is always loaded fresh.
 */
const OFFLINE_KEYS = new Set(["categories", "wallets", "members", "settings", "household", "shopping-lists"])

const OFFLINE_CACHE_KEY = "lumbung:offline-cache"

/** The next login on this device must not see the previous one's data. */
export function clearOfflineCache() {
  try {
    localStorage.removeItem(OFFLINE_CACHE_KEY)
  } catch {
    // storage blocked: nothing was kept either
  }
}

export const persistOptions: PersistQueryClientProviderProps["persistOptions"] = {
  persister: createSyncStoragePersister({
    storage: typeof window === "undefined" ? undefined : window.localStorage,
    key: OFFLINE_CACHE_KEY,
  }),
  maxAge: 7 * 24 * 60 * 60 * 1000,
  // Bump when the shape of a kept query changes.
  buster: "1",
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === "success" &&
      query.queryKey.length === 1 &&
      OFFLINE_KEYS.has(String(query.queryKey[0])),
  },
}
