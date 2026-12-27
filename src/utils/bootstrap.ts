/**
 * Startup data & file preloader for MCore.
 * Runs while the opening Splash Screen is displayed.
 * Add future file, local storage, or API initializers inside `preloadAppResources()`.
 */

export const MIN_SPLASH_DURATION_MS = 1850

async function preloadAppResources(): Promise<void> {
  // Future file/data loaders plug in here (e.g. bills, alerts, finance data, cached settings)
  await Promise.resolve()
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export async function initializeMCore(): Promise<void> {
  await Promise.all([preloadAppResources(), delay(MIN_SPLASH_DURATION_MS)])
}
