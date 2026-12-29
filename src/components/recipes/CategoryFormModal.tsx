import { useState, type FormEvent } from 'react'
import { ModalSheet } from '../common/ModalSheet'

const EMOJI_PRESETS = ['🍲', '♨️', '🍛', '🍗', '🥘', '🥗', '🍜', '🥪', '🍰', '☕']

interface CategoryFormModalProps {
  onClose: () => void
  onSave: (name: string, emoji: string) => void
}

export function CategoryFormModal({ onClose, onSave }: CategoryFormModalProps) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('🥘')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    onSave(clean, emoji)
  }

  return (
    <ModalSheet title="New Recipe Category" onClose={onClose}>
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
      >
        <div className="form-field">
          <label className="form-label" htmlFor="new-cat-name">
            Category Name *
          </label>
          <input
            id="new-cat-name"
            type="text"
            required
            placeholder="e.g. Soups, High-Protein, Marinades"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="form-field">
          <span className="form-label">Pick Icon</span>
          <div className="preset-chips">
            {EMOJI_PRESETS.map((em) => (
              <button
                key={em}
                type="button"
                className="preset-chip"
                style={{
                  fontSize: '1.05rem',
                  borderColor: emoji === em ? 'var(--gold-300)' : 'rgba(212, 175, 55, 0.2)',
                  background:
                    emoji === em
                      ? 'rgba(212, 175, 55, 0.24)'
                      : 'rgba(255, 255, 255, 0.04)',
                }}
                onClick={() => setEmoji(em)}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        <button type="submit" className="primary-cta-btn">
          Add Category
        </button>
      </form>
    </ModalSheet>
  )
}
