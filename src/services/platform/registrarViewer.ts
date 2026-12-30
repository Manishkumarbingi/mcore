import { Capacitor, registerPlugin } from '@capacitor/core'
import type { SavedPanProfile } from '../storage/ipoCheckStore'

interface RegistrarViewerNativePlugin {
  open: (options: {
    url: string
    title: string
    activePan?: string
    pans: Array<{ id: string; label: string; pan: string }>
  }) => Promise<void>
  goBackMainWebView: () => Promise<{ wentBack: boolean }>
}

const RegistrarViewer = registerPlugin<RegistrarViewerNativePlugin>('RegistrarViewer')

export function isNativeRegistrarViewerSupported(): boolean {
  return Capacitor.isNativePlatform()
}

export async function openNativeRegistrarViewer(options: {
  url: string
  title: string
  activePan?: string
  pans: SavedPanProfile[]
}): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false
  }
  try {
    await RegistrarViewer.open({
      url: options.url,
      title: options.title,
      activePan: options.activePan,
      pans: options.pans.map((p) => ({
        id: p.id,
        label: p.label,
        pan: p.pan,
      })),
    })
    return true
  } catch {
    return false
  }
}

/**
 * Triggers Android's native `WebView.goBack()` on the main Capacitor bridge WebView so
 * embedded cross-origin iframes (such as IPO Tracker) traverse their internal hash/page
 * history before popping back to MCore Home.
 */
export async function goBackNativeMainWebView(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false
  }
  try {
    const res = await RegistrarViewer.goBackMainWebView()
    return Boolean(res.wentBack)
  } catch {
    window.history.back()
    return true
  }
}
