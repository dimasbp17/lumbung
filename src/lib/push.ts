import { useCallback, useEffect, useState } from "react"

import { supabase } from "@/lib/supabase"

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

export type PushState =
  /** Built without a VAPID key, or the browser has no push support */
  | "unavailable"
  /** iPhone/iPad: push only works after "Add to Home Screen" */
  | "needs-install"
  | "denied"
  | "off"
  | "on"

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
}

function supported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

async function readState(): Promise<PushState> {
  if (!VAPID_PUBLIC_KEY) return "unavailable"
  if (!supported()) return isIos() && !isStandalone() ? "needs-install" : "unavailable"
  if (Notification.permission === "denied") return "denied"
  if (Notification.permission !== "granted") return "off"
  const subscription = await currentSubscription()
  if (!subscription) return "off"
  // The browser may hold a subscription that this login never saved (another
  // account turned it on). Saving again moves it to this login.
  const { count } = await supabase
    .from("push_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("endpoint", subscription.endpoint)
  return count ? "on" : "off"
}

export async function enablePush(): Promise<void> {
  if (!VAPID_PUBLIC_KEY) throw new Error("Pengingat belum diaktifkan untuk aplikasi ini.")
  const permission = await Notification.requestPermission()
  if (permission !== "granted") {
    throw new Error("Izin notifikasi ditolak. Izinkan notifikasi untuk Lumbung di pengaturan browser.")
  }
  const registration = await navigator.serviceWorker.ready
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY),
    }))
  const json = subscription.toJSON()
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: subscription.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
  })
  if (error) throw error
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint)
  if (error) throw error
  await subscription.unsubscribe()
}

export function usePushState() {
  const [state, setState] = useState<PushState | null>(null)
  const refresh = useCallback(() => {
    readState()
      .then(setState)
      .catch(() => setState("unavailable"))
  }, [])
  useEffect(refresh, [refresh])
  return { state, refresh }
}
