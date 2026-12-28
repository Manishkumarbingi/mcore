/**
 * Startup data & file preloader for MCore.
 * On installed mobile PWAs (`display-mode: standalone`), Android/iOS already shows
 * the native OS launch icon screen—so we skip any artificial delay and only wait
 * for real async data preloads (`preloadAppResources()`).
 */

export const BROWSER_SPLASH_DURATION_MS = 1200

export function isInstalledStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  )
}

async function preloadAppResources(): Promise<void> {
  // Future file/data loaders plug in here (e.g. bills, alerts, finance data, cached settings)
  await Promise.resolve()
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export async function initializeMCore(): Promise<void> {
  const minSplashMs = isInstalledStandaloneApp() ? 0 : BROWSER_SPLASH_DURATION_MS
  await Promise.all([preloadAppResources(), delay(minSplashMs)])
}
