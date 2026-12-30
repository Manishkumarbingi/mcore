import { Capacitor } from '@capacitor/core'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { getTodayIST } from '../../services/notifications/billSchedule'
import {
  getNotificationPermissionStatus,
  requestBillNotificationPermissions,
} from '../../services/notifications/notificationService'
import {
  PLANNER_CHANGED_EVENT,
  buildUnifiedTodayChecklist,
  plannerStore,
  type PlannerStateSnapshot,
  type UnifiedTodayChecklistRow,
} from '../../services/storage/plannerStore'

export function HomeTodoSection() {
  const [snapshot, setSnapshot] = useState<PlannerStateSnapshot>(() =>
    plannerStore.load(),
  )
  const [draftTitle, setDraftTitle] = useState('')
  const todayIST = getTodayIST()

  useEffect(() => {
    const sync = () => {
      setSnapshot(plannerStore.load())
    }
    window.addEventListener(PLANNER_CHANGED_EVENT, sync)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener(PLANNER_CHANGED_EVENT, sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  const rows = useMemo(
    () => buildUnifiedTodayChecklist(snapshot, todayIST),
    [snapshot, todayIST],
  )

  const remainingCount = useMemo(
    () => rows.filter((r) => !r.completed).length,
    [rows],
  )

  const ensureMorningNotifPermissionIfNeeded = async () => {
    if (!Capacitor.isNativePlatform()) return
    const granted = await getNotificationPermissionStatus()
    if (!granted) {
      await requestBillNotificationPermissions()
    }
  }

  const handleAddTodo = async (e: FormEvent) => {
    e.preventDefault()
    const clean = draftTitle.trim()
    if (!clean) return

    setDraftTitle('')
    await ensureMorningNotifPermissionIfNeeded()

    const nowIso = new Date().toISOString()
    const updated = plannerStore.save({
      ...snapshot,
      todos: [
        ...snapshot.todos,
        {
          id: crypto.randomUUID(),
          title: clean,
          completed: false,
          completedDate: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ],
    })
    setSnapshot(updated)
  }

  const handleToggleRow = (row: UnifiedTodayChecklistRow) => {
    const nowIso = new Date().toISOString()
    const nextCompleted = !row.completed

    if (row.origin === 'planner-task') {
      const updated = plannerStore.save({
        ...snapshot,
        tasks: snapshot.tasks.map((t) =>
          t.id === row.id
            ? {
                ...t,
                completed: nextCompleted,
                completedDate: nextCompleted ? todayIST : null,
                updatedAt: nowIso,
              }
            : t,
        ),
      })
      setSnapshot(updated)
      return
    }

    const updated = plannerStore.save({
      ...snapshot,
      todos: snapshot.todos.map((t) =>
        t.id === row.id
          ? {
              ...t,
              completed: nextCompleted,
              completedDate: nextCompleted ? todayIST : null,
              updatedAt: nowIso,
            }
          : t,
      ),
    })
    setSnapshot(updated)
  }

  const handleDeleteRow = (row: UnifiedTodayChecklistRow) => {
    if (row.origin === 'planner-task') {
      const updated = plannerStore.save({
        ...snapshot,
        tasks: snapshot.tasks.filter((t) => t.id !== row.id),
      })
      setSnapshot(updated)
      return
    }

    const updated = plannerStore.save({
      ...snapshot,
      todos: snapshot.todos.filter((t) => t.id !== row.id),
    })
    setSnapshot(updated)
  }

  return (
    <section className="home-todos-section" aria-labelledby="home-todos-heading">
      <div className="section-header">
        <div className="section-title-group">
          <span className="section-accent-bar" aria-hidden="true" />
          <h2 id="home-todos-heading" className="section-title">
            To-Do
          </h2>
        </div>

        {rows.length > 0 && (
          <span className="todo-status-pill">
            {remainingCount === 0 ? 'All Done' : `${remainingCount} Pending`}
          </span>
        )}
      </div>

      <div className="home-todos-card">
        <form className="home-todo-add-form" onSubmit={(e) => void handleAddTodo(e)}>
          <input
            type="text"
            className="home-todo-input"
            placeholder="Add a task…"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            aria-label="Add a to-do item"
          />
          <button
            type="submit"
            className="home-todo-add-btn"
            disabled={!draftTitle.trim()}
            aria-label="Add task"
          >
            +
          </button>
        </form>

        {rows.length === 0 ? (
          <p className="home-todo-empty">No tasks for today.</p>
        ) : (
          <div className="home-todo-list">
            {rows.map((row) => (
              <div
                key={`${row.origin}:${row.id}`}
                className={row.completed ? 'home-todo-row checked' : 'home-todo-row'}
              >
                <button
                  type="button"
                  className="home-todo-check-trigger"
                  onClick={() => handleToggleRow(row)}
                  role="checkbox"
                  aria-checked={row.completed}
                >
                  <span
                    className={
                      row.completed ? 'home-todo-checkbox checked' : 'home-todo-checkbox'
                    }
                    aria-hidden="true"
                  >
                    {row.completed && (
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M3.2 8.3L6.4 11.5L12.8 4.8"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className="home-todo-text">{row.title}</span>
                </button>

                <button
                  type="button"
                  className="home-todo-del-btn"
                  onClick={() => handleDeleteRow(row)}
                  aria-label={`Delete "${row.title}"`}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
