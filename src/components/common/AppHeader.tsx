import type { ComponentType, ReactNode } from 'react'
import type { IconProps } from '../../assets/icons'

interface AppHeaderProps {
  backLabel: string
  onBack: () => void
  title: string
  Icon?: ComponentType<IconProps>
  rightSlot?: ReactNode
}

export function AppHeader({
  backLabel,
  onBack,
  title,
  Icon,
  rightSlot,
}: AppHeaderProps) {
  return (
    <header className="module-toolbar">
      <button
        type="button"
        className="back-pill-btn"
        onClick={onBack}
        aria-label={`Back to ${backLabel}`}
      >
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M12.5 15L7.5 10L12.5 5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{backLabel}</span>
      </button>

      <div className="toolbar-title-pill">
        {Icon && <Icon size={20} className="toolbar-title-icon" />}
        <span className="toolbar-title-text">{title}</span>
      </div>

      {rightSlot ?? <span style={{ width: '56px' }} aria-hidden="true" />}
    </header>
  )
}
