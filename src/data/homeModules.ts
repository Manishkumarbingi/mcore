import type { ComponentType } from 'react'
import { BillsLogo } from '../components/BillsLogo'
import { GmpTrackerLogo } from '../components/GmpTrackerLogo'

export interface HomeAppModule {
  id: string
  title: string
  url?: string
  mode: 'in-app' | 'native' | 'external'
  Logo: ComponentType<{ size?: number; className?: string }>
}

export const HOME_MODULES: HomeAppModule[] = [
  {
    id: 'gmp-tracker',
    title: 'GMP Tracker',
    url: import.meta.env.DEV
      ? '/manish-ipo-pulse/'
      : 'https://manishkumarbingi.github.io/manish-ipo-pulse/',
    mode: 'in-app',
    Logo: GmpTrackerLogo,
  },
  {
    id: 'bills',
    title: 'Bills',
    mode: 'native',
    Logo: BillsLogo,
  },
]
