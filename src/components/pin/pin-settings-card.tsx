import { useState } from "react"
import { KeyRound, LockKeyhole } from "lucide-react"
import { toast } from "sonner"

import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { PinEntry } from "@/components/pin/pin-entry"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { clearPin, setPin, unlockApp, usePinEnabled, verifyPin } from "@/lib/pin"
import { useAuth } from "@/providers/auth-context"

type Flow = "create" | "change" | "disable"
type Step = "current" | "new" | "confirm"

const titles: Record<Flow, string> = {
  create: "Pasang PIN",
  change: "Ubah PIN",
  disable: "Matikan kunci PIN",
}

const prompts: Record<Step, string> = {
  current: "Masukkan PIN saat ini",
  new: "Buat PIN 6 angka",
  confirm: "Ketik ulang PIN yang sama",
}

function PinFlow({ flow, onDone }: { flow: Flow; onDone: () => void }) {
  const { session, signOut } = useAuth()
  const [step, setStep] = useState<Step>(flow === "create" ? "new" : "current")
  const [firstPin, setFirstPin] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handle = async (pin: string) => {
    setError(null)
    if (step === "current") {
      setBusy(true)
      const result = await verifyPin(pin)
      setBusy(false)
      if (!result.ok) {
        if (result.attemptsLeft === 0) {
          toast.error("PIN salah 5 kali. Silakan masuk lagi dengan email dan kata sandi.")
          await signOut()
          return
        }
        setError(`PIN salah. Sisa ${result.attemptsLeft} kali percobaan.`)
        return
      }
      if (flow === "disable") {
        clearPin()
        toast.success("Kunci PIN dimatikan")
        onDone()
        return
      }
      setStep("new")
      return
    }
    if (step === "new") {
      setFirstPin(pin)
      setStep("confirm")
      return
    }
    if (pin !== firstPin) {
      setFirstPin("")
      setStep("new")
      setError("PIN tidak sama. Ulangi dari awal.")
      return
    }
    if (!session) return
    setBusy(true)
    // Setting a PIN should not lock the app the user is using right now.
    unlockApp()
    await setPin(session.user.id, pin)
    setBusy(false)
    toast.success(flow === "create" ? "Kunci PIN aktif" : "PIN diubah")
    onDone()
  }

  return (
    <div className="flex flex-col items-center gap-4 pb-2">
      <p className="font-semibold">{prompts[step]}</p>
      <PinEntry key={step} onComplete={handle} error={error} busy={busy} />
    </div>
  )
}

export function PinSettingsCard() {
  const { session } = useAuth()
  const enabled = usePinEnabled(session?.user.id)
  const [flow, setFlow] = useState<Flow | null>(null)
  const [flowKey, setFlowKey] = useState(0)

  const open = (next: Flow) => {
    setFlow(next)
    setFlowKey((k) => k + 1)
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Kunci PIN {enabled && <Badge>Aktif</Badge>}
          </CardTitle>
          <CardDescription>
            Minta PIN 6 angka setiap aplikasi dibuka, dan setelah ditinggal lebih dari 1 menit.
            Berlaku di perangkat ini saja. Lupa PIN cukup masuk lagi dengan email dan kata sandi.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {enabled ? (
            <>
              <Button variant="outline" onClick={() => open("change")}>
                <KeyRound /> Ubah PIN
              </Button>
              <Button variant="ghost" onClick={() => open("disable")}>
                Matikan
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => open("create")}>
              <LockKeyhole /> Pasang PIN
            </Button>
          )}
        </CardContent>
      </Card>

      <ResponsiveSheet
        open={flow !== null}
        onOpenChange={(o) => !o && setFlow(null)}
        title={flow ? titles[flow] : ""}
        description="Masukkan PIN dengan tombol angka."
        width="md"
      >
        {flow && <PinFlow key={flowKey} flow={flow} onDone={() => setFlow(null)} />}
      </ResponsiveSheet>
    </>
  )
}
