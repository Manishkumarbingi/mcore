import {
  REGISTRAR_PORTAL_URLS,
  type RegistrarCode,
} from '../services/ipo-check/registrarService'
import {
  EXPENSE_NOTE_DEFINITIONS,
  type ExpenseNoteId,
} from '../services/storage/expensesStore'

export type AppRoute =
  | { page: 'home' }
  | { page: 'all-features' }
  | { page: 'gmp-tracker' }
  | {
      page: 'ipo-check'
      ipoId: string | null
      portal: RegistrarCode | null
      pan: string | null
    }
  | { page: 'bills'; focusBillId: string | null }
  | { page: 'expenses'; noteId: ExpenseNoteId | null }
  | { page: 'recipes'; categoryId: string | null; recipeId: string | null }
  | { page: 'planner'; day: string | null }

export function parseHashToRoute(rawHash: string): AppRoute {
  const cleanHash = rawHash.replace(/^#/, '')
  const [pathPart, queryPart = ''] = cleanHash.split('?')
  const match = pathPart.match(/^\/app\/([a-z0-9-]+)\/?$/i)

  if (!match) {
    return { page: 'home' }
  }

  const moduleId = match[1].toLowerCase()
  const params = new URLSearchParams(queryPart)

  switch (moduleId) {
    case 'more':
    case 'all-features':
      return { page: 'all-features' }

    case 'gmp-tracker':
      return { page: 'gmp-tracker' }

    case 'ipo-check': {
      const rawPortal = params.get('portal')
      const validPortal =
        rawPortal && rawPortal in REGISTRAR_PORTAL_URLS
          ? (rawPortal as RegistrarCode)
          : null
      return {
        page: 'ipo-check',
        ipoId: params.get('ipo') || null,
        portal: validPortal,
        pan: params.get('pan') || null,
      }
    }

    case 'bills':
      return {
        page: 'bills',
        focusBillId: params.get('focusBill') || null,
      }

    case 'expenses': {
      const rawNote = params.get('note')
      const validNote = EXPENSE_NOTE_DEFINITIONS.find((d) => d.id === rawNote)?.id ?? null
      return {
        page: 'expenses',
        noteId: validNote,
      }
    }

    case 'recipes':
      return {
        page: 'recipes',
        categoryId: params.get('cat') || null,
        recipeId: params.get('recipe') || null,
      }

    case 'planner':
      return {
        page: 'planner',
        day: params.get('day') || null,
      }

    default:
      return { page: 'home' }
  }
}

export function serializeRouteToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return ''

    case 'all-features':
      return '#/app/more'

    case 'gmp-tracker':
      return '#/app/gmp-tracker'

    case 'ipo-check': {
      const params = new URLSearchParams()
      if (route.ipoId) params.set('ipo', route.ipoId)
      if (route.portal) params.set('portal', route.portal)
      if (route.pan) params.set('pan', route.pan)
      const qs = params.toString()
      return qs ? `#/app/ipo-check?${qs}` : '#/app/ipo-check'
    }

    case 'bills':
      return route.focusBillId
        ? `#/app/bills?focusBill=${encodeURIComponent(route.focusBillId)}`
        : '#/app/bills'

    case 'expenses':
      return route.noteId
        ? `#/app/expenses?note=${encodeURIComponent(route.noteId)}`
        : '#/app/expenses'

    case 'recipes': {
      const params = new URLSearchParams()
      if (route.categoryId) params.set('cat', route.categoryId)
      if (route.recipeId) params.set('recipe', route.recipeId)
      const qs = params.toString()
      return qs ? `#/app/recipes?${qs}` : '#/app/recipes'
    }

    case 'planner':
      return route.day
        ? `#/app/planner?day=${encodeURIComponent(route.day)}`
        : '#/app/planner'
  }
}

/**
 * Computes the hierarchical parent route when stepping back (e.g. Android Back gesture).
 * Returns `null` when already at `home` (allowing native app minimize).
 */
export function resolveStepBackRoute(route: AppRoute): AppRoute | null {
  switch (route.page) {
    case 'home':
      return null

    case 'recipes':
      if (route.recipeId) {
        return { page: 'recipes', categoryId: route.categoryId, recipeId: null }
      }
      if (route.categoryId) {
        return { page: 'recipes', categoryId: null, recipeId: null }
      }
      return { page: 'home' }

    case 'expenses':
      if (route.noteId) {
        return { page: 'expenses', noteId: null }
      }
      return { page: 'home' }

    case 'ipo-check':
      if (route.portal) {
        return {
          page: 'ipo-check',
          ipoId: route.ipoId,
          portal: null,
          pan: null,
        }
      }
      if (route.ipoId) {
        return { page: 'ipo-check', ipoId: null, portal: null, pan: null }
      }
      return { page: 'home' }

    case 'bills':
      if (route.focusBillId) {
        return { page: 'bills', focusBillId: null }
      }
      return { page: 'home' }

    case 'planner':
      if (route.day) {
        return { page: 'planner', day: null }
      }
      return { page: 'home' }

    case 'all-features':
    case 'gmp-tracker':
      return { page: 'home' }
  }
}
