import { Capacitor } from '@capacitor/core'
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications'
import {
  formatReadableDate,
  getDaysFromDue,
  getTodayIST,
  type BillItem,
} from './billSchedule'
import {
  buildScheduledPlannerNotifications,
  ensurePlannerAndroidChannel,
  type PlannerStateSnapshot,
} from './plannerNotificationService'

export const REMINDER_HOUR = 11
export const REMINDER_MINUTE = 0
const BILLS_CHANNEL_ID = 'mcore-bills-alerts'
/** Bill notification IDs stay strictly < 1_000_000_000; 9 AM Planner/Todo IDs use >= 1_000_000_000 */
export const PLANNER_NOTIFICATION_ID_MIN = 1_000_000_000

let channelInitialized = false

function hashToBillNotificationId(key: string): number {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (Math.abs(hash) % 999_999_000) + 1
}

function parseYMDLocal(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10))
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  }
}

function buildAlertCopyForOffset(
  bill: BillItem,
  offsetDays: number,
): { title: string; body: string } {
  const amountText =
    bill.amount !== null && bill.amount > 0
      ? `₹${bill.amount.toLocaleString('en-IN')}`
      : bill.amountType === 'variable'
        ? 'Variable ₹'
        : ''
  const detailSuffix = [amountText, bill.accountNote].filter(Boolean).join(' · ')

  if (offsetDays < 0) {
    const daysLeft = Math.abs(offsetDays)
    const lead = daysLeft === 1 ? 'Due tomorrow' : `Due in ${daysLeft} days`
    return {
      title: `Upcoming Bill: ${bill.title}`,
      body: detailSuffix
        ? `${lead} (${formatReadableDate(bill.dueDate)}) · ${detailSuffix}`
        : `${lead} (${formatReadableDate(bill.dueDate)}). Tap to view.`,
    }
  }

  if (offsetDays === 0) {
    return {
      title: `Due Today: ${bill.title}`,
      body: detailSuffix
        ? `Bill is due today · ${detailSuffix}`
        : 'Bill is due today. Tap to view & mark paid.',
    }
  }

  if (offsetDays === 1) {
    return {
      title: `Overdue Bill: ${bill.title}`,
      body: detailSuffix
        ? `Missed yesterday — tap to mark paid (${detailSuffix})`
        : 'Missed yesterday — tap to view & mark paid.',
    }
  }

  return {
    title: `Overdue (${offsetDays}d): ${bill.title}`,
    body: detailSuffix
      ? `Overdue by ${offsetDays} days · ${detailSuffix}`
      : `Overdue by ${offsetDays} days — repeating every 3 days until paid.`,
  }
}

function buildNotificationsForBill(bill: BillItem, now: Date): LocalNotificationSchema[] {
  if (bill.completed) return []

  const { year, month, day } = parseYMDLocal(bill.dueDate)
  const todayStr = getTodayIST(now)
  const currentDaysFromDue = getDaysFromDue(bill.dueDate, todayStr)

  const offsets: number[] = [-3, -1, 0, 1]
  const firstK = Math.max(
    1,
    Math.floor(Math.max(0, currentDaysFromDue - 1) / 3) + (currentDaysFromDue > 1 ? 0 : 1),
  )
  for (let i = 0; i < 10; i++) {
    const overdueOffset = 1 + 3 * (firstK + i)
    if (!offsets.includes(overdueOffset)) {
      offsets.push(overdueOffset)
    }
  }

  const scheduled: LocalNotificationSchema[] = []
  const minFutureMs = now.getTime() + 4_000

  for (const offsetDays of offsets) {
    const triggerAt = new Date(
      year,
      month - 1,
      day + offsetDays,
      REMINDER_HOUR,
      REMINDER_MINUTE,
      0,
      0,
    )
    if (triggerAt.getTime() <= minFutureMs) {
      continue
    }

    const copy = buildAlertCopyForOffset(bill, offsetDays)
    scheduled.push({
      id: hashToBillNotificationId(`${bill.id}:${bill.dueDate}:${offsetDays}`),
      title: copy.title,
      body: copy.body,
      channelId: BILLS_CHANNEL_ID,
      smallIcon: 'ic_stat_mcore',
      iconColor: '#D4AF37',
      schedule: {
        at: triggerAt,
        allowWhileIdle: true,
      },
      extra: {
        billId: bill.id,
        offsetDays,
      },
    })
  }

  return scheduled
}

async function ensureAndroidChannel(): Promise<void> {
  if (channelInitialized || !Capacitor.isNativePlatform()) return
  try {
    await LocalNotifications.createChannel({
      id: BILLS_CHANNEL_ID,
      name: 'Bill Reminders (11:00 AM)',
      description: 'Scheduled 11:00 AM alerts for upcoming and overdue bills',
      importance: 5,
      visibility: 1,
      vibration: true,
    })
    channelInitialized = true
  } catch {
    // Ignore on platforms without channels
  }
}

export async function requestBillNotificationPermissions(): Promise<{
  granted: boolean
  exactAlarmState?: string
  message: string
}> {
  if (Capacitor.isNativePlatform()) {
    const perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') {
      return {
        granted: false,
        message:
          'Notification permission denied. Enable notifications for MCore in Android Settings.',
      }
    }

    await ensureAndroidChannel()

    let exactState = 'granted'
    try {
      const exact = await LocalNotifications.checkExactNotificationSetting()
      exactState = exact.exact_alarm
      if (exact.exact_alarm !== 'granted') {
        await LocalNotifications.changeExactNotificationSetting()
      }
    } catch {
      // Older Android versions grant exact alarms automatically via manifest
    }

    return {
      granted: true,
      exactAlarmState: exactState,
      message: '11:00 AM offline Android notifications are active!',
    }
  }

  if (!('Notification' in window)) {
    return { granted: false, message: 'Notifications are not supported in this browser.' }
  }

  const webPerm = await Notification.requestPermission()
  return {
    granted: webPerm === 'granted',
    message:
      webPerm === 'granted'
        ? 'Browser notifications enabled for VS Code testing!'
        : 'Notification permission denied in browser.',
  }
}

export async function getNotificationPermissionStatus(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions()
      return perm.display === 'granted'
    } catch {
      return false
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    return Notification.permission === 'granted'
  }
  return false
}

function readStoredBillsFromLocal(): BillItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem('mcore.bills.state.v1')
    if (!raw) return []
    const parsed = JSON.parse(raw) as { bills?: BillItem[] } | null
    return Array.isArray(parsed?.bills) ? parsed.bills : []
  } catch {
    return []
  }
}

function readStoredPlannerFromLocal(): PlannerStateSnapshot {
  const empty: PlannerStateSnapshot = {
    events: [],
    tasks: [],
    todos: [],
    updatedAt: new Date(0).toISOString(),
  }
  if (typeof window === 'undefined') return empty
  try {
    const raw = window.localStorage.getItem('mcore.planner.state.v1')
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<PlannerStateSnapshot> | null
    if (!parsed || typeof parsed !== 'object') return empty
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : empty.updatedAt,
    }
  } catch {
    return empty
  }
}

// Serialized mutex queue so concurrent hydrate/save calls never interleave cancel + schedule
let notificationSyncMutex: Promise<{ billCount: number; plannerCount: number }> =
  Promise.resolve({ billCount: 0, plannerCount: 0 })

/**
 * Single atomic, mutex-serialized notification synchronizer for all of MCore:
 * Cancels 100% of pending Android alarms (purging any legacy v1.1 orphan IDs) and schedules
 * the exact active 11:00 AM Bill Alerts + 9:00 AM Planner/Todo alerts in one clean pass.
 */
export function syncAllMCoreNotifications(overrides?: {
  bills?: BillItem[]
  plannerSnapshot?: PlannerStateSnapshot
}): Promise<{ billCount: number; plannerCount: number }> {
  const nextRun = notificationSyncMutex.then(async () => {
    if (!Capacitor.isNativePlatform()) {
      return { billCount: 0, plannerCount: 0 }
    }

    try {
      const perm = await LocalNotifications.checkPermissions()
      if (perm.display !== 'granted') {
        return { billCount: 0, plannerCount: 0 }
      }

      await Promise.all([ensureAndroidChannel(), ensurePlannerAndroidChannel()])

      // Cancel ALL pending notifications so legacy v1.1 IDs (>= 1_000_000_000) can never linger or double-fire
      const pending = await LocalNotifications.getPending()
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        })
      }

      const now = new Date()
      const bills = overrides?.bills ?? readStoredBillsFromLocal()
      const plannerSnap = overrides?.plannerSnapshot ?? readStoredPlannerFromLocal()

      const billSchemas: LocalNotificationSchema[] = []
      for (const bill of bills) {
        billSchemas.push(...buildNotificationsForBill(bill, now))
      }

      const plannerSchemas = buildScheduledPlannerNotifications(plannerSnap, now)

      // Deduplicate by notification ID as an extra safety guarantee
      const byId = new Map<number, LocalNotificationSchema>()
      for (const item of [...billSchemas, ...plannerSchemas]) {
        byId.set(item.id, item)
      }

      const combined = Array.from(byId.values())
      if (combined.length > 0) {
        await LocalNotifications.schedule({ notifications: combined })
      }

      return {
        billCount: billSchemas.length,
        plannerCount: plannerSchemas.length,
      }
    } catch {
      return { billCount: 0, plannerCount: 0 }
    }
  })

  notificationSyncMutex = nextRun.catch(() => ({ billCount: 0, plannerCount: 0 }))
  return nextRun
}

export async function syncScheduledBillNotifications(bills: BillItem[]): Promise<number> {
  const counts = await syncAllMCoreNotifications({ bills })
  return counts.billCount
}

export async function fireInstantTestNotification(
  bill: BillItem,
  onWebClickFallback?: (billId: string) => void,
): Promise<{ ok: boolean; message: string }> {
  const perm = await requestBillNotificationPermissions()
  if (!perm.granted) {
    return { ok: false, message: perm.message }
  }

  const today = getTodayIST()
  const daysFromDue = getDaysFromDue(bill.dueDate, today)
  const copy = buildAlertCopyForOffset(bill, daysFromDue)

  if (Capacitor.isNativePlatform()) {
    await ensureAndroidChannel()
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashToBillNotificationId(`test:${bill.id}:${Date.now()}`),
          title: copy.title,
          body: copy.body,
          channelId: BILLS_CHANNEL_ID,
          smallIcon: 'ic_stat_mcore',
          iconColor: '#D4AF37',
          schedule: {
            at: new Date(Date.now() + 1200),
            allowWhileIdle: true,
          },
          extra: {
            billId: bill.id,
          },
        },
      ],
    })
    return {
      ok: true,
      message: 'Alert scheduled in ~1s! Tap the notification popup to open Bill & Mark Paid.',
    }
  }

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg) {
        await reg.showNotification(copy.title, {
          body: copy.body,
          tag: `mcore-bill-${bill.id}`,
          icon: 'pwa-192x192.png',
          badge: 'pwa-192x192.png',
          data: { billId: bill.id },
        })
        return {
          ok: true,
          message: 'Test notification sent! Click the popup to open Bill & Mark Paid.',
        }
      }
    } catch {
      // Fall through to standard Notification
    }
  }

  const n = new Notification(copy.title, {
    body: copy.body,
    icon: 'pwa-192x192.png',
  })
  n.onclick = () => {
    window.focus()
    onWebClickFallback?.(bill.id)
    n.close()
  }
  return {
    ok: true,
    message: 'Test notification shown! Click the popup to open Bill & Mark Paid.',
  }
}

export interface NativeNotificationDeepLinkHandlers {
  onOpenBill: (billId: string) => void
  onOpenPlannerDate?: (ymd: string) => void
  onOpenHomeTodos?: () => void
}

export function registerNativeNotificationClickListener(
  handlers: NativeNotificationDeepLinkHandlers,
): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {}
  }

  const listenerPromise = LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (action) => {
      const extra = action.notification.extra as
        | {
            billId?: string
            plannerDate?: string
            openHomeTodos?: boolean
          }
        | undefined
      if (extra?.billId) {
        handlers.onOpenBill(extra.billId)
      } else if (extra?.plannerDate) {
        handlers.onOpenPlannerDate?.(extra.plannerDate)
      } else if (extra?.openHomeTodos) {
        handlers.onOpenHomeTodos?.()
      }
    },
  )

  return () => {
    void listenerPromise.then((handle) => handle.remove())
  }
}
