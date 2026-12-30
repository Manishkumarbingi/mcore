import { useCallback, useEffect, useState } from 'react'
import {
  REGISTRAR_PORTAL_URLS,
  canDirectFetchRegistrars,
  fetchMufgLiveCompanies,
  fetchSkylineLiveCompanies,
  normalizeCompanyComparisonKey,
  resolveInvestorGainRegistrar,
  runMultiPanAllotmentCheck,
  type AllotmentIpoOption,
  type PanAllotmentResult,
  type RegistrarCode,
  type RetryProgressInfo,
} from '../../services/ipo-check/registrarService'
import { maskPan, type SavedPanProfile } from '../../services/storage/ipoCheckStore'

interface AllotmentCheckerViewProps {
  ipo: AllotmentIpoOption
  pans: SavedPanProfile[]
  revealPans: boolean
  onAddPan: () => void
  onOpenRegistrarPortal: (
    registrarCode: RegistrarCode,
    pan?: string,
    label?: string,
  ) => void
}

function getStatusPillLabel(res: PanAllotmentResult): string {
  switch (res.status) {
    case 'allotted':
      return `ALLOTTED · ${res.sharesAllotted ?? ''} Shares`
    case 'not-allotted':
      return 'NOT ALLOTTED'
    case 'not-applied':
      return 'NO RECORD'
    case 'awaiting-upload':
      return 'AWAITING UPLOAD'
    case 'portal-required':
      return 'PORTAL CAPTCHA'
    case 'error':
      return 'SERVER BUSY'
  }
}

async function enrichIpoWithLiveRegistrar(
  baseIpo: AllotmentIpoOption,
): Promise<AllotmentIpoOption> {
  let enriched = { ...baseIpo }

  if (!enriched.registrarLabel && enriched.investorGainId) {
    const reg = await resolveInvestorGainRegistrar(enriched.investorGainId)
    if (reg) {
      enriched = {
        ...enriched,
        registrarCode: reg.code,
        registrarLabel: reg.label,
        portalUrl: reg.portalUrl,
      }
    } else {
      enriched = {
        ...enriched,
        registrarCode: 'bse',
        registrarLabel: 'BSE Portal',
        portalUrl: REGISTRAR_PORTAL_URLS.bse.url,
      }
    }
  }

  // If registrar is MUFG or Skyline and wasn't in the dropdown earlier, re-check live dropdown now!
  if (
    canDirectFetchRegistrars() &&
    !enriched.registrarCompanyId &&
    enriched.registrarCode === 'mufg'
  ) {
    const mufgList = await fetchMufgLiveCompanies()
    const targetNorm = normalizeCompanyComparisonKey(enriched.name)
    const match = mufgList.find((item) => {
      const mNorm = normalizeCompanyComparisonKey(item.companyName)
      return mNorm && targetNorm && (mNorm.includes(targetNorm) || targetNorm.includes(mNorm))
    })
    if (match) {
      return {
        ...enriched,
        registrarCompanyId: match.companyId,
        checkMode: 'auto-mufg',
        allotmentStatus: 'out',
      }
    }
    return {
      ...enriched,
      checkMode: 'awaiting-upload',
      allotmentStatus: 'upcoming',
    }
  }

  if (
    canDirectFetchRegistrars() &&
    !enriched.registrarCompanyId &&
    enriched.registrarCode === 'skyline'
  ) {
    const skyList = await fetchSkylineLiveCompanies()
    const targetNorm = normalizeCompanyComparisonKey(enriched.name)
    const match = skyList.find((item) => {
      const sNorm = normalizeCompanyComparisonKey(item.companyName)
      return sNorm && targetNorm && (sNorm.includes(targetNorm) || targetNorm.includes(sNorm))
    })
    if (match) {
      return {
        ...enriched,
        registrarCompanyId: match.companyId,
        checkMode: 'auto-skyline',
        allotmentStatus: 'out',
      }
    }
    return {
      ...enriched,
      checkMode: 'awaiting-upload',
      allotmentStatus: 'upcoming',
    }
  }

  return enriched
}

export function AllotmentCheckerView({
  ipo,
  pans,
  revealPans,
  onAddPan,
  onOpenRegistrarPortal,
}: AllotmentCheckerViewProps) {
  const [effectiveIpo, setEffectiveIpo] = useState<AllotmentIpoOption>(ipo)
  const [checking, setChecking] = useState(false)
  const [retryProgress, setRetryProgress] = useState<RetryProgressInfo | null>(null)
  const [results, setResults] = useState<PanAllotmentResult[] | null>(null)

  const executeCheck = useCallback(async () => {
    if (pans.length === 0) return
    setChecking(true)
    setRetryProgress({ attempt: 1, maxAttempts: 3 })
    try {
      const refreshedIpo = await enrichIpoWithLiveRegistrar(ipo)
      setEffectiveIpo(refreshedIpo)
      const res = await runMultiPanAllotmentCheck(refreshedIpo, pans, (info) => {
        setRetryProgress(info)
      })
      setResults(res)
    } finally {
      setChecking(false)
      setRetryProgress(null)
    }
  }, [ipo, pans])

  useEffect(() => {
    let cancelled = false

    async function init() {
      setChecking(true)
      setRetryProgress({ attempt: 1, maxAttempts: 3 })
      const refreshedIpo = await enrichIpoWithLiveRegistrar(ipo)
      if (cancelled) return
      setEffectiveIpo(refreshedIpo)

      if (pans.length > 0) {
        const res = await runMultiPanAllotmentCheck(refreshedIpo, pans, (info) => {
          if (!cancelled) setRetryProgress(info)
        })
        if (!cancelled) {
          setResults(res)
          setChecking(false)
          setRetryProgress(null)
        }
      } else {
        setChecking(false)
        setRetryProgress(null)
      }
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [ipo, pans])

  const isInstantMode =
    effectiveIpo.checkMode === 'auto-mufg' || effectiveIpo.checkMode === 'auto-skyline'

  const buttonText = checking
    ? retryProgress && retryProgress.attempt > 1
      ? `Checking… Retry ${retryProgress.attempt}/${retryProgress.maxAttempts}`
      : `Checking ${pans.length} Saved PAN${pans.length > 1 ? 's' : ''}…`
    : isInstantMode
      ? `Re-Check All ${pans.length} Saved PAN${pans.length > 1 ? 's' : ''}`
      : `Check / Refresh (${pans.length} PAN${pans.length > 1 ? 's' : ''})`

  const registrarDisplayName = effectiveIpo.registrarLabel || 'Official Portal'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <div className="selected-ipo-hero">
        <div className="ipo-option-badges">
          <span className="ipo-tag">{effectiveIpo.category}</span>
          {effectiveIpo.allotmentStatus === 'out' ? (
            <span className="ipo-tag out">🟢 Allotment Out</span>
          ) : (
            <span className="ipo-tag upcoming">
              ⏳ BoA {effectiveIpo.boaDate ?? 'Pending'} (Upcoming)
            </span>
          )}
          {effectiveIpo.registrarLabel && (
            <span className={isInstantMode ? 'ipo-tag instant' : 'ipo-tag registrar'}>
              {isInstantMode
                ? `⚡ Auto-Fetch · ${effectiveIpo.registrarLabel}`
                : `Registrar · ${effectiveIpo.registrarLabel}`}
            </span>
          )}
        </div>

        <h2 className="selected-ipo-name">{effectiveIpo.name}</h2>

        {(effectiveIpo.issuePrice ||
          effectiveIpo.lotSize ||
          effectiveIpo.subscription ||
          effectiveIpo.listingDate) && (
          <div className="ipo-option-meta">
            {[
              effectiveIpo.issuePrice ? `Price ${effectiveIpo.issuePrice}` : null,
              effectiveIpo.lotSize ? `Lot ${effectiveIpo.lotSize}` : null,
              effectiveIpo.subscription ? `Sub ${effectiveIpo.subscription}` : null,
              effectiveIpo.listingDate ? `Listing ${effectiveIpo.listingDate}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        )}

        {pans.length > 0 && (
          <button
            type="button"
            className="primary-cta-btn"
            onClick={() => void executeCheck()}
            disabled={checking}
          >
            {buttonText}
          </button>
        )}
      </div>

      {pans.length === 0 ? (
        <div className="empty-state-card">
          <h3 className="empty-state-title">No Saved PANs Yet</h3>
          <p className="empty-state-sub">
            Add at least one PAN to your local vault to check allotment status across all
            accounts at once.
          </p>
          <button type="button" className="gold-pill-btn" onClick={onAddPan}>
            <span>+ Add Your First PAN</span>
          </button>
        </div>
      ) : checking && !results ? (
        <div className="empty-state-card">
          <h3 className="empty-state-title">
            {retryProgress && retryProgress.attempt > 1
              ? `Checking… Retry ${retryProgress.attempt}/${retryProgress.maxAttempts}`
              : `Querying ${registrarDisplayName}…`}
          </h3>
          <p className="empty-state-sub">
            {retryProgress && retryProgress.attempt > 1
              ? 'Registrar server is busy—retrying automatically with a fresh session token.'
              : `Checking ${pans.length} saved PAN${pans.length > 1 ? 's' : ''} directly from your device.`}
          </p>
        </div>
      ) : (
        <div className="allotment-results-list">
          {(results ?? []).map((res) => (
            <div
              key={res.panId}
              className={
                res.status === 'allotted'
                  ? 'pan-result-card allotted'
                  : 'pan-result-card'
              }
            >
              <div className="pan-result-top">
                <div className="pan-profile-left">
                  <span className="pan-avatar" aria-hidden="true">
                    {res.label.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="pan-profile-info">
                    <span className="pan-profile-label">{res.label}</span>
                    <span className="pan-profile-code">
                      {revealPans ? res.pan : maskPan(res.pan)}
                    </span>
                  </div>
                </div>

                <span className={`status-pill ${res.status}`}>
                  {getStatusPillLabel(res)}
                </span>
              </div>

              {(res.applicantName || res.applicationNo || res.amountAdjusted) && (
                <div className="pan-result-details">
                  {res.applicantName && <span>Applicant: {res.applicantName}</span>}
                  {res.applicationNo && <span>App No: {res.applicationNo}</span>}
                  {res.amountAdjusted && <span>Adjusted: ₹{res.amountAdjusted}</span>}
                </div>
              )}

              <p className="pan-result-msg">{res.message}</p>

              <button
                type="button"
                className="portal-launch-btn"
                onClick={() =>
                  onOpenRegistrarPortal(
                    effectiveIpo.registrarCode,
                    res.pan,
                    res.label,
                  )
                }
              >
                <span>Open {registrarDisplayName} · Copy PAN</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Fallback Direct Portal Switcher */}
      <div className="quick-portals-card">
        <span className="quick-portals-title">
          Open Official Registrar Viewer (With Saved PAN Bar)
        </span>
        <div className="quick-portals-grid">
          {(['mufg', 'kfintech', 'bigshare', 'bse'] as const).map((code) => {
            const meta = REGISTRAR_PORTAL_URLS[code]
            return (
              <button
                key={code}
                type="button"
                className="quick-portal-chip"
                onClick={() => {
                  const first = pans[0]
                  onOpenRegistrarPortal(code, first?.pan, first?.label)
                }}
              >
                {meta.shortLabel}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
