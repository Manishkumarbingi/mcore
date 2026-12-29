import type { RecipeCategory, RecipeItem } from '../../services/storage/recipesStore'

interface RecipeCardProps {
  recipe: RecipeItem
  categoryBadge?: RecipeCategory
  showSnippet?: boolean
  onSelect: (recipe: RecipeItem) => void
}

export function RecipeCard({
  recipe,
  categoryBadge,
  showSnippet = true,
  onSelect,
}: RecipeCardProps) {
  const snippet =
    recipe.ingredients.split('\n').find((l) => l.trim()) ||
    recipe.steps.split('\n').find((l) => l.trim()) ||
    'Tap to open recipe'

  return (
    <button
      type="button"
      className="recipe-item-card"
      onClick={() => onSelect(recipe)}
    >
      <div className="recipe-item-body">
        <div className="recipe-item-title-row">
          <span className="recipe-item-title">{recipe.title}</span>
          {recipe.favorite && (
            <span className="recipe-fav-star" aria-label="Favorite">
              ★
            </span>
          )}
        </div>

        {(categoryBadge || recipe.quickMeta) && (
          <div className="recipe-item-chips">
            {categoryBadge && (
              <span className="recipe-meta-chip">
                {categoryBadge.emoji} {categoryBadge.name}
              </span>
            )}
            {recipe.quickMeta && (
              <span className="recipe-meta-chip">⏱ {recipe.quickMeta}</span>
            )}
          </div>
        )}

        {showSnippet && <span className="recipe-item-snippet">{snippet}</span>}
      </div>

      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
        className="recipe-chevron"
        aria-hidden="true"
      >
        <path
          d="M7.5 5L12.5 10L7.5 15"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
