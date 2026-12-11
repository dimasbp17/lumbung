import { useInfiniteQuery } from "@tanstack/react-query"

import { supabase } from "@/lib/supabase"
import type { ActivityEntry } from "@/types"

const PAGE_SIZE = 50

/** The activity log, newest first, 50 entries at a time. */
export function useActivityLog() {
  return useInfiniteQuery({
    queryKey: ["activity"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<ActivityEntry[]> => {
      let q = supabase
        .from("activity_log")
        .select("id, member_id, member_name, action, entity, entity_id, old_data, new_data, created_at")
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE)
      if (pageParam) q = q.lt("created_at", pageParam)
      const { data, error } = await q
      if (error) throw error
      return data as ActivityEntry[]
    },
    getNextPageParam: (last) => (last.length === PAGE_SIZE ? last[last.length - 1].created_at : null),
    // Always show the latest changes when the page opens.
    refetchOnMount: "always",
  })
}
