import { createContext, useContext } from 'react'
import type { ModuleId } from '../config/modules'
import type { AppRoute } from './routes'

export interface NavigateOptions {
  replace?: boolean
}

export interface RouterContextValue {
  route: AppRoute
  navigate: (nextRoute: AppRoute, options?: NavigateOptions) => void
  openModule: (moduleId: ModuleId) => void
  openAllFeatures: () => void
  goHome: () => void
  stepBack: () => void
}

export const RouterContext = createContext<RouterContextValue | null>(null)

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext)
  if (!ctx) {
    throw new Error('useRouter must be used inside <RouterProvider>')
  }
  return ctx
}
