// Lumbung: bill reminders.
//
// Called once a day by pg_cron (supabase/snippets/bill_reminders_cron.sql).
// For every household with an active, non-income recurring item due today,
// tomorrow, or already overdue (WIB), sends one push notification to every
// device of every login in that household that turned reminders on.
//
// Secrets (supabase secrets set ...):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  from `npx web-push generate-vapid-keys`
//   VAPID_SUBJECT                        e.g. mailto:you@example.com
//   CRON_SECRET                          any long random string, also put in the cron snippet
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3"

interface Bill {
  user_id: string
  name: string
  amount: number
  next_date: string
}

interface Subscription {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
}

const rupiah = new Intl.NumberFormat("id-ID")

/** Today in WIB (UTC+7) as YYYY-MM-DD. */
function todayWib(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function message(bills: Bill[], today: string): { title: string; body: string } {
  const overdue = bills.filter((b) => b.next_date < today)
  const dueToday = bills.filter((b) => b.next_date === today)
  const dueTomorrow = bills.filter((b) => b.next_date > today)
  const names = (list: Bill[]) => list.map((b) => b.name).join(", ")
  const total = bills.reduce((sum, b) => sum + Number(b.amount), 0)

  if (bills.length === 1) {
    const b = bills[0]
    const when = b.next_date < today ? "sudah lewat jatuh tempo" : b.next_date === today ? "jatuh tempo hari ini" : "jatuh tempo besok"
    return { title: `${b.name} ${when}`, body: `Rp${rupiah.format(Number(b.amount))}. Buka Lumbung untuk mencatatnya.` }
  }

  const parts: string[] = []
  if (dueToday.length) parts.push(`Hari ini: ${names(dueToday)}.`)
  if (dueTomorrow.length) parts.push(`Besok: ${names(dueTomorrow)}.`)
  if (overdue.length) parts.push(`Terlewat: ${names(overdue)}.`)
  return { title: `${bills.length} tagihan perlu dibayar`, body: `${parts.join(" ")} Total Rp${rupiah.format(total)}.` }
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET")
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 })
  }

  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com",
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  )
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  })

  const today = todayWib()
  const tomorrow = addDays(today, 1)

  const { data: subs, error: subsError } = await db
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
  if (subsError) return new Response(subsError.message, { status: 500 })
  if (!subs?.length) return Response.json({ sent: 0 })

  // Login → household
  const { data: logins, error: loginsError } = await db
    .from("household_members")
    .select("user_id, household_id")
    .in("user_id", [...new Set(subs.map((s) => s.user_id))])
  if (loginsError) return new Response(loginsError.message, { status: 500 })
  const householdOf = new Map(logins?.map((l) => [l.user_id, l.household_id]))

  const households = [...new Set(subs.map((s) => householdOf.get(s.user_id) ?? s.user_id))]
  const { data: bills, error: billsError } = await db
    .from("recurring_transactions")
    .select("user_id, name, amount, next_date, end_date")
    .in("user_id", households)
    .eq("is_active", true)
    .neq("type", "income")
    .lte("next_date", tomorrow)
    .order("next_date")
  if (billsError) return new Response(billsError.message, { status: 500 })

  const billsOf = new Map<string, Bill[]>()
  for (const b of bills ?? []) {
    // Past its end date: the bill is finished, not overdue.
    if (b.end_date && b.next_date > b.end_date) continue
    billsOf.set(b.user_id, [...(billsOf.get(b.user_id) ?? []), b])
  }

  let sent = 0
  const gone: string[] = []
  await Promise.all(
    (subs as Subscription[]).map(async (sub) => {
      const list = billsOf.get(householdOf.get(sub.user_id) ?? sub.user_id)
      if (!list?.length) return
      const payload = JSON.stringify({ ...message(list, today), url: "/tagihan", tag: `bills-${today}` })
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          { TTL: 12 * 60 * 60, urgency: "normal" },
        )
        sent += 1
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        // The browser dropped the subscription (app uninstalled, permission revoked).
        if (status === 404 || status === 410) gone.push(sub.id)
        else console.error("push failed", status, (err as Error).message)
      }
    }),
  )
  if (gone.length) await db.from("push_subscriptions").delete().in("id", gone)

  return Response.json({ sent, removed: gone.length })
})
