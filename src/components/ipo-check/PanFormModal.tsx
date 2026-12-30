import { useState } from 'react'
import {
  isValidIndianPan,
  normalizePanInput,
  type SavedPanProfile,
} from '../../services/storage/ipoCheckStore'
import { ModalSheet } from '../common/ModalSheet'

interface PanFormModalProps {
  initialProfile?: SavedPanProfile
  existingPans: SavedPanProfile[]
  onClose: () => void
  onSave: (payload: { editingId?: string; label: string; pan: string }) => void
  onDelete?: (id: string) => void
}

const HOLDER_PRESETS = ['Manish', 'Mom', 'Dad', 'Spouse', 'Family']

export function PanFormModal({
  initialProfile,
  existingPans,
  onClose,
  onSave,
  onDelete,
}: PanFormModalProps) {
  const [label, setLabel] = useState(initialProfile?.label ?? '')
  const [pan, setPan] = useState(initialProfile?.pan ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = () => {
    const cleanLabel = label.trim() || 'Account'
    const cleanPan = normalizePanInput(pan)

    if (!isValidIndianPan(cleanPan)) {
      setError('Enter a valid 10-character PAN (e.g. ABCDE1234F).')
      return
    }

    const duplicate = existingPans.find(
      (p) => p.pan === cleanPan && p.id !== initialProfile?.id,
    )
    if (duplicate) {
      setError(`This PAN is already saved under "${duplicate.label}".`)
      return
    }

    onSave({
      editingId: initialProfile?.id,
      label: cleanLabel,
      pan: cleanPan,
    })
  }

  return (
    <ModalSheet
      title={initialProfile ? 'Edit Saved PAN' : 'Add PAN to Vault'}
      onClose={onClose}
    >
      <div className="info-callout-box">
        Saved 100% locally on your phone. MCore never uploads your PAN to any external
        server or cloud database.
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="pan-holder-label">
          Account Holder Label
        </label>
        <input
          id="pan-holder-label"
          type="text"
          className="form-input"
          placeholder="e.g. Manish"
          value={label}
          onChange={(e) => {
            setLabel(e.target.value)
            if (error) setError(null)
          }}
        />
        <div className="preset-chips">
          {HOLDER_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="preset-chip"
              onClick={() => setLabel(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <div className="form-field">
        <label className="form-label" htmlFor="pan-number-input">
          10-Character PAN Number
        </label>
        <input
          id="pan-number-input"
          type="text"
          className="form-input"
          placeholder="ABCDE1234F"
          maxLength={10}
          autoCapitalize="characters"
          spellCheck={false}
          value={pan}
          onChange={(e) => {
            setPan(normalizePanInput(e.target.value))
            if (error) setError(null)
          }}
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            letterSpacing: '0.08em',
          }}
        />
      </div>

      {error && <div className="feedback-status-box err">{error}</div>}

      <button type="button" className="primary-cta-btn" onClick={handleSubmit}>
        {initialProfile ? 'Save Changes' : 'Save PAN'}
      </button>

      {initialProfile && onDelete && (
        <div className="secondary-actions-row">
          <button
            type="button"
            className="secondary-action-btn danger"
            onClick={() => onDelete(initialProfile.id)}
          >
            Remove PAN from Device
          </button>
        </div>
      )}
    </ModalSheet>
  )
}
