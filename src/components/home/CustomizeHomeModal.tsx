import {
  HOME_MODULES,
  MAX_PINNED_HOME_SLOTS,
  getModuleById,
  type HomeAppModule,
  type ModuleId,
} from '../../config/modules'
import { useAppState } from '../../context/AppStateContext'
import { ModalSheet } from '../common/ModalSheet'

export function CustomizeHomeModal() {
  const {
    closeModal,
    pinnedModuleIds,
    updatePinnedModules,
    resetPinnedModules,
    showToast,
  } = useAppState()

  const pinnedModules = pinnedModuleIds
    .map((id) => getModuleById(id))
    .filter((mod): mod is HomeAppModule => mod !== undefined)

  const unpinnedModules = HOME_MODULES.filter(
    (mod) => !pinnedModuleIds.includes(mod.id),
  )

  const slotsFull = pinnedModules.length >= MAX_PINNED_HOME_SLOTS

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= pinnedModules.length) return
    const next = [...pinnedModules.map((m) => m.id)]
    const [moved] = next.splice(index, 1)
    next.splice(targetIndex, 0, moved)
    updatePinnedModules(next)
  }

  const handleUnpin = (id: ModuleId) => {
    const next = pinnedModules.map((m) => m.id).filter((item) => item !== id)
    updatePinnedModules(next)
  }

  const handlePin = (id: ModuleId) => {
    if (slotsFull) return
    updatePinnedModules([...pinnedModules.map((m) => m.id), id])
  }

  const handleReset = () => {
    resetPinnedModules()
    showToast('Core Desk restored to default order')
  }

  return (
    <ModalSheet title="Customize Core Desk" onClose={closeModal}>
      <div className="info-callout-box">
        Pin and reorder up to {MAX_PINNED_HOME_SLOTS} priority apps for your Home
        screen. Slot 6 is permanently reserved for <strong>More</strong>.
      </div>

      <div className="customize-group">
        <div className="customize-group-header">
          <span className="customize-group-label">Home Slots</span>
          <span className="customize-slot-counter">
            {pinnedModules.length} / {MAX_PINNED_HOME_SLOTS} Used
          </span>
        </div>

        {pinnedModules.length === 0 ? (
          <div className="customize-empty-note">
            No apps pinned right now. Tap <strong>+ Pin</strong> below to add apps to
            your Home screen.
          </div>
        ) : (
          <div className="customize-list">
            {pinnedModules.map((mod, idx) => {
              const Icon = mod.Icon
              return (
                <div key={mod.id} className="customize-row">
                  <span className="customize-slot-num">#{idx + 1}</span>
                  <Icon size={36} className="customize-row-icon" />
                  <div className="customize-row-meta">
                    <span className="customize-row-title">{mod.title}</span>
                    <span className="customize-row-cat">{mod.categoryLabel}</span>
                  </div>

                  <div className="customize-row-actions">
                    <button
                      type="button"
                      className="customize-icon-btn"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${mod.title} earlier`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="customize-icon-btn"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === pinnedModules.length - 1}
                      aria-label={`Move ${mod.title} later`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="customize-remove-btn"
                      onClick={() => handleUnpin(mod.id)}
                      aria-label={`Remove ${mod.title} from Home`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {unpinnedModules.length > 0 && (
        <div className="customize-group">
          <div className="customize-group-header">
            <span className="customize-group-label">Available Apps</span>
            <span className="customize-slot-counter">
              {unpinnedModules.length} Unpinned
            </span>
          </div>

          <div className="customize-list">
            {unpinnedModules.map((mod) => {
              const Icon = mod.Icon
              return (
                <div key={mod.id} className="customize-row muted">
                  <Icon size={36} className="customize-row-icon" />
                  <div className="customize-row-meta">
                    <span className="customize-row-title">{mod.title}</span>
                    <span className="customize-row-cat">{mod.categoryLabel}</span>
                  </div>
                  <button
                    type="button"
                    className="customize-pin-btn"
                    onClick={() => handlePin(mod.id)}
                    disabled={slotsFull}
                  >
                    {slotsFull ? 'Full' : '+ Pin'}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="secondary-actions-row">
        <button
          type="button"
          className="secondary-action-btn"
          onClick={handleReset}
        >
          Reset Default
        </button>
        <button type="button" className="primary-cta-btn" onClick={closeModal}>
          Done
        </button>
      </div>
    </ModalSheet>
  )
}
