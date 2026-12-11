import { useCallback, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { useHousehold } from "@/hooks/use-household"
import { flushOutbox, isOutboxStalled, listOutbox, subscribeOutbox, type OutboxItem } from "@/lib/outbox"
import { useAuth } from "@/providers/auth-context"

/**
 * Transactions of this login still waiting on this device, and whether the
 * last attempt to send them got nowhere.
 */
export function useOutbox(): { items: OutboxItem[]; stalled: boolean } {
  const { session } = useAuth()
  const userId = session?.user.id
  const [items, setItems] = useState<OutboxItem[]>([])
  const [stalled, setStalled] = useState(isOutboxStalled)

  useEffect(() => {
    let active = true
    const load = () =>
      listOutbox()
        .then((all) => {
          if (!active) return
          setItems(all.filter((i) => i.userId === userId))
          setStalled(isOutboxStalled())
        })
        .catch(() => active && setItems([]))
    load()
    const unsubscribe = subscribeOutbox(load)
    return () => {
      active = false
      unsubscribe()
    }
  }, [userId])

  return { items, stalled }
}

const RETRY_MS = 60_000

/**
 * Sends waiting transactions when the app starts, when the connection comes
 * back, and every minute while something is still waiting. Mounted once.
 */
export function useOutboxSync() {
  const { session } = useAuth()
  const { data: household } = useHousehold()
  const qc = useQueryClient()
  const userId = session?.user.id
  const householdId = household?.householdId

  const flush = useCallback(async () => {
    if (!userId || !householdId || !navigator.onLine) return
    const sent = await flushOutbox(userId, householdId).catch(() => 0)
    if (sent > 0) {
      qc.invalidateQueries({ queryKey: ["transactions"] })
      qc.invalidateQueries({ queryKey: ["wallets"] })
      toast.success(sent === 1 ? "1 transaksi offline terkirim" : `${sent} transaksi offline terkirim`)
    }
  }, [userId, householdId, qc])

  useEffect(() => {
    void flush()
    window.addEventListener("online", flush)
    const timer = window.setInterval(flush, RETRY_MS)
    return () => {
      window.removeEventListener("online", flush)
      window.clearInterval(timer)
    }
  }, [flush])

  return flush
}
