import { maskPan, type SavedPanProfile } from '../../services/storage/ipoCheckStore'

interface PanVaultCardProps {
  pans: SavedPanProfile[]
  revealPans: boolean
  onToggleReveal: () => void
  onAddPan: () => void
  onEditPan: (profile: SavedPanProfile) => void
  onCopyPan: (profile: SavedPanProfile) => void
}

export function PanVaultCard({
  pans,
  revealPans,
  onToggleReveal,
  onAddPan,
  onEditPan,
  onCopyPan,
}: PanVaultCardProps) {
  return (
    <section className="pan-vault-card" aria-label="Saved PAN Vault">
      <div className="pan-vault-header">
        <div className="pan-vault-title-wrap">
          <span className="pan-vault-title">Saved PAN Vault</span>
          <span className="pan-vault-count">{pans.length}</span>
        </div>

        <div className="pan-vault-controls">
          {pans.length > 0 && (
            <button
              type="button"
              className="pan-eye-btn"
              onClick={onToggleReveal}
            >
              {revealPans ? 'Hide' : 'Show'}
            </button>
          )}
          <button type="button" className="gold-pill-btn" onClick={onAddPan}>
            <span>+ Add PAN</span>
          </button>
        </div>
      </div>

      {pans.length === 0 ? (
        <div className="pan-empty-strip">
          <span className="pan-empty-text">
            Add your PANs once (personal &amp; family) to check IPO allotments in 1 tap.
          </span>
        </div>
      ) : (
        <div className="pan-chips-grid">
          {pans.map((profile) => (
            <div key={profile.id} className="pan-profile-row">
              <div className="pan-profile-left">
                <span className="pan-avatar" aria-hidden="true">
                  {profile.label.slice(0, 1).toUpperCase()}
                </span>
                <div className="pan-profile-info">
                  <span className="pan-profile-label">{profile.label}</span>
                  <span className="pan-profile-code">
                    {revealPans ? profile.pan : maskPan(profile.pan)}
                  </span>
                </div>
              </div>

              <div className="pan-profile-actions">
                <button
                  type="button"
                  className="pan-mini-btn"
                  onClick={() => onCopyPan(profile)}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className="pan-mini-btn"
                  onClick={() => onEditPan(profile)}
                >
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
