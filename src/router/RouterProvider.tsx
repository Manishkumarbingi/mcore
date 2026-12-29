import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ModuleId } from '../config/modules'
import { registerNativeNotificationClickListener } from '../services/notifications/notificationService'
import { RouterContext, type NavigateOptions } from './RouterContext'
import {
  parseHashToRoute,
  resolveStepBackRoute,
  serializeRouteToHash,
  type AppRoute,
} from './routes'

interface RouterProviderProps {
  /** Optional hook allowing central modal state to intercept Back before route changes */
  onBackIntercept?: () => boolean
  children: ReactNode
}

export function RouterProvider({ onBackIntercept, children }: RouterProviderProps) {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashToRoute(window.location.hash) : { page: 'home' },
  )

  const interceptRef = useRef(onBackIntercept)
  useEffect(() => {
    interceptRef.current = onBackIntercept
  }, [onBackIntercept])

  const navigate = useCallback((nextRoute: AppRoute, options?: NavigateOptions) => {
    const targetHash = serializeRouteToHash(nextRoute)
    const targetUrl =
      targetHash || `${window.location.pathname}${window.location.search}`

    if (options?.replace || nextRoute.page === 'home') {
      window.history.replaceState(null, '', targetUrl)
    } else if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash)
    }

    setRoute(nextRoute)
  }, [])

  const goHome = useCallback(() => {
    navigate({ page: 'home' }, { replace: true })
  }, [navigate])

  const openAllFeatures = useCallback(() => {
    navigate({ page: 'all-features' })
  }, [navigate])

  const openModule = useCallback(
    (moduleId: ModuleId) => {
      switch (moduleId) {
        case 'gmp-tracker':
          navigate({ page: 'gmp-tracker' })
          break
        case 'bills':
          navigate({ page: 'bills', focusBillId: null })
          break
        case 'expenses':
          navigate({ page: 'expenses', noteId: null })
          break
        case 'recipes':
          navigate({ page: 'recipes', categoryId: null, recipeId: null })
          break
      }
    },
    [navigate],
  )

  const stepBack = useCallback(() => {
    if (interceptRef.current?.()) {
      return
    }
    const current = parseHashToRoute(window.location.hash)
    const parent = resolveStepBackRoute(current)
    if (parent === null) {
      if (Capacitor.isNativePlatform()) {
        void CapacitorApp.minimizeApp()
      }
      return
    }
    navigate(parent, { replace: true })
  }, [navigate])

  useEffect(() => {
    const syncFromWindow = () => {
      setRoute(parseHashToRoute(window.location.hash))
    }

    const focusBillDeepLink = (billId: string) => {
      navigate({ page: 'bills', focusBillId: billId || null })
    }

    const onServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; billId?: string } | undefined
      if (data?.type === 'MCORE_FOCUS_BILL') {
        focusBillDeepLink(data.billId ?? '')
      }
    }

    const removeNativeNotifListener = registerNativeNotificationClickListener(focusBillDeepLink)

    let removeBackListener: (() => void) | undefined
    if (Capacitor.isNativePlatform()) {
      const subPromise = CapacitorApp.addListener('backButton', () => {
        stepBack()
      })
      removeBackListener = () => {
        void subPromise.then((h) => h.remove())
      }
    }

    window.addEventListener('hashchange', syncFromWindow)
    window.addEventListener('popstate', syncFromWindow)
    navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage)

    return () => {
      window.removeEventListener('hashchange', syncFromWindow)
      window.removeEventListener('popstate', syncFromWindow)
      navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage)
      removeNativeNotifListener()
      removeBackListener?.()
    }
  }, [navigate, stepBack])

  const value = useMemo(
    () => ({ route, navigate, openModule, openAllFeatures, goHome, stepBack }),
    [route, navigate, openModule, openAllFeatures, goHome, stepBack],
  )

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}
