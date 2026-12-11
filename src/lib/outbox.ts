import { errorMessage } from "@/lib/error"
import { deleteReceipt, uploadReceipt } from "@/lib/receipt"
import { supabase } from "@/lib/supabase"
import { saveTransactionGroup } from "@/hooks/use-transactions"
import type { NewTransaction } from "@/types"

/**
 * New transactions recorded without a connection wait here (IndexedDB, so a
 * receipt photo fits too) and are sent once the device is online again.
 * Each one already has its final id, so sending it twice can't create a copy:
 * the second insert hits the primary key and counts as sent.
 */

export interface OutboxItem {
  /** The transaction's id, chosen on the device */
  id: string
  /** The login that recorded it; only that login sends it */
  userId: string
  values: Omit<NewTransaction, "receipt_path">
  /**
   * A purchase split over several categories: one row per part, sharing
   * `values` except category and amount. The first part's id is `id`.
   */
  split?: { splitId: string; parts: OutboxPart[] } | null
  receipt: Blob | null
  /** Set once the photo is uploaded, so a retry doesn't upload it again */
  receiptPath: string | null
  createdAt: string
  /** Why the server refused it (it then stays until the user deletes it) */
  error: string | null
}

export interface OutboxPart {
  id: string
  category_id: string
  amount: number
}

const DB_NAME = "lumbung"
const STORE = "outbox"

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      dbPromise = null
      reject(request.error)
    }
  })
  return dbPromise
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

const listeners = new Set<() => void>()

export function subscribeOutbox(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function notify() {
  listeners.forEach((cb) => cb())
}

export async function listOutbox(): Promise<OutboxItem[]> {
  const items = await run<OutboxItem[]>("readonly", (s) => s.getAll())
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function addToOutbox(item: Omit<OutboxItem, "receiptPath" | "createdAt" | "error">) {
  await run("readwrite", (s) => s.put({ ...item, receiptPath: null, createdAt: new Date().toISOString(), error: null }))
  notify()
}

export async function removeFromOutbox(id: string) {
  const item = await run<OutboxItem | undefined>("readonly", (s) => s.get(id))
  await run("readwrite", (s) => s.delete(id))
  // A photo uploaded for a transaction that will never be sent belongs to nothing.
  if (item?.receiptPath) void deleteReceipt(item.receiptPath)
  notify()
}

async function save(item: OutboxItem) {
  await run("readwrite", (s) => s.put(item))
}

/** Lost connection, as opposed to the server refusing the data. */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true
  const message = (error as { message?: string } | null)?.message ?? ""
  return /failed to fetch|networkerror|network request failed|load failed/i.test(message)
}

/** Worth retrying later: no connection, or a sign-in that still has to be refreshed. */
function isTemporary(error: unknown): boolean {
  if (isNetworkError(error)) return true
  const message = (error as { message?: string } | null)?.message ?? ""
  return /jwt|token/i.test(message)
}

/**
 * True when the last attempt could not send anything although the device
 * reports being online (server unreachable, sign-in not refreshed yet).
 */
let stalled = false

export function isOutboxStalled(): boolean {
  return stalled
}

let flushing: Promise<number> | null = null

/** Sends the waiting transactions of this login. Returns how many were sent. */
export function flushOutbox(userId: string, householdId: string): Promise<number> {
  flushing ??= (async () => {
    let sent = 0
    let blocked = false
    try {
      for (const item of await listOutbox()) {
        if (item.userId !== userId || item.error) continue
        try {
          if (item.receipt && !item.receiptPath) {
            item.receiptPath = await uploadReceipt(householdId, item.receipt)
            await save(item)
          }
          if (item.split) {
            // Saving the same parts again changes nothing, so a lost answer is harmless.
            const { splitId, parts } = item.split
            await saveTransactionGroup(
              [],
              parts.map((p) => ({ ...item.values, ...p, receipt_path: item.receiptPath, split_id: splitId }))
            )
          } else {
            const { error } = await supabase
              .from("transactions")
              .insert({ id: item.id, ...item.values, receipt_path: item.receiptPath })
            // 23505: already inserted by an earlier attempt whose answer got lost.
            if (error && error.code !== "23505") throw error
          }
          await run("readwrite", (s) => s.delete(item.id))
          sent += 1
        } catch (err) {
          if (isTemporary(err)) {
            blocked = true
            break
          }
          await save({ ...item, error: errorMessage(err) })
        }
      }
    } catch {
      blocked = true
    } finally {
      stalled = blocked
      flushing = null
      notify()
    }
    return sent
  })()
  return flushing
}
