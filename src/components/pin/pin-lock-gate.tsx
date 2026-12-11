import { useEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { toast } from "sonner"

import { AnimatedLogo } from "@/components/common/animated-logo"
import { PinEntry } from "@/components/pin/pin-entry"
import { Button } from "@/components/ui/button"
import {
  LOCK_AFTER_MS,
  lockApp,
  unlockApp,
  useAppLocked,
  usePinEnabled,
  verifyPin,
  wasUnlockedOnce,
} from "@/lib/pin"
import { useAuth } from "@/providers/auth-context"

function PinLockScreen() {
  const { signOut } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const check = async (pin: string) => {
    setBusy(true)
    const result = await verifyPin(pin)
    setBusy(false)
    if (result.ok) {
      unlockApp()
      return
    }
    if (result.attemptsLeft === 0) {
      toast.error("PIN salah 5 kali. Silakan masuk lagi dengan email dan kata sandi.")
      await signOut()
      return
    }
    setError(`PIN salah. Sisa ${result.attemptsLeft} kali percobaan.`)
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <AnimatedLogo variant="idle" className="size-16" />
        <h1 className="text-xl font-bold">Masukkan PIN</h1>
        <p className="text-sm text-muted-foreground">Lumbung terkunci di perangkat ini.</p>
      </div>
      <PinEntry onComplete={check} error={error} busy={busy} />
      <Button variant="link" className="text-muted-foreground" onClick={signOut}>
        Lupa PIN? Masuk lagi dengan email
      </Button>
    </div>
  )
}

/**
 * The lock screen over an app that stays mounted, so a half-filled form is
 * still there after unlocking. It is added to the page only when locking, after
 * any open dialog: Base UI dialogs ignore presses on elements added after they
 * opened, so tapping the keypad does not close them. Everything else on the page is
 * made inert while locked, so it can't be focused, clicked, or read aloud.
 */
function PinLockOverlay() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const overlay = ref.current
    const madeInert: HTMLElement[] = []
    for (const el of Array.from(document.body.children)) {
      if (el === overlay || !(el instanceof HTMLElement) || el.inert) continue
      el.inert = true
      madeInert.push(el)
    }
    // Escape would otherwise reach (and close) a dialog underneath.
    const swallowEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.stopPropagation()
    }
    window.addEventListener("keydown", swallowEscape, true)
    return () => {
      window.removeEventListener("keydown", swallowEscape, true)
      madeInert.forEach((el) => (el.inert = false))
    }
  }, [])

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Lumbung terkunci" className="fixed inset-0 z-100 overflow-y-auto bg-background">
      <PinLockScreen />
    </div>,
    document.body
  )
}

/**
 * Asks for the PIN while one is set and the app is locked: when it opens, and
 * when it comes back after a minute or more in the background. On opening, the
 * app is not rendered until the first unlock; later locks cover it instead.
 */
export function PinLockGate({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const enabled = usePinEnabled(session?.user.id)
  const locked = useAppLocked()

  useEffect(() => {
    if (!enabled) return
    let hiddenAt: number | null = null
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now()
      else if (hiddenAt !== null && Date.now() - hiddenAt >= LOCK_AFTER_MS) lockApp()
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [enabled])

  if (!enabled) return children
  if (locked && !wasUnlockedOnce()) return <PinLockScreen />
  return (
    <>
      {children}
      {locked && <PinLockOverlay />}
    </>
  )
}
