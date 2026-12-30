import { createContext, useContext } from 'react'
import type { ModuleId } from '../config/modules'
import type { AppRoute } from '../router/routes'
import type { BillItem } from '../services/notifications/billSchedule'
import type { ApkUpdateState } from '../services/platform/appUpdater'
import type { TimeGreetingSnapshot } from '../services/platform/timeGreeting'
import type { SavedPanProfile } from '../services/storage/ipoCheckStore'
import type {
  PlannerEventItem,
  PlannerTaskItem,
} from '../services/storage/plannerStore'
import type { RecipeItem } from '../services/storage/recipesStore'

/**
 * Single centralized discriminated union representing whichever modal sheet is open across MCore.
 * Eliminates scattered per-component `isOpen` boolean state.
 */
export type ActiveModalState =
  | { type: 'customize-home' }
  | { type: 'hub-profile' }
  | { type: 'bill-detail'; billId: string }
  | { type: 'bill-form'; bill?: BillItem }
  | { type: 'bill-settings' }
  | { type: 'expenses-backup' }
  | { type: 'recipe-form'; defaultCategoryId: string; recipe?: RecipeItem }
  | { type: 'recipe-category-form' }
  | { type: 'recipes-backup' }
  | { type: 'pan-form'; profile?: SavedPanProfile }
  | { type: 'ipo-check-backup' }
  | {
      type: 'planner-item-form'
      defaultDate: string
      initialKind?: 'event' | 'task'
      editEvent?: PlannerEventItem
      editTask?: PlannerTaskItem
    }
  | { type: 'planner-backup' }

export interface GlobalToastState {
  id: number
  page: AppRoute['page']
  text: string
  actionLabel?: string
  onAction?: () => void
}

export interface AppStateContextValue {
  activeModal: ActiveModalState | null
  openModal: (modal: ActiveModalState) => void
  closeModal: () => void

  toast: GlobalToastState | null
  showToast: (text: string, action?: { label: string; onClick: () => void }) => void
  dismissToast: () => void

  pinnedModuleIds: ModuleId[]
  updatePinnedModules: (nextIds: ModuleId[]) => void
  resetPinnedModules: () => void

  urgentBillsCount: number
  timeSnap: TimeGreetingSnapshot
  apkUpdate: ApkUpdateState
  refreshHubMetrics: () => void
}

export const AppStateContext = createContext<AppStateContextValue | null>(null)

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext)
  if (!ctx) {
    throw new Error('useAppState must be used inside <AppStateProvider>')
  }
  return ctx
}
