import { useState } from 'react'
import { AppHeader } from '../components/common/AppHeader'
import { EmbeddedFrame } from '../components/ipo-tracker/EmbeddedFrame'
import { getModuleById } from '../config/modules'
import { useRouter } from '../router/RouterContext'

export function IpoTrackerPage() {
  const { goHome } = useRouter()
  const [loading, setLoading] = useState(true)
  const [cacheBust, setCacheBust] = useState<number | null>(null)

  const mod = getModuleById('gmp-tracker')!

  const handleReload = () => {
    setLoading(true)
    setCacheBust(Date.now())
  }

  return (
    <div className="module-page" role="region" aria-label={mod.title}>
      <AppHeader
        backLabel="Home"
        onBack={goHome}
        title={mod.title}
        Icon={mod.Icon}
        rightSlot={
          <button
            type="button"
            className="webview-reload-btn"
            onClick={handleReload}
            aria-label={`Reload ${mod.title}`}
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
        }
      />

      <EmbeddedFrame
        url={mod.url ?? ''}
        title={mod.title}
        cacheBust={cacheBust}
        loading={loading}
        onLoaded={() => setLoading(false)}
      />
    </div>
  )
}
