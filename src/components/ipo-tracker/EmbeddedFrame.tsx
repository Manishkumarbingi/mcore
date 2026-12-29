import './ipo-tracker.css'

interface EmbeddedFrameProps {
  url: string
  title: string
  cacheBust: number | null
  loading: boolean
  onLoaded: () => void
}

export function EmbeddedFrame({
  url,
  title,
  cacheBust,
  loading,
  onLoaded,
}: EmbeddedFrameProps) {
  const iframeSrc = cacheBust
    ? `${url}${url.includes('?') ? '&' : '?'}_t=${cacheBust}`
    : url

  return (
    <div className="webview-frame-stage">
      {loading && (
        <div className="webview-loading-overlay" role="status" aria-live="polite">
          <div className="webview-loading-ring" aria-hidden="true" />
          <span className="webview-loading-label">Loading {title}&hellip;</span>
        </div>
      )}

      <iframe
        key={cacheBust ?? 'initial'}
        src={iframeSrc}
        title={title}
        className={loading ? 'webview-iframe loading' : 'webview-iframe'}
        onLoad={onLoaded}
        allow="clipboard-write"
      />
    </div>
  )
}
