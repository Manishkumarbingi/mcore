import { Capacitor } from '@capacitor/core'

export interface RemoteVersionManifest {
  versionCode: number
  versionName: string
  apkUrl: string
  publishedAt: string
}

export interface ApkUpdateState {
  updateAvailable: boolean
  canDownloadApkOnWeb: boolean
  remote: RemoteVersionManifest | null
}

const REMOTE_VERSION_URL = 'https://manishkumarbingi.github.io/mcore/version.json'
export const DEFAULT_APK_URL = 'https://manishkumarbingi.github.io/mcore/MCore.apk'

export function getCurrentBuildNumber(): number {
  const raw = import.meta.env.VITE_BUILD_NUMBER as string | undefined
  const parsed = raw ? Number.parseInt(raw, 10) : 0
  return Number.isFinite(parsed) ? parsed : 0
}

export function getCurrentVersionLabel(): string {
  const raw = import.meta.env.VITE_APP_VERSION as string | undefined
  if (raw && raw.trim()) return raw.trim()
  return '0.0'
}

export async function checkRemoteApkStatus(): Promise<ApkUpdateState> {
  try {
    const res = await fetch(`${REMOTE_VERSION_URL}?t=${Date.now()}`, {
      cache: 'no-store',
    })
    if (!res.ok) {
      return { updateAvailable: false, canDownloadApkOnWeb: false, remote: null }
    }

    const remote = (await res.json()) as Partial<RemoteVersionManifest>
    if (typeof remote.versionCode !== 'number' || typeof remote.apkUrl !== 'string') {
      return { updateAvailable: false, canDownloadApkOnWeb: false, remote: null }
    }

    const fullRemote: RemoteVersionManifest = {
      versionCode: remote.versionCode,
      versionName:
        typeof remote.versionName === 'string' && remote.versionName.trim()
          ? remote.versionName
          : `${getCurrentVersionLabel().split('.')[0]}.${remote.versionCode}`,
      apkUrl: remote.apkUrl,
      publishedAt: typeof remote.publishedAt === 'string' ? remote.publishedAt : '',
    }

    const currentCode = getCurrentBuildNumber()
    const isNative = Capacitor.isNativePlatform()

    return {
      updateAvailable: isNative && currentCode > 0 && fullRemote.versionCode > currentCode,
      canDownloadApkOnWeb:
        !isNative &&
        !import.meta.env.DEV &&
        /Android/i.test(navigator.userAgent) &&
        fullRemote.versionCode > 0,
      remote: fullRemote,
    }
  } catch {
    return { updateAvailable: false, canDownloadApkOnWeb: false, remote: null }
  }
}

export function triggerApkInstallDownload(apkUrl: string = DEFAULT_APK_URL): void {
  window.open(apkUrl, '_blank', 'noopener,noreferrer')
}
