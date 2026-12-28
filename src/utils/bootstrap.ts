/**
 * Startup data & file preloader for MCore.
 *
 * Why mobile skips the custom HTML splash screen:
 * Android 12+ (and iOS standalone) ALWAYS displays a native OS cold-start splash screen
 * with the MCore gold coin emblem before WebView JS even starts. In addition, on cold-boot
 * after clearing RAM on Android, `matchMedia('(display-mode: standalone)')` can briefly read
 * `false` on frame 0 before `WebappActivity` binds. Detecting mobile/standalone synchronously
 * guarantees we land straight on the Home Screen right after the OS splash—never two splashes.
 */

export const DESKTOP_SPLASH_DURATION_MS = 1150

export function shouldSkipHtmlSplash(): boolean {
  if (typeof window === 'undefined') return false

  const params = new URLSearchParams(window.location.search)
  if (params.get('source') === 'pwa') {
    return true
  }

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

  // In production on Android/iOS phones, avoid showing a second splash after the OS launch screen
  if (!import.meta.env.DEV && /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent)) {
    return true
  }

  return false
}

export async function preloadAppResources(): Promise<void> {
  // Future file/data loaders plug in here (e.g. bills, alerts, finance data, cached settings)
  await Promise.resolve()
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
