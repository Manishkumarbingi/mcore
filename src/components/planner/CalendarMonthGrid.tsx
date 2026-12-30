import { useMemo } from 'react'
import type {
  PlannerEventItem,
  PlannerTaskItem,
} from '../../services/storage/plannerStore'

interface CalendarMonthGridProps {
  year: number
  month: number // 1..12
  todayIST: string
  minSelectableDate: string
  events: PlannerEventItem[]
  tasks: PlannerTaskItem[]
  onSelectDay: (ymd: string) => void
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const MAX_VISIBLE_CHIPS = 3

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function formatYMD(y: number, m: number, d: number): string {
  const dt = new Date(y, m - 1, d)
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`
}

interface DayCellDescriptor {
  ymd: string
  dayNum: number
  inActiveMonth: boolean
  dayOfWeek: number // 0..6
  isLastRow: boolean
}

export function CalendarMonthGrid({
  year,
  month,
  todayIST,
  minSelectableDate,
  events,
  tasks,
  onSelectDay,
}: CalendarMonthGridProps) {
  const cells = useMemo((): DayCellDescriptor[] => {
    const firstDow = new Date(year, month - 1, 1).getDay()
    const daysInMonth = new Date(year, month, 0).getDate()
    const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7
    const lastRowStart = totalCells - 7

    const list: DayCellDescriptor[] = []
    for (let i = 0; i < totalCells; i++) {
      const offset = i - firstDow + 1
      const dt = new Date(year, month - 1, offset)
      list.push({
        ymd: formatYMD(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()),
        dayNum: dt.getDate(),
        inActiveMonth: dt.getMonth() + 1 === month && dt.getFullYear() === year,
        dayOfWeek: i % 7,
        isLastRow: i >= lastRowStart,
      })
    }
    return list
  }, [year, month])

  return (
    <div className="planner-vault-frame">
      <div className="planner-weekdays-row" role="row">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="planner-weekday-cell" role="columnheader">
            {wd}
          </div>
        ))}
      </div>

      <div className="planner-grid-body" role="grid">
        {cells.map((cell) => {
          const isBeforeCurrentMonth = cell.ymd < minSelectableDate
          const isToday = cell.ymd === todayIST
          const isPastInMonth = cell.inActiveMonth && cell.ymd < todayIST
          const isWeekend = cell.dayOfWeek === 0 || cell.dayOfWeek === 6

          const dayEvents = events.filter(
            (ev) => ev.startDate <= cell.ymd && ev.endDate >= cell.ymd,
          )
          const dayTasks = tasks.filter((t) => t.date === cell.ymd)

          const totalItems = dayEvents.length + dayTasks.length
          const visibleEvents = dayEvents.slice(0, MAX_VISIBLE_CHIPS)
          const remainingSlots = Math.max(0, MAX_VISIBLE_CHIPS - visibleEvents.length)
          const visibleTasks = dayTasks.slice(0, remainingSlots)
          const hiddenCount = Math.max(
            0,
            totalItems - visibleEvents.length - visibleTasks.length,
          )

          const classNames = ['planner-day-cell']
          if (isWeekend) classNames.push('weekend')
          if (isPastInMonth) classNames.push('past-day')
          if (cell.isLastRow) classNames.push('last-row')
          if (!cell.inActiveMonth) classNames.push('outside-month')

          return (
            <button
              key={cell.ymd}
              type="button"
              className={classNames.join(' ')}
              disabled={isBeforeCurrentMonth}
              onClick={() => onSelectDay(cell.ymd)}
              aria-label={cell.ymd}
            >
              <div className="planner-day-num-wrap">
                <span className={isToday ? 'planner-day-num today' : 'planner-day-num'}>
                  {cell.dayNum}
                </span>
              </div>

              <div className="planner-day-chips">
                {visibleEvents.map((ev) => {
                  const startsHere = ev.startDate === cell.ymd
                  const endsHere = ev.endDate === cell.ymd
                  const isMulti = ev.startDate !== ev.endDate

                  let spanClass = ''
                  if (isMulti) {
                    if (startsHere) spanClass = 'span-start'
                    else if (endsHere) spanClass = 'span-end'
                    else spanClass = 'span-mid'
                  }

                  const showLabel = !isMulti || startsHere || cell.dayOfWeek === 0

                  return (
                    <span
                      key={ev.id}
                      className={`cal-chip event-chip ${spanClass}`.trim()}
                    >
                      {showLabel ? ev.title : '\u00A0'}
                    </span>
                  )
                })}

                {visibleTasks.map((task) => (
                  <span
                    key={task.id}
                    className={
                      task.completed ? 'cal-chip task-chip done' : 'cal-chip task-chip'
                    }
                  >
                    {task.completed ? `✓ ${task.title}` : `• ${task.title}`}
                  </span>
                ))}

                {hiddenCount > 0 && (
                  <span className="cal-more-count">+{hiddenCount} more</span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
