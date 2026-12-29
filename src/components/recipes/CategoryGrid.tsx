import type { RecipeCategory } from '../../services/storage/recipesStore'

interface CategoryGridProps {
  categories: readonly RecipeCategory[]
  countsByCategory: Record<string, number>
  onSelectCategory: (categoryId: string) => void
  onAddCategory?: () => void
}

export function CategoryGrid({
  categories,
  countsByCategory,
  onSelectCategory,
  onAddCategory,
}: CategoryGridProps) {
  return (
    <div className="recipe-cat-grid">
      {categories.map((cat) => {
        const count = countsByCategory[cat.id] ?? 0
        return (
          <button
            key={cat.id}
            type="button"
            className="recipe-cat-card"
            onClick={() => onSelectCategory(cat.id)}
          >
            <div className="cat-card-top">
              <span className="cat-emoji-badge" aria-hidden="true">
                {cat.emoji}
              </span>
              <span className="cat-count-pill">
                {count} {count === 1 ? 'recipe' : 'recipes'}
              </span>
            </div>
            <span className="cat-card-name">{cat.name}</span>
          </button>
        )
      })}

      {onAddCategory && (
        <button
          type="button"
          className="recipe-cat-card add-cat"
          onClick={onAddCategory}
        >
          <span className="cat-card-name" style={{ color: 'var(--gold-300)' }}>
            + New Category
          </span>
        </button>
      )}
    </div>
  )
}
