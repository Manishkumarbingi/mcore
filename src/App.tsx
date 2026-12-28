import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import './App.css'
import { InAppViewer } from './components/InAppViewer'
import { MCoreLogo } from './components/MCoreLogo'
import { SplashScreen } from './components/SplashScreen'
import { HOME_MODULES, type HomeAppModule } from './data/homeModules'
import { initializeMCore, shouldSkipHtmlSplash } from './utils/bootstrap'
import { getTimeGreetingSnapshot } from './utils/indianTime'

function getModuleFromHash(): HomeAppModule | null {
  if (typeof window === 'undefined') return null
  const match = window.location.hash.match(/^#\/app\/([a-z0-9-]+)\/?$/i)
  if (!match) return null
  const found = HOME_MODULES.find((m) => m.id === match[1] && m.mode === 'in-app')
  return found ?? null
}

const TOTAL_ROW_SLOTS = 3
const SPLASH_EXIT_TRANSITION_MS = 380

function App() {
  // Skip custom HTML splash on mobile/PWA where Android OS already shows the native gold-coin splash
  const [splashState, setSplashState] = useState<'visible' | 'exiting' | 'hidden'>(() =>
    shouldSkipHtmlSplash() ? 'hidden' : 'visible',
  )
  const [activeModule, setActiveModule] = useState<HomeAppModule | null>(() => getModuleFromHash())
  const [timeSnap, setTimeSnap] = useState(() => getTimeGreetingSnapshot())

  // Run startup initialization (displays HTML splash only on desktop/dev browser)
  useEffect(() => {
    let cancelled = false
    let hideTimerId: number | undefined
    const skipSplash = shouldSkipHtmlSplash()

    initializeMCore(skipSplash).finally(() => {
      if (cancelled) return
      setSplashState((prev) => {
        if (prev === 'hidden') return 'hidden'
        hideTimerId = window.setTimeout(() => {
          if (!cancelled) {
            setSplashState('hidden')
          }
        }, SPLASH_EXIT_TRANSITION_MS)
        return 'exiting'
      })
    })

    // Also hide immediately if Chromium's standalone display-mode flag binds asynchronously after cold-boot
    const standaloneMedia = window.matchMedia('(display-mode: standalone)')
    const onStandaloneChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setSplashState('hidden')
      }
    }
    standaloneMedia.addEventListener('change', onStandaloneChange)

    return () => {
      cancelled = true
      standaloneMedia.removeEventListener('change', onStandaloneChange)
      if (hideTimerId !== undefined) {
        window.clearTimeout(hideTimerId)
      }
    }
  }, [])

  // Keep greeting & date fresh whenever app resumes or clock advances
  useEffect(() => {
    const refreshGreeting = () => {
      setTimeSnap(getTimeGreetingSnapshot())
    }
    const intervalId = window.setInterval(refreshGreeting, 30_000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshGreeting()
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', refreshGreeting)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', refreshGreeting)
    }
  }, [])

  // Sync hardware Back button / hash changes with active in-app module
  useEffect(() => {
    const syncFromLocation = () => {
      setActiveModule(getModuleFromHash())
    }
    window.addEventListener('hashchange', syncFromLocation)
    window.addEventListener('popstate', syncFromLocation)
    return () => {
      window.removeEventListener('hashchange', syncFromLocation)
      window.removeEventListener('popstate', syncFromLocation)
    }
  }, [])

  // Native app feel: block touch long-press popup in production mobile while keeping right-click Inspect on laptop/dev
  const handleContextMenu = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches
    if (import.meta.env.DEV || !isTouchDevice) {
      return
    }
    const target = e.target as HTMLElement | null
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
      return
    }
    e.preventDefault()
  }, [])

  const openModule = useCallback((mod: HomeAppModule) => {
    if (mod.mode === 'external') {
      window.open(mod.url, '_blank', 'noopener,noreferrer')
      return
    }
    const targetHash = `#/app/${mod.id}`
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash)
    }
    setActiveModule(mod)
  }, [])

  const closeModule = useCallback(() => {
    setActiveModule(null)
    if (window.location.hash.startsWith('#/app/')) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      )
    }
  }, [])

  const placeholderCount =
    Math.max(0, TOTAL_ROW_SLOTS - (HOME_MODULES.length % TOTAL_ROW_SLOTS)) % TOTAL_ROW_SLOTS

  const deviceClassName = activeModule ? 'mcore-device viewer-open' : 'mcore-device'

  return (
    <div className="mcore-stage" onContextMenu={handleContextMenu}>
      <div className={deviceClassName}>
        {/* Opening Splash Screen (browser preview; skipped on installed mobile OS launch) */}
        {splashState !== 'hidden' && (
          <SplashScreen exiting={splashState === 'exiting'} />
        )}

        {activeModule ? (
          <InAppViewer module={activeModule} onBackHome={closeModule} />
        ) : (
          /* Home Screen */
          <div className="mcore-home-shell" aria-hidden={splashState === 'visible'}>
            {/* 1. Mobile Top App Bar */}
            <header className="mcore-topbar">
              <div className="topbar-brand">
                <MCoreLogo size={40} withTile={true} className="topbar-coin" />
                <div className="topbar-titles">
                  <span className="topbar-wordmark">MCore</span>
                  <span className="topbar-sub">Personal Hub</span>
                </div>
              </div>

              <div className="owner-badge" aria-label="Account holder Manish">
                <span className="owner-monogram" aria-hidden="true">
                  M
                </span>
                <span className="owner-name">Manish</span>
              </div>
            </header>

            {/* 2. Scrollable Middle Content */}
            <main className="mcore-content">
              {/* Personal Hub Overview Banner */}
              <section className="heritage-banner" aria-label="Welcome overview">
                {/* Subtle Geometric Lotus Watermark */}
                <svg
                  className="heritage-mandala"
                  viewBox="0 0 120 120"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="60" cy="60" r="54" stroke="currentColor" strokeWidth="1" />
                  <circle
                    cx="60"
                    cy="60"
                    r="42"
                    stroke="currentColor"
                    strokeWidth="0.8"
                    strokeDasharray="3 3"
                  />
                  <circle cx="60" cy="60" r="28" stroke="currentColor" strokeWidth="1" />
                  <path
                    d="M60 6L68 42L104 22L78 52L114 60L78 68L104 98L68 78L60 114L52 78L16 98L42 68L6 60L42 52L16 22L52 42Z"
                    stroke="currentColor"
                    strokeWidth="0.85"
                  />
                </svg>

                <div className="banner-top-row">
                  <span className="greeting-chip">{timeSnap.greeting}, Manish</span>
                  <span className="banner-date">{timeSnap.formattedDate}</span>
                </div>

                <h1 className="banner-heading">Manish&rsquo;s Core</h1>
                <p className="banner-tagline">
                  Bills, notifications, finance &amp; daily management
                </p>
              </section>

              {/* 3. Home Screen App Launcher Grid */}
              <section className="modules-section" aria-labelledby="modules-heading">
                <div className="section-header">
                  <div className="section-title-group">
                    <span className="section-accent-bar" aria-hidden="true" />
                    <h2 id="modules-heading" className="section-title">
                      Core Desk
                    </h2>
                  </div>
                  <span className="section-count">
                    {HOME_MODULES.length} {HOME_MODULES.length === 1 ? 'App' : 'Apps'}
                  </span>
                </div>

                <div className="modules-vault-card">
                  <div className="app-launcher-grid">
                    {HOME_MODULES.map((mod) => {
                      const IconComponent = mod.Logo

                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => openModule(mod)}
                          className="app-tile"
                        >
                          <div className="app-icon-pedestal">
                            <div className="app-icon-inner">
                              <IconComponent size={60} />
                            </div>
                          </div>
                          <span className="app-tile-title">{mod.title}</span>
                        </button>
                      )
                    })}

                    {/* Quiet architectural placeholders to balance the 3-column grid */}
                    {Array.from({ length: placeholderCount }).map((_, idx) => (
                      <div key={`slot-${idx}`} className="app-slot-placeholder" aria-hidden="true">
                        <div className="slot-placeholder-box">
                          <span className="slot-placeholder-diamond" />
                        </div>
                        <span className="slot-placeholder-bar" />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </main>

            {/* 4. Pinned Bottom Navigation Dock (always visible without scrolling) */}
            <nav className="mcore-dock" aria-label="Primary navigation">
              <div className="dock-home-pill" aria-current="page">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Home</span>
              </div>

              <div className="dock-meta">
                <span className="dock-seal">MCore</span>
                <span aria-hidden="true">·</span>
                <span>v0.5</span>
              </div>
            </nav>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
