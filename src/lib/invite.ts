import { STORAGE_KEYS } from "@/lib/storage"

/**
 * An invite link opened while signed out survives signing up, confirming the
 * email (which lands on the home page), and signing in: the code is kept on
 * the device and the app returns to the join page afterwards.
 */
export function rememberPendingInvite(pathname: string, search: string) {
  if (pathname !== "/gabung") return
  const code = new URLSearchParams(search).get("kode")
  if (!code) return
  try {
    localStorage.setItem(STORAGE_KEYS.pendingInvite, code)
  } catch {
    // storage blocked: the link has to be opened again after signing in
  }
}

/** Returns and forgets the remembered code. */
export function takePendingInvite(): string | null {
  try {
    const code = localStorage.getItem(STORAGE_KEYS.pendingInvite)
    localStorage.removeItem(STORAGE_KEYS.pendingInvite)
    return code
  } catch {
    return null
  }
}
