import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Building2,
  Car,
  ChartCandlestick,
  Gem,
  Landmark,
  Package,
  TrendingUp,
  type LucideIcon,
} from "lucide-react"

import { supabase } from "@/lib/supabase"
import type { Asset, AssetKind, AssetValue, AssetWithValue, NetWorthPoint } from "@/types"

const ASSETS_KEY = ["assets"] as const
const NET_WORTH_KEY = ["net-worth"] as const

export function useAssets() {
  return useQuery({
    queryKey: ASSETS_KEY,
    queryFn: async (): Promise<AssetWithValue[]> => {
      const [assets, values] = await Promise.all([
        supabase.from("assets").select("id, name, kind, note, created_at").order("created_at"),
        supabase.from("asset_current_values").select("asset_id, value, date"),
      ])
      if (assets.error) throw assets.error
      if (values.error) throw values.error

      const byAsset = new Map(values.data.map((v) => [v.asset_id as string, v]))
      return (assets.data as Asset[])
        .map((a) => {
          const current = byAsset.get(a.id)
          return { ...a, value: Number(current?.value ?? 0), valueDate: (current?.date as string | undefined) ?? null }
        })
        .sort((a, b) => b.value - a.value)
    },
  })
}

/** Recorded values of one asset, newest first. */
export function useAssetValues(assetId: string | null) {
  return useQuery({
    queryKey: [...ASSETS_KEY, "values", assetId],
    enabled: Boolean(assetId),
    queryFn: async (): Promise<AssetValue[]> => {
      const { data, error } = await supabase
        .from("asset_values")
        .select("id, asset_id, value, date")
        .eq("asset_id", assetId!)
        .order("date", { ascending: false })
      if (error) throw error
      return data.map((v) => ({ ...v, value: Number(v.value) }))
    },
  })
}

function useInvalidateAssets() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ASSETS_KEY })
    qc.invalidateQueries({ queryKey: NET_WORTH_KEY })
  }
}

export interface NewAssetInput {
  name: string
  kind: AssetKind
  note: string | null
  value: number
  date: string
}

/** Creates an asset together with its first value. */
export function useCreateAsset() {
  const invalidate = useInvalidateAssets()
  return useMutation({
    mutationFn: async (input: NewAssetInput) => {
      const { error } = await supabase.rpc("create_asset", {
        p_name: input.name,
        p_kind: input.kind,
        p_note: input.note,
        p_value: input.value,
        p_date: input.date,
      })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useUpdateAsset() {
  const invalidate = useInvalidateAssets()
  return useMutation({
    mutationFn: async ({ id, ...values }: Pick<Asset, "id" | "name" | "kind" | "note">) => {
      const { error } = await supabase.from("assets").update(values).eq("id", id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteAsset() {
  const invalidate = useInvalidateAssets()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("assets").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Records the value on a date; a value already recorded that day is replaced. */
export function useRecordAssetValue() {
  const invalidate = useInvalidateAssets()
  return useMutation({
    mutationFn: async (input: { assetId: string; value: number; date: string }) => {
      const { error } = await supabase
        .from("asset_values")
        .upsert({ asset_id: input.assetId, value: input.value, date: input.date }, { onConflict: "asset_id,date" })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteAssetValue() {
  const invalidate = useInvalidateAssets()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("asset_values").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** Net worth at the end of each of the last `months` months, oldest first. */
export function useNetWorthHistory(months = 12) {
  return useQuery({
    queryKey: [...NET_WORTH_KEY, months],
    queryFn: async (): Promise<NetWorthPoint[]> => {
      const { data, error } = await supabase.rpc("net_worth_history", { p_months: months })
      if (error) throw error
      return (data as Record<string, unknown>[]).map((row) => {
        const n = (key: string) => Number(row[key] ?? 0)
        const point = {
          month_end: row.month_end as string,
          wallets: n("wallets"),
          savings: n("savings"),
          assets: n("assets"),
          receivables: n("receivables"),
          payables: n("payables"),
          loans: n("loans"),
        }
        return {
          ...point,
          total: point.wallets + point.savings + point.assets + point.receivables - point.payables - point.loans,
        }
      })
    },
  })
}

export const assetKinds: { value: AssetKind; label: string; icon: LucideIcon }[] = [
  { value: "gold", label: "Emas", icon: Gem },
  { value: "investment", label: "Reksa dana", icon: TrendingUp },
  { value: "stock", label: "Saham", icon: ChartCandlestick },
  { value: "deposit", label: "Deposito", icon: Landmark },
  { value: "property", label: "Properti", icon: Building2 },
  { value: "vehicle", label: "Kendaraan", icon: Car },
  { value: "other", label: "Lainnya", icon: Package },
]

export function assetKind(kind: AssetKind) {
  return assetKinds.find((k) => k.value === kind) ?? assetKinds[assetKinds.length - 1]
}
