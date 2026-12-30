import { useState } from 'react'
import type {
  EventColorKey,
  PlannerEventItem,
  PlannerTaskItem,
} from '../../services/storage/plannerStore'
import { ModalSheet } from '../common/ModalSheet'

export type PlannerFormSavePayload =
  | {
      kind: 'event'
      editingId?: string
      title: string
      startDate: string
      endDate: string
      color: EventColorKey
      notes: string
    }
  | {
      kind: 'task'
      editingId?: string
      title: string
      date: string
    }

interface PlannerItemFormModalProps {
  defaultDate: string
  minDate: string
  initialKind?: 'event' | 'task'
  editEvent?: PlannerEventItem
  editTask?: PlannerTaskItem
  onClose: () => void
  onSave: (payload: PlannerFormSavePayload) => void
  onDeleteEvent?: (id: string) => void
  onDeleteTask?: (id: string) => void
}

const DEFAULT_EVENT_COLOR: EventColorKey = 'emerald'

export function PlannerItemFormModal({
  defaultDate,
  minDate,
  initialKind = 'event',
  editEvent,
  editTask,
  onClose,
  onSave,
  onDeleteEvent,
  onDeleteTask,
}: PlannerItemFormModalProps) {
  const lockedKind = editEvent ? 'event' : editTask ? 'task' : null
  const [kind, setKind] = useState<'event' | 'task'>(lockedKind ?? initialKind)

  const [title, setTitle] = useState(editEvent?.title ?? editTask?.title ?? '')
  const [startDate, setStartDate] = useState(
    editEvent?.startDate ?? editTask?.date ?? defaultDate,
  )
  const [endDate, setEndDate] = useState(editEvent?.endDate ?? defaultDate)
  const [notes, setNotes] = useState(editEvent?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const effectiveMinStart =
    editEvent && editEvent.startDate < minDate
      ? editEvent.startDate
      : editTask && editTask.date < minDate
        ? editTask.date
        : minDate

  const handleSubmit = () => {
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError(`Enter a ${kind === 'event' ? 'event' : 'task'} title.`)
      return
    }

    if (!startDate || startDate < effectiveMinStart) {
      setError('Please pick today or an upcoming date.')
      return
    }

    if (kind === 'event') {
      const finalEnd = !endDate || endDate < startDate ? startDate : endDate
      onSave({
        kind: 'event',
        editingId: editEvent?.id,
        title: cleanTitle,
        startDate,
        endDate: finalEnd,
        color: DEFAULT_EVENT_COLOR,
        notes: notes.trim(),
      })
      return
    }

    onSave({
      kind: 'task',
      editingId: editTask?.id,
      title: cleanTitle,
      date: startDate,
    })
  }

  const sheetTitle = editEvent
    ? 'Edit Event'
    : editTask
      ? 'Edit Task'
      : 'Add to Planner'

  return (
    <ModalSheet title={sheetTitle} onClose={onClose}>
      {!lockedKind && (
        <div className="planner-kind-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'event'}
            className={kind === 'event' ? 'planner-kind-tab active' : 'planner-kind-tab'}
            onClick={() => setKind('event')}
          >
            Event · 9 AM Alert
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'task'}
            className={kind === 'task' ? 'planner-kind-tab active' : 'planner-kind-tab'}
            onClick={() => setKind('task')}
          >
            Task · Home To-Do
          </button>
        </div>
      )}

      <div className="info-callout-box">
        {kind === 'event'
          ? 'Events can span one or multiple days on the calendar and trigger a 9:00 AM notification.'
          : 'Tasks are single-day items with no individual alert—they appear automatically at the top of your Home To-Do list on that day.'}
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="planner-title-input">
          {kind === 'event' ? 'Event Title' : 'Task Title'}
        </label>
        <input
          id="planner-title-input"
          type="text"
          className="form-input"
          placeholder={
            kind === 'event'
              ? 'e.g. Carlsberg selling dates'
              : 'e.g. Review bank statement'
          }
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (error) setError(null)
          }}
        />
      </div>

      {kind === 'event' ? (
        <>
          <div className="form-row-2">
            <div className="form-field">
              <label className="form-label" htmlFor="planner-start-date">
                Start Date
              </label>
              <input
                id="planner-start-date"
                type="date"
                className="form-input"
                min={effectiveMinStart}
                value={startDate}
                onChange={(e) => {
                  const next = e.target.value
                  setStartDate(next)
                  if (endDate < next) setEndDate(next)
                }}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="planner-end-date">
                End Date
              </label>
              <input
                id="planner-end-date"
                type="date"
                className="form-input"
                min={startDate || minDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="planner-notes-input">
              Optional Note
            </label>
            <input
              id="planner-notes-input"
              type="text"
              className="form-input"
              placeholder="e.g. Check my account & family account"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </>
      ) : (
        <div className="form-field">
          <label className="form-label" htmlFor="planner-task-date">
            Scheduled Date (Single Day)
          </label>
          <input
            id="planner-task-date"
            type="date"
            className="form-input"
            min={effectiveMinStart}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
      )}

      {error && <div className="feedback-status-box err">{error}</div>}

      <button type="button" className="primary-cta-btn" onClick={handleSubmit}>
        {editEvent || editTask ? 'Save Changes' : kind === 'event' ? 'Save Event' : 'Save Task'}
      </button>

      {editEvent && onDeleteEvent && (
        <div className="secondary-actions-row">
          <button
            type="button"
            className="secondary-action-btn danger"
            onClick={() => onDeleteEvent(editEvent.id)}
          >
            Delete Event
          </button>
        </div>
      )}

      {editTask && onDeleteTask && (
        <div className="secondary-actions-row">
          <button
            type="button"
            className="secondary-action-btn danger"
            onClick={() => onDeleteTask(editTask.id)}
          >
            Delete Task
          </button>
        </div>
      )}
    </ModalSheet>
  )
}
