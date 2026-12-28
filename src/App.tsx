import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import './App.css'
import { BillsApp } from './components/BillsApp'
import { ExpensesApp } from './components/ExpensesApp'
import { InAppViewer } from './components/InAppViewer'
import { MCoreLogo } from './components/MCoreLogo'
import { SplashScreen } from './components/SplashScreen'
import { HOME_MODULES, type HomeAppModule } from './data/homeModules'
import {
  checkRemoteApkStatus,
  getCurrentVersionLabel,
  triggerApkInstallDownload,
  type RemoteVersionManifest,
} from './utils/appUpdater'
import { getUrgentBillsCount } from './utils/billStorage'
import { initializeMCore, shouldSkipHtmlSplash } from './utils/bootstrap'
import {
  EXPENSE_NOTE_DEFINITIONS,
  type ExpenseNoteId,
} from './utils/expenseNotesStorage'
import { getTimeGreetingSnapshot } from './utils/indianTime'
import { registerNativeNotificationClickListener } from './utils/nativeNotifications'

interface ParsedAppRoute {
  module: HomeAppModule | null
  focusBillId: string | null
  expenseNoteId: ExpenseNoteId | null
}

function parseRouteFromHash(): ParsedAppRoute {
  if (typeof window === 'undefined') {
    return { module: null, focusBillId: null, expenseNoteId: null }
  }
  const rawHash = window.location.hash.replace(/^#/, '')
  const [pathPart, queryPart = ''] = rawHash.split('?')
  const match = pathPart.match(/^\/app\/([a-z0-9-]+)\/?$/i)
  if (!match) {
    return { module: null, focusBillId: null, expenseNoteId: null }
  }

  const found = HOME_MODULES.find((m) => m.id === match[1] && m.mode !== 'external')
  const params = new URLSearchParams(queryPart)
  const focusBillId = params.get('focusBill')
  const rawNote = params.get('note')
  const validNote = EXPENSE_NOTE_DEFINITIONS.find((d) => d.id === rawNote)?.id ?? null

  return {
    module: found ?? null,
    focusBillId: focusBillId || null,
    expenseNoteId: validNote,
  }
}

const TOTAL_ROW_SLOTS = 3
const SPLASH_EXIT_TRANSITION_MS = 380

function App() {
  const [splashState, setSplashState] = useState<'visible' | 'exiting' | 'hidden'>(() =>
    shouldSkipHtmlSplash() ? 'hidden' : 'visible',
  )
  const [route, setRoute] = useState<ParsedAppRoute>(() => parseRouteFromHash())
  const [timeSnap, setTimeSnap] = useState(() => getTimeGreetingSnapshot())
  const [urgentBillsCount, setUrgentBillsCount] = useState<number>(() => getUrgentBillsCount())
  const [apkUpdate, setApkUpdate] = useState<{
    updateAvailable: boolean
    canDownloadApkOnWeb: boolean
    remote: RemoteVersionManifest | null
  }>({ updateAvailable: false, canDownloadApkOnWeb: false, remote: null })

  const versionLabel = getCurrentVersionLabel()

  // Startup initialization + check for newer APK release on GitHub Pages
  useEffect(() => {
    let cancelled = false
    let hideTimerId: number | undefined
    const skipSplash = shouldSkipHtmlSplash()

    initializeMCore(skipSplash).finally(() => {
      if (cancelled) return
      setUrgentBillsCount(getUrgentBillsCount())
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

    void checkRemoteApkStatus().then((status) => {
      if (!cancelled) setApkUpdate(status)
    })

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

  // Keep greeting, date, due badge, and remote update check fresh on resume
  useEffect(() => {
    const refreshMeta = () => {
      setTimeSnap(getTimeGreetingSnapshot())
      setUrgentBillsCount(getUrgentBillsCount())
    }
    const intervalId = window.setInterval(refreshMeta, 30_000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshMeta()
        void checkRemoteApkStatus().then(setApkUpdate)
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', refreshMeta)
    window.addEventListener('mcore-bills-changed', refreshMeta)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', refreshMeta)
      window.removeEventListener('mcore-bills-changed', refreshMeta)
    }
  }, [])

  const focusBillInApp = useCallback((billId: string) => {
    const billsMod = HOME_MODULES.find((m) => m.id === 'bills') ?? null
    const nextHash = billId
      ? `#/app/bills?focusBill=${encodeURIComponent(billId)}`
      : '#/app/bills'
    window.history.pushState(null, '', nextHash)
    setRoute({ module: billsMod, focusBillId: billId || null, expenseNoteId: null })
  }, [])

  // Sync URL hash, Service Worker notification clicks (web), Native Android notification clicks, and Android Back button
  useEffect(() => {
    const syncFromLocation = () => {
      setRoute(parseRouteFromHash())
    }

    const onServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; billId?: string } | undefined
      if (data?.type === 'MCORE_FOCUS_BILL') {
        focusBillInApp(data.billId ?? '')
      }
    }

    const removeNativeNotifListener = registerNativeNotificationClickListener((billId) => {
      focusBillInApp(billId)
    })

    let removeBackListener: (() => void) | undefined
    if (Capacitor.isNativePlatform()) {
      const subPromise = CapacitorApp.addListener('backButton', () => {
        // Step 1: If inside a specific Expense Note editor, step back to the 6 Notes list first!
        if (/^#\/app\/expenses\?note=/i.test(window.location.hash)) {
          window.history.replaceState(null, '', '#/app/expenses')
          setRoute(parseRouteFromHash())
          return
        }

        // Step 2: If inside any module, return to MCore Home Screen
        if (window.location.hash.startsWith('#/app/')) {
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}${window.location.search}`,
          )
          setRoute({ module: null, focusBillId: null, expenseNoteId: null })
        } else {
          void CapacitorApp.minimizeApp()
        }
      })
      removeBackListener = () => {
        void subPromise.then((h) => h.remove())
      }
    }

    window.addEventListener('hashchange', syncFromLocation)
    window.addEventListener('popstate', syncFromLocation)
    navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage)
    return () => {
      window.removeEventListener('hashchange', syncFromLocation)
      window.removeEventListener('popstate', syncFromLocation)
      navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage)
      removeNativeNotifListener()
      removeBackListener?.()
    }
  }, [focusBillInApp])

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
    if (mod.mode === 'external' && mod.url) {
      window.open(mod.url, '_blank', 'noopener,noreferrer')
      return
    }
    const targetHash = `#/app/${mod.id}`
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash)
    }
    setRoute({ module: mod, focusBillId: null, expenseNoteId: null })
  }, [])

  const handleSelectExpenseNote = useCallback((noteId: ExpenseNoteId | null) => {
    const expensesMod = HOME_MODULES.find((m) => m.id === 'expenses') ?? null
    if (noteId) {
      const targetHash = `#/app/expenses?note=${encodeURIComponent(noteId)}`
      window.history.pushState(null, '', targetHash)
    } else {
      window.history.replaceState(null, '', '#/app/expenses')
    }
    setRoute({
      module: expensesMod,
      focusBillId: null,
      expenseNoteId: noteId,
    })
  }, [])

  const clearFocusBill = useCallback(() => {
    setRoute((prev) => ({ ...prev, focusBillId: null }))
    if (window.location.hash.includes('focusBill=')) {
      window.history.replaceState(null, '', '#/app/bills')
    }
  }, [])

  const closeModule = useCallback(() => {
    setRoute({ module: null, focusBillId: null, expenseNoteId: null })
    setUrgentBillsCount(getUrgentBillsCount())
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

  const activeModule = route.module
  const deviceClassName =
    activeModule?.mode === 'in-app'
      ? 'mcore-device viewer-open'
      : activeModule?.mode === 'native'
        ? 'mcore-device native-open'
        : 'mcore-device'

  return (
    <div className="mcore-stage" onContextMenu={handleContextMenu}>
      <div className={deviceClassName}>
        {/* Opening Splash Screen (desktop browser preview only) */}
        {splashState !== 'hidden' && (
          <SplashScreen exiting={splashState === 'exiting'} />
        )}

        {activeModule?.id === 'bills' ? (
          <BillsApp
            focusBillId={route.focusBillId}
            onClearFocusBill={clearFocusBill}
            onBackHome={closeModule}
          />
        ) : activeModule?.id === 'expenses' ? (
          <ExpensesApp
            activeNoteId={route.expenseNoteId}
            onSelectNote={handleSelectExpenseNote}
            onBackHome={closeModule}
          />
        ) : activeModule ? (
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
              {/* In-App APK Update Banner (shows automatically when a newer GitHub release is live!) */}
              {apkUpdate.updateAvailable && apkUpdate.remote && (
                <button
                  type="button"
                  className="apk-update-banner"
                  onClick={() => triggerApkInstallDownload(apkUpdate.remote!.apkUrl)}
                >
                  <div className="apk-update-copy">
                    <span className="apk-update-title">
                      Update Available · v{apkUpdate.remote.versionName}
                    </span>
                    <span className="apk-update-sub">
                      Tap to install in-place — all your bills &amp; data stay intact
                    </span>
                  </div>
                  <span className="apk-update-cta">Update</span>
                </button>
              )}

              {/* First-time Android Web Visitor Download Prompt */}
              {apkUpdate.canDownloadApkOnWeb && apkUpdate.remote && (
                <button
                  type="button"
                  className="apk-update-banner"
                  onClick={() => triggerApkInstallDownload(apkUpdate.remote!.apkUrl)}
                >
                  <div className="apk-update-copy">
                    <span className="apk-update-title">
                      Install MCore Native App (.apk)
                    </span>
                    <span className="apk-update-sub">
                      Enables 11:00 AM offline alarms &amp; persistent storage (v
                      {apkUpdate.remote.versionName})
                    </span>
                  </div>
                  <span className="apk-update-cta">Download</span>
                </button>
              )}

              {/* Personal Hub Overview Banner */}
              <section className="heritage-banner" aria-label="Welcome overview">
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
                      const badgeCount = mod.id === 'bills' ? urgentBillsCount : 0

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

            {/* 4. Pinned Bottom Navigation Dock */}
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
                <span>v{versionLabel}</span>
              </div>
            </nav>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
