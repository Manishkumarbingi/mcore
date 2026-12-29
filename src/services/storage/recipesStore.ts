import { createPersistentStore } from './persistentStore'

export interface RecipeCategory {
  id: string
  name: string
  emoji: string
}

export interface RecipeItem {
  id: string
  categoryId: string
  title: string
  quickMeta: string
  ingredients: string
  steps: string
  favorite: boolean
  createdAt: string
  updatedAt: string
}

export interface RecipeBookSnapshot {
  categories: RecipeCategory[]
  recipes: RecipeItem[]
  updatedAt: string
}

export const DEFAULT_RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  { id: 'biryani', name: 'Biryani & Rice', emoji: '🍲' },
  { id: 'air-fryer', name: 'Air Fryer', emoji: '♨️' },
  { id: 'curries', name: 'Curries', emoji: '🍛' },
  { id: 'starters', name: 'Starters & Fry', emoji: '🍗' },
  { id: 'breakfast', name: 'Breakfast & Tiffins', emoji: '🥞' },
  { id: 'dal-sambar', name: 'Dal & Sambar', emoji: '🥣' },
  { id: 'roti-breads', name: 'Roti & Breads', emoji: '🫓' },
  { id: 'snacks', name: 'Quick Snacks', emoji: '🥪' },
  { id: 'chutneys', name: 'Chutneys & Sides', emoji: '🌿' },
  { id: 'desserts-drinks', name: 'Desserts & Drinks', emoji: '🍨' },
] as const

export const recipesStore = createPersistentStore<RecipeBookSnapshot>({
  storageKey: 'mcore.recipes.state.v1',
  backupFilenamePrefix: 'mcore-recipes-backup',
  createDefault: () => ({
    categories: [...DEFAULT_RECIPE_CATEGORIES],
    recipes: [],
    updatedAt: new Date(0).toISOString(),
  }),
  parse: (raw) => {
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Partial<RecipeBookSnapshot>
      if (!parsed || typeof parsed !== 'object') return null

      const categories =
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : [...DEFAULT_RECIPE_CATEGORIES]
      const recipes = Array.isArray(parsed.recipes) ? parsed.recipes : []

      return {
        categories,
        recipes,
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      }
    } catch {
      return null
    }
  },
  hasSeedData: (snap) =>
    snap.recipes.length > 0 || snap.categories.length !== DEFAULT_RECIPE_CATEGORIES.length,
})
