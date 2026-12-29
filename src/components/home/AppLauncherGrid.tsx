import { MoreAppsIcon } from '../../assets/icons'
import {
  HOME_MODULES,
  MAX_PINNED_HOME_SLOTS,
  getModuleById,
  type HomeAppModule,
} from '../../config/modules'
import { useAppState } from '../../context/AppStateContext'
import { useRouter } from '../../router/RouterContext'

export function AppLauncherGrid() {
  const { openModule, openAllFeatures } = useRouter()
  const { pinnedModuleIds, urgentBillsCount, openModal } = useAppState()

  const pinnedModules = pinnedModuleIds
    .slice(0, MAX_PINNED_HOME_SLOTS)
    .map((id) => getModuleById(id))
    .filter((mod): mod is HomeAppModule => mod !== undefined)

  // Slots 1..5 are customizable feature slots; Slot 6 is always "More"
  const emptyFeatureSlots = Math.max(0, MAX_PINNED_HOME_SLOTS - pinnedModules.length)
  const hasUnpinnedApps = pinnedModules.length < HOME_MODULES.length

  return (
    <section className="modules-section" aria-labelledby="modules-heading">
      <div className="section-header">
        <div className="section-title-group">
          <span className="section-accent-bar" aria-hidden="true" />
          <h2 id="modules-heading" className="section-title">
            Core Desk
          </h2>
        </div>

        <button
          type="button"
          className="section-edit-btn"
          onClick={() => openModal({ type: 'customize-home' })}
          aria-label="Customize Core Desk slots"
        >
          <svg width="12" height="12" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M3 6h9M15 6h2M12 4v4M3 14h3M9 14h8M6 12v4"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span>Customize</span>
        </button>
      </div>

      <div className="modules-vault-card">
        <div className="app-launcher-grid">
          {pinnedModules.map((mod) => {
            const IconComponent = mod.Icon
            const badgeCount = mod.id === 'bills' ? urgentBillsCount : 0

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => openModule(mod.id)}
                className="app-tile"
              >
                <div className="app-icon-pedestal">
                  <div className="app-icon-inner">
                    <IconComponent size={60} />
                  </div>
                  {badgeCount > 0 && (
                    <span
                      className="app-notif-badge"
                      aria-label={`${badgeCount} due bills`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </div>
                <span className="app-tile-title">{mod.title}</span>
              </button>
            )
          })}

          {Array.from({ length: emptyFeatureSlots }).map((_, idx) => {
            if (idx === 0 && hasUnpinnedApps) {
              return (
                <button
                  key="slot-add"
                  type="button"
                  onClick={() => openModal({ type: 'customize-home' })}
                  className="app-tile app-slot-add-btn"
                  aria-label="Pin an app to this slot"
                >
                  <div className="slot-placeholder-box interactive">
                    <span className="slot-plus-glyph" aria-hidden="true">
                      +
                    </span>
                  </div>
                  <span className="slot-add-label">Pin App</span>
                </button>
              )
            }

            return (
              <div key={`slot-empty-${idx}`} className="app-slot-placeholder" aria-hidden="true">
                <div className="slot-placeholder-box">
                  <span className="slot-placeholder-diamond" />
                </div>
                <span className="slot-placeholder-bar" />
              </div>
            )
          })}

          {/* Slot 6 (Permanent Last Slot): More -> All Features Page */}
          <button
            type="button"
            onClick={openAllFeatures}
            className="app-tile app-tile-more"
            aria-label="More — View all features and search"
          >
            <div className="app-icon-pedestal more-pedestal">
              <div className="app-icon-inner">
                <MoreAppsIcon size={60} />
              </div>
            </div>
            <span className="app-tile-title">More</span>
          </button>
        </div>
      </div>
    </section>
  )
}
