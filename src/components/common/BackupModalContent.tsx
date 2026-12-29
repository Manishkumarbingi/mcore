import { useRef, useState, type ChangeEvent } from 'react'

interface BackupModalContentProps {
  description: string
  exportLabel: string
  onExport: () => void
  onImportJson: (rawJson: string) => { ok: boolean; message: string }
}

export function BackupModalContent({
  description,
  exportLabel,
  onExport,
  onImportJson,
}: BackupModalContentProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const raw = await file.text()
    const res = onImportJson(raw)
    setStatus({ ok: res.ok, text: res.message })
    e.target.value = ''
  }

  return (
    <>
      <div className="info-callout-box">{description}</div>

      <div className="secondary-actions-row">
        <button type="button" className="secondary-action-btn" onClick={onExport}>
          ⬇ {exportLabel}
        </button>
        <button
          type="button"
          className="secondary-action-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          ⬆ Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => void handleFileSelected(e)}
        />
      </div>

      {status && (
        <div className={status.ok ? 'feedback-status-box ok' : 'feedback-status-box err'}>
          {status.text}
        </div>
      )}
    </>
  )
}
