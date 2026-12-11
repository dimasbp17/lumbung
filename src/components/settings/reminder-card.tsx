import { useState } from "react"
import { toast } from "sonner"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { errorMessage } from "@/lib/error"
import { disablePush, enablePush, usePushState } from "@/lib/push"

/** Push notification for bills due today or tomorrow, per device. */
export function ReminderCard() {
  const { state, refresh } = usePushState()
  const [pending, setPending] = useState(false)

  // Built without a VAPID key (or a browser without push): nothing to offer.
  if (state === null || state === "unavailable") return null

  const toggle = async (on: boolean) => {
    setPending(true)
    try {
      if (on) {
        await enablePush()
        toast.success("Pengingat tagihan aktif di perangkat ini")
      } else {
        await disablePush()
        toast.success("Pengingat tagihan dimatikan di perangkat ini")
      }
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setPending(false)
      refresh()
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pengingat tagihan</CardTitle>
        <CardDescription>
          Notifikasi setiap pagi sekitar pukul 07.00 WIB bila ada tagihan rutin yang jatuh tempo hari ini,
          besok, atau sudah terlewat. Diatur per perangkat.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {state === "needs-install" ? (
          <p className="text-sm text-muted-foreground">
            Di iPhone dan iPad, notifikasi hanya bisa dipakai setelah Lumbung dipasang ke layar utama
            (lihat Aplikasi di HP di bawah), lalu dibuka dari ikonnya.
          </p>
        ) : state === "denied" ? (
          <p className="text-sm text-muted-foreground">
            Notifikasi untuk Lumbung diblokir di browser ini. Izinkan lewat ikon gembok di samping alamat
            situs atau pengaturan aplikasi, lalu buka halaman ini lagi.
          </p>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="bill-reminders">Ingatkan saya di perangkat ini</Label>
            <Switch
              id="bill-reminders"
              checked={state === "on"}
              disabled={pending}
              onCheckedChange={(checked) => toggle(checked)}
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
