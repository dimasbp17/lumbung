import { useState } from "react"
import { RotateCcw } from "lucide-react"

import { IconBadge } from "@/components/common/icon-badge"
import { MemberAvatar } from "@/components/common/member-avatar"
import { PeriodPanel } from "@/components/home/period-panel"
import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"

const members = [
  { name: "Suami", color: "#2563eb" },
  { name: "Istri", color: "#db2777" },
]

/** Sample purchases, using categories every new account starts with. */
const purchases = [
  { icon: "shopping-basket", color: "#84cc16", name: "Belanja Dapur", amount: 185_000 },
  { icon: "zap", color: "#eab308", name: "Listrik & Air", amount: 200_000 },
  { icon: "utensils", color: "#f97316", name: "Makan & Minum", amount: 45_000 },
  { icon: "graduation-cap", color: "#8b5cf6", name: "Pendidikan", amount: 350_000 },
]

const INCOME = 8_500_000
const STARTING_EXPENSE = 3_120_000
const VISIBLE_ENTRIES = 2

interface Entry {
  id: number
  purchase: (typeof purchases)[number]
  member: (typeof members)[number]
}

const startingEntries: Entry[] = [
  { id: 1, purchase: purchases[2], member: members[0] },
  { id: 0, purchase: purchases[0], member: members[1] },
]

/**
 * A working sample of the core loop: pick who is recording, tap a purchase,
 * watch what is left of the period. It uses the app's own period panel, so
 * the page shows the product itself. Nothing is stored.
 */
export function HeroDemo() {
  const [member, setMember] = useState(members[1])
  const [entries, setEntries] = useState(startingEntries)

  const added = entries.slice(0, entries.length - startingEntries.length)
  const expense = STARTING_EXPENSE + added.reduce((s, e) => s + e.purchase.amount, 0)

  return (
    <div
      role="group"
      aria-label="Contoh Lumbung yang bisa dicoba"
      className="mx-auto w-full max-w-md space-y-3 rounded-3xl bg-background p-3 text-foreground shadow-elevated lg:mr-0"
    >
      <PeriodPanel
        label="25 Nov – 24 Des"
        day={14}
        length={30}
        income={INCOME}
        expense={expense}
        previous={null}
        isPending={false}
      />

      <div className="surface space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">Coba catat belanja</p>
          <div role="group" aria-label="Dicatat oleh" className="flex gap-1 rounded-xl bg-muted p-1">
            {members.map((m) => (
              <button
                key={m.name}
                type="button"
                aria-pressed={member.name === m.name}
                onClick={() => setMember(m)}
                className={cn(
                  "flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11",
                  member.name === m.name
                    ? "bg-card font-semibold ring-1 ring-foreground/10"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <MemberAvatar name={m.name} color={m.color} size="sm" className="size-5 text-[0.65rem]" />
                {m.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {purchases.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => setEntries((prev) => [{ id: prev.length, purchase: p, member }, ...prev])}
              className="flex min-h-14 min-w-0 items-center gap-2 rounded-xl border px-2 text-left transition-colors outline-none hover:bg-muted active:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <IconBadge icon={p.icon} color={p.color} size="sm" shape="square" />
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold sm:text-sm">{p.name}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">{formatRupiah(p.amount)}</span>
              </span>
            </button>
          ))}
        </div>

        <ul aria-label="Catatan terbaru" aria-live="polite" className="divide-y border-t">
          {entries.slice(0, VISIBLE_ENTRIES).map((e) => (
            <li key={e.id} className="flex items-center gap-2 py-2.5 text-sm">
              <MemberAvatar name={e.member.name} color={e.member.color} size="sm" className="size-5 text-[0.65rem]" />
              <span className="min-w-0 flex-1 truncate">
                {e.member.name} mencatat {e.purchase.name}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">−{formatRupiah(e.purchase.amount)}</span>
            </li>
          ))}
        </ul>

        <div className="flex min-h-11 items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Angka contoh, tidak disimpan.</span>
          {added.length > 0 && (
            <button
              type="button"
              onClick={() => setEntries(startingEntries)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RotateCcw className="size-3.5" aria-hidden /> Ulangi
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
