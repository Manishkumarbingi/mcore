import { useCallback, useEffect, useMemo, useState } from 'react'
import { IpoCheckIcon } from '../assets/icons'
import { AppHeader } from '../components/common/AppHeader'
import { BackupModalContent } from '../components/common/BackupModalContent'
import { ModalSheet } from '../components/common/ModalSheet'
import { ToastBanner } from '../components/common/ToastBanner'
import { AllotmentCheckerView } from '../components/ipo-check/AllotmentCheckerView'
import { InAppRegistrarViewer } from '../components/ipo-check/InAppRegistrarViewer'
import '../components/ipo-check/ipo-check.css'
import { PanFormModal } from '../components/ipo-check/PanFormModal'
import { PanVaultCard } from '../components/ipo-check/PanVaultCard'
import { useAppState } from '../context/AppStateContext'
import { useRouter } from '../router/RouterContext'
import {
  REGISTRAR_PORTAL_URLS,
  fetchUnifiedAllotmentIpos,
  type AllotmentIpoOption,
  type RegistrarCode,
} from '../services/ipo-check/registrarService'
import {
  isNativeRegistrarViewerSupported,
  openNativeRegistrarViewer,
} from '../services/platform/registrarViewer'
import {
  ipoCheckStore,
  type IpoCheckSnapshot,
  type SavedPanProfile,
} from '../services/storage/ipoCheckStore'

interface IpoCheckPageProps {
  activeIpoId: string | null
  activePortalCode: RegistrarCode | null
  activePanParam: string | null
}

type IpoFilterTab = 'mainboard' | 'sme' | 'instant' | 'all'

export function IpoCheckPage({
  activeIpoId,
  activePortalCode,
  activePanParam,
}: IpoCheckPageProps) {
  const { goHome, navigate } = useRouter()
  const { activeModal, openModal, closeModal, showToast } = useAppState()

  const [snapshot, setSnapshot] = useState<IpoCheckSnapshot>(() => ipoCheckStore.load())
  const [revealPans, setRevealPans] = useState(false)

  const [ipos, setIpos] = useState<AllotmentIpoOption[]>([])
  const [loadingIpos, setLoadingIpos] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterTab, setFilterTab] = useState<IpoFilterTab>('mainboard')

  const loadIpos = useCallback(async () => {
    setLoadingIpos(true)
    const list = await fetchUnifiedAllotmentIpos()
    setIpos(list)
    setLoadingIpos(false)
  }, [])

  useEffect(() => {
    let mounted = true
    void ipoCheckStore.hydrate().then((fresh) => {
      if (mounted) setSnapshot(fresh)
    })
    void fetchUnifiedAllotmentIpos().then((list) => {
      if (mounted) {
        setIpos(list)
        setLoadingIpos(false)
      }
    })
    return () => {
      mounted = false
    }
  }, [])

  const selectedIpo = useMemo(
    () => (activeIpoId ? ipos.find((item) => item.id === activeIpoId) ?? null : null),
    [activeIpoId, ipos],
  )

  const filteredIpos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return ipos.filter((item) => {
      if (filterTab === 'mainboard') {
        if (item.category !== 'Mainboard') return false
      } else if (filterTab === 'sme') {
        if (item.category !== 'SME') return false
      } else if (filterTab === 'instant') {
        if (item.checkMode !== 'auto-mufg' && item.checkMode !== 'auto-skyline') {
          return false
        }
      }

      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.registrarLabel.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      )
    })
  }, [ipos, filterTab, searchQuery])

  const handleSavePan = (payload: { editingId?: string; label: string; pan: string }) => {
    let nextPans: SavedPanProfile[]
    if (payload.editingId) {
      nextPans = snapshot.pans.map((p) =>
        p.id === payload.editingId
          ? { ...p, label: payload.label, pan: payload.pan }
          : p,
      )
    } else {
      nextPans = [
        ...snapshot.pans,
        {
          id: crypto.randomUUID(),
          label: payload.label,
          pan: payload.pan,
          createdAt: new Date().toISOString(),
        },
      ]
    }

    const updated = ipoCheckStore.save({ ...snapshot, pans: nextPans })
    setSnapshot(updated)
    closeModal()
    showToast(
      payload.editingId
        ? `Updated ${payload.label}'s PAN`
        : `Saved ${payload.label}'s PAN locally`,
    )
  }

  const handleDeletePan = (id: string) => {
    const target = snapshot.pans.find((p) => p.id === id)
    const updated = ipoCheckStore.save({
      ...snapshot,
      pans: snapshot.pans.filter((p) => p.id !== id),
    })
    setSnapshot(updated)
    closeModal()
    if (target) {
      showToast(`Removed ${target.label}'s PAN`)
    }
  }

  const handleCopyPanOnly = async (profile: SavedPanProfile) => {
    try {
      await navigator.clipboard.writeText(profile.pan)
      showToast(`Copied ${profile.label}'s PAN to clipboard`)
    } catch {
      showToast(`PAN: ${profile.pan}`)
    }
  }

  const handleOpenRegistrarPortal = async (
    registrarCode: RegistrarCode,
    pan?: string,
    label?: string,
  ) => {
    const meta = REGISTRAR_PORTAL_URLS[registrarCode]

    if (pan) {
      try {
        await navigator.clipboard.writeText(pan)
      } catch {
        // Ignore clipboard failure
      }
    }

    // 1. On Native Android APK: open MCore's built-in Native Registrar WebView + Pinned Multi-PAN Bar
    if (isNativeRegistrarViewerSupported()) {
      const opened = await openNativeRegistrarViewer({
        url: meta.url,
        title: meta.shortLabel,
        activePan: pan,
        pans: snapshot.pans,
      })
      if (opened) return
    }

    // 2. On Web / Laptop: if registrar allows iframes, open in-app viewer with Top Multi-PAN Bar
    if (meta.supportsWebIframe) {
      if (pan && label) {
        showToast(`Copied ${label}'s PAN — select IPO & paste below`)
      }
      navigate({
        page: 'ipo-check',
        ipoId: activeIpoId,
        portal: registrarCode,
        pan: pan ?? null,
      })
      return
    }

    // 3. Automatic external fallback when registrar blocks browser iframes via X-Frame-Options
    if (pan && label) {
      showToast(
        `Copied ${label}'s PAN — opened ${meta.shortLabel} externally (iframe restricted)`,
      )
    }
    window.open(meta.url, '_blank', 'noopener,noreferrer')
  }

  if (activePortalCode) {
    return (
      <>
        <InAppRegistrarViewer
          portalCode={activePortalCode}
          pans={snapshot.pans}
          initialActivePan={activePanParam}
          backLabel={selectedIpo ? 'Status' : 'IPOs'}
          onBack={() =>
            navigate(
              {
                page: 'ipo-check',
                ipoId: activeIpoId,
                portal: null,
                pan: null,
              },
              { replace: true },
            )
          }
          onOpenAddPan={() => openModal({ type: 'pan-form' })}
        />

        {activeModal?.type === 'pan-form' && (
          <PanFormModal
            initialProfile={activeModal.profile}
            existingPans={snapshot.pans}
            onClose={closeModal}
            onSave={handleSavePan}
            onDelete={handleDeletePan}
          />
        )}
      </>
    )
  }

  return (
    <div className="module-page" role="region" aria-label="IPO Check">
      <AppHeader
        backLabel={selectedIpo ? 'IPOs' : 'Home'}
        onBack={() => {
          if (selectedIpo) {
            navigate(
              { page: 'ipo-check', ipoId: null, portal: null, pan: null },
              { replace: true },
            )
          } else {
            goHome()
          }
        }}
        title={selectedIpo ? 'Allotment Status' : 'IPO Check'}
        Icon={IpoCheckIcon}
        rightSlot={
          <button
            type="button"
            className="toolbar-util-btn"
            onClick={() => openModal({ type: 'ipo-check-backup' })}
          >
            <span>Backup</span>
          </button>
        }
      />

      <div className="module-scroll-body">
        <ToastBanner />

        {selectedIpo ? (
          <AllotmentCheckerView
            key={selectedIpo.id}
            ipo={selectedIpo}
            pans={snapshot.pans}
            revealPans={revealPans}
            onAddPan={() => openModal({ type: 'pan-form' })}
            onOpenRegistrarPortal={(code, pan, label) =>
              void handleOpenRegistrarPortal(code, pan, label)
            }
          />
        ) : (
          <>
            <PanVaultCard
              pans={snapshot.pans}
              revealPans={revealPans}
              onToggleReveal={() => setRevealPans((prev) => !prev)}
              onAddPan={() => openModal({ type: 'pan-form' })}
              onEditPan={(profile) => openModal({ type: 'pan-form', profile })}
              onCopyPan={(profile) => void handleCopyPanOnly(profile)}
            />

            <div className="ipo-controls-stack">
              <div className="ipo-search-row">
                <div className="ipo-search-box">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 20 20"
                    fill="none"
                    className="ipo-search-icon"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="9" r="5.8" stroke="currentColor" strokeWidth="1.8" />
                    <path
                      d="M13.5 13.5L17 17"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    type="search"
                    className="ipo-search-input"
                    placeholder="Search closed IPO…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search closed IPOs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="ipo-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="ipo-refresh-btn"
                  onClick={() => void loadIpos()}
                  aria-label="Refresh closed IPO list"
                  title="Refresh closed IPO list"
                >
                  ↻
                </button>
              </div>

              <div className="ipo-filter-pills" role="tablist">
                {(
                  [
                    ['mainboard', 'Mainboard'],
                    ['sme', 'SME'],
                    ['instant', '⚡ Auto-Fetch'],
                    ['all', 'All Closed'],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    aria-selected={filterTab === tabId}
                    className={
                      filterTab === tabId ? 'ipo-filter-pill active' : 'ipo-filter-pill'
                    }
                    onClick={() => setFilterTab(tabId)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="info-callout-box" role="note">
                Showing only <strong>closed &amp; listing-day IPOs</strong> in the active
                allotment window (open and past-listed issues are hidden automatically).
              </div>
            </div>

            {loadingIpos ? (
              <div className="empty-state-card">
                <h3 className="empty-state-title">Loading Closed IPOs…</h3>
                <p className="empty-state-sub">
                  Checking closed, unlisted issues awaiting or holding allotment.
                </p>
              </div>
            ) : filteredIpos.length === 0 ? (
              <div className="empty-state-card">
                <h3 className="empty-state-title">No Closed Unlisted IPOs</h3>
                <p className="empty-state-sub">
                  No {filterTab === 'all' ? '' : `${filterTab.toUpperCase()} `}IPOs are
                  currently between bidding close and listing day.
                </p>
              </div>
            ) : (
              <div className="ipo-directory-list">
                {filteredIpos.map((item) => {
                  const isInstant =
                    item.checkMode === 'auto-mufg' || item.checkMode === 'auto-skyline'
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="ipo-option-card"
                      onClick={() =>
                        navigate({
                          page: 'ipo-check',
                          ipoId: item.id,
                          portal: null,
                          pan: null,
                        })
                      }
                    >
                      <div className="ipo-option-main">
                        <span className="ipo-option-name">{item.name}</span>
                        <div className="ipo-option-badges">
                          <span className="ipo-tag">{item.category}</span>

                          {item.allotmentStatus === 'out' ? (
                            <span className="ipo-tag out">🟢 Allotment Out</span>
                          ) : (
                            <span className="ipo-tag upcoming">
                              ⏳ BoA {item.boaDate ?? 'Pending'} (Upcoming)
                            </span>
                          )}

                          {isInstant && item.registrarLabel && (
                            <span className="ipo-tag instant">
                              ⚡ {item.registrarLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="ipo-check-cta-chip">Check ›</span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Direct Official Registrar Portals */}
            <div className="quick-portals-card">
              <span className="quick-portals-title">
                Open Official Registrar Viewer (With Saved PAN Bar)
              </span>
              <div className="quick-portals-grid">
                {(
                  [
                    'mufg',
                    'kfintech',
                    'bigshare',
                    'bse',
                    'skyline',
                    'purva',
                    'maashitla',
                    'cameo',
                  ] as const
                ).map((code) => {
                  const meta = REGISTRAR_PORTAL_URLS[code]
                  return (
                    <button
                      key={code}
                      type="button"
                      className="quick-portal-chip"
                      onClick={() => {
                        const first = snapshot.pans[0]
                        void handleOpenRegistrarPortal(code, first?.pan, first?.label)
                      }}
                    >
                      {meta.shortLabel}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {activeModal?.type === 'pan-form' && (
        <PanFormModal
          initialProfile={activeModal.profile}
          existingPans={snapshot.pans}
          onClose={closeModal}
          onSave={handleSavePan}
          onDelete={handleDeletePan}
        />
      )}

      {activeModal?.type === 'ipo-check-backup' && (
        <ModalSheet title="PAN Vault Backup" onClose={closeModal}>
          <BackupModalContent
            description="Your saved PAN profiles never leave your phone. Export a local JSON backup if switching devices."
            exportLabel="Export PANs JSON"
            onExport={() => ipoCheckStore.exportBackupFile(snapshot)}
            onImportJson={(raw) => {
              const res = ipoCheckStore.importBackupJson(raw)
              if (res.ok && res.snapshot) {
                setSnapshot(res.snapshot)
              }
              return { ok: res.ok, message: res.message }
            }}
          />
        </ModalSheet>
      )}
    </div>
  )
}
