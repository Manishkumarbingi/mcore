import type { ComponentType } from 'react'
import { GmpTrackerLogo } from '../components/GmpTrackerLogo'

export interface HomeAppModule {
  id: string
  title: string
  href: string
  external?: boolean
  Logo: ComponentType<{ size?: number; className?: string }>
}

export const HOME_MODULES: HomeAppModule[] = [
  {
    id: 'gmp-tracker',
    title: 'GMP Tracker',
    href: 'https://manishkumarbingi.github.io/manish-ipo-pulse/',
    external: true,
    Logo: GmpTrackerLogo,
  },
]
