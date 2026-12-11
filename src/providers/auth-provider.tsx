import { useEffect, useState, type ReactNode } from "react"
import type { Session } from "@supabase/supabase-js"

import { clearPin, resetAppLock } from "@/lib/pin"
import { disablePush } from "@/lib/push"
import { clearOfflineCache, queryClient } from "@/lib/query-client"
import { supabase } from "@/lib/supabase"
import { AuthContext } from "@/providers/auth-context"

/** The session supabase-js keeps in localStorage, read directly. */
function storedSession(): Session | null {
  try {
    const key = (supabase.auth as unknown as { storageKey: string }).storageKey
    const parsed = JSON.parse(localStorage.getItem(key) ?? "null")
    return parsed?.access_token && parsed?.user ? (parsed as Session) : null
  } catch {
    return null
  }
}

/**
 * Offline with an expired access token, supabase-js reports no session because
 * it cannot refresh it, yet keeps it stored and refreshes it once back online.
 * Using the stored one meanwhile keeps the app open, so transactions can still
 * be recorded offline instead of landing on the sign-in page.
 */
function withOfflineFallback(session: Session | null): Session | null {
  if (session || navigator.onLine) return session
  return storedSession()
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(withOfflineFallback(data.session))
      setIsLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(event === "SIGNED_OUT" ? null : withOfflineFallback(newSession))
      setIsLoading(false)
      if (event === "PASSWORD_RECOVERY") setIsRecovery(true)
      if (event === "SIGNED_OUT") {
        setIsRecovery(false)
        queryClient.clear()
        clearOfflineCache()
        // Signing in again is how a forgotten PIN is reset.
        clearPin()
        resetAppLock()
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider
      value={{
        session,
        isLoading,
        isRecovery,
        finishRecovery: () => setIsRecovery(false),
        signOut: async () => {
          // This device stops getting the reminders of the login leaving it.
          await disablePush().catch(() => undefined)
          await supabase.auth.signOut()
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
