import { useState } from 'react'
import { BackupModalContent } from '../common/BackupModalContent'
import { ModalSheet } from '../common/ModalSheet'

interface BillAlertsModalProps {
  notifEnabled: boolean
  onClose: () => void
  onEnableAndTest: () => Promise<{ ok: boolean; text: string }>
  onExportBackup: () => void
  onImportBackup: (rawJson: string) => { ok: boolean; message: string }
}

export function BillAlertsModal({
  notifEnabled,
  onClose,
  onEnableAndTest,
  onExportBackup,
  onImportBackup,
}: BillAlertsModalProps) {
  const [alertStatus, setAlertStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const handleTestClick = async () => {
    const res = await onEnableAndTest()
    setAlertStatus(res)
  }

  return (
    <ModalSheet title="11:00 AM Alerts & Privacy" onClose={onClose}>
      <button
        type="button"
        className="primary-cta-btn"
        onClick={() => void handleTestClick()}
      >
        {notifEnabled
          ? '✓ Refresh 11:00 AM Alarms & Send Test Popup'
          : '🔔 Enable 11:00 AM Notifications & Test'}
      </button>

      {alertStatus && (
        <div
          className={
            alertStatus.ok ? 'feedback-status-box ok' : 'feedback-status-box err'
          }
        >
          {alertStatus.text}
        </div>
      )}

      <BackupModalContent
        description="100% Private On-Device Storage: Your billing details never leave your phone or touch any server. Native OS alarms fire offline at 11:00 AM and persist across app updates."
        exportLabel="Export Bills JSON"
        onExport={onExportBackup}
        onImportJson={onImportBackup}
      />
    </ModalSheet>
  )
}
