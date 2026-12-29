import { useRef, useState, type ChangeEvent } from 'react'
import { MCoreLogo } from '../../assets/icons'
import { HOME_MODULES, MAX_PINNED_HOME_SLOTS } from '../../config/modules'
import { useAppState } from '../../context/AppStateContext'
import { getCurrentVersionLabel } from '../../services/platform/appUpdater'
import {
  exportMasterBackupFile,
  importMasterBackupJson,
} from '../../services/storage/masterBackup'
import { ModalSheet } from '../common/ModalSheet'

export function HubProfileModal() {
  const { closeModal, pinnedModuleIds, refreshHubMetrics } = useAppState()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const versionLabel = getCurrentVersionLabel()

  const handleExport = () => {
    exportMasterBackupFile()
    setStatus({
      ok: true,
      text: 'Master backup downloaded (Bills, Expenses, Recipes & Home layout).',
    })
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const text = await file.text()
    const result = importMasterBackupJson(text)
    if (result.ok) {
      refreshHubMetrics()
    }
    setStatus({ ok: result.ok, text: result.message })
  }

  return (
    <ModalSheet
      headerLeft={
        <div className="hub-profile-head">
          <MCoreLogo size={38} withTile={true} className="topbar-coin" />
          <div className="hub-profile-titles">
            <span className="hub-profile-name">MCore Hub</span>
            <span className="hub-profile-ver">Version v{versionLabel} · Offline Vault</span>
          </div>
        </div>
      }
      ariaLabel="MCore Hub & Backup"
      onClose={closeModal}
    >
      <div className="hub-stats-grid">
        <div className="hub-stat-box">
          <span className="hub-stat-val">{HOME_MODULES.length}</span>
          <span className="hub-stat-lbl">Total Apps</span>
        </div>
        <div className="hub-stat-box">
          <span className="hub-stat-val">
            {pinnedModuleIds.length}/{MAX_PINNED_HOME_SLOTS}
          </span>
          <span className="hub-stat-lbl">Home Slots</span>
        </div>
        <div className="hub-stat-box">
          <span className="hub-stat-val">100%</span>
          <span className="hub-stat-lbl">On-Device</span>
        </div>
      </div>

      <div className="info-callout-box">
        All personal bills, expense notes, recipes, and layout preferences stay strictly
        on your phone. Export a single Master Backup anytime to keep an offline copy.
      </div>

      {status && (
        <div className={`feedback-status-box ${status.ok ? 'ok' : 'err'}`}>
          {status.text}
        </div>
      )}

      <div className="secondary-actions-row">
        <button type="button" className="secondary-action-btn" onClick={handleExport}>
          Export Full Backup
        </button>
        <button
          type="button"
          className="secondary-action-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          Restore Backup
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={handleImportFile}
        />
      </div>
    </ModalSheet>
  )
}
