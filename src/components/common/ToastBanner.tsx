import { useAppState } from '../../context/AppStateContext'

export function ToastBanner() {
  const { toast, dismissToast } = useAppState()

  if (!toast) return null

  return (
    <div className="toast-banner" role="status">
      <span>{toast.text}</span>
      <div className="toast-actions">
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            className="toast-action-btn"
            onClick={() => {
              const action = toast.onAction
              dismissToast()
              action?.()
            }}
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          className="toast-dismiss-btn"
          onClick={dismissToast}
          aria-label="Dismiss notification"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
