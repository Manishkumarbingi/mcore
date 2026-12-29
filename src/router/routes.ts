import {
  EXPENSE_NOTE_DEFINITIONS,
  type ExpenseNoteId,
} from '../services/storage/expensesStore'

export type AppRoute =
  | { page: 'home' }
  | { page: 'all-features' }
  | { page: 'gmp-tracker' }
  | { page: 'bills'; focusBillId: string | null }
  | { page: 'expenses'; noteId: ExpenseNoteId | null }
  | { page: 'recipes'; categoryId: string | null; recipeId: string | null }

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

    case 'all-features':
    case 'bills':
    case 'gmp-tracker':
      return { page: 'home' }
  }
}
