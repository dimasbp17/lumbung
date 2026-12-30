import { useEffect, useState } from "react"

import { todayWib } from "@/lib/format"

/** Today's date (WIB), kept current while the page stays open past midnight. */
export function useToday(): string {
  const [today, setToday] = useState(todayWib)

  useEffect(() => {
    const update = () => setToday(todayWib())
    const timer = setInterval(update, 60_000)
    // Phones pause timers in the background, so check again on return.
    document.addEventListener("visibilitychange", update)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", update)
    }
  }, [])

  return today
}
