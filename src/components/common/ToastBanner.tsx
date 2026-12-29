import { useAppState } from '../../context/AppStateContext'

export function ToastBanner() {
  const { toast, dismissToast } = useAppState()

  if (!toast) return null

  return (
    <div className="toast-banner" role="status">
      <span>{toast.text}</span>
      {toast.actionLabel && toast.onAction ? (
        <button
          type="button"
          className="toast-action-btn"
          onClick={() => {
            toast.onAction?.()
          }}
        >
          {toast.actionLabel}
        </button>
      ) : (
        <button type="button" className="toast-action-btn" onClick={dismissToast}>
          OK
        </button>
      )}
    </div>
  )
}
