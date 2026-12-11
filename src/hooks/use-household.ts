import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { supabase } from "@/lib/supabase"
import { useAuth } from "@/providers/auth-context"
import type { Household, HouseholdInvite, HouseholdLogin } from "@/types"

export const HOUSEHOLD_KEY = ["household"] as const

/** The family account this login belongs to. Kept for offline use (see query-client). */
export function useHousehold() {
  const { session } = useAuth()
  const userId = session?.user.id
  return useQuery({
    queryKey: HOUSEHOLD_KEY,
    enabled: Boolean(userId),
    queryFn: async (): Promise<Household> => {
      const { data, error } = await supabase
        .from("household_members")
        .select("household_id, role, member_id")
        .eq("user_id", userId!)
        .maybeSingle()
      if (error) throw error
      // No row yet (account created before the migration ran): its own household.
      return data
        ? { householdId: data.household_id, role: data.role, memberId: data.member_id }
        : { householdId: userId!, role: "owner", memberId: null }
    },
  })
}

export function useHouseholdLogins() {
  return useQuery({
    queryKey: ["household", "logins"],
    queryFn: async (): Promise<HouseholdLogin[]> => {
      const { data, error } = await supabase.rpc("household_logins")
      if (error) throw error
      return data as HouseholdLogin[]
    },
  })
}

/** Unused, unexpired invites (owner only; others get an empty list from RLS). */
export function useHouseholdInvites(enabled: boolean) {
  return useQuery({
    queryKey: ["household", "invites"],
    enabled,
    queryFn: async (): Promise<HouseholdInvite[]> => {
      const { data, error } = await supabase
        .from("household_invites")
        .select("id, code, member_id, expires_at")
        .is("used_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useCreateInvite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (memberId: string | null) => {
      const { data, error } = await supabase.rpc("create_household_invite", { p_member_id: memberId })
      if (error) throw error
      return data as { code: string; expires_at: string }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["household", "invites"] }),
  })
}

export function useDeleteInvite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("household_invites").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["household", "invites"] }),
  })
}

export interface InvitePreview {
  member_name: string | null
  members: string[]
  own_household: boolean
}

export function useInvitePreview(code: string) {
  return useQuery({
    queryKey: ["household", "invite-preview", code],
    enabled: code.length > 0,
    queryFn: async (): Promise<InvitePreview | null> => {
      const { data, error } = await supabase.rpc("get_household_invite", { p_code: code })
      if (error) throw error
      return data as InvitePreview | null
    },
  })
}

/**
 * Joining, leaving, or removing a login changes which family's data this
 * login sees, so every cached query is thrown away.
 */
function useResetAfterSwitch() {
  const qc = useQueryClient()
  return async () => {
    qc.removeQueries()
    await qc.invalidateQueries()
  }
}

export function useAcceptInvite() {
  const reset = useResetAfterSwitch()
  return useMutation({
    mutationFn: async (code: string) => {
      const { error } = await supabase.rpc("accept_household_invite", { p_code: code })
      if (error) throw error
    },
    onSuccess: reset,
  })
}

export function useLeaveHousehold() {
  const reset = useResetAfterSwitch()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("leave_household")
      if (error) throw error
    },
    onSuccess: reset,
  })
}

export function useRemoveLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("remove_household_login", { p_user_id: userId })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["household"] }),
  })
}

export function useSetMyMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (memberId: string | null) => {
      const { error } = await supabase.rpc("set_my_member", { p_member_id: memberId })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["household"] }),
  })
}
