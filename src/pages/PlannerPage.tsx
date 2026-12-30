import { Capacitor } from '@capacitor/core'
import { useEffect, useMemo, useState } from 'react'
import { PlannerIcon } from '../assets/icons'
import { AppHeader } from '../components/common/AppHeader'
import { BackupModalContent } from '../components/common/BackupModalContent'
import { ModalSheet } from '../components/common/ModalSheet'
import { ToastBanner } from '../components/common/ToastBanner'
import { CalendarMonthGrid } from '../components/planner/CalendarMonthGrid'
import { DayDetailModal } from '../components/planner/DayDetailModal'
import {
  PlannerItemFormModal,
  type PlannerFormSavePayload,
} from '../components/planner/PlannerItemFormModal'
import '../components/planner/planner.css'
import { useAppState } from '../context/AppStateContext'
import { useRouter } from '../router/RouterContext'
import { getTodayIST } from '../services/notifications/billSchedule'
import {
  getNotificationPermissionStatus,
  requestBillNotificationPermissions,
} from '../services/notifications/notificationService'
import {
  PLANNER_CHANGED_EVENT,
  getFirstDayOfMonthIST,
  plannerStore,
  type PlannerEventItem,
  type PlannerStateSnapshot,
  type PlannerTaskItem,
} from '../services/storage/plannerStore'

interface PlannerPageProps {
  activeDayYmd: string | null
}

function parseYearMonth(ymOrYmd: string): { year: number; month: number } {
  const [y, m] = ymOrYmd.split('-').map((n) => Number.parseInt(n, 10))
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 12,
  }
}

function formatMonthYearTitle(year: number, month: number): string {
  const dt = new Date(year, month - 1, 1)
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
  }).format(dt)
}

export function PlannerPage({ activeDayYmd }: PlannerPageProps) {
  const { goHome, navigate } = useRouter()
  const { activeModal, openModal, closeModal, showToast } = useAppState()

  const todayIST = getTodayIST()
  const firstOfCurrentMonth = getFirstDayOfMonthIST(todayIST)
  const currentYM = useMemo(() => parseYearMonth(todayIST), [todayIST])

  const [snapshot, setSnapshot] = useState<PlannerStateSnapshot>(() =>
    plannerStore.load(),
  )
  const [viewYM, setViewYM] = useState<{ year: number; month: number }>(() =>
    activeDayYmd && activeDayYmd >= firstOfCurrentMonth
      ? parseYearMonth(activeDayYmd)
      : parseYearMonth(todayIST),
  )

  useEffect(() => {
    let mounted = true
    void plannerStore.hydrate().then((fresh) => {
      if (mounted) setSnapshot(fresh)
    })

    const sync = () => {
      if (mounted) setSnapshot(plannerStore.load())
    }
    window.addEventListener(PLANNER_CHANGED_EVENT, sync)
    return () => {
      mounted = false
      window.removeEventListener(PLANNER_CHANGED_EVENT, sync)
    }
  }, [])

  const isViewingCurrentMonth =
    viewYM.year === currentYM.year && viewYM.month === currentYM.month

  const handleStepMonth = (delta: -1 | 1) => {
    const dt = new Date(viewYM.year, viewYM.month - 1 + delta, 1)
    const nextY = dt.getFullYear()
    const nextM = dt.getMonth() + 1
    // Never navigate before current month (old months are discarded)
    if (
      nextY < currentYM.year ||
      (nextY === currentYM.year && nextM < currentYM.month)
    ) {
      return
    }
    setViewYM({ year: nextY, month: nextM })
  }

  const handleJumpToday = () => {
    setViewYM(currentYM)
    navigate({ page: 'planner', day: todayIST })
  }

  const ensureNotifPermission = async () => {
    if (!Capacitor.isNativePlatform()) return
    const granted = await getNotificationPermissionStatus()
    if (!granted) {
      await requestBillNotificationPermissions()
    }
  }

  const handleSaveItem = async (payload: PlannerFormSavePayload) => {
    const nowIso = new Date().toISOString()

    if (payload.kind === 'event') {
      await ensureNotifPermission()
      let nextEvents: PlannerEventItem[]
      if (payload.editingId) {
        nextEvents = snapshot.events.map((ev) =>
          ev.id === payload.editingId
            ? {
                ...ev,
                title: payload.title,
                startDate: payload.startDate,
                endDate: payload.endDate,
                color: payload.color,
                notes: payload.notes,
                updatedAt: nowIso,
              }
            : ev,
        )
      } else {
        nextEvents = [
          ...snapshot.events,
          {
            id: crypto.randomUUID(),
            title: payload.title,
            startDate: payload.startDate,
            endDate: payload.endDate,
            color: payload.color,
            notes: payload.notes,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ]
      }

      const updated = plannerStore.save({ ...snapshot, events: nextEvents })
      setSnapshot(updated)
      setViewYM(parseYearMonth(payload.startDate))
      closeModal()
      showToast(
        payload.editingId
          ? `Updated event "${payload.title}" (9:00 AM alert synced)`
          : `Added event "${payload.title}" (9:00 AM alert scheduled)`,
      )
      return
    }

    await ensureNotifPermission()
    let nextTasks: PlannerTaskItem[]
    if (payload.editingId) {
      nextTasks = snapshot.tasks.map((t) =>
        t.id === payload.editingId
          ? {
              ...t,
              title: payload.title,
              date: payload.date,
              updatedAt: nowIso,
            }
          : t,
      )
    } else {
      nextTasks = [
        ...snapshot.tasks,
        {
          id: crypto.randomUUID(),
          title: payload.title,
          date: payload.date,
          completed: false,
          completedDate: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]
    }

    const updated = plannerStore.save({ ...snapshot, tasks: nextTasks })
    setSnapshot(updated)
    setViewYM(parseYearMonth(payload.date))
    closeModal()
    showToast(
      payload.editingId
        ? `Updated task "${payload.title}"`
        : `Scheduled task "${payload.title}"`,
    )
  }

  const handleDeleteEvent = (evId: string) => {
    const target = snapshot.events.find((e) => e.id === evId)
    const updated = plannerStore.save({
      ...snapshot,
      events: snapshot.events.filter((e) => e.id !== evId),
    })
    setSnapshot(updated)
    closeModal()
    if (target) {
      showToast(`Deleted event "${target.title}"`)
    }
  }

  const handleDeleteTask = (taskId: string) => {
    const target = snapshot.tasks.find((t) => t.id === taskId)
    const updated = plannerStore.save({
      ...snapshot,
      tasks: snapshot.tasks.filter((t) => t.id !== taskId),
    })
    setSnapshot(updated)
    closeModal()
    if (target) {
      showToast(`Deleted task "${target.title}"`)
    }
  }

  const handleToggleTask = (taskId: string) => {
    const nowIso = new Date().toISOString()
    const updated = plannerStore.save({
      ...snapshot,
      tasks: snapshot.tasks.map((t) => {
        if (t.id !== taskId) return t
        const nextDone = !t.completed
        return {
          ...t,
          completed: nextDone,
          completedDate: nextDone ? todayIST : null,
          updatedAt: nowIso,
        }
      }),
    })
    setSnapshot(updated)
  }

  const defaultAddDate = useMemo(() => {
    if (activeDayYmd && activeDayYmd >= todayIST) {
      return activeDayYmd
    }
    if (isViewingCurrentMonth) {
      return todayIST
    }
    return `${viewYM.year}-${String(viewYM.month).padStart(2, '0')}-01`
  }, [activeDayYmd, isViewingCurrentMonth, todayIST, viewYM])

  const dayEvents = useMemo(() => {
    if (!activeDayYmd) return []
    return snapshot.events.filter(
      (ev) => ev.startDate <= activeDayYmd && ev.endDate >= activeDayYmd,
    )
  }, [activeDayYmd, snapshot.events])

  const dayTasks = useMemo(() => {
    if (!activeDayYmd) return []
    return snapshot.tasks.filter((t) => t.date === activeDayYmd)
  }, [activeDayYmd, snapshot.tasks])

  return (
    <div className="planner-page" role="region" aria-label="Planner">
      <AppHeader
        backLabel="Home"
        onBack={goHome}
        title="Planner"
        Icon={PlannerIcon}
        rightSlot={
          <button
            type="button"
            className="toolbar-util-btn"
            onClick={() => openModal({ type: 'planner-backup' })}
          >
            <span>Backup</span>
          </button>
        }
      />

      <div className="planner-month-bar">
        <div className="planner-month-nav">
          <button
            type="button"
            className="planner-nav-arrow"
            disabled={isViewingCurrentMonth}
            onClick={() => handleStepMonth(-1)}
            aria-label="Previous month"
          >
            ‹
          </button>
          <span className="planner-month-label">
            {formatMonthYearTitle(viewYM.year, viewYM.month)}
          </span>
          <button
            type="button"
            className="planner-nav-arrow"
            onClick={() => handleStepMonth(1)}
            aria-label="Next month"
          >
            ›
          </button>
        </div>

        <button
          type="button"
          className="planner-today-btn"
          onClick={handleJumpToday}
        >
          Today
        </button>
      </div>

      {activeModal === null && (
        <div style={{ padding: '0 0.9rem' }}>
          <ToastBanner />
        </div>
      )}

      <CalendarMonthGrid
        year={viewYM.year}
        month={viewYM.month}
        todayIST={todayIST}
        minSelectableDate={firstOfCurrentMonth}
        events={snapshot.events}
        tasks={snapshot.tasks}
        onSelectDay={(ymd) => navigate({ page: 'planner', day: ymd })}
      />

      <button
        type="button"
        className="planner-fab"
        onClick={() =>
          openModal({
            type: 'planner-item-form',
            defaultDate: defaultAddDate,
            initialKind: 'event',
          })
        }
        aria-label="Add Event or Task"
      >
        +
      </button>

      {activeDayYmd && activeModal === null && (
        <DayDetailModal
          dayYmd={activeDayYmd}
          isPastDay={activeDayYmd < todayIST}
          events={dayEvents}
          tasks={dayTasks}
          onClose={() => navigate({ page: 'planner', day: null }, { replace: true })}
          onAddEvent={() =>
            openModal({
              type: 'planner-item-form',
              defaultDate: activeDayYmd,
              initialKind: 'event',
            })
          }
          onAddTask={() =>
            openModal({
              type: 'planner-item-form',
              defaultDate: activeDayYmd,
              initialKind: 'task',
            })
          }
          onEditEvent={(ev) =>
            openModal({
              type: 'planner-item-form',
              defaultDate: activeDayYmd,
              editEvent: ev,
            })
          }
          onDeleteEvent={handleDeleteEvent}
          onToggleTask={handleToggleTask}
          onEditTask={(task) =>
            openModal({
              type: 'planner-item-form',
              defaultDate: activeDayYmd,
              editTask: task,
            })
          }
          onDeleteTask={handleDeleteTask}
        />
      )}

      {activeModal?.type === 'planner-item-form' && (
        <PlannerItemFormModal
          defaultDate={activeModal.defaultDate}
          minDate={todayIST}
          initialKind={activeModal.initialKind}
          editEvent={activeModal.editEvent}
          editTask={activeModal.editTask}
          onClose={closeModal}
          onSave={(payload) => void handleSaveItem(payload)}
          onDeleteEvent={handleDeleteEvent}
          onDeleteTask={handleDeleteTask}
        />
      )}

      {activeModal?.type === 'planner-backup' && (
        <ModalSheet title="Planner & To-Do Backup" onClose={closeModal}>
          <BackupModalContent
            description="All calendar events, scheduled tasks, and daily to-dos stay 100% private on your phone. Past months and completed yesterday items are auto-cleaned."
            exportLabel="Export Planner JSON"
            onExport={() => plannerStore.exportBackupFile(snapshot)}
            onImportJson={(raw) => {
              const res = plannerStore.importBackupJson(raw)
              if (res.ok && res.snapshot) {
                setSnapshot(res.snapshot)
              }
              return { ok: res.ok, message: res.message }
            }}
          />
        </ModalSheet>
      )}
    </div>
  )
}
