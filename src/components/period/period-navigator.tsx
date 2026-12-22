import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { Period } from "@/lib/period"
import { cn } from "@/lib/utils"

interface PeriodNavigatorProps {
  period: Period
  offset: number
  onOffsetChange: (offset: number) => void
  /** What one step moves by; changes the button labels */
  unit?: "period" | "year"
  className?: string
}

const unitLabels = {
  period: { previous: "Periode sebelumnya", next: "Periode berikutnya", reset: "Kembali ke periode ini" },
  year: { previous: "Tahun sebelumnya", next: "Tahun berikutnya", reset: "Kembali ke tahun ini" },
}

export function PeriodNavigator({ period, offset, onOffsetChange, unit = "period", className }: PeriodNavigatorProps) {
  const labels = unitLabels[unit]
  return (
    <div className={cn("surface flex items-center justify-between gap-2 p-1", className)}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onOffsetChange(offset - 1)}
        aria-label={labels.previous}
      >
        <ChevronLeft className="size-5" />
      </Button>
      <div className="flex flex-col items-center">
        <span className="font-semibold">{period.label}</span>
        {offset !== 0 && (
          <button
            type="button"
            onClick={() => onOffsetChange(0)}
            className="text-xs text-primary underline-offset-4 hover:underline"
          >
            {labels.reset}
          </button>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onOffsetChange(offset + 1)}
        disabled={offset >= 0}
        aria-label={labels.next}
      >
        <ChevronRight className="size-5" />
      </Button>
    </div>
  )
}
