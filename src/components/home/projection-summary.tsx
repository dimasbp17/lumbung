import { Link } from "react-router"
import { ChevronRight, CircleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useCashFlowProjection } from "@/hooks/use-projection"
import { formatLongDate, formatRupiah, formatShortDate } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Expected balance at the end of the period. Hidden until there is something to project. */
export function ProjectionSummary({ className }: { className?: string }) {
  const { projection, endDate, hasWallets } = useCashFlowProjection("period")
  if (!projection || !endDate || !hasWallets) return null

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Perkiraan akhir periode</CardTitle>
        <CardAction>
          <Button variant="ghost" size="sm" className="text-primary" nativeButton={false} render={<Link to="/proyeksi" />}>
            Detail <ChevronRight />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-2">
        <p className="text-sm text-muted-foreground">Saldo semua dompet pada {formatLongDate(endDate)}</p>
        <p
          className={cn(
            "font-heading text-2xl font-bold tabular-nums",
            projection.endBalance < 0 && "text-red-600 dark:text-red-400"
          )}
        >
          {formatRupiah(projection.endBalance)}
        </p>
        {projection.firstNegative ? (
          <p className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Diperkirakan minus mulai {formatShortDate(projection.firstNegative)}.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground tabular-nums">
            Terendah {formatRupiah(projection.lowest.balance)} pada {formatShortDate(projection.lowest.date)}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
