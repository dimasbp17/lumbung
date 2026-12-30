const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 })

/** 1500000 → "1.500.000" */
export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

/** 1500000 → "Rp 1.500.000", -25000 → "-Rp 25.000" */
export function formatRupiah(value: number): string {
  const sign = value < 0 ? "-" : ""
  return `${sign}Rp ${numberFormat.format(Math.abs(value))}`
}

/** For tight spaces: 950 → "950", 4500 → "4,5rb", 125000 → "125rb", 1250000 → "1,3jt", 2000000000 → "2M" */
export function formatCompactAmount(value: number): string {
  const units = [
    { size: 1_000, suffix: "rb" },
    { size: 1_000_000, suffix: "jt" },
    { size: 1_000_000_000, suffix: "M" },
  ]
  if (value < 1_000) return formatNumber(value)
  for (const [i, { size, suffix }] of units.entries()) {
    const scaled = value / size
    const rounded = scaled < 10 ? Math.round(scaled * 10) / 10 : Math.round(scaled)
    // 999.900 rounds up to 1000rb, which reads better as 1jt.
    if (rounded < 1_000 || i === units.length - 1) return `${String(rounded).replace(".", ",")}${suffix}`
  }
  return formatNumber(value)
}

/** For changes: 25000 → "+Rp 25.000", -300 → "−Rp 300" (true minus sign), 0 → "Rp 0" */
export function formatSignedRupiah(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : ""
  return `${sign}Rp ${numberFormat.format(Math.abs(value))}`
}

/** "1.500.000" / "Rp 1.500.000" → 1500000. Keeps digits only. */
export function parseNumber(text: string): number {
  const digits = text.replace(/\D/g, "")
  return digits ? Number.parseInt(digits, 10) : 0
}

const TIMEZONE = "Asia/Jakarta"

/** "2026-11-24" → "24 November 2026" */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fromIso(iso))
}

/** "2026-11-24" → "Selasa, 24 November 2026" */
export function formatLongDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fromIso(iso))
}

/** "2026-11-24" → "24 Nov" */
export function formatShortDate(iso: string, withYear = false): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(fromIso(iso))
}

/** Date-only values (YYYY-MM-DD) are treated as UTC midnight so they never shift. */
export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function toIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Today's date in the WIB timezone, "YYYY-MM-DD". */
export function todayWib(): string {
  // en-CA produces the YYYY-MM-DD format
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

export function addDays(iso: string, days: number): string {
  const d = fromIso(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return toIso(d)
}

/** Whole days from `from` to `to` (both "YYYY-MM-DD"); negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((fromIso(to).getTime() - fromIso(from).getTime()) / 86_400_000)
}

/** "Hari ini", "Besok", "3 hari lagi", "Terlambat 2 hari" — relative to today (WIB). */
export function dueLabel(iso: string): string {
  const days = daysBetween(todayWib(), iso)
  if (days === 0) return "Hari ini"
  if (days === 1) return "Besok"
  if (days > 1) return `${days} hari lagi`
  return `Terlambat ${-days} hari`
}

/** "Hari ini", "Kemarin", or the long date — for day headers in transaction lists. */
export function relativeDateLabel(iso: string): string {
  const today = todayWib()
  if (iso === today) return "Hari ini"
  if (iso === addDays(today, -1)) return "Kemarin"
  return formatLongDate(iso)
}

/** Like relativeDateLabel, plus "Besok" because shopping is planned ahead. */
export function shoppingDateLabel(iso: string): string {
  return iso === addDays(todayWib(), 1) ? "Besok" : relativeDateLabel(iso)
}
