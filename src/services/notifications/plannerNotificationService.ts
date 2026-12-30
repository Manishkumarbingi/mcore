import { Capacitor } from '@capacitor/core'
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications'
import { formatReadableDate, getTodayIST } from './billSchedule'
import { PLANNER_NOTIFICATION_ID_MIN } from './notificationService'

export const PLANNER_REMINDER_HOUR = 9
export const PLANNER_REMINDER_MINUTE = 0
const PLANNER_CHANNEL_ID = 'mcore-morning-planner'

let plannerChannelInitialized = false

export type EventColorKey = 'emerald' | 'sky' | 'gold' | 'coral'

export interface PlannerEventItem {
  id: string
  title: string
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD (>= startDate)
  color: EventColorKey
  notes: string
  createdAt: string
  updatedAt: string
}

export interface PlannerTaskItem {
  id: string
  title: string
  /** Single scheduled day YYYY-MM-DD */
  date: string
  completed: boolean
  /** YYYY-MM-DD when checked; stays visible for that day and is deleted once completedDate < todayIST */
  completedDate: string | null
  createdAt: string
  updatedAt: string
}

export interface HomeTodoItem {
  id: string
  title: string
  completed: boolean
  /** YYYY-MM-DD when checked; stays visible for that day and is deleted once completedDate < todayIST */
  completedDate: string | null
  createdAt: string
  updatedAt: string
}

export interface PlannerStateSnapshot {
  events: PlannerEventItem[]
  tasks: PlannerTaskItem[]
  todos: HomeTodoItem[]
  updatedAt: string
}

function hashToPlannerNotificationId(key: string): number {
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return PLANNER_NOTIFICATION_ID_MIN + (Math.abs(hash) % 999_999_000)
}

function parseYMDLocal(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10))
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  }
}

function formatLocalYMD(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function enumerateDatesInclusive(startYmd: string, endYmd: string, maxDays = 60): string[] {
  const { year, month, day } = parseYMDLocal(startYmd)
  const out: string[] = []
  for (let i = 0; i < maxDays; i++) {
    const cur = new Date(year, month - 1, day + i)
    const ymd = formatLocalYMD(cur)
    if (ymd > endYmd) break
    out.push(ymd)
  }
  return out
}

async function ensurePlannerAndroidChannel(): Promise<void> {
  if (plannerChannelInitialized || !Capacitor.isNativePlatform()) return
  try {
    await LocalNotifications.createChannel({
      id: PLANNER_CHANNEL_ID,
      name: 'Morning Plan & Events (9:00 AM)',
      description: '9:00 AM alerts for scheduled calendar events and daily planned tasks',
      importance: 5,
      visibility: 1,
      vibration: true,
    })
    plannerChannelInitialized = true
  } catch {
    // Ignore on platforms without channels
  }
}

/**
 * Schedules 9:00 AM offline Android notifications:
 * 1. Planner Events: triggers at 9:00 AM on the event's active date(s).
 * 2. Planner Tasks: NO individual notification.
 * 3. Daily Todo List Summary: triggers ONE single 9:00 AM notification ONLY on days where
 *    planned/unchecked tasks or todos exist ("Your planned tasks for today are ready").
 */
export async function syncScheduledPlannerNotifications(
  snapshot: PlannerStateSnapshot,
): Promise<number> {
  if (!Capacitor.isNativePlatform()) {
    return 0
  }

  try {
    const perm = await LocalNotifications.checkPermissions()
    if (perm.display !== 'granted') {
      return 0
    }

    await ensurePlannerAndroidChannel()

    const pending = await LocalNotifications.getPending()
    const plannerPending = pending.notifications.filter(
      (n) => n.id >= PLANNER_NOTIFICATION_ID_MIN,
    )
    if (plannerPending.length > 0) {
      await LocalNotifications.cancel({
        notifications: plannerPending.map((n) => ({ id: n.id })),
      })
    }

    const now = new Date()
    const minFutureMs = now.getTime() + 4_000
    const todayIST = getTodayIST(now)
    const toSchedule: LocalNotificationSchema[] = []

    // 1. Schedule 9:00 AM notifications for Planner Events
    for (const ev of snapshot.events) {
      if (ev.endDate < todayIST) continue
      const effectiveStart = ev.startDate < todayIST ? todayIST : ev.startDate
      const activeDays = enumerateDatesInclusive(effectiveStart, ev.endDate, 45)
      const isMultiDay = ev.startDate !== ev.endDate

      for (const dayYmd of activeDays) {
        const { year, month, day } = parseYMDLocal(dayYmd)
        const triggerAt = new Date(
          year,
          month - 1,
          day,
          PLANNER_REMINDER_HOUR,
          PLANNER_REMINDER_MINUTE,
          0,
          0,
        )
        if (triggerAt.getTime() <= minFutureMs) continue

        const title =
          isMultiDay && dayYmd > ev.startDate
            ? `Ongoing Event: ${ev.title}`
            : `Today's Event: ${ev.title}`

        const spanText = isMultiDay
          ? `${formatReadableDate(ev.startDate)} – ${formatReadableDate(ev.endDate)}`
          : formatReadableDate(ev.startDate)

        const body = ev.notes.trim()
          ? `${spanText} · ${ev.notes.trim()}`
          : `Scheduled on your MCore Planner (${spanText}).`

        toSchedule.push({
          id: hashToPlannerNotificationId(`event:${ev.id}:${dayYmd}`),
          title,
          body,
          channelId: PLANNER_CHANNEL_ID,
          smallIcon: 'ic_stat_mcore',
          iconColor: '#D4AF37',
          schedule: {
            at: triggerAt,
            allowWhileIdle: true,
          },
          extra: {
            plannerDate: dayYmd,
          },
        })
      }
    }

    // 2. Schedule 9:00 AM Daily Todo Summary (strictly 1 generic notification when tasks/todos exist)
    const hasUncheckedCarryoverNow =
      snapshot.todos.some((t) => !t.completed) ||
      snapshot.tasks.some((t) => !t.completed && t.date <= todayIST)

    const { year: ty, month: tm, day: td } = parseYMDLocal(todayIST)

    // Evaluate upcoming 30 mornings; re-synced automatically whenever user adds/checks any task or todo
    for (let offset = 0; offset < 30; offset++) {
      const targetDate = new Date(ty, tm - 1, td + offset)
      const targetYmd = formatLocalYMD(targetDate)
      const triggerAt = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate(),
        PLANNER_REMINDER_HOUR,
        PLANNER_REMINDER_MINUTE,
        0,
        0,
      )
      if (triggerAt.getTime() <= minFutureMs) continue

      const hasScheduledTaskOnThatDay = snapshot.tasks.some(
        (t) => !t.completed && t.date === targetYmd,
      )
      // Carryover unchecked todos apply to the next morning(s) until checked off
      const shouldNotifyTodoSummary =
        hasScheduledTaskOnThatDay || (offset <= 3 && hasUncheckedCarryoverNow)

      if (shouldNotifyTodoSummary) {
        toSchedule.push({
          id: hashToPlannerNotificationId(`todo-summary:${targetYmd}`),
          title: "Today's Planned Tasks",
          body: 'Your planned tasks for today are ready on your MCore Home checklist.',
          channelId: PLANNER_CHANNEL_ID,
          smallIcon: 'ic_stat_mcore',
          iconColor: '#D4AF37',
          schedule: {
            at: triggerAt,
            allowWhileIdle: true,
          },
          extra: {
            openHomeTodos: true,
          },
        })
      }
    }

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule })
    }

    return toSchedule.length
  } catch {
    return 0
  }
}
