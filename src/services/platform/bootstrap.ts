import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { syncAllMCoreNotifications } from '../notifications/notificationService'
import {
  billsStore,
  checkBrowserPost11AmNotifications,
} from '../storage/billsStore'
import { expensesStore } from '../storage/expensesStore'
import { homeLayoutStore } from '../storage/homeLayoutStore'
import { ipoCheckStore } from '../storage/ipoCheckStore'
import { plannerStore, runPlannerDailyMaintenance } from '../storage/plannerStore'
import { recipesStore } from '../storage/recipesStore'

export const DESKTOP_SPLASH_DURATION_MS = 1150

export function shouldSkipHtmlSplash(): boolean {
  if (typeof window === 'undefined') return false
  if (Capacitor.isNativePlatform()) return true

  const params = new URLSearchParams(window.location.search)
  if (params.get('source') === 'pwa') return true

  const nav = window.navigator as Navigator & { standalone?: boolean }
  if (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    nav.standalone === true ||
    document.referrer.startsWith('android-app://')
  ) {
    return true
  }

  if (!import.meta.env.DEV && /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent)) {
    return true
  }

  return false
}

export async function preloadAppResources(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await StatusBar.setBackgroundColor({ color: '#082017' })
      await StatusBar.setStyle({ style: Style.Dark })
    } catch {
      // Ignore if status bar unavailable
    }
  }

  await Promise.all([
    billsStore.hydrate(),
    expensesStore.hydrate(),
    recipesStore.hydrate(),
    homeLayoutStore.hydrate(),
    ipoCheckStore.hydrate(),
    plannerStore.hydrate(),
  ])
  runPlannerDailyMaintenance()
  await syncAllMCoreNotifications()
  void checkBrowserPost11AmNotifications()
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export async function initializeMCore(skipSplashDelay: boolean): Promise<void> {
  const minSplashMs = skipSplashDelay ? 0 : DESKTOP_SPLASH_DURATION_MS
  await Promise.all([preloadAppResources(), delay(minSplashMs)])
}
