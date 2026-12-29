import { useState } from 'react'
import type { RecipeCategory, RecipeItem } from '../../services/storage/recipesStore'

interface RecipeReaderProps {
  recipe: RecipeItem
  category?: RecipeCategory
  onToggleFavorite: (recipe: RecipeItem) => void
  onCopy: (recipe: RecipeItem) => void
  onEdit: (recipe: RecipeItem) => void
  onDelete: (recipe: RecipeItem) => void
}

export function RecipeReader({
  recipe,
  category,
  onToggleFavorite,
  onCopy,
  onEdit,
  onDelete,
}: RecipeReaderProps) {
  const [checkedLines, setCheckedLines] = useState<Record<string, boolean>>({})

  const ingredientLines = recipe.ingredients
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <>
      <section className="recipe-reader-hero">
        <div className="reader-top-row">
          <div className="recipe-item-chips">
            {category && (
              <span className="recipe-meta-chip">
                {category.emoji} {category.name}
              </span>
            )}
            {recipe.quickMeta && (
              <span className="recipe-meta-chip">⏱ {recipe.quickMeta}</span>
            )}
          </div>

          <button
            type="button"
            className="reader-fav-btn"
            onClick={() => onToggleFavorite(recipe)}
          >
            {recipe.favorite ? '★ Saved' : '☆ Favorite'}
          </button>
        </div>

        <h1 className="reader-title">{recipe.title}</h1>
      </section>

      {ingredientLines.length > 0 && (
        <section className="reader-section-card">
          <h2 className="reader-section-heading">
            Ingredients ({ingredientLines.length}) · Tap to check off
          </h2>
          <div className="ingredient-check-list">
            {ingredientLines.map((line, idx) => {
              const key = `${recipe.id}:${idx}`
              const isChecked = Boolean(checkedLines[key])
              return (
                <button
                  key={key}
                  type="button"
                  className={isChecked ? 'ingredient-row checked' : 'ingredient-row'}
                  onClick={() =>
                    setCheckedLines((prev) => ({ ...prev, [key]: !prev[key] }))
                  }
                >
                  <span className="ing-box" aria-hidden="true">
                    {isChecked ? '✓' : ''}
                  </span>
                  <span>{line}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {recipe.steps && (
        <section className="reader-section-card">
          <h2 className="reader-section-heading">Preparation &amp; Steps</h2>
          <div className="reader-steps-text">{recipe.steps}</div>
        </section>
      )}

      <div className="secondary-actions-row">
        <button
          type="button"
          className="secondary-action-btn"
          onClick={() => onCopy(recipe)}
        >
          Copy Recipe
        </button>
        <button
          type="button"
          className="secondary-action-btn"
          onClick={() => onEdit(recipe)}
        >
          ✎ Edit
        </button>
        <button
          type="button"
          className="secondary-action-btn danger"
          onClick={() => onDelete(recipe)}
        >
          Delete
        </button>
      </div>
    </>
  )
}
