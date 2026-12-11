import { useEffect, useState } from "react"
import { Delete } from "lucide-react"

import { PIN_LENGTH } from "@/lib/pin"
import { cn } from "@/lib/utils"

interface PinEntryProps {
  /** Called once all digits are in; the field clears itself afterwards */
  onComplete: (pin: string) => void
  error?: string | null
  /** While a PIN is being checked */
  busy?: boolean
}

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"] as const

/** Dots and an on-screen keypad; a physical keyboard works too. */
export function PinEntry({ onComplete, error, busy }: PinEntryProps) {
  const [digits, setDigits] = useState("")

  const press = (key: string) => {
    if (busy || digits.length === PIN_LENGTH) return
    if (key === "back") {
      setDigits(digits.slice(0, -1))
      return
    }
    if (!/^\d$/.test(key)) return
    const next = digits + key
    setDigits(next)
    if (next.length === PIN_LENGTH) {
      // Let the last dot fill in before the check starts.
      setTimeout(() => {
        onComplete(next)
        setDigits("")
      }, 120)
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === "Backspace") press("back")
      else if (/^\d$/.test(e.key)) press(e.key)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex gap-3" role="status" aria-label={`${digits.length} dari ${PIN_LENGTH} angka`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={cn(
              "size-3.5 rounded-full border-2 border-foreground/30 transition-colors",
              i < digits.length && "border-primary bg-primary",
              error && digits.length === 0 && "border-destructive"
            )}
          />
        ))}
      </div>
      <p aria-live="assertive" className="min-h-5 text-center text-sm text-destructive">
        {error}
      </p>
      <div className="grid grid-cols-3 gap-3">
        {keys.map((key, i) =>
          key === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => press(key)}
              disabled={busy}
              aria-label={key === "back" ? "Hapus angka" : key}
              className="flex size-18 items-center justify-center rounded-full bg-muted/70 text-2xl font-semibold transition-colors outline-none hover:bg-muted active:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {key === "back" ? <Delete className="size-6" /> : key}
            </button>
          )
        )}
      </div>
    </div>
  )
}
