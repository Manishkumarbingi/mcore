import { useState } from 'react'
import type { HomeAppModule } from '../data/homeModules'

interface InAppViewerProps {
  module: HomeAppModule
  onBackHome: () => void
}

export function InAppViewer({ module, onBackHome }: InAppViewerProps) {
  const [loading, setLoading] = useState(true)
  const [cacheBust, setCacheBust] = useState<number | null>(null)

  const IconComponent = module.Logo

  const handleReload = () => {
    setLoading(true)
    setCacheBust(Date.now())
  }

  const baseUrl = module.url ?? ''
  const iframeSrc = cacheBust
    ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}_t=${cacheBust}`
    : baseUrl

  return (
    <div className="inapp-viewer" role="region" aria-label={module.title}>
      {/* Sleek MCore Top Bar */}
      <header className="inapp-toolbar">
        <button
          type="button"
          className="inapp-back-btn"
          onClick={onBackHome}
          aria-label="Back to MCore Home"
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
          <span>Home</span>
        </button>

        <div className="inapp-title-pill">
          <IconComponent size={20} className="inapp-title-icon" />
          <span className="inapp-title-text">{module.title}</span>
        </div>

        <button
          type="button"
          className="inapp-reload-btn"
          onClick={handleReload}
          aria-label={`Reload ${module.title}`}
          title="Reload"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 20 20"
            fill="none"
            className={loading ? 'spin-icon' : ''}
            aria-hidden="true"
          >
            <path
              d="M16.5 10A6.5 6.5 0 1 1 14.6 5.4M16.5 3.5V7H13"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </header>

      {/* Embedded Live Module Frame */}
      <div className="inapp-frame-stage">
        {loading && (
          <div className="inapp-loading-overlay" role="status" aria-live="polite">
            <div className="inapp-loading-ring" aria-hidden="true" />
            <span className="inapp-loading-label">Loading {module.title}&hellip;</span>
          </div>
        )}

        <iframe
          key={cacheBust ?? 'initial'}
          src={iframeSrc}
          title={module.title}
          className={loading ? 'inapp-iframe loading' : 'inapp-iframe'}
          onLoad={() => setLoading(false)}
          allow="clipboard-write"
        />
      </div>
    </div>
  )
}
