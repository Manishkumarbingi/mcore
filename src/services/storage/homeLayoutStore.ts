import {
  DEFAULT_PINNED_MODULE_IDS,
  HOME_MODULES,
  MAX_PINNED_HOME_SLOTS,
  isValidModuleId,
  type ModuleId,
} from '../../config/modules'
import { createPersistentStore } from './persistentStore'

export interface HomeLayoutSnapshot {
  pinnedIds: ModuleId[]
  /** Module IDs known when user saved layout, so newly built apps auto-fill free slots (< 5) */
  knownIds?: ModuleId[]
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
    knownIds: HOME_MODULES.map((m) => m.id),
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
      const knownSet = new Set<string>(
        Array.isArray(parsed.knownIds) ? parsed.knownIds : pinnedIds,
      )

      // Auto-fill open slots (< 5) when uncustomized OR when a brand-new module was just added
      if (pinnedIds.length < MAX_PINNED_HOME_SLOTS) {
        for (const id of DEFAULT_PINNED_MODULE_IDS) {
          const isBrandNewModule = !knownSet.has(id)
          if (
            !pinnedIds.includes(id) &&
            pinnedIds.length < MAX_PINNED_HOME_SLOTS &&
            (!customized || isBrandNewModule)
          ) {
            pinnedIds = [...pinnedIds, id]
          }
        }
      }

      return {
        pinnedIds,
        knownIds: HOME_MODULES.map((m) => m.id),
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
