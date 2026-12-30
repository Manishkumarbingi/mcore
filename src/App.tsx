import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import './components/common/common.css'
import { SplashScreen } from './components/home/SplashScreen'
import { type ActiveModalState } from './context/AppStateContext'
import { AppStateProvider } from './context/AppStateProvider'
import { AllFeaturesPage } from './pages/AllFeaturesPage'
import { BillAlertsPage } from './pages/BillAlertsPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { HomePage } from './pages/HomePage'
import { IpoCheckPage } from './pages/IpoCheckPage'
import { IpoTrackerPage } from './pages/IpoTrackerPage'
import { PlannerPage } from './pages/PlannerPage'
import { RecipeBookPage } from './pages/RecipeBookPage'
import { useRouter } from './router/RouterContext'
import { RouterProvider } from './router/RouterProvider'
import { initializeMCore, shouldSkipHtmlSplash } from './services/platform/bootstrap'

const SPLASH_EXIT_TRANSITION_MS = 380

function AppViewportShell() {
  const { route } = useRouter()
  const [splashState, setSplashState] = useState<'visible' | 'exiting' | 'hidden'>(() =>
    shouldSkipHtmlSplash() ? 'hidden' : 'visible',
  )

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

  const isFullFrameViewer =
    route.page === 'gmp-tracker' ||
    (route.page === 'ipo-check' && route.portal !== null)

  const deviceClassName = isFullFrameViewer
    ? 'mcore-device viewer-open'
    : route.page === 'home'
      ? 'mcore-device'
      : 'mcore-device native-open'

  return (
    <div className="mcore-stage" onContextMenu={handleContextMenu}>
      <div className={deviceClassName}>
        {splashState !== 'hidden' && (
          <SplashScreen exiting={splashState === 'exiting'} />
        )}

        {route.page === 'home' && (
          <HomePage hiddenBehindSplash={splashState === 'visible'} />
        )}
        {route.page === 'all-features' && <AllFeaturesPage />}
        {route.page === 'gmp-tracker' && <IpoTrackerPage />}
        {route.page === 'ipo-check' && (
          <IpoCheckPage
            activeIpoId={route.ipoId}
            activePortalCode={route.portal}
            activePanParam={route.pan}
          />
        )}
        {route.page === 'bills' && <BillAlertsPage focusBillId={route.focusBillId} />}
        {route.page === 'expenses' && <ExpensesPage activeNoteId={route.noteId} />}
        {route.page === 'recipes' && (
          <RecipeBookPage
            activeCategoryId={route.categoryId}
            activeRecipeId={route.recipeId}
          />
        )}
        {route.page === 'planner' && <PlannerPage activeDayYmd={route.day} />}
      </div>
    </div>
  )
}

export default function App() {
  const [activeModal, setActiveModal] = useState<ActiveModalState | null>(null)

  // Intercepts Android Back button when a modal sheet is open so Back closes the modal first
  const handleBackIntercept = useCallback((): boolean => {
    if (activeModal !== null) {
      setActiveModal(null)
      return true
    }
    return false
  }, [activeModal])

  const handleRouteChange = useCallback(() => {
    setActiveModal(null)
  }, [])

  return (
    <RouterProvider
      onBackIntercept={handleBackIntercept}
      onRouteChange={handleRouteChange}
    >
      <AppStateProvider activeModal={activeModal} onModalChange={setActiveModal}>
        <AppViewportShell />
      </AppStateProvider>
    </RouterProvider>
  )
}
