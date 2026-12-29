import { triggerApkInstallDownload } from '../../services/platform/appUpdater'
import { useAppState } from '../../context/AppStateContext'

export function ApkUpdateBanner() {
  const { apkUpdate } = useAppState()

  if (apkUpdate.updateAvailable && apkUpdate.remote) {
    return (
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
    )
  }

  if (apkUpdate.canDownloadApkOnWeb && apkUpdate.remote) {
    return (
      <button
        type="button"
        className="apk-update-banner"
        onClick={() => triggerApkInstallDownload(apkUpdate.remote!.apkUrl)}
      >
        <div className="apk-update-copy">
          <span className="apk-update-title">Install MCore Native App (.apk)</span>
          <span className="apk-update-sub">
            Enables 11:00 AM offline alarms &amp; persistent storage (v
            {apkUpdate.remote.versionName})
          </span>
        </div>
        <span className="apk-update-cta">Download</span>
      </button>
    )
  }

  return null
}
