import { useAppState } from '../../context/AppStateContext'

export function GreetingBanner() {
  const { timeSnap } = useAppState()

  return (
    <section className="heritage-banner" aria-label="Welcome overview">
      <svg className="heritage-mandala" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="54" stroke="currentColor" strokeWidth="1" />
        <circle
          cx="60"
          cy="60"
          r="42"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="3 3"
        />
        <circle cx="60" cy="60" r="28" stroke="currentColor" strokeWidth="1" />
        <path
          d="M60 6L68 42L104 22L78 52L114 60L78 68L104 98L68 78L60 114L52 78L16 98L42 68L6 60L42 52L16 22L52 42Z"
          stroke="currentColor"
          strokeWidth="0.85"
        />
      </svg>

      <div className="banner-top-row">
        <span className="greeting-chip">{timeSnap.greeting}, Manish</span>
        <span className="banner-date">{timeSnap.formattedDate}</span>
      </div>

      <h1 className="banner-heading">Manish&rsquo;s Core</h1>
      <p className="banner-tagline">
        Bills, notifications, finance &amp; daily management
      </p>
    </section>
  )
}
