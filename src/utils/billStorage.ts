import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import {
  computeNextCycleDueDate,
  evaluateBillReminder,
  getTodayIST,
  type BillItem,
  type BillPaymentRecord,
  type BillsStateSnapshot,
} from './billSchedule'
import {
  REMINDER_HOUR,
  fireInstantTestNotification,
  syncScheduledBillNotifications,
} from './nativeNotifications'

const STORAGE_KEY = 'mcore.bills.state.v1'

function createEmptySnapshot(): BillsStateSnapshot {
  return {
    bills: [],
    history: [],
    updatedAt: new Date(0).toISOString(),
  }
}

function parseSnapshotJson(raw: string | null): BillsStateSnapshot | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<BillsStateSnapshot>
    if (!Array.isArray(parsed.bills)) return null
    return {
      bills: parsed.bills,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function loadBillsSnapshot(): BillsStateSnapshot {
  if (typeof window === 'undefined') return createEmptySnapshot()
  return parseSnapshotJson(window.localStorage.getItem(STORAGE_KEY)) ?? createEmptySnapshot()
}

/**
 * Hydrates from Android Native SharedPreferences (`@capacitor/preferences`) on app launch
 * so data persists 100% across APK updates, RAM clears, and WebView cache resets,
 * and refreshes the rolling 11:00 AM offline alarm schedule.
 */
export async function hydratePersistentBillsStorage(): Promise<BillsStateSnapshot> {
  const local = loadBillsSnapshot()

  if (!Capacitor.isNativePlatform()) {
    return local
  }

  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY })
    const nativeSnap = parseSnapshotJson(value)

    if (nativeSnap) {
      const nativeTime = Date.parse(nativeSnap.updatedAt)
      const localTime = Date.parse(local.updatedAt)

      if (nativeTime >= localTime) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nativeSnap))
        window.dispatchEvent(new CustomEvent('mcore-bills-changed'))
        await syncScheduledBillNotifications(nativeSnap.bills)
        return nativeSnap
      }
    }

    // Seed native SharedPreferences if localStorage had newer initial data
    if (local.bills.length > 0 || local.history.length > 0) {
      await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(local) })
      await syncScheduledBillNotifications(local.bills)
    }
  } catch {
    // Continue safely with local snapshot
  }

  return local
}

export function saveBillsSnapshot(snapshot: BillsStateSnapshot): BillsStateSnapshot {
  const stamped: BillsStateSnapshot = {
    ...snapshot,
    updatedAt: new Date().toISOString(),
  }

  const serialized = JSON.stringify(stamped)

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, serialized)
    window.dispatchEvent(new CustomEvent('mcore-bills-changed'))
  }

  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key: STORAGE_KEY, value: serialized })
    void syncScheduledBillNotifications(stamped.bills)
  }

  return stamped
}

export function getUrgentBillsCount(bills: BillItem[] = loadBillsSnapshot().bills): number {
  const today = getTodayIST()
  let count = 0
  for (const bill of bills) {
    if (bill.completed) continue
    const ev = evaluateBillReminder(bill, today)
    if (ev.urgency === 'overdue' || ev.urgency === 'today' || ev.daysFromDue === -1) {
      count += 1
    }
  }
  return count
}

export function markBillAsPaid(
  snapshot: BillsStateSnapshot,
  billId: string,
  amountPaidOverride?: number | null,
): BillsStateSnapshot {
  const target = snapshot.bills.find((b) => b.id === billId)
  if (!target) return snapshot

  const nowIso = new Date().toISOString()
  const finalAmount =
    amountPaidOverride !== undefined ? amountPaidOverride : target.amount

  const record: BillPaymentRecord = {
    id: crypto.randomUUID(),
    billId: target.id,
    billTitle: target.title,
    category: target.category,
    cycleDueDate: target.dueDate,
    previousCompleted: target.completed,
    paidAt: nowIso,
    amountPaid: finalAmount,
  }

  const nextBills = snapshot.bills.map((b) => {
    if (b.id !== billId) return b
    if (b.frequency === 'one-time') {
      return {
        ...b,
        amount: finalAmount,
        completed: true,
        updatedAt: nowIso,
      }
    }
    return {
      ...b,
      dueDate: computeNextCycleDueDate(b),
      lastNotifiedDate: undefined,
      completed: false,
      updatedAt: nowIso,
    }
  })

  return saveBillsSnapshot({
    bills: nextBills,
    history: [record, ...snapshot.history],
    updatedAt: nowIso,
  })
}

export function undoPaymentRecord(
  snapshot: BillsStateSnapshot,
  recordId: string,
): BillsStateSnapshot {
  const record = snapshot.history.find((r) => r.id === recordId)
  if (!record) return snapshot

  const nowIso = new Date().toISOString()
  const nextBills = snapshot.bills.map((b) => {
    if (b.id !== record.billId) return b
    return {
      ...b,
      dueDate: record.cycleDueDate,
      completed: record.previousCompleted,
      lastNotifiedDate: undefined,
      updatedAt: nowIso,
    }
  })

  return saveBillsSnapshot({
    bills: nextBills,
    history: snapshot.history.filter((r) => r.id !== recordId),
    updatedAt: nowIso,
  })
}

export function exportBillsBackupFile(snapshot: BillsStateSnapshot): void {
  const payload = JSON.stringify(snapshot, null, 2)
  const blob = new Blob([payload], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `mcore-bills-backup-${getTodayIST()}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function importBillsBackupJson(rawJson: string): {
  ok: boolean
  snapshot?: BillsStateSnapshot
  message: string
} {
  const parsed = parseSnapshotJson(rawJson)
  if (!parsed) {
    return { ok: false, message: 'Invalid backup JSON file.' }
  }
  const saved = saveBillsSnapshot(parsed)
  return {
    ok: true,
    snapshot: saved,
    message: `Restored ${saved.bills.length} bill(s) and ${saved.history.length} payment record(s).`,
  }
}

/**
 * Browser-mode fallback check (only runs when testing in non-native browser at/after 11:00 AM).
 * On Android APK, native AlarmManager handles 11:00 AM notifications directly offline.
 */
export async function checkBrowserPost11AmNotifications(): Promise<void> {
  if (Capacitor.isNativePlatform()) return
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const now = new Date()
  if (now.getHours() < REMINDER_HOUR) return

  const today = getTodayIST(now)
  const snap = loadBillsSnapshot()
  let mutated = false

  const updatedBills = [...snap.bills]
  for (let i = 0; i < updatedBills.length; i++) {
    const bill = updatedBills[i]
    if (bill.completed || bill.lastNotifiedDate === today) continue

    const ev = evaluateBillReminder(bill, today)
    if (ev.isScheduledNotificationDay) {
      await fireInstantTestNotification(bill)
      updatedBills[i] = { ...bill, lastNotifiedDate: today }
      mutated = true
    }
  }

  if (mutated) {
    saveBillsSnapshot({
      ...snap,
      bills: updatedBills,
    })
  }
}
