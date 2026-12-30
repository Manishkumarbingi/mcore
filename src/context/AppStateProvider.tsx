import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  DEFAULT_PINNED_MODULE_IDS,
  HOME_MODULES,
  type ModuleId,
} from '../config/modules'
import { useRouter } from '../router/RouterContext'
import {
  checkRemoteApkStatus,
  type ApkUpdateState,
} from '../services/platform/appUpdater'
import { getTimeGreetingSnapshot } from '../services/platform/timeGreeting'
import {
  BILLS_CHANGED_EVENT,
  getUrgentBillsCount,
} from '../services/storage/billsStore'
import {
  HOME_LAYOUT_CHANGED_EVENT,
  homeLayoutStore,
  sanitizePinnedIds,
} from '../services/storage/homeLayoutStore'
import { runPlannerDailyMaintenance } from '../services/storage/plannerStore'
import {
  AppStateContext,
  type ActiveModalState,
  type GlobalToastState,
} from './AppStateContext'

interface AppStateProviderProps {
  activeModal: ActiveModalState | null
  onModalChange: (next: ActiveModalState | null) => void
  children: ReactNode
}

export function AppStateProvider({
  activeModal,
  onModalChange,
  children,
}: AppStateProviderProps) {
  const { route } = useRouter()
  const [toast, setToast] = useState<GlobalToastState | null>(null)
  const [pinnedModuleIds, setPinnedModuleIds] = useState<ModuleId[]>(
    () => homeLayoutStore.load().pinnedIds,
  )
  const [timeSnap, setTimeSnap] = useState(() => getTimeGreetingSnapshot())
  const [urgentBillsCount, setUrgentBillsCount] = useState(() => getUrgentBillsCount())
  const [apkUpdate, setApkUpdate] = useState<ApkUpdateState>({
    updateAvailable: false,
    canDownloadApkOnWeb: false,
    remote: null,
  })

  const openModal = useCallback(
    (modal: ActiveModalState) => {
      onModalChange(modal)
    },
    [onModalChange],
  )

  const closeModal = useCallback(() => {
    onModalChange(null)
  }, [onModalChange])

  const showToast = useCallback(
    (text: string, action?: { label: string; onClick: () => void }) => {
      setToast({
        id: Date.now(),
        page: route.page,
        text,
        actionLabel: action?.label,
        onAction: action?.onClick,
      })
    },
    [route.page],
  )

  const dismissToast = useCallback(() => {
    setToast(null)
  }, [])

  // Auto-dismiss toasts (5.5s with Undo/action, 3.5s plain) and clear immediately on page exit
  useEffect(() => {
    if (!toast) return
    const delayMs = toast.page !== route.page ? 0 : toast.onAction ? 5500 : 3500
    const timerId = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current))
    }, delayMs)
    return () => {
      window.clearTimeout(timerId)
    }
  }, [toast, route.page])

  const visibleToast = toast && toast.page === route.page ? toast : null

  const updatePinnedModules = useCallback((nextIds: ModuleId[]) => {
    const clean = sanitizePinnedIds(nextIds)
    const saved = homeLayoutStore.save({
      pinnedIds: clean,
      knownIds: HOME_MODULES.map((m) => m.id),
      customized: true,
      updatedAt: new Date().toISOString(),
    })
    setPinnedModuleIds(saved.pinnedIds)
  }, [])

  const resetPinnedModules = useCallback(() => {
    const saved = homeLayoutStore.save({
      pinnedIds: [...DEFAULT_PINNED_MODULE_IDS],
      knownIds: HOME_MODULES.map((m) => m.id),
      customized: false,
      updatedAt: new Date().toISOString(),
    })
    setPinnedModuleIds(saved.pinnedIds)
  }, [])

  const refreshHubMetrics = useCallback(() => {
    setTimeSnap(getTimeGreetingSnapshot())
    setUrgentBillsCount(getUrgentBillsCount())
    runPlannerDailyMaintenance()
  }, [])

  useEffect(() => {
    let cancelled = false
    void checkRemoteApkStatus().then((status) => {
      if (!cancelled) setApkUpdate(status)
    })

    const syncHomeLayout = () => {
      setPinnedModuleIds(homeLayoutStore.load().pinnedIds)
    }

    const intervalId = window.setInterval(refreshHubMetrics, 30_000)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshHubMetrics()
        void checkRemoteApkStatus().then((status) => {
          if (!cancelled) setApkUpdate(status)
        })
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', refreshHubMetrics)
    window.addEventListener(BILLS_CHANGED_EVENT, refreshHubMetrics)
    window.addEventListener(HOME_LAYOUT_CHANGED_EVENT, syncHomeLayout)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', refreshHubMetrics)
      window.removeEventListener(BILLS_CHANGED_EVENT, refreshHubMetrics)
      window.removeEventListener(HOME_LAYOUT_CHANGED_EVENT, syncHomeLayout)
    }
  }, [refreshHubMetrics])

  const value = useMemo(
    () => ({
      activeModal,
      openModal,
      closeModal,
      toast: visibleToast,
      showToast,
      dismissToast,
      pinnedModuleIds,
      updatePinnedModules,
      resetPinnedModules,
      urgentBillsCount,
      timeSnap,
      apkUpdate,
      refreshHubMetrics,
    }),
    [
      activeModal,
      openModal,
      closeModal,
      visibleToast,
      showToast,
      dismissToast,
      pinnedModuleIds,
      updatePinnedModules,
      resetPinnedModules,
      urgentBillsCount,
      timeSnap,
      apkUpdate,
      refreshHubMetrics,
    ],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}
