import { useState } from 'react'
import { IpoCheckIcon } from '../../assets/icons'
import {
  REGISTRAR_PORTAL_URLS,
  type RegistrarCode,
} from '../../services/ipo-check/registrarService'
import type { SavedPanProfile } from '../../services/storage/ipoCheckStore'
import { AppHeader } from '../common/AppHeader'
import { EmbeddedFrame } from '../ipo-tracker/EmbeddedFrame'

interface InAppRegistrarViewerProps {
  portalCode: RegistrarCode
  pans: SavedPanProfile[]
  initialActivePan: string | null
  backLabel: string
  onBack: () => void
  onOpenAddPan: () => void
}

export function InAppRegistrarViewer({
  portalCode,
  pans,
  initialActivePan,
  backLabel,
  onBack,
  onOpenAddPan,
}: InAppRegistrarViewerProps) {
  const meta = REGISTRAR_PORTAL_URLS[portalCode]
  const embedUrl =
    import.meta.env.DEV && meta.devEmbedUrl ? meta.devEmbedUrl : meta.url
  const [loading, setLoading] = useState(true)
  const [cacheBust, setCacheBust] = useState<number | null>(null)
  const [copiedPan, setCopiedPan] = useState<string | null>(
    initialActivePan ?? pans[0]?.pan ?? null,
  )

  const handleCopyChip = async (profile: SavedPanProfile) => {
    try {
      await navigator.clipboard.writeText(profile.pan)
    } catch {
      // Ignore clipboard error
    }
    setCopiedPan(profile.pan)
  }

  const handleReload = () => {
    setLoading(true)
    setCacheBust(Date.now())
  }

  const handleOpenExternal = () => {
    window.open(meta.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="module-page" role="region" aria-label={meta.shortLabel}>
      <AppHeader
        backLabel={backLabel}
        onBack={onBack}
        title={meta.shortLabel}
        Icon={IpoCheckIcon}
        rightSlot={
          <div className="viewer-header-actions">
            <button
              type="button"
              className="webview-reload-btn"
              onClick={handleReload}
              aria-label="Reload registrar page"
              title="Reload"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 20 20"
                fill="none"
                className={loading ? 'spin-icon' : ''}
                aria-hidden="true"
              >
                <path
                  d="M16.5 10A6.5 6.5 0 1 1 14.6 5.4M16.5 3.5V7H13"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              type="button"
              className="webview-reload-btn"
              onClick={handleOpenExternal}
              aria-label="Open registrar externally"
              title="Open in browser"
            >
              ↗
            </button>
          </div>
        }
      />

      {/* Pinned Top Multi-PAN Switcher Bar */}
      <div className="registrar-pan-switcher-bar" role="region" aria-label="Saved PAN Switcher">
        <span className="registrar-pan-bar-label">PAN:</span>

        {pans.length === 0 ? (
          <button
            type="button"
            className="pan-switch-chip"
            onClick={onOpenAddPan}
          >
            + Add Saved PAN
          </button>
        ) : (
          <div className="registrar-pan-chips-scroll">
            {pans.map((profile) => {
              const isCopied = copiedPan === profile.pan
              return (
                <button
                  key={profile.id}
                  type="button"
                  className={
                    isCopied ? 'pan-switch-chip copied' : 'pan-switch-chip'
                  }
                  onClick={() => void handleCopyChip(profile)}
                >
                  <span>
                    {profile.label} · {isCopied ? 'Copied ✓' : 'Copy'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <EmbeddedFrame
        url={embedUrl}
        title={meta.label}
        cacheBust={cacheBust}
        loading={loading}
        onLoaded={() => setLoading(false)}
      />
    </div>
  )
}
