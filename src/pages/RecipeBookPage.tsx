import { useEffect, useMemo, useState } from 'react'
import { RecipeBookIcon } from '../assets/icons'
import { AppHeader } from '../components/common/AppHeader'
import { BackupModalContent } from '../components/common/BackupModalContent'
import { ModalSheet } from '../components/common/ModalSheet'
import { ToastBanner } from '../components/common/ToastBanner'
import { CategoryFormModal } from '../components/recipes/CategoryFormModal'
import { CategoryGrid } from '../components/recipes/CategoryGrid'
import { RecipeCard } from '../components/recipes/RecipeCard'
import { RecipeFormModal, type RecipeFormPayload } from '../components/recipes/RecipeFormModal'
import { RecipeReader } from '../components/recipes/RecipeReader'
import '../components/recipes/recipes.css'
import { useAppState } from '../context/AppStateContext'
import { useRouter } from '../router/RouterContext'
import {
  DEFAULT_RECIPE_CATEGORIES,
  recipesStore,
  type RecipeBookSnapshot,
  type RecipeCategory,
  type RecipeItem,
} from '../services/storage/recipesStore'

interface RecipeBookPageProps {
  activeCategoryId: string | null
  activeRecipeId: string | null
}

export function RecipeBookPage({
  activeCategoryId,
  activeRecipeId,
}: RecipeBookPageProps) {
  const { goHome, navigate } = useRouter()
  const { activeModal, openModal, closeModal, showToast } = useAppState()

  const [snapshot, setSnapshot] = useState<RecipeBookSnapshot>(() => recipesStore.load())
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    let mounted = true
    void recipesStore.hydrate().then((fresh) => {
      if (mounted) setSnapshot(fresh)
    })
    return () => {
      mounted = false
    }
  }, [])

  const categoryMap = useMemo(() => {
    const map = new Map<string, RecipeCategory>()
    for (const c of snapshot.categories) {
      map.set(c.id, c)
    }
    return map
  }, [snapshot.categories])

  const activeCategory = activeCategoryId ? categoryMap.get(activeCategoryId) ?? null : null
  const activeRecipe = activeRecipeId
    ? snapshot.recipes.find((r) => r.id === activeRecipeId) ?? null
    : null

  const countsByCategory = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const r of snapshot.recipes) {
      counts[r.categoryId] = (counts[r.categoryId] ?? 0) + 1
    }
    return counts
  }, [snapshot.recipes])

  const trimmedSearch = searchQuery.trim().toLowerCase()
  const searchResults = useMemo(() => {
    if (!trimmedSearch) return { categories: [], recipes: [] }

    const categories = snapshot.categories.filter((c) =>
      c.name.toLowerCase().includes(trimmedSearch),
    )

    const recipes = snapshot.recipes.filter((r) => {
      const catName = categoryMap.get(r.categoryId)?.name.toLowerCase() ?? ''
      return (
        r.title.toLowerCase().includes(trimmedSearch) ||
        r.quickMeta.toLowerCase().includes(trimmedSearch) ||
        r.ingredients.toLowerCase().includes(trimmedSearch) ||
        r.steps.toLowerCase().includes(trimmedSearch) ||
        catName.includes(trimmedSearch)
      )
    })

    return { categories, recipes }
  }, [trimmedSearch, snapshot.categories, snapshot.recipes, categoryMap])

  const categoryRecipes = useMemo(() => {
    if (!activeCategory) return []
    return snapshot.recipes
      .filter((r) => r.categoryId === activeCategory.id)
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1
        return b.updatedAt.localeCompare(a.updatedAt)
      })
  }, [snapshot.recipes, activeCategory])

  const handleSaveRecipe = (payload: RecipeFormPayload) => {
    const nowIso = new Date().toISOString()
    let targetId = payload.editingId
    let nextRecipes: RecipeItem[]

    if (payload.editingId) {
      nextRecipes = snapshot.recipes.map((r) =>
        r.id === payload.editingId
          ? {
              ...r,
              categoryId: payload.categoryId,
              title: payload.title,
              quickMeta: payload.quickMeta,
              ingredients: payload.ingredients,
              steps: payload.steps,
              updatedAt: nowIso,
            }
          : r,
      )
    } else {
      targetId = crypto.randomUUID()
      const created: RecipeItem = {
        id: targetId,
        categoryId: payload.categoryId,
        title: payload.title,
        quickMeta: payload.quickMeta,
        ingredients: payload.ingredients,
        steps: payload.steps,
        favorite: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      nextRecipes = [created, ...snapshot.recipes]
    }

    const updated = recipesStore.save({ ...snapshot, recipes: nextRecipes })
    setSnapshot(updated)
    closeModal()
    navigate({
      page: 'recipes',
      categoryId: payload.categoryId,
      recipeId: targetId,
    })
  }

  const handleToggleFavorite = (recipe: RecipeItem) => {
    const updated = recipesStore.save({
      ...snapshot,
      recipes: snapshot.recipes.map((r) =>
        r.id === recipe.id ? { ...r, favorite: !r.favorite } : r,
      ),
    })
    setSnapshot(updated)
  }

  const handleDeleteRecipe = (recipe: RecipeItem) => {
    const updated = recipesStore.save({
      ...snapshot,
      recipes: snapshot.recipes.filter((r) => r.id !== recipe.id),
    })
    setSnapshot(updated)
    navigate(
      { page: 'recipes', categoryId: recipe.categoryId, recipeId: null },
      { replace: true },
    )
    showToast(`Deleted "${recipe.title}"`)
  }

  const handleCopyRecipe = async (recipe: RecipeItem) => {
    const cat = categoryMap.get(recipe.categoryId)
    const parts = [
      `${recipe.title}${cat ? ` (${cat.name})` : ''}`,
      recipe.quickMeta ? `⏱ ${recipe.quickMeta}` : '',
      recipe.ingredients ? `\nIngredients:\n${recipe.ingredients}` : '',
      recipe.steps ? `\nSteps:\n${recipe.steps}` : '',
    ].filter(Boolean)

    try {
      await navigator.clipboard.writeText(parts.join('\n'))
      showToast('Recipe copied to clipboard ✓')
    } catch {
      // Ignore if clipboard unavailable
    }
  }

  const handleSaveCategory = (name: string, emoji: string) => {
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'category'
    const id = categoryMap.has(slug) ? `${slug}-${Date.now().toString(36)}` : slug

    const created: RecipeCategory = { id, name, emoji }
    const updated = recipesStore.save({
      ...snapshot,
      categories: [...snapshot.categories, created],
    })
    setSnapshot(updated)
    closeModal()
    navigate({ page: 'recipes', categoryId: created.id, recipeId: null })
  }

  const handleDeleteCustomCategory = (cat: RecipeCategory) => {
    const updated = recipesStore.save({
      ...snapshot,
      categories: snapshot.categories.filter((c) => c.id !== cat.id),
    })
    setSnapshot(updated)
    navigate({ page: 'recipes', categoryId: null, recipeId: null }, { replace: true })
  }

  const sharedModals = (
    <>
      {activeModal?.type === 'recipe-form' && (
        <RecipeFormModal
          categories={snapshot.categories}
          defaultCategoryId={activeModal.defaultCategoryId}
          initialRecipe={activeModal.recipe}
          onClose={closeModal}
          onSave={handleSaveRecipe}
        />
      )}

      {activeModal?.type === 'recipe-category-form' && (
        <CategoryFormModal onClose={closeModal} onSave={handleSaveCategory} />
      )}

      {activeModal?.type === 'recipes-backup' && (
        <ModalSheet title="Recipe Book Backup" onClose={closeModal}>
          <BackupModalContent
            description="Your categories and recipes are stored offline on your phone and persist across app updates. Export or import a local JSON backup anytime."
            exportLabel="Export Recipes JSON"
            onExport={() => recipesStore.exportBackupFile(snapshot)}
            onImportJson={(raw) => {
              const res = recipesStore.importBackupJson(raw)
              if (res.ok && res.snapshot) {
                setSnapshot(res.snapshot)
              }
              return { ok: res.ok, message: res.message }
            }}
          />
        </ModalSheet>
      )}
    </>
  )

  // View 3: Single Recipe Reader
  if (activeRecipe) {
    const parentCat = categoryMap.get(activeRecipe.categoryId)
    return (
      <div className="module-page" role="region" aria-label={activeRecipe.title}>
        <AppHeader
          backLabel={parentCat ? parentCat.name.split(' ')[0] : 'Back'}
          onBack={() =>
            navigate(
              { page: 'recipes', categoryId: parentCat?.id ?? null, recipeId: null },
              { replace: true },
            )
          }
          title="Recipe"
          rightSlot={
            <button
              type="button"
              className="toolbar-util-btn"
              onClick={() =>
                openModal({
                  type: 'recipe-form',
                  defaultCategoryId: activeRecipe.categoryId,
                  recipe: activeRecipe,
                })
              }
            >
              <span>✎ Edit</span>
            </button>
          }
        />

        <div className="module-scroll-body">
          <ToastBanner />
          <RecipeReader
            key={activeRecipe.id}
            recipe={activeRecipe}
            category={parentCat}
            onToggleFavorite={handleToggleFavorite}
            onCopy={(r) => void handleCopyRecipe(r)}
            onEdit={(r) =>
              openModal({
                type: 'recipe-form',
                defaultCategoryId: r.categoryId,
                recipe: r,
              })
            }
            onDelete={handleDeleteRecipe}
          />
        </div>

        {sharedModals}
      </div>
    )
  }

  // View 2: Inside a Category
  if (activeCategory) {
    const isCustomEmptyCat =
      categoryRecipes.length === 0 &&
      !DEFAULT_RECIPE_CATEGORIES.some((d) => d.id === activeCategory.id)

    return (
      <div className="module-page" role="region" aria-label={activeCategory.name}>
        <AppHeader
          backLabel="Categories"
          onBack={() =>
            navigate({ page: 'recipes', categoryId: null, recipeId: null }, { replace: true })
          }
          title={`${activeCategory.emoji} ${activeCategory.name}`}
          rightSlot={
            <button
              type="button"
              className="gold-pill-btn"
              onClick={() =>
                openModal({
                  type: 'recipe-form',
                  defaultCategoryId: activeCategory.id,
                })
              }
            >
              <span>+ Recipe</span>
            </button>
          }
        />

        <div className="module-scroll-body">
          <ToastBanner />

          {categoryRecipes.length === 0 ? (
            <div className="empty-state-card">
              <span style={{ fontSize: '2.2rem' }} aria-hidden="true">
                {activeCategory.emoji}
              </span>
              <h2 className="empty-state-title">No {activeCategory.name} Recipes Yet</h2>
              <p className="empty-state-sub">
                Add your favorite {activeCategory.name.toLowerCase()} recipes, temperatures,
                ingredients, and steps here.
              </p>
              <button
                type="button"
                className="gold-pill-btn"
                style={{ marginTop: '0.4rem' }}
                onClick={() =>
                  openModal({
                    type: 'recipe-form',
                    defaultCategoryId: activeCategory.id,
                  })
                }
              >
                + Create First Recipe
              </button>
              {isCustomEmptyCat && (
                <button
                  type="button"
                  className="secondary-action-btn danger"
                  style={{ marginTop: '0.4rem', flex: 'none', padding: '0.4rem 0.9rem' }}
                  onClick={() => handleDeleteCustomCategory(activeCategory)}
                >
                  Remove Category
                </button>
              )}
            </div>
          ) : (
            <div className="recipe-list">
              {categoryRecipes.map((rec) => (
                <RecipeCard
                  key={rec.id}
                  recipe={rec}
                  onSelect={(r) =>
                    navigate({
                      page: 'recipes',
                      categoryId: activeCategory.id,
                      recipeId: r.id,
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>

        {sharedModals}
      </div>
    )
  }

  // View 1: Main Categories Grid + Top Search Bar
  const defaultCatId = snapshot.categories[0]?.id ?? 'biryani'

  return (
    <div className="module-page" role="region" aria-label="Recipe Book">
      <AppHeader
        backLabel="Home"
        onBack={goHome}
        title="Recipe Book"
        Icon={RecipeBookIcon}
        rightSlot={
          <button
            type="button"
            className="toolbar-util-btn"
            onClick={() => openModal({ type: 'recipes-backup' })}
            aria-label="Backup Recipes"
          >
            <span>Backup</span>
          </button>
        }
      />

      <div className="module-scroll-body">
        <div className="recipe-search-box">
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            className="recipe-search-icon"
            aria-hidden="true"
          >
            <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.9" />
            <path
              d="M13.5 13.5L17 17"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            className="recipe-search-input"
            placeholder="Search recipes, ingredients, or categories…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="recipe-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <ToastBanner />

        {trimmedSearch ? (
          <>
            {searchResults.recipes.length > 0 && (
              <>
                <span className="recipe-subhead">
                  Matching Recipes ({searchResults.recipes.length})
                </span>
                <div className="recipe-list">
                  {searchResults.recipes.map((rec) => (
                    <RecipeCard
                      key={rec.id}
                      recipe={rec}
                      categoryBadge={categoryMap.get(rec.categoryId)}
                      showSnippet={false}
                      onSelect={(r) => {
                        setSearchQuery('')
                        navigate({
                          page: 'recipes',
                          categoryId: r.categoryId,
                          recipeId: r.id,
                        })
                      }}
                    />
                  ))}
                </div>
              </>
            )}

            {searchResults.categories.length > 0 && (
              <>
                <span className="recipe-subhead">
                  Matching Categories ({searchResults.categories.length})
                </span>
                <CategoryGrid
                  categories={searchResults.categories}
                  countsByCategory={countsByCategory}
                  onSelectCategory={(catId) => {
                    setSearchQuery('')
                    navigate({ page: 'recipes', categoryId: catId, recipeId: null })
                  }}
                />
              </>
            )}

            {searchResults.recipes.length === 0 && searchResults.categories.length === 0 && (
              <div className="empty-state-card">
                <h2 className="empty-state-title">No Matches Found</h2>
                <p className="empty-state-sub">
                  Nothing matched &ldquo;{searchQuery.trim()}&rdquo; yet.
                </p>
                <button
                  type="button"
                  className="gold-pill-btn"
                  onClick={() =>
                    openModal({
                      type: 'recipe-form',
                      defaultCategoryId: defaultCatId,
                    })
                  }
                >
                  + Create New Recipe
                </button>
              </div>
            )}
          </>
        ) : (
          <CategoryGrid
            categories={snapshot.categories}
            countsByCategory={countsByCategory}
            onSelectCategory={(catId) =>
              navigate({ page: 'recipes', categoryId: catId, recipeId: null })
            }
            onAddCategory={() => openModal({ type: 'recipe-category-form' })}
          />
        )}
      </div>

      {sharedModals}
    </div>
  )
}
