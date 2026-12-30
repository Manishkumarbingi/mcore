import { Capacitor } from '@capacitor/core'
import { getTodayIST } from '../notifications/billSchedule'
import {
  syncScheduledPlannerNotifications,
  type EventColorKey,
  type HomeTodoItem,
  type PlannerEventItem,
  type PlannerStateSnapshot,
  type PlannerTaskItem,
} from '../notifications/plannerNotificationService'
import { createPersistentStore } from './persistentStore'

export const PLANNER_CHANGED_EVENT = 'mcore:planner-changed'

export type {
  EventColorKey,
  HomeTodoItem,
  PlannerEventItem,
  PlannerStateSnapshot,
  PlannerTaskItem,
}

export function getFirstDayOfMonthIST(todayIST: string = getTodayIST()): string {
  return `${todayIST.slice(0, 7)}-01`
}

/**
 * Enforces MCore's automatic hygiene & rollover rules:
 * 1. Old months (< YYYY-MM-01) are discarded automatically from Planner events & completed tasks.
 *    (Any unfinished Planner task from a previous month rolls forward to the 1st of the current month so it isn't lost.)
 * 2. Checked Todos & Checked Planner Tasks stay visible for the remainder of `completedDate === todayIST`,
 *    and are permanently deleted once `completedDate < todayIST` (after midnight).
 * 3. Unchecked Todos carry forward automatically day after day until checked.
 */
export function prunePlannerSnapshot(
  raw: PlannerStateSnapshot,
  todayIST: string = getTodayIST(),
): { cleaned: PlannerStateSnapshot; didMutate: boolean } {
  const monthFloor = getFirstDayOfMonthIST(todayIST)
  let didMutate = false

  // 1. Events: keep only events whose endDate is in current month or upcoming months
  const nextEvents: PlannerEventItem[] = []
  for (const ev of raw.events) {
    if (ev.endDate < monthFloor) {
      didMutate = true
      continue
    }
    nextEvents.push(ev)
  }

  // 2. Planner Tasks:
  //    - Delete if checked on a previous day (completedDate < todayIST)
  //    - Discard old-month completed tasks; if an old-month task is still unchecked, roll its date to monthFloor
  const nextTasks: PlannerTaskItem[] = []
  for (const task of raw.tasks) {
    if (task.completed) {
      const doneDay = task.completedDate ?? '0000-00-00'
      if (doneDay < todayIST || task.date < monthFloor) {
        didMutate = true
        continue
      }
      nextTasks.push(task)
      continue
    }

    if (task.date < monthFloor) {
      didMutate = true
      nextTasks.push({
        ...task,
        date: monthFloor,
      })
    } else {
      nextTasks.push(task)
    }
  }

  // 3. Home Todos:
  //    - Unchecked todos carry forward indefinitely until checked
  //    - Checked todos stay visible on `completedDate === todayIST` and are permanently deleted once `completedDate < todayIST`
  const nextTodos: HomeTodoItem[] = []
  for (const todo of raw.todos) {
    if (todo.completed) {
      const doneDay = todo.completedDate ?? '0000-00-00'
      if (doneDay < todayIST) {
        didMutate = true
        continue
      }
    }
    nextTodos.push(todo)
  }

  return {
    cleaned: {
      events: nextEvents,
      tasks: nextTasks,
      todos: nextTodos,
      updatedAt: raw.updatedAt,
    },
    didMutate,
  }
}

export const plannerStore = createPersistentStore<PlannerStateSnapshot>({
  storageKey: 'mcore.planner.state.v1',
  backupFilenamePrefix: 'mcore-planner-backup',
  changeEventName: PLANNER_CHANGED_EVENT,
  createDefault: () => ({
    events: [],
    tasks: [],
    todos: [],
    updatedAt: new Date(0).toISOString(),
  }),
  parse: (raw) => {
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Partial<PlannerStateSnapshot>
      if (!parsed || typeof parsed !== 'object') return null

      const base: PlannerStateSnapshot = {
        events: Array.isArray(parsed.events) ? parsed.events : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        todos: Array.isArray(parsed.todos) ? parsed.todos : [],
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      }

      return prunePlannerSnapshot(base).cleaned
    } catch {
      return null
    }
  },
  hasSeedData: (snap) =>
    snap.events.length > 0 || snap.tasks.length > 0 || snap.todos.length > 0,
  onSaved: async (snap) => {
    if (Capacitor.isNativePlatform()) {
      await syncScheduledPlannerNotifications(snap)
    }
  },
})

/**
 * Unified row model for the Home Page "Today's List" section:
 * Strict priority order:
 *   1. Unchecked Tasks from Planner (`date <= todayIST`)
 *   2. Unchecked Home Todos
 *   3. Checked items today (`completed === true && completedDate === todayIST`)
 * Visual presentation is unified (no distinction badge needed).
 */
export interface UnifiedTodayChecklistRow {
  id: string
  origin: 'planner-task' | 'home-todo'
  title: string
  completed: boolean
}

export function buildUnifiedTodayChecklist(
  snapshot: PlannerStateSnapshot,
  todayIST: string = getTodayIST(),
): UnifiedTodayChecklistRow[] {
  const plannerUnchecked: UnifiedTodayChecklistRow[] = []
  const todosUnchecked: UnifiedTodayChecklistRow[] = []
  const checkedToday: UnifiedTodayChecklistRow[] = []

  for (const task of snapshot.tasks) {
    if (task.date > todayIST) continue
    if (!task.completed) {
      plannerUnchecked.push({
        id: task.id,
        origin: 'planner-task',
        title: task.title,
        completed: false,
      })
    } else if (task.completedDate === todayIST) {
      checkedToday.push({
        id: task.id,
        origin: 'planner-task',
        title: task.title,
        completed: true,
      })
    }
  }

  for (const todo of snapshot.todos) {
    if (!todo.completed) {
      todosUnchecked.push({
        id: todo.id,
        origin: 'home-todo',
        title: todo.title,
        completed: false,
      })
    } else if (todo.completedDate === todayIST) {
      checkedToday.push({
        id: todo.id,
        origin: 'home-todo',
        title: todo.title,
        completed: true,
      })
    }
  }

  return [...plannerUnchecked, ...todosUnchecked, ...checkedToday]
}

/**
 * Persists midnight/month cleanup back to storage if stale checked todos or old-month items existed.
 */
export function runPlannerDailyMaintenance(): PlannerStateSnapshot {
  if (typeof window === 'undefined') return plannerStore.load()
  const rawStr = window.localStorage.getItem('mcore.planner.state.v1')
  if (!rawStr) return plannerStore.load()

  try {
    const rawParsed = JSON.parse(rawStr) as Partial<PlannerStateSnapshot>
    const base: PlannerStateSnapshot = {
      events: Array.isArray(rawParsed.events) ? rawParsed.events : [],
      tasks: Array.isArray(rawParsed.tasks) ? rawParsed.tasks : [],
      todos: Array.isArray(rawParsed.todos) ? rawParsed.todos : [],
      updatedAt:
        typeof rawParsed.updatedAt === 'string'
          ? rawParsed.updatedAt
          : new Date().toISOString(),
    }
    const { cleaned, didMutate } = prunePlannerSnapshot(base, getTodayIST())
    if (didMutate) {
      return plannerStore.save(cleaned)
    }
    return cleaned
  } catch {
    return plannerStore.load()
  }
}
