import { useSyncExternalStore } from "react"

import { STORAGE_KEYS } from "@/lib/storage"

/**
 * PIN lock, per device. Only a salted PBKDF2 hash is stored (localStorage),
 * never the PIN. The PIN keeps other people holding the phone out of the open
 * app; the account itself is still protected by the password, and forgetting
 * the PIN only means signing in again.
 */

export const PIN_LENGTH = 6
export const MAX_ATTEMPTS = 5
/** Lock again after the app has been in the background this long. */
export const LOCK_AFTER_MS = 60_000

interface StoredPin {
  /** The account the PIN was set for; another account on this device is not locked by it */
  userId: string
  salt: string
  hash: string
  failed: number
}

const ITERATIONS = 150_000

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
}

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256)
  return toBase64(new Uint8Array(bits))
}

// ---------------------------------------------------------------------------
// Storage with change notifications, so components re-render when it changes
// ---------------------------------------------------------------------------
const listeners = new Set<() => void>()
let cachedRaw: string | null | undefined
let cachedPin: StoredPin | null = null

function read(): StoredPin | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEYS.pin)
  } catch {
    raw = null
  }
  if (raw === cachedRaw) return cachedPin
  cachedRaw = raw
  try {
    const parsed = raw ? (JSON.parse(raw) as StoredPin) : null
    cachedPin = parsed && parsed.hash && parsed.salt && parsed.userId ? parsed : null
  } catch {
    cachedPin = null
  }
  return cachedPin
}

function write(pin: StoredPin | null) {
  try {
    if (pin) localStorage.setItem(STORAGE_KEYS.pin, JSON.stringify(pin))
    else localStorage.removeItem(STORAGE_KEYS.pin)
  } catch {
    // storage blocked: the PIN can't be kept on this device
  }
  listeners.forEach((cb) => cb())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  window.addEventListener("storage", cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", cb)
  }
}

/** Whether this device has a PIN for the given account. */
export function usePinEnabled(userId: string | undefined): boolean {
  const pin = useSyncExternalStore(subscribe, read, () => null)
  return Boolean(userId && pin?.userId === userId)
}

export function isPinEnabled(userId: string | undefined): boolean {
  const pin = read()
  return Boolean(userId && pin?.userId === userId)
}

export async function setPin(userId: string, pin: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  write({ userId, salt: toBase64(salt), hash: await derive(pin, salt), failed: 0 })
}

export function clearPin() {
  write(null)
}

export type PinCheck = { ok: true } | { ok: false; attemptsLeft: number }

/**
 * Checks a PIN and counts wrong tries across reloads. When no tries are left
 * the PIN is removed; the caller then signs the user out.
 */
export async function verifyPin(pin: string): Promise<PinCheck> {
  const stored = read()
  if (!stored) return { ok: true }
  const hash = await derive(pin, fromBase64(stored.salt))
  if (hash === stored.hash) {
    if (stored.failed) write({ ...stored, failed: 0 })
    return { ok: true }
  }
  const failed = stored.failed + 1
  const attemptsLeft = Math.max(0, MAX_ATTEMPTS - failed)
  write(attemptsLeft === 0 ? null : { ...stored, failed })
  return { ok: false, attemptsLeft }
}

// ---------------------------------------------------------------------------
// Locked / unlocked, for this page load. Starts locked: opening the app asks
// for the PIN (when one is set).
// ---------------------------------------------------------------------------
let locked = true
/** Whether the app has been unlocked since this page load (or since sign-out). */
let unlockedOnce = false
const lockListeners = new Set<() => void>()

function setLocked(next: boolean) {
  if (locked === next) return
  locked = next
  lockListeners.forEach((cb) => cb())
}

export function lockApp() {
  setLocked(true)
}

export function unlockApp() {
  unlockedOnce = true
  setLocked(false)
}

/** After sign-out: the next session starts from the full lock screen again. */
export function resetAppLock() {
  unlockedOnce = false
  setLocked(true)
}

export function wasUnlockedOnce(): boolean {
  return unlockedOnce
}

export function useAppLocked(): boolean {
  return useSyncExternalStore(
    (cb) => {
      lockListeners.add(cb)
      return () => lockListeners.delete(cb)
    },
    () => locked,
    () => locked
  )
}
