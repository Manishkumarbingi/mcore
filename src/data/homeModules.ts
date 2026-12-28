import type { ComponentType } from 'react'
import { BillsLogo } from '../components/BillsLogo'
import { ExpensesLogo } from '../components/ExpensesLogo'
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
    title: 'IPO Tracker',
    url: import.meta.env.DEV
      ? '/manish-ipo-pulse/'
      : 'https://manishkumarbingi.github.io/manish-ipo-pulse/',
    mode: 'in-app',
    Logo: GmpTrackerLogo,
  },
  {
    id: 'bills',
    title: 'Bill Alerts',
    mode: 'native',
    Logo: BillsLogo,
  },
  {
    id: 'expenses',
    title: 'Expenses',
    mode: 'native',
    Logo: ExpensesLogo,
  },
]
