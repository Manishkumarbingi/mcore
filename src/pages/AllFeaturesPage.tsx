import { useMemo, useState } from 'react'
import { MoreAppsIcon } from '../assets/icons'
import { FeatureCard } from '../components/all-features/FeatureCard'
import '../components/all-features/all-features.css'
import { AppHeader } from '../components/common/AppHeader'
import { ToastBanner } from '../components/common/ToastBanner'
import { CustomizeHomeModal } from '../components/home/CustomizeHomeModal'
import { HOME_MODULES, MAX_PINNED_HOME_SLOTS } from '../config/modules'
import { useAppState } from '../context/AppStateContext'
import { useRouter } from '../router/RouterContext'

export function AllFeaturesPage() {
  const { goHome, openModule } = useRouter()
  const { activeModal, openModal, pinnedModuleIds, urgentBillsCount } = useAppState()
  const [query, setQuery] = useState('')

  const trimmedQuery = query.trim().toLowerCase()

  const filteredModules = useMemo(() => {
    if (!trimmedQuery) return HOME_MODULES
    return HOME_MODULES.filter((mod) => {
      if (mod.title.toLowerCase().includes(trimmedQuery)) return true
      if (mod.categoryLabel.toLowerCase().includes(trimmedQuery)) return true
      if (mod.description.toLowerCase().includes(trimmedQuery)) return true
      return mod.keywords.some((kw) => kw.toLowerCase().includes(trimmedQuery))
    })
  }, [trimmedQuery])

  return (
    <div className="module-page">
      <AppHeader
        backLabel="Home"
        onBack={goHome}
        title="All Features"
        Icon={MoreAppsIcon}
        rightSlot={
          <button
            type="button"
            className="toolbar-util-btn"
            onClick={() => openModal({ type: 'customize-home' })}
          >
            Edit Home
          </button>
        }
      />

      <div className="module-scroll-body">
        <ToastBanner />

        <div className="features-search-wrap">
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            className="features-search-icon"
            aria-hidden="true"
          >
            <circle cx="9" cy="9" r="5.8" stroke="currentColor" strokeWidth="1.8" />
            <path
              d="M13.5 13.5L17 17"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>

          <input
            type="search"
            className="features-search-input"
            placeholder="Search apps, categories, or features…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search all features"
          />

          {query.length > 0 && (
            <button
              type="button"
              className="features-search-clear"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="features-summary-bar">
          <span className="features-summary-label">
            {trimmedQuery
              ? `${filteredModules.length} Matching`
              : `${HOME_MODULES.length} Modules Available`}
          </span>
          <span className="features-summary-sub">
            {pinnedModuleIds.length}/{MAX_PINNED_HOME_SLOTS} Pinned to Home
          </span>
        </div>

        {filteredModules.length === 0 ? (
          <div className="empty-state-card">
            <h3 className="empty-state-title">No Matching Features</h3>
            <p className="empty-state-sub">
              No app matched &ldquo;{query.trim()}&rdquo;. Try searching by name or
              category.
            </p>
          </div>
        ) : (
          <div className="features-directory-list">
            {filteredModules.map((mod) => {
              const pinIdx = pinnedModuleIds.indexOf(mod.id)
              const pinnedSlotNumber = pinIdx >= 0 ? pinIdx + 1 : null
              const badgeCount = mod.id === 'bills' ? urgentBillsCount : 0

              return (
                <FeatureCard
                  key={mod.id}
                  module={mod}
                  pinnedSlotNumber={pinnedSlotNumber}
                  badgeCount={badgeCount}
                  onOpen={() => openModule(mod.id)}
                />
              )
            })}
          </div>
        )}
      </div>

      {activeModal?.type === 'customize-home' && <CustomizeHomeModal />}
    </div>
  )
}
