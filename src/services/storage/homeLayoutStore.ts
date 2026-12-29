import {
  DEFAULT_PINNED_MODULE_IDS,
  MAX_PINNED_HOME_SLOTS,
  isValidModuleId,
  type ModuleId,
} from '../../config/modules'
import { createPersistentStore } from './persistentStore'

export interface HomeLayoutSnapshot {
  pinnedIds: ModuleId[]
  /** True once user has manually customized their 5 home slots */
  customized: boolean
  updatedAt: string
}

export const HOME_LAYOUT_CHANGED_EVENT = 'mcore:home-layout-changed'

export function sanitizePinnedIds(rawIds: unknown): ModuleId[] {
  if (!Array.isArray(rawIds)) return [...DEFAULT_PINNED_MODULE_IDS]
  const seen = new Set<ModuleId>()
  const valid: ModuleId[] = []
  for (const item of rawIds) {
    if (typeof item === 'string' && isValidModuleId(item) && !seen.has(item)) {
      seen.add(item)
      valid.push(item)
      if (valid.length >= MAX_PINNED_HOME_SLOTS) break
    }
  }
  return valid
}

export const homeLayoutStore = createPersistentStore<HomeLayoutSnapshot>({
  storageKey: 'mcore.home.layout.v1',
  backupFilenamePrefix: 'mcore-home-layout',
  changeEventName: HOME_LAYOUT_CHANGED_EVENT,
  createDefault: () => ({
    pinnedIds: [...DEFAULT_PINNED_MODULE_IDS],
    customized: false,
    updatedAt: new Date(0).toISOString(),
  }),
  parse: (raw) => {
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Partial<HomeLayoutSnapshot>
      if (!parsed || !Array.isArray(parsed.pinnedIds)) return null

      const customized = Boolean(parsed.customized)
      let pinnedIds = sanitizePinnedIds(parsed.pinnedIds)

      // If user hasn't manually customized yet and a new module was added while < 5 slots used, auto-fill up to 5
      if (!customized && pinnedIds.length < MAX_PINNED_HOME_SLOTS) {
        for (const id of DEFAULT_PINNED_MODULE_IDS) {
          if (!pinnedIds.includes(id) && pinnedIds.length < MAX_PINNED_HOME_SLOTS) {
            pinnedIds = [...pinnedIds, id]
          }
        }
      }

      return {
        pinnedIds,
        customized,
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      }
    } catch {
      return null
    }
  },
  hasSeedData: (snap) => snap.customized,
})
