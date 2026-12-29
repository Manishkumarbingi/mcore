import { Capacitor } from '@capacitor/core'
import { useEffect, useMemo, useState } from 'react'
import { BillAlertsIcon } from '../assets/icons'
import { BillAlertsModal } from '../components/bills/BillAlertsModal'
import { BillCard } from '../components/bills/BillCard'
import { BillDetailModal } from '../components/bills/BillDetailModal'
import { BillFormModal, type BillFormPayload } from '../components/bills/BillFormModal'
import { BillsSummaryStrip } from '../components/bills/BillsSummaryStrip'
import '../components/bills/bills.css'
import { AppHeader } from '../components/common/AppHeader'
import { ToastBanner } from '../components/common/ToastBanner'
import { useAppState } from '../context/AppStateContext'
import { useRouter } from '../router/RouterContext'
import {
  CATEGORY_META,
  computeNextCycleDueDate,
  evaluateBillReminder,
  formatReadableDate,
  getTodayIST,
  type BillItem,
  type BillsStateSnapshot,
} from '../services/notifications/billSchedule'
import {
  fireInstantTestNotification,
  getNotificationPermissionStatus,
  requestBillNotificationPermissions,
  syncScheduledBillNotifications,
} from '../services/notifications/notificationService'
import {
  billsStore,
  markBillAsPaid,
  undoBillPayment,
} from '../services/storage/billsStore'

interface BillAlertsPageProps {
  focusBillId: string | null
}

export function BillAlertsPage({ focusBillId }: BillAlertsPageProps) {
  const { goHome, navigate } = useRouter()
  const { activeModal, openModal, closeModal, showToast } = useAppState()

  const [snapshot, setSnapshot] = useState<BillsStateSnapshot>(() => billsStore.load())
  const [activeTab, setActiveTab] = useState<'schedule' | 'history'>('schedule')
  const [notifEnabled, setNotifEnabled] = useState(false)

  const todayIST = getTodayIST()

  useEffect(() => {
    let mounted = true
    void billsStore.hydrate().then((fresh) => {
      if (mounted) setSnapshot(fresh)
    })
    void getNotificationPermissionStatus().then((granted) => {
      if (mounted) setNotifEnabled(granted)
    })
    return () => {
      mounted = false
    }
  }, [])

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

  // Resolve focused bill from either central modal state OR notification deep-link param
  const detailBillId =
    activeModal?.type === 'bill-detail' ? activeModal.billId : focusBillId
  const detailBill = useMemo(
    () => snapshot.bills.find((b) => b.id === detailBillId) ?? null,
    [snapshot.bills, detailBillId],
  )

  const closeDetailPopup = () => {
    closeModal()
    if (focusBillId) {
      navigate({ page: 'bills', focusBillId: null }, { replace: true })
    }
  }

  const handleSaveBill = async (payload: BillFormPayload) => {
    const nowIso = new Date().toISOString()
    let nextBills: BillItem[]

    if (payload.editingId) {
      nextBills = snapshot.bills.map((b) =>
        b.id === payload.editingId
          ? {
              ...b,
              title: payload.title,
              category: payload.category,
              amountType: payload.amountType,
              amount: payload.amount,
              frequency: payload.frequency,
              customDays: payload.customDays,
              anchorDay: payload.anchorDay,
              dueDate: payload.dueDate,
              accountNote: payload.accountNote,
              completed: payload.frequency === 'one-time' ? b.completed : false,
              lastNotifiedDate: undefined,
              updatedAt: nowIso,
            }
          : b,
      )
    } else {
      const created: BillItem = {
        id: crypto.randomUUID(),
        title: payload.title,
        category: payload.category,
        amountType: payload.amountType,
        amount: payload.amount,
        frequency: payload.frequency,
        customDays: payload.customDays,
        anchorDay: payload.anchorDay,
        dueDate: payload.dueDate,
        accountNote: payload.accountNote,
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      nextBills = [...snapshot.bills, created]
    }

    if (!notifEnabled) {
      const perm = await requestBillNotificationPermissions()
      setNotifEnabled(perm.granted)
    }

    const updated = billsStore.save({ ...snapshot, bills: nextBills })
    setSnapshot(updated)
    closeModal()
    showToast(
      payload.editingId
        ? `Updated "${payload.title}" (11:00 AM alerts synced)`
        : `Added "${payload.title}" (11:00 AM alerts scheduled)`,
    )
  }

  const handleUndo = (recordId: string) => {
    setSnapshot((prev) => undoBillPayment(prev, recordId))
    showToast('Payment undone — previous due date & 11:00 AM alerts restored.')
  }

  const handleMarkPaid = (bill: BillItem, paidAmount: number | null) => {
    const nextPreview =
      bill.frequency === 'one-time'
        ? 'Completed'
        : `Next due ${formatReadableDate(computeNextCycleDueDate(bill))}`

    const updated = markBillAsPaid(snapshot, bill.id, paidAmount)
    setSnapshot(updated)
    closeDetailPopup()

    const newestRecord = updated.history[0]
    showToast(
      `Paid "${bill.title}" · ${nextPreview}`,
      newestRecord
        ? { label: 'Undo', onClick: () => handleUndo(newestRecord.id) }
        : undefined,
    )
  }

  const handleDeleteBill = (bill: BillItem) => {
    const updated = billsStore.save({
      ...snapshot,
      bills: snapshot.bills.filter((b) => b.id !== bill.id),
    })
    setSnapshot(updated)
    closeDetailPopup()
    showToast(`Removed "${bill.title}"`)
  }

  const handleTestAlert = async (bill: BillItem) => {
    const res = await fireInstantTestNotification(bill, (clickedId) => {
      openModal({ type: 'bill-detail', billId: clickedId })
    })
    if (res.ok) setNotifEnabled(true)
    showToast(res.message)
  }

  const handleEnableAndTestAll = async (): Promise<{ ok: boolean; text: string }> => {
    const perm = await requestBillNotificationPermissions()
    setNotifEnabled(perm.granted)
    if (!perm.granted) {
      return { ok: false, text: perm.message }
    }

    const scheduledCount = await syncScheduledBillNotifications(snapshot.bills)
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
      const exists = snapshot.bills.some((b) => b.id === clickedId)
      if (exists) openModal({ type: 'bill-detail', billId: clickedId })
    })

    return {
      ok: true,
      text: Capacitor.isNativePlatform()
        ? `${perm.message} (${scheduledCount} upcoming 11:00 AM alarm(s) queued offline + test alert sent!)`
        : `${perm.message} Test popup sent!`,
    }
  }

  return (
    <div className="module-page" role="region" aria-label="Bill Alerts">
      <AppHeader
        backLabel="Home"
        onBack={goHome}
        title="Bill Alerts"
        Icon={BillAlertsIcon}
        rightSlot={
          <button
            type="button"
            className="toolbar-util-btn"
            onClick={() => openModal({ type: 'bill-settings' })}
            aria-label="11 AM Alerts and Local Backup"
          >
            <span
              className={notifEnabled ? 'push-status-dot connected' : 'push-status-dot'}
              aria-hidden="true"
            />
            <span>11 AM Alerts</span>
          </button>
        }
      />

      <div className="module-scroll-body">
        <BillsSummaryStrip
          urgentCount={summary.urgentCount}
          activeCount={summary.activeCount}
          upcomingTotal={summary.upcomingTotal}
        />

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

          <button
            type="button"
            className="gold-pill-btn"
            onClick={() => openModal({ type: 'bill-form' })}
          >
            <span>+ Add Bill</span>
          </button>
        </div>

        <ToastBanner />

        {activeTab === 'schedule' ? (
          <div className="bills-list">
            {sortedSchedule.length === 0 ? (
              <div className="empty-state-card">
                <BillAlertsIcon size={52} />
                <h2 className="empty-state-title">No Bills Scheduled Yet</h2>
                <p className="empty-state-sub">
                  Stored 100% privately on your device. MCore alerts you at{' '}
                  <strong>11:00 AM</strong> — 3d before, 1d before, due day, next day, and every 3
                  days until marked paid.
                </p>
              </div>
            ) : (
              sortedSchedule.map((bill) => (
                <BillCard
                  key={bill.id}
                  bill={bill}
                  todayIST={todayIST}
                  onSelect={(b) => openModal({ type: 'bill-detail', billId: b.id })}
                />
              ))
            )}
          </div>
        ) : (
          <div className="bills-list">
            {snapshot.history.length === 0 ? (
              <div className="empty-state-card">
                <h2 className="empty-state-title">No Paid Bills Logged Yet</h2>
                <p className="empty-state-sub">
                  Whenever you mark a bill as paid, its cycle date and paid amount appear here with
                  1-tap Undo.
                </p>
              </div>
            ) : (
              snapshot.history.map((rec, index) => {
                const cat = CATEGORY_META[rec.category] ?? CATEGORY_META.other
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
                          {formatReadableDate(rec.paidAt.slice(0, 10))}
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
                          className="toast-action-btn"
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

      {/* Modals driven by central AppStateContext */}
      {detailBill && (
        <BillDetailModal
          key={`${detailBill.id}:${detailBill.dueDate}`}
          bill={detailBill}
          todayIST={todayIST}
          onClose={closeDetailPopup}
          onMarkPaid={handleMarkPaid}
          onTestAlert={(b) => void handleTestAlert(b)}
          onEdit={(b) => {
            if (focusBillId) {
              navigate({ page: 'bills', focusBillId: null }, { replace: true })
            }
            openModal({ type: 'bill-form', bill: b })
          }}
          onDelete={handleDeleteBill}
        />
      )}

      {activeModal?.type === 'bill-form' && (
        <BillFormModal
          initialBill={activeModal.bill}
          onClose={closeModal}
          onSave={handleSaveBill}
        />
      )}

      {activeModal?.type === 'bill-settings' && (
        <BillAlertsModal
          notifEnabled={notifEnabled}
          onClose={closeModal}
          onEnableAndTest={handleEnableAndTestAll}
          onExportBackup={() => billsStore.exportBackupFile(snapshot)}
          onImportBackup={(raw) => {
            const res = billsStore.importBackupJson(raw)
            if (res.ok && res.snapshot) {
              setSnapshot(res.snapshot)
            }
            return { ok: res.ok, message: res.message }
          }}
        />
      )}
    </div>
  )
}
