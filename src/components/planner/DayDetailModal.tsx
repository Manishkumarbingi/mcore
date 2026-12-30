import { formatReadableDate } from '../../services/notifications/billSchedule'
import type {
  PlannerEventItem,
  PlannerTaskItem,
} from '../../services/storage/plannerStore'
import { ModalSheet } from '../common/ModalSheet'

interface DayDetailModalProps {
  dayYmd: string
  isPastDay: boolean
  events: PlannerEventItem[]
  tasks: PlannerTaskItem[]
  onClose: () => void
  onAddEvent: () => void
  onAddTask: () => void
  onEditEvent: (ev: PlannerEventItem) => void
  onDeleteEvent: (evId: string) => void
  onToggleTask: (taskId: string) => void
  onEditTask: (task: PlannerTaskItem) => void
  onDeleteTask: (taskId: string) => void
}

function formatFullDayHeading(ymd: string): string {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10))
  const dt = new Date(y, m - 1, d)
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt)
}

export function DayDetailModal({
  dayYmd,
  isPastDay,
  events,
  tasks,
  onClose,
  onAddEvent,
  onAddTask,
  onEditEvent,
  onDeleteEvent,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: DayDetailModalProps) {
  const hasAny = events.length > 0 || tasks.length > 0

  return (
    <ModalSheet title={formatFullDayHeading(dayYmd)} onClose={onClose}>
      {!hasAny ? (
        <div className="info-callout-box">
          {isPastDay ? (
            'No events or tasks were scheduled on this past date.'
          ) : (
            <>
              Nothing scheduled on this day yet. Add an <strong>Event</strong> (9:00 AM
              alert) or a <strong>Task</strong> (auto-added to your Home To-Do list on
              this day).
            </>
          )}
        </div>
      ) : (
        <div className="day-items-stack">
          {events.map((ev) => {
            const isMulti = ev.startDate !== ev.endDate
            const dateMeta = isMulti
              ? `${formatReadableDate(ev.startDate)} – ${formatReadableDate(ev.endDate)} · 9:00 AM Alert`
              : 'Event · 9:00 AM Alert'

            return (
              <div key={ev.id} className="day-item-card">
                <div className="day-item-left">
                  <span className="day-event-bar" aria-hidden="true" />
                  <div className="day-item-info">
                    <span className="day-item-title">{ev.title}</span>
                    <span className="day-item-sub">
                      {dateMeta}
                      {ev.notes.trim() ? ` · ${ev.notes.trim()}` : ''}
                    </span>
                  </div>
                </div>

                {!isPastDay && (
                  <div className="day-item-actions">
                    <button
                      type="button"
                      className="pan-mini-btn"
                      onClick={() => onEditEvent(ev)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="pan-mini-btn"
                      onClick={() => onDeleteEvent(ev.id)}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          {tasks.map((task) => (
            <div key={task.id} className="day-item-card">
              <div className="day-item-left">
                <button
                  type="button"
                  className={
                    task.completed ? 'home-todo-checkbox checked' : 'home-todo-checkbox'
                  }
                  disabled={isPastDay}
                  onClick={() => onToggleTask(task.id)}
                  aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'done'}`}
                  style={{ marginTop: '2px' }}
                >
                  {task.completed && (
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
                </button>
                <div className="day-item-info">
                  <span
                    className={
                      task.completed ? 'day-item-title done' : 'day-item-title'
                    }
                  >
                    {task.title}
                  </span>
                  <span className="day-item-sub">Task · Syncs to Home To-Do</span>
                </div>
              </div>

              {!isPastDay && (
                <div className="day-item-actions">
                  <button
                    type="button"
                    className="pan-mini-btn"
                    onClick={() => onEditTask(task)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="pan-mini-btn"
                    onClick={() => onDeleteTask(task.id)}
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!isPastDay && (
        <div className="secondary-actions-row">
          <button type="button" className="secondary-action-btn" onClick={onAddTask}>
            + Add Task
          </button>
          <button type="button" className="primary-cta-btn" onClick={onAddEvent}>
            + Add Event
          </button>
        </div>
      )}
    </ModalSheet>
  )
}
