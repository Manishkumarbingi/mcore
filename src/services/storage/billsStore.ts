import { Capacitor } from '@capacitor/core'
import {
  computeNextCycleDueDate,
  evaluateBillReminder,
  getTodayIST,
  type BillItem,
  type BillPaymentRecord,
  type BillsStateSnapshot,
} from '../notifications/billSchedule'
import {
  REMINDER_HOUR,
  fireInstantTestNotification,
  syncScheduledBillNotifications,
} from '../notifications/notificationService'
import { createPersistentStore } from './persistentStore'

export const BILLS_CHANGED_EVENT = 'mcore-bills-changed'

export const billsStore = createPersistentStore<BillsStateSnapshot>({
  storageKey: 'mcore.bills.state.v1',
  backupFilenamePrefix: 'mcore-bills-backup',
  changeEventName: BILLS_CHANGED_EVENT,
  createDefault: () => ({
    bills: [],
    history: [],
    updatedAt: new Date(0).toISOString(),
  }),
  parse: (raw) => {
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
  },
  hasSeedData: (snap) => snap.bills.length > 0 || snap.history.length > 0,
  onSaved: async (snap) => {
    if (Capacitor.isNativePlatform()) {
      await syncScheduledBillNotifications(snap.bills)
    }
  },
})

export function getUrgentBillsCount(bills: BillItem[] = billsStore.load().bills): number {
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
  const finalAmount = amountPaidOverride !== undefined ? amountPaidOverride : target.amount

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

  return billsStore.save({
    bills: nextBills,
    history: [record, ...snapshot.history],
    updatedAt: nowIso,
  })
}

export function undoBillPayment(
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

  return billsStore.save({
    bills: nextBills,
    history: snapshot.history.filter((r) => r.id !== recordId),
    updatedAt: nowIso,
  })
}

export async function checkBrowserPost11AmNotifications(): Promise<void> {
  if (Capacitor.isNativePlatform()) return
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const now = new Date()
  if (now.getHours() < REMINDER_HOUR) return

  const today = getTodayIST(now)
  const snap = billsStore.load()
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
    billsStore.save({
      ...snap,
      bills: updatedBills,
    })
  }
}
