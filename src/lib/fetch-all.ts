/** Supabase returns at most 1000 rows per request. */
const PAGE_SIZE = 1000

interface PageResult<T> {
  data: T[] | null
  error: unknown
}

/**
 * Requests page after page until one comes back short, so long histories are
 * never cut off at the server's row limit. `page` must apply a stable order
 * (ending in a unique column such as id), or rows can repeat or go missing
 * between pages.
 */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}
