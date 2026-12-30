import { MCoreLogo } from '../assets/icons'
import { ToastBanner } from '../components/common/ToastBanner'
import { ApkUpdateBanner } from '../components/home/ApkUpdateBanner'
import { AppLauncherGrid } from '../components/home/AppLauncherGrid'
import { CustomizeHomeModal } from '../components/home/CustomizeHomeModal'
import { GreetingBanner } from '../components/home/GreetingBanner'
import { HomeTodoSection } from '../components/home/HomeTodoSection'
import { HubProfileModal } from '../components/home/HubProfileModal'
import '../components/home/home.css'
import { useAppState } from '../context/AppStateContext'

interface HomePageProps {
  hiddenBehindSplash?: boolean
}

export function HomePage({ hiddenBehindSplash = false }: HomePageProps) {
  const { activeModal, openModal } = useAppState()

  return (
    <div className="mcore-home-shell" aria-hidden={hiddenBehindSplash}>
      <header className="mcore-topbar">
        <div className="topbar-brand">
          <MCoreLogo size={40} withTile={true} className="topbar-coin" />
          <div className="topbar-titles">
            <span className="topbar-wordmark">MCore</span>
            <span className="topbar-sub">Personal Hub</span>
          </div>
        </div>

        <button
          type="button"
          className="owner-name-btn"
          onClick={() => openModal({ type: 'hub-profile' })}
          aria-label="Manish — MCore Hub & Master Backup"
        >
          Manish
        </button>
      </header>

      <main className="mcore-content">
        <ToastBanner />
        <ApkUpdateBanner />
        <GreetingBanner />
        <AppLauncherGrid />
        <HomeTodoSection />
      </main>

      {activeModal?.type === 'customize-home' && <CustomizeHomeModal />}
      {activeModal?.type === 'hub-profile' && <HubProfileModal />}
    </div>
  )
}
