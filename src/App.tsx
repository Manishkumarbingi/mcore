import { useEffect, useState } from 'react'
import './App.css'
import { MCoreLogo } from './components/MCoreLogo'
import { SplashScreen } from './components/SplashScreen'
import { HOME_MODULES } from './data/homeModules'
import { initializeMCore } from './utils/bootstrap'
import { getTimeGreetingSnapshot } from './utils/indianTime'

function resolveExternalLinkProps(targetUrl: string): {
  href: string
  target?: string
  rel?: string
} {
  if (typeof window !== 'undefined' && /Android/i.test(window.navigator.userAgent)) {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isChromeBrowser =
      /Chrome\//i.test(window.navigator.userAgent) &&
      !/EdgA|OPR|SamsungBrowser|wv/i.test(window.navigator.userAgent)

    // From an installed Android PWA or non-Chrome browser, explicitly launch Google Chrome
    if (isStandalone || !isChromeBrowser) {
      const stripped = targetUrl.replace(/^https?:\/\//i, '')
      const fallback = encodeURIComponent(targetUrl)
      return {
        href: `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`,
      }
    }
  }

  return {
    href: targetUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
  }
}

const TOTAL_ROW_SLOTS = 3
const SPLASH_EXIT_TRANSITION_MS = 420

function App() {
  const [splashState, setSplashState] = useState<'visible' | 'exiting' | 'hidden'>('visible')
  const [timeSnap] = useState(() => getTimeGreetingSnapshot())

  // Run startup file/data initialization while displaying the opening Splash Screen
  useEffect(() => {
    let cancelled = false
    let hideTimerId: number | undefined

    initializeMCore().finally(() => {
      if (cancelled) return
      setSplashState('exiting')
      hideTimerId = window.setTimeout(() => {
        if (!cancelled) {
          setSplashState('hidden')
        }
      }, SPLASH_EXIT_TRANSITION_MS)
    })

    return () => {
      cancelled = true
      if (hideTimerId !== undefined) {
        window.clearTimeout(hideTimerId)
      }
    }
  }, [])

  const placeholderCount =
    Math.max(0, TOTAL_ROW_SLOTS - (HOME_MODULES.length % TOTAL_ROW_SLOTS)) % TOTAL_ROW_SLOTS

  return (
    <div className="mcore-stage">
      <div className="mcore-device">
        {/* Opening Splash Screen (displays while initial files/data load) */}
        {splashState !== 'hidden' && (
          <SplashScreen exiting={splashState === 'exiting'} />
        )}

        {/* Home Screen */}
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

          {/* 2. Main Home Screen Content */}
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
                    const linkProps = mod.external
                      ? resolveExternalLinkProps(mod.href)
                      : { href: mod.href }

                    return (
                      <a
                        key={mod.id}
                        {...linkProps}
                        className="app-tile"
                        title={`Open ${mod.title} in Chrome`}
                      >
                        <div className="app-icon-pedestal">
                          <div className="app-icon-inner">
                            <IconComponent size={60} />
                          </div>
                          {mod.external && (
                            <span className="app-external-pip" aria-hidden="true">
                              <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                                <path
                                  d="M3.5 8.5L8.5 3.5M8.5 3.5H4.5M8.5 3.5V7.5"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </span>
                          )}
                        </div>
                        <span className="app-tile-title">{mod.title}</span>
                      </a>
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

          {/* 4. Sleek Mobile Bottom Dock */}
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
              <span>v0.2</span>
            </div>
          </nav>
        </div>
      </div>
    </div>
  )
}

export default App
