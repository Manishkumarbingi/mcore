import type { ReactNode } from 'react'

interface ModalSheetProps {
  title?: string
  headerLeft?: ReactNode
  ariaLabel?: string
  onClose: () => void
  children: ReactNode
}

export function ModalSheet({
  title,
  headerLeft,
  ariaLabel,
  onClose,
  children,
}: ModalSheetProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title ?? 'Dialog'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-header">
          {headerLeft ?? <h2 className="modal-sheet-title">{title}</h2>}
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        {headerLeft && title && <h2 className="modal-sheet-title">{title}</h2>}
        {children}
      </div>
    </div>
  )
}
