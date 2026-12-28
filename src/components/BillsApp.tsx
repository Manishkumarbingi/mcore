import { Capacitor } from '@capacitor/core'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  CATEGORY_META,
  FREQUENCY_LABELS,
  computeNextCycleDueDate,
  evaluateBillReminder,
  formatFrequencyBadge,
  formatINR,
  formatReadableDate,
  getTodayIST,
  type BillAmountType,
  type BillCategory,
  type BillFrequency,
  type BillItem,
  type BillsStateSnapshot,
} from '../utils/billSchedule'
import {
  exportBillsBackupFile,
  hydratePersistentBillsStorage,
  importBillsBackupJson,
  loadBillsSnapshot,
  markBillAsPaid,
  saveBillsSnapshot,
  undoPaymentRecord,
} from '../utils/billStorage'
import {
  fireInstantTestNotification,
  getNotificationPermissionStatus,
  requestBillNotificationPermissions,
  syncScheduledBillNotifications,
} from '../utils/nativeNotifications'
import './BillsApp.css'
import { BillsLogo } from './BillsLogo'

interface BillsAppProps {
  focusBillId: string | null
  onClearFocusBill: () => void
  onBackHome: () => void
}

interface BillFormDraft {
  editingId: string | null
  title: string
  category: BillCategory
  amountType: BillAmountType
  amountInput: string
  frequency: BillFrequency
  customDaysInput: string
  dueDate: string
  accountNote: string
}

function createInitialDraft(bill?: BillItem): BillFormDraft {
  if (bill) {
    return {
      editingId: bill.id,
      title: bill.title,
      category: bill.category,
      amountType: bill.amountType,
      amountInput: bill.amount !== null ? String(bill.amount) : '',
      frequency: bill.frequency,
      customDaysInput: String(bill.customDays ?? 28),
      dueDate: bill.dueDate,
      accountNote: bill.accountNote,
    }
  }

  return {
    editingId: null,
    title: '',
    category: 'credit-card',
    amountType: 'fixed',
    amountInput: '',
    frequency: 'monthly',
    customDaysInput: '28',
    dueDate: getTodayIST(),
    accountNote: '',
  }
}

export function BillsApp({ focusBillId, onClearFocusBill, onBackHome }: BillsAppProps) {
  const [snapshot, setSnapshot] = useState<BillsStateSnapshot>(() => loadBillsSnapshot())
  const [activeTab, setActiveTab] = useState<'schedule' | 'history'>('schedule')

  // Focused bill modal (opens on card tap OR when clicking a notification popup!)
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null)
  const [payAmountOverride, setPayAmountOverride] = useState<{
    billId: string
    value: string
  } | null>(null)

  // Add/Edit bill modal
  const [formOpen, setFormOpen] = useState(false)
  const [draft, setDraft] = useState<BillFormDraft>(() => createInitialDraft())

  // Local Notification & Backup Settings Sheet
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [notifEnabled, setNotifEnabled] = useState(false)
  const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Undo / confirmation toast
  const [toast, setToast] = useState<{ text: string; undoRecordId?: string } | null>(null)

  const todayIST = getTodayIST()
  const isNativeApk = Capacitor.isNativePlatform()

  // Hydrate persistent native storage & check notification permission on mount
  useEffect(() => {
    let active = true
    void hydratePersistentBillsStorage().then((fresh) => {
      if (active) setSnapshot(fresh)
    })
    void getNotificationPermissionStatus().then((granted) => {
      if (active) setNotifEnabled(granted)
    })
    return () => {
      active = false
    }
  }, [])

  const effectiveBillId = selectedBillId ?? focusBillId
  const selectedBill = useMemo(
    () => snapshot.bills.find((b) => b.id === effectiveBillId) ?? null,
    [snapshot.bills, effectiveBillId],
  )

  const payAmountInput =
    payAmountOverride && payAmountOverride.billId === selectedBill?.id
      ? payAmountOverride.value
      : selectedBill?.amount !== null && selectedBill?.amount !== undefined
        ? String(selectedBill.amount)
        : ''

  const openBillPopup = (bill: BillItem) => {
    setSelectedBillId(bill.id)
    setPayAmountOverride({
      billId: bill.id,
      value: bill.amount !== null ? String(bill.amount) : '',
    })
  }

  const closeBillPopup = () => {
    setSelectedBillId(null)
    setPayAmountOverride(null)
    if (focusBillId) {
      onClearFocusBill()
    }
  }

  const sortedSchedule = useMemo(() => {
    return [...snapshot.bills].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1
      return a.dueDate.localeCompare(b.dueDate)
    })
  }, [snapshot.bills])

  const summary = useMemo(() => {
    let urgentCount = 0
    let activeCount = 0
    let upcomingTotal = 0

    for (const bill of snapshot.bills) {
      if (bill.completed) continue
      activeCount += 1
      const ev = evaluateBillReminder(bill, todayIST)
      if (ev.urgency === 'overdue' || ev.urgency === 'today' || ev.daysFromDue >= -3) {
        urgentCount += 1
      }
      if (bill.amount !== null && bill.amount > 0) {
        upcomingTotal += bill.amount
      }
    }

    return { urgentCount, activeCount, upcomingTotal }
  }, [snapshot.bills, todayIST])

  const handleOpenAdd = () => {
    setDraft(createInitialDraft())
    setFormOpen(true)
  }

  const handleOpenEdit = (bill: BillItem) => {
    closeBillPopup()
    setDraft(createInitialDraft(bill))
    setFormOpen(true)
  }

  const handleSaveDraft = async (e: FormEvent) => {
    e.preventDefault()
    const cleanTitle = draft.title.trim()
    if (!cleanTitle || !draft.dueDate) return

    const parsedAmt = draft.amountInput.trim() ? Number.parseFloat(draft.amountInput) : null
    const amount =
      parsedAmt !== null && Number.isFinite(parsedAmt) && parsedAmt >= 0 ? parsedAmt : null
    const dueDayNum = Number.parseInt(draft.dueDate.split('-')[2] ?? '1', 10) || 1
    const customDays = Math.max(1, Number.parseInt(draft.customDaysInput, 10) || 28)
    const nowIso = new Date().toISOString()

    let nextBills: BillItem[]
    if (draft.editingId) {
      nextBills = snapshot.bills.map((b) =>
        b.id === draft.editingId
          ? {
              ...b,
              title: cleanTitle,
              category: draft.category,
              amountType: draft.amountType,
              amount,
              frequency: draft.frequency,
              customDays: draft.frequency === 'custom-days' ? customDays : undefined,
              anchorDay: dueDayNum,
              dueDate: draft.dueDate,
              accountNote: draft.accountNote.trim(),
              completed: draft.frequency === 'one-time' ? b.completed : false,
              lastNotifiedDate: undefined,
              updatedAt: nowIso,
            }
          : b,
      )
    } else {
      const created: BillItem = {
        id: crypto.randomUUID(),
        title: cleanTitle,
        category: draft.category,
        amountType: draft.amountType,
        amount,
        frequency: draft.frequency,
        customDays: draft.frequency === 'custom-days' ? customDays : undefined,
        anchorDay: dueDayNum,
        dueDate: draft.dueDate,
        accountNote: draft.accountNote.trim(),
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      nextBills = [...snapshot.bills, created]
    }

    // Automatically request 11 AM alarm permission the first time a bill is added
    if (!notifEnabled) {
      const perm = await requestBillNotificationPermissions()
      setNotifEnabled(perm.granted)
    }

    const updated = saveBillsSnapshot({
      ...snapshot,
      bills: nextBills,
    })
    setSnapshot(updated)
    setFormOpen(false)
    setToast({
      text: draft.editingId
        ? `Updated "${cleanTitle}" (11:00 AM alerts synced)`
        : `Added "${cleanTitle}" (11:00 AM alerts scheduled)`,
    })
  }

  const handleMarkPaid = (bill: BillItem) => {
    const parsed = payAmountInput.trim() ? Number.parseFloat(payAmountInput) : null
    const overrideAmount =
      parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : bill.amount

    const nextCyclePreview =
      bill.frequency === 'one-time'
        ? 'Completed'
        : `Next due ${formatReadableDate(computeNextCycleDueDate(bill))}`

    const updated = markBillAsPaid(snapshot, bill.id, overrideAmount)
    setSnapshot(updated)
    closeBillPopup()

    const newestRecord = updated.history[0]
    setToast({
      text: `Paid "${bill.title}" · ${nextCyclePreview}`,
      undoRecordId: newestRecord?.id,
    })
  }

  const handleUndo = (recordId: string) => {
    const updated = undoPaymentRecord(snapshot, recordId)
    setSnapshot(updated)
    setToast({ text: 'Payment undone — previous due date & 11:00 AM alerts restored.' })
  }

  const handleDeleteBill = (bill: BillItem) => {
    const updated = saveBillsSnapshot({
      ...snapshot,
      bills: snapshot.bills.filter((b) => b.id !== bill.id),
    })
    setSnapshot(updated)
    closeBillPopup()
    setToast({ text: `Removed "${bill.title}"` })
  }

  const handleSendTestAlert = async (bill: BillItem) => {
    const res = await fireInstantTestNotification(bill, (clickedId) => {
      const target = snapshot.bills.find((b) => b.id === clickedId)
      if (target) openBillPopup(target)
    })
    if (res.ok) setNotifEnabled(true)
    setToast({ text: res.message })
  }

  const handleEnable11AmAlerts = async () => {
    const perm = await requestBillNotificationPermissions()
    setNotifEnabled(perm.granted)

    if (!perm.granted) {
      setSettingsMsg({ ok: false, text: perm.message })
      return
    }

    const scheduledCount = await syncScheduledBillNotifications(snapshot.bills)

    // Also fire a quick test alert so user can immediately test tapping the notification popup
    const sampleBill: BillItem =
      snapshot.bills.find((b) => !b.completed) ?? {
        id: 'demo',
        title: 'Sample Credit Card Bill',
        category: 'credit-card',
        amountType: 'variable',
        amount: 14500,
        accountNote: 'Tap notification to open bill popup',
        frequency: 'monthly',
        anchorDay: 28,
        dueDate: todayIST,
        completed: false,
        createdAt: todayIST,
        updatedAt: todayIST,
      }

    await fireInstantTestNotification(sampleBill, (clickedId) => {
      const found = snapshot.bills.find((b) => b.id === clickedId)
      if (found) openBillPopup(found)
    })

    setSettingsMsg({
      ok: true,
      text: isNativeApk
        ? `${perm.message} (${scheduledCount} upcoming 11:00 AM alarm(s) queued offline + test alert sent!)`
        : `${perm.message} Test popup sent!`,
    })
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const res = importBillsBackupJson(text)
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot)
    }
    setSettingsMsg({ ok: res.ok, text: res.message })
    e.target.value = ''
  }

  return (
    <div className="bills-app" role="region" aria-label="Bills and Reminder Schedule">
      {/* Top Bar */}
      <header className="bills-toolbar">
        <button
          type="button"
          className="inapp-back-btn"
          onClick={onBackHome}
          aria-label="Back to MCore Home"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M12.5 15L7.5 10L12.5 5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Home</span>
        </button>

        <div className="inapp-title-pill">
          <BillsLogo size={20} className="inapp-title-icon" />
          <span className="inapp-title-text">Bills</span>
        </div>

        <button
          type="button"
          className="bills-push-btn"
          onClick={() => {
            setSettingsMsg(null)
            setSettingsOpen(true)
          }}
          aria-label="11 AM Alerts and Local Backup"
        >
          <span
            className={notifEnabled ? 'push-status-dot connected' : 'push-status-dot'}
            aria-hidden="true"
          />
          <span>11 AM Alerts</span>
        </button>
      </header>

      {/* Main Content */}
      <div className="bills-scroll">
        {/* Metrics Strip */}
        <section className="bills-summary-grid" aria-label="Bills summary">
          <div
            className={
              summary.urgentCount > 0 ? 'summary-stat-card urgent' : 'summary-stat-card'
            }
          >
            <span className="summary-stat-label">Due / Soon</span>
            <span className="summary-stat-value">{summary.urgentCount}</span>
          </div>

          <div className="summary-stat-card">
            <span className="summary-stat-label">Active Bills</span>
            <span className="summary-stat-value">{summary.activeCount}</span>
          </div>

          <div className="summary-stat-card">
            <span className="summary-stat-label">Cycle Known ₹</span>
            <span className="summary-stat-value">
              ₹{summary.upcomingTotal.toLocaleString('en-IN')}
            </span>
          </div>
        </section>

        {/* Action Bar: Tabs + Add Bill */}
        <div className="bills-action-bar">
          <div className="bills-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'schedule'}
              className={activeTab === 'schedule' ? 'bills-tab active' : 'bills-tab'}
              onClick={() => setActiveTab('schedule')}
            >
              Schedule ({snapshot.bills.filter((b) => !b.completed).length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={activeTab === 'history' ? 'bills-tab active' : 'bills-tab'}
              onClick={() => setActiveTab('history')}
            >
              History ({snapshot.history.length})
            </button>
          </div>

          <button type="button" className="bills-add-btn" onClick={handleOpenAdd}>
            <span>+ Add Bill</span>
          </button>
        </div>

        {/* Feedback / Undo Toast */}
        {toast && (
          <div className="bills-toast" role="status">
            <span>{toast.text}</span>
            {toast.undoRecordId ? (
              <button
                type="button"
                className="toast-undo-btn"
                onClick={() => handleUndo(toast.undoRecordId!)}
              >
                Undo
              </button>
            ) : (
              <button
                type="button"
                className="toast-undo-btn"
                onClick={() => setToast(null)}
              >
                OK
              </button>
            )}
          </div>
        )}

        {/* Tab 1: Active & Scheduled Bills */}
        {activeTab === 'schedule' && (
          <div className="bills-list">
            {sortedSchedule.length === 0 ? (
              <div className="bills-empty">
                <BillsLogo size={52} />
                <h2 className="bills-empty-title">No Bills Scheduled Yet</h2>
                <p className="bills-empty-sub">
                  Stored 100% privately on your device. MCore alerts you at{' '}
                  <strong>11:00 AM</strong> — 3d before, 1d before, due day, next day, and every 3
                  days until marked paid.
                </p>
              </div>
            ) : (
              sortedSchedule.map((bill) => {
                const ev = evaluateBillReminder(bill, todayIST)
                const cat = CATEGORY_META[bill.category]
                const cardClass = [
                  'bill-card',
                  ev.urgency === 'overdue' ? 'overdue' : '',
                  ev.urgency === 'today' ? 'today' : '',
                  bill.completed ? 'completed' : '',
                ]
                  .filter(Boolean)
                  .join(' ')

                return (
                  <button
                    key={bill.id}
                    type="button"
                    className={cardClass}
                    onClick={() => openBillPopup(bill)}
                  >
                    <div className="bill-card-left">
                      <span className="bill-cat-icon" aria-hidden="true">
                        {cat.emoji}
                      </span>
                      <div className="bill-info">
                        <div className="bill-title-row">
                          <span className="bill-title">{bill.title}</span>
                        </div>
                        <span className="bill-meta-line">
                          {formatFrequencyBadge(bill)} · Due {formatReadableDate(bill.dueDate)}
                          {bill.accountNote ? ` · ${bill.accountNote}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="bill-card-right">
                      <span className="bill-amount">
                        {formatINR(bill.amount, bill.amountType)}
                      </span>
                      <span className={`urgency-pill ${ev.urgency}`}>{ev.badgeText}</span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        )}

        {/* Tab 2: Payment History & Undo */}
        {activeTab === 'history' && (
          <div className="bills-list">
            {snapshot.history.length === 0 ? (
              <div className="bills-empty">
                <h2 className="bills-empty-title">No Paid Bills Logged Yet</h2>
                <p className="bills-empty-sub">
                  Whenever you mark a bill as paid, its cycle date and paid amount appear here with
                  1-tap Undo.
                </p>
              </div>
            ) : (
              snapshot.history.map((rec, index) => {
                const cat = CATEGORY_META[rec.category] ?? CATEGORY_META.other
                const paidDay = rec.paidAt.slice(0, 10)
                return (
                  <div key={rec.id} className="history-card">
                    <div className="bill-card-left">
                      <span className="bill-cat-icon" aria-hidden="true">
                        {cat.emoji}
                      </span>
                      <div className="bill-info">
                        <span className="bill-title">{rec.billTitle}</span>
                        <span className="bill-meta-line">
                          Cycle {formatReadableDate(rec.cycleDueDate)} · Paid{' '}
                          {formatReadableDate(paidDay)}
                        </span>
                      </div>
                    </div>

                    <div className="history-right">
                      <span className="bill-amount">
                        {rec.amountPaid !== null
                          ? `₹${rec.amountPaid.toLocaleString('en-IN')}`
                          : 'Paid'}
                      </span>
                      {index === 0 && (
                        <button
                          type="button"
                          className="toast-undo-btn"
                          onClick={() => handleUndo(rec.id)}
                        >
                          Undo
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {/* ====================================================================
          Modal 1: Bill Alert & Mark as Paid Popup (opened on Card OR Notification Click!)
         ==================================================================== */}
      {selectedBill && (() => {
        const ev = evaluateBillReminder(selectedBill, todayIST)
        const cat = CATEGORY_META[selectedBill.category]
        return (
          <div className="bills-modal-backdrop" onClick={closeBillPopup}>
            <div
              className="bills-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={`About ${selectedBill.title}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-header">
                <span className={`urgency-pill ${ev.urgency}`}>{ev.badgeText}</span>
                <button
                  type="button"
                  className="sheet-close-btn"
                  onClick={closeBillPopup}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              <div>
                <h2 className="sheet-title">
                  {cat.emoji} {selectedBill.title}
                </h2>
              </div>

              <div className="alert-detail-box">
                <div className="alert-detail-row">
                  <span className="alert-detail-key">Due Date</span>
                  <span className="alert-detail-val">
                    {formatReadableDate(selectedBill.dueDate)}
                  </span>
                </div>
                <div className="alert-detail-row">
                  <span className="alert-detail-key">Schedule</span>
                  <span className="alert-detail-val">
                    {formatFrequencyBadge(selectedBill)} ({selectedBill.amountType})
                  </span>
                </div>
                <div className="alert-detail-row">
                  <span className="alert-detail-key">Category</span>
                  <span className="alert-detail-val">{cat.label}</span>
                </div>
                {selectedBill.accountNote && (
                  <div className="alert-detail-row">
                    <span className="alert-detail-key">Account / Note</span>
                    <span className="alert-detail-val">{selectedBill.accountNote}</span>
                  </div>
                )}
              </div>

              <div className="schedule-rule-note">
                <strong>11:00 AM Offline Schedule:</strong> Alerts fire <strong>3d before</strong>,{' '}
                <strong>1d before</strong>, <strong>on due day</strong>, <strong>1d after</strong>,
                and <strong>every 3 days</strong> thereafter until marked paid.
              </div>

              {!selectedBill.completed && (
                <>
                  <div className="form-field">
                    <label className="form-label" htmlFor="pay-amount-field">
                      Amount Paid (₹){' '}
                      {selectedBill.amountType === 'variable'
                        ? '— Variable bill'
                        : '(Optional edit)'}
                    </label>
                    <input
                      id="pay-amount-field"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      placeholder="Enter ₹ amount paid"
                      className="form-input"
                      value={payAmountInput}
                      onChange={(e) =>
                        setPayAmountOverride({
                          billId: selectedBill.id,
                          value: e.target.value,
                        })
                      }
                    />
                  </div>

                  <button
                    type="button"
                    className="pay-now-btn"
                    onClick={() => handleMarkPaid(selectedBill)}
                  >
                    ✓ Mark as Paid
                  </button>
                </>
              )}

              <div className="sheet-secondary-actions">
                <button
                  type="button"
                  className="sheet-sec-btn"
                  onClick={() => void handleSendTestAlert(selectedBill)}
                >
                  🔔 Test Alert
                </button>
                <button
                  type="button"
                  className="sheet-sec-btn"
                  onClick={() => handleOpenEdit(selectedBill)}
                >
                  ✎ Edit
                </button>
                <button
                  type="button"
                  className="sheet-sec-btn danger"
                  onClick={() => handleDeleteBill(selectedBill)}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ====================================================================
          Modal 2: Add / Edit Bill Sheet
         ==================================================================== */}
      {formOpen && (
        <div className="bills-modal-backdrop" onClick={() => setFormOpen(false)}>
          <form
            className="bills-sheet"
            onSubmit={(e) => void handleSaveDraft(e)}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <h2 className="sheet-title">
                {draft.editingId ? 'Edit Bill' : 'Add New Bill'}
              </h2>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setFormOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="bill-title-input">
                Bill Name *
              </label>
              <input
                id="bill-title-input"
                type="text"
                required
                placeholder="e.g. HDFC Credit Card, Electricity, Jio"
                className="form-input"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label className="form-label" htmlFor="bill-cat-select">
                  Category
                </label>
                <select
                  id="bill-cat-select"
                  className="form-select"
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value as BillCategory })
                  }
                >
                  {(Object.keys(CATEGORY_META) as BillCategory[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_META[key].emoji} {CATEGORY_META[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bill-due-input">
                  Due Date *
                </label>
                <input
                  id="bill-due-input"
                  type="date"
                  required
                  className="form-input"
                  value={draft.dueDate}
                  onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="bill-freq-select">
                Billing Cycle
              </label>
              <select
                id="bill-freq-select"
                className="form-select"
                value={draft.frequency}
                onChange={(e) =>
                  setDraft({ ...draft, frequency: e.target.value as BillFrequency })
                }
              >
                {(Object.keys(FREQUENCY_LABELS) as BillFrequency[]).map((freq) => (
                  <option key={freq} value={freq}>
                    {FREQUENCY_LABELS[freq]}
                  </option>
                ))}
              </select>

              {draft.frequency === 'custom-days' && (
                <div style={{ marginTop: '0.45rem' }}>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="3650"
                    className="form-input"
                    placeholder="Repeat every N days (e.g. 28 or 84)"
                    value={draft.customDaysInput}
                    onChange={(e) => setDraft({ ...draft, customDaysInput: e.target.value })}
                  />
                  <div className="preset-chips">
                    {[28, 56, 84, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className="preset-chip"
                        onClick={() => setDraft({ ...draft, customDaysInput: String(d) })}
                      >
                        {d} days
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <span className="form-label">Amount Type</span>
                <div className="segmented-toggle">
                  <button
                    type="button"
                    className={draft.amountType === 'fixed' ? 'seg-btn active' : 'seg-btn'}
                    onClick={() => setDraft({ ...draft, amountType: 'fixed' })}
                  >
                    Fixed ₹
                  </button>
                  <button
                    type="button"
                    className={draft.amountType === 'variable' ? 'seg-btn active' : 'seg-btn'}
                    onClick={() => setDraft({ ...draft, amountType: 'variable' })}
                  >
                    Variable
                  </button>
                </div>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="bill-amt-input">
                  {draft.amountType === 'fixed' ? 'Amount (₹)' : 'Est. / Current ₹'}
                </label>
                <input
                  id="bill-amt-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder={draft.amountType === 'variable' ? 'Optional' : 'e.g. 999'}
                  className="form-input"
                  value={draft.amountInput}
                  onChange={(e) => setDraft({ ...draft, amountInput: e.target.value })}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="bill-note-input">
                Account / Card Hint (Optional)
              </label>
              <input
                id="bill-note-input"
                type="text"
                placeholder="e.g. HDFC •••• 4821 · Pay via CRED"
                className="form-input"
                value={draft.accountNote}
                onChange={(e) => setDraft({ ...draft, accountNote: e.target.value })}
              />
            </div>

            <button type="submit" className="pay-now-btn">
              {draft.editingId ? 'Save Changes' : 'Save Bill Schedule'}
            </button>
          </form>
        </div>
      )}

      {/* ====================================================================
          Modal 3: 100% On-Device 11:00 AM Alerts & Local File Backup
         ==================================================================== */}
      {settingsOpen && (
        <div className="bills-modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div
            className="bills-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Offline Notification and Backup Settings"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <h2 className="sheet-title">11:00 AM Alerts &amp; Privacy</h2>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="schedule-rule-note">
              <strong>100% Private On-Device Storage:</strong> Your billing details never leave your
              phone or touch any server. In the MCore Android app, native OS alarms fire offline at{' '}
              <strong>11:00 AM</strong> (3d before, 1d before, due day, +1d, and every 3d until
              paid) and persist across app updates.
            </div>

            <button
              type="button"
              className="pay-now-btn"
              onClick={() => void handleEnable11AmAlerts()}
            >
              {notifEnabled
                ? '✓ Refresh 11:00 AM Alarms & Send Test Popup'
                : '🔔 Enable 11:00 AM Notifications & Test'}
            </button>

            <div className="sheet-secondary-actions">
              <button
                type="button"
                className="sheet-sec-btn"
                onClick={() => exportBillsBackupFile(snapshot)}
              >
                ⬇ Export Local JSON
              </button>
              <button
                type="button"
                className="sheet-sec-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                ⬆ Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={(e) => void handleImportFile(e)}
              />
            </div>

            {settingsMsg && (
              <div className={settingsMsg.ok ? 'push-feedback-msg ok' : 'push-feedback-msg err'}>
                {settingsMsg.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
