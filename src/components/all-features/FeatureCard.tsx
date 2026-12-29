import type { HomeAppModule } from '../../config/modules'

interface FeatureCardProps {
  module: HomeAppModule
  pinnedSlotNumber: number | null
  badgeCount: number
  onOpen: () => void
}

export function FeatureCard({
  module,
  pinnedSlotNumber,
  badgeCount,
  onOpen,
}: FeatureCardProps) {
  const Icon = module.Icon

  return (
    <button type="button" className="feature-directory-card" onClick={onOpen}>
      <div className="feature-card-icon-wrap">
        <div className="feature-card-icon-inner">
          <Icon size={50} />
        </div>
        {badgeCount > 0 && (
          <span className="app-notif-badge" aria-label={`${badgeCount} due bills`}>
            {badgeCount}
          </span>
        )}
      </div>

      <div className="feature-card-body">
        <div className="feature-card-top-row">
          <span className="feature-card-title">{module.title}</span>
        </div>

        <div className="feature-card-badges">
          <span className="feature-cat-chip">{module.categoryLabel}</span>
          {pinnedSlotNumber !== null && (
            <span className="feature-pin-chip">Home #{pinnedSlotNumber}</span>
          )}
        </div>

        <p className="feature-card-desc">{module.description}</p>
      </div>

      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        className="feature-card-chevron"
        aria-hidden="true"
      >
        <path
          d="M7.5 5L12.5 10L7.5 15"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
