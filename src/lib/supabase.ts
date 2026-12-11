import { createClient } from "@supabase/supabase-js"

import { STORAGE_KEYS } from "@/lib/storage"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
// Supabase now uses a "publishable key" (sb_publishable_...).
// The legacy anon key (JWT) is still supported as a fallback.
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

/** false when .env is not filled in — the app then shows setup instructions. */
export const isSupabaseConfigured = Boolean(url && key)

/**
 * Sends the member using this device with every request, so database triggers
 * can say who made a change in the activity log. The database checks that the
 * member belongs to the signed-in account; a missing or stale id is ignored.
 */
const fetchWithMember: typeof fetch = (input, init) => {
  let memberId: string | null = null
  try {
    memberId = localStorage.getItem(STORAGE_KEYS.lastMember)
  } catch {
    // storage blocked: the change is logged without a member
  }
  if (!memberId) return fetch(input, init)
  const headers = new Headers(init?.headers)
  headers.set("x-lumbung-member", memberId)
  return fetch(input, { ...init, headers })
}

export const supabase = createClient(
  url ?? "http://localhost:54321",
  key ?? "not-configured",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    global: { fetch: fetchWithMember },
  }
)
