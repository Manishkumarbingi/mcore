import { MCoreLogo } from './MCoreLogo'

interface SplashScreenProps {
  exiting?: boolean
}

export function SplashScreen({ exiting = false }: SplashScreenProps) {
  return (
    <div
      className={exiting ? 'mcore-splash exiting' : 'mcore-splash'}
      role="status"
      aria-live="polite"
      aria-label="Loading MCore"
    >
      {/* Subtle heritage frame & gold corner brackets */}
      <div className="splash-inner-frame" aria-hidden="true" />
      <span className="corner-ornament tl" aria-hidden="true" />
      <span className="corner-ornament tr" aria-hidden="true" />
      <span className="corner-ornament bl" aria-hidden="true" />
      <span className="corner-ornament br" aria-hidden="true" />

      {/* Top Crest */}
      <header className="splash-crest">
        <span className="crest-rule" aria-hidden="true" />
        <span className="crest-label">Personal Command Hub</span>
        <span className="crest-rule" aria-hidden="true" />
      </header>

      {/* Centerpiece Gold Coin Emblem & Wordmark */}
      <section className="splash-centerpiece">
        <div className="emblem-halo">
          <MCoreLogo size={132} withTile={true} className="emblem-logo" />
        </div>

        <h1 className="splash-wordmark">MCore</h1>

        <div className="splash-divider" aria-hidden="true">
          <span className="divider-line" />
          <span className="divider-diamond" />
          <span className="divider-line right" />
        </div>

        <p className="splash-subtitle">Manish&rsquo;s Personal Hub</p>
      </section>

      {/* Loading / Startup Indicator */}
      <footer className="splash-footer">
        <div className="splash-loader-track" aria-hidden="true">
          <div className="splash-loader-bar" />
        </div>
        <span className="splash-status-text">Initializing MCore&hellip;</span>
      </footer>
    </div>
  )
}
