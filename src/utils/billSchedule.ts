export type BillCategory =
  | 'credit-card'
  | 'electricity'
  | 'mobile-wifi'
  | 'rent-maint'
  | 'insurance'
  | 'emi-loan'
  | 'subscription'
  | 'other'

export type BillFrequency =
  | 'monthly'
  | 'yearly'
  | 'one-time'
  | 'quarterly'
  | 'half-yearly'
  | 'custom-days'

export type BillAmountType = 'fixed' | 'variable'

export interface BillItem {
  id: string
  title: string
  category: BillCategory
  amountType: BillAmountType
  amount: number | null
  accountNote: string
  frequency: BillFrequency
  /** Used when frequency === 'custom-days' (e.g. 28 or 84 days) */
  customDays?: number
  /** Original day of month (1–31) to preserve across shorter months */
  anchorDay: number
  /** Next active due date in YYYY-MM-DD */
  dueDate: string
  /** True only when a one-time bill has been marked paid */
  completed: boolean
  /** YYYY-MM-DD of the most recent notification sent for the current cycle */
  lastNotifiedDate?: string
  createdAt: string
  updatedAt: string
}

export interface BillPaymentRecord {
  id: string
  billId: string
  billTitle: string
  category: BillCategory
  cycleDueDate: string
  previousCompleted: boolean
  paidAt: string
  amountPaid: number | null
}

export interface BillsStateSnapshot {
  bills: BillItem[]
  history: BillPaymentRecord[]
  updatedAt: string
}

export const CATEGORY_META: Record<
  BillCategory,
  { label: string; shortLabel: string; emoji: string }
> = {
  'credit-card': { label: 'Credit Card', shortLabel: 'Card', emoji: '💳' },
  electricity: { label: 'Electricity & Utility', shortLabel: 'Utility', emoji: '⚡' },
  'mobile-wifi': { label: 'Mobile & Broadband', shortLabel: 'Telecom', emoji: '📱' },
  'rent-maint': { label: 'Rent & Maintenance', shortLabel: 'Housing', emoji: '🏠' },
  insurance: { label: 'Insurance', shortLabel: 'Insurance', emoji: '🛡️' },
  'emi-loan': { label: 'EMI & Loan', shortLabel: 'EMI', emoji: '🏦' },
  subscription: { label: 'Subscription', shortLabel: 'Sub', emoji: '🔁' },
  other: { label: 'Other Bill', shortLabel: 'Other', emoji: '🧾' },
}

export const FREQUENCY_LABELS: Record<BillFrequency, string> = {
  monthly: 'Monthly',
  yearly: 'Yearly',
  'one-time': 'One-Time',
  quarterly: 'Quarterly (3m)',
  'half-yearly': 'Half-Yearly (6m)',
  'custom-days': 'Custom Days',
}

export function formatFrequencyBadge(bill: Pick<BillItem, 'frequency' | 'customDays'>): string {
  if (bill.frequency === 'custom-days') {
    return `Every ${bill.customDays ?? 28}d`
  }
  return FREQUENCY_LABELS[bill.frequency]
}

export function getTodayIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

function parseYMD(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10))
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  }
}

function toUtcMidnightMs(ymd: string): number {
  const { year, month, day } = parseYMD(ymd)
  return Date.UTC(year, month - 1, day)
}

function formatYMD(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0')
  const m = String(month).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate()
}

/**
 * Positive when `todayStr` is AFTER `dueDate` (i.e. overdue by N days).
 * Zero when `todayStr === dueDate` (due today).
 * Negative when `todayStr` is BEFORE `dueDate` (e.g. -3 means 3 days before due date).
 */
export function getDaysFromDue(dueDate: string, todayStr: string = getTodayIST()): number {
  const diffMs = toUtcMidnightMs(todayStr) - toUtcMidnightMs(dueDate)
  return Math.round(diffMs / 86_400_000)
}

export type BillUrgency = 'overdue' | 'today' | 'soon' | 'upcoming' | 'completed'

export interface BillReminderEvaluation {
  daysFromDue: number
  urgency: BillUrgency
  /** True on exact reminder schedule days: -3, -1, 0, +1, +4, +7, +10... */
  isScheduledNotificationDay: boolean
  badgeText: string
  notificationTitle: string
  notificationBody: string
}

/**
 * Exact MCore reminder schedule:
 * - 3 days before due date (-3)
 * - 1 day before due date (-1)
 * - On the billing/due day (0)
 * - Next day after due date (+1)
 * - Continuous every 3 days after that (+4, +7, +10, ...) until marked Paid
 */
export function evaluateBillReminder(
  bill: BillItem,
  todayStr: string = getTodayIST(),
): BillReminderEvaluation {
  if (bill.completed) {
    return {
      daysFromDue: 0,
      urgency: 'completed',
      isScheduledNotificationDay: false,
      badgeText: 'Paid',
      notificationTitle: `${bill.title} — Paid`,
      notificationBody: 'This bill is already marked as paid.',
    }
  }

  const daysFromDue = getDaysFromDue(bill.dueDate, todayStr)
  const amountText =
    bill.amount !== null && bill.amount > 0
      ? `₹${bill.amount.toLocaleString('en-IN')}`
      : bill.amountType === 'variable'
        ? 'Variable amount'
        : ''
  const detailSuffix = [amountText, bill.accountNote].filter(Boolean).join(' · ')

  const isScheduledNotificationDay =
    daysFromDue === -3 ||
    daysFromDue === -1 ||
    daysFromDue === 0 ||
    (daysFromDue >= 1 && (daysFromDue - 1) % 3 === 0)

  if (daysFromDue > 0) {
    const dayWord = daysFromDue === 1 ? '1 day' : `${daysFromDue} days`
    const badgeText = daysFromDue === 1 ? 'Overdue · 1d' : `Overdue · ${daysFromDue}d`
    const prefix =
      daysFromDue === 1
        ? 'Missed yesterday — please mark paid if settled'
        : `Overdue by ${dayWord} — repeating every 3 days until paid`
    return {
      daysFromDue,
      urgency: 'overdue',
      isScheduledNotificationDay,
      badgeText,
      notificationTitle: `Overdue Bill: ${bill.title}`,
      notificationBody: detailSuffix ? `${prefix} (${detailSuffix})` : prefix,
    }
  }

  if (daysFromDue === 0) {
    return {
      daysFromDue,
      urgency: 'today',
      isScheduledNotificationDay,
      badgeText: 'Due Today',
      notificationTitle: `Due Today: ${bill.title}`,
      notificationBody: detailSuffix
        ? `Bill is due today · ${detailSuffix}`
        : 'Bill is due today. Tap to view & mark paid.',
    }
  }

  const daysLeft = Math.abs(daysFromDue)
  if (daysLeft <= 3) {
    const badgeText = daysLeft === 1 ? 'Due Tomorrow' : `In ${daysLeft} days`
    const lead = daysLeft === 1 ? 'Due tomorrow' : `Due in ${daysLeft} days`
    return {
      daysFromDue,
      urgency: 'soon',
      isScheduledNotificationDay,
      badgeText,
      notificationTitle: `Upcoming Bill: ${bill.title}`,
      notificationBody: detailSuffix
        ? `${lead} (${formatReadableDate(bill.dueDate)}) · ${detailSuffix}`
        : `${lead} (${formatReadableDate(bill.dueDate)})`,
    }
  }

  return {
    daysFromDue,
    urgency: 'upcoming',
    isScheduledNotificationDay: false,
    badgeText: `In ${daysLeft}d`,
    notificationTitle: `Bill Reminder: ${bill.title}`,
    notificationBody: `Due on ${formatReadableDate(bill.dueDate)}`,
  }
}

export function computeNextCycleDueDate(bill: BillItem): string {
  const { year, month, day } = parseYMD(bill.dueDate)
  const anchor = bill.anchorDay || day

  if (bill.frequency === 'one-time') {
    return bill.dueDate
  }

  if (bill.frequency === 'custom-days') {
    const step = Math.max(1, bill.customDays ?? 28)
    const nextUtc = new Date(Date.UTC(year, month - 1, day + step))
    return formatYMD(
      nextUtc.getUTCFullYear(),
      nextUtc.getUTCMonth() + 1,
      nextUtc.getUTCDate(),
    )
  }

  let monthsToAdd = 1
  if (bill.frequency === 'quarterly') monthsToAdd = 3
  else if (bill.frequency === 'half-yearly') monthsToAdd = 6
  else if (bill.frequency === 'yearly') monthsToAdd = 12

  const totalMonths = (year * 12 + (month - 1)) + monthsToAdd
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = (totalMonths % 12) + 1
  const clampedDay = Math.min(anchor, daysInMonth(nextYear, nextMonth))

  return formatYMD(nextYear, nextMonth, clampedDay)
}

export function formatReadableDate(ymd: string): string {
  const { year, month, day } = parseYMD(ymd)
  const utcDate = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate)
}

export function formatINR(amount: number | null, amountType: BillAmountType = 'fixed'): string {
  if (amount === null || Number.isNaN(amount)) {
    return amountType === 'variable' ? 'Variable ₹' : '—'
  }
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}
