import { useMemo } from "react"
import { History } from "lucide-react"

import { MemberAvatar } from "@/components/common/member-avatar"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { useActivityLog } from "@/hooks/use-activity"
import { useAssets } from "@/hooks/use-assets"
import { useDebts } from "@/hooks/use-debts"
import { useLookups } from "@/hooks/use-lookups"
import { useSavingsGoals } from "@/hooks/use-savings"
import { describeActivity, type ActivityNames } from "@/lib/activity"
import { errorMessage } from "@/lib/error"
import { relativeDateLabel } from "@/lib/format"
import type { ActivityEntry } from "@/types"

const wibDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})
const wibTime = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
})

export function ActivityPage() {
  const log = useActivityLog()
  const { lookups } = useLookups()
  const goals = useSavingsGoals()
  const debts = useDebts()
  const assets = useAssets()

  const names = useMemo<ActivityNames>(
    () => ({
      goals: new Map((goals.data ?? []).map((g) => [g.id, g.name])),
      debts: new Map((debts.data ?? []).map((d) => [d.id, { person: d.person_name, direction: d.direction }])),
      assets: new Map((assets.data ?? []).map((a) => [a.id, a.name])),
    }),
    [goals.data, debts.data, assets.data]
  )

  const days = useMemo(() => {
    const groups = new Map<string, ActivityEntry[]>()
    for (const entry of log.data?.pages.flat() ?? []) {
      const day = wibDate.format(new Date(entry.created_at))
      const items = groups.get(day)
      if (items) items.push(entry)
      else groups.set(day, [entry])
    }
    return [...groups.entries()]
  }, [log.data])

  return (
    <>
      <PageHeader description="Siapa menambah, mengubah, atau menghapus catatan, dan kapan." />

      {log.error && <ErrorMessage message={errorMessage(log.error)} />}

      {log.isPending ? (
        <Loading />
      ) : days.length === 0 ? (
        <EmptyState
          icon={History}
          title="Belum ada aktivitas"
          description="Setiap perubahan catatan mulai sekarang akan muncul di sini."
        />
      ) : (
        <div className="space-y-5">
          {days.map(([day, entries]) => (
            <section key={day}>
              <h3 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{relativeDateLabel(day)}</h3>
              <ol className="surface divide-y p-2">
                {entries.map((entry) => {
                  const text = describeActivity(entry, lookups, names)
                  const member = entry.member_id ? lookups.members.get(entry.member_id) : undefined
                  const actor = member?.name ?? entry.member_name ?? "Tanpa profil"
                  return (
                    <li key={entry.id} className="flex gap-3 px-2.5 py-3">
                      <MemberAvatar name={actor} color={member?.color ?? "#94a3b8"} />
                      <div className="min-w-0 flex-1">
                        <p>
                          <span className="font-semibold">{actor}</span> {text.sentence}
                        </p>
                        {text.detail && <p className="truncate text-sm text-muted-foreground">{text.detail}</p>}
                        {text.changes.length > 0 && (
                          <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                            {text.changes.map((c) => (
                              <li key={c} className="break-words">{c}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <time dateTime={entry.created_at} className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {wibTime.format(new Date(entry.created_at))}
                      </time>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}

          {log.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => log.fetchNextPage()} disabled={log.isFetchingNextPage}>
                {log.isFetchingNextPage ? "Memuat…" : "Muat lebih banyak"}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
