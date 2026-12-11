export interface SplitPartDraft {
  /** Final row id: kept for stored parts, chosen on the device for new ones */
  id: string
  categoryId: string | null
  amount: number
}

/** Total minus the parts: what is still to be divided (negative when the parts are too much). */
export function splitRemainder(total: number, parts: SplitPartDraft[]): number {
  return total - parts.reduce((s, p) => s + p.amount, 0)
}
