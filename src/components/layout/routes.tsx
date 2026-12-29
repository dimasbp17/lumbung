import { Navigate, Outlet, useLocation } from "react-router"

import { SplashScreen } from "@/components/common/status"
import { PinLockGate } from "@/components/pin/pin-lock-gate"
import { rememberPendingInvite } from "@/lib/invite"
import { useAuth } from "@/providers/auth-context"

/** Signed-in users only. */
export function ProtectedRoute() {
  const { session, isLoading, isRecovery } = useAuth()
  const location = useLocation()

  if (isLoading) return <SplashScreen />
  if (isRecovery) return <Navigate to="/reset-password" replace />
  if (!session) {
    rememberPendingInvite(location.pathname, location.search)
    return <Navigate to="/masuk" replace state={{ from: location.pathname + location.search }} />
  }
  return (
    <PinLockGate>
      <Outlet />
    </PinLockGate>
  )
}

/** Guests only (signed out): sign in, sign up, forgot password. */
export function GuestRoute() {
  const { session, isLoading } = useAuth()
  const location = useLocation()
  if (isLoading) return <SplashScreen />
  if (session) {
    // Back to the page that asked for the login, e.g. a shared link to /belanja.
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from ?? "/beranda"} replace />
  }
  return <Outlet />
}
