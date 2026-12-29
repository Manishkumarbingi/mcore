import { useState, type FormEvent } from 'react'
import type { RecipeCategory, RecipeItem } from '../../services/storage/recipesStore'
import { ModalSheet } from '../common/ModalSheet'

export interface RecipeFormPayload {
  editingId: string | null
  categoryId: string
  title: string
  quickMeta: string
  ingredients: string
  steps: string
}

interface RecipeFormModalProps {
  categories: readonly RecipeCategory[]
  defaultCategoryId: string
  initialRecipe?: RecipeItem
  onClose: () => void
  onSave: (payload: RecipeFormPayload) => void
}

export function RecipeFormModal({
  categories,
  defaultCategoryId,
  initialRecipe,
  onClose,
  onSave,
}: RecipeFormModalProps) {
  const [categoryId, setCategoryId] = useState(
    initialRecipe?.categoryId ?? defaultCategoryId,
  )
  const [title, setTitle] = useState(initialRecipe?.title ?? '')
  const [quickMeta, setQuickMeta] = useState(initialRecipe?.quickMeta ?? '')
  const [ingredients, setIngredients] = useState(initialRecipe?.ingredients ?? '')
  const [steps, setSteps] = useState(initialRecipe?.steps ?? '')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return

    onSave({
      editingId: initialRecipe?.id ?? null,
      categoryId,
      title: cleanTitle,
      quickMeta: quickMeta.trim(),
      ingredients: ingredients.trim(),
      steps: steps.trim(),
    })
  }

  return (
    <ModalSheet
      title={initialRecipe ? 'Edit Recipe' : 'Create Recipe'}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
      >
        <div className="form-field">
          <label className="form-label" htmlFor="recipe-title-input">
            Recipe Name *
          </label>
          <input
            id="recipe-title-input"
            type="text"
            required
            placeholder="e.g. Chicken Dum Biryani, Air Fryer Paneer"
            className="form-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <label className="form-label" htmlFor="recipe-cat-select">
              Category
            </label>
            <select
              id="recipe-cat-select"
              className="form-select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="recipe-meta-input">
              Time / Temp (Optional)
            </label>
            <input
              id="recipe-meta-input"
              type="text"
              placeholder="e.g. 180°C · 14m"
              className="form-input"
              value={quickMeta}
              onChange={(e) => setQuickMeta(e.target.value)}
            />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="recipe-ing-input">
            Ingredients (one per line)
          </label>
          <textarea
            id="recipe-ing-input"
            className="form-textarea"
            placeholder={'500g Chicken\n1 cup Basmati rice\n2 tbsp Curd & spices…'}
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="recipe-steps-input">
            Steps / Cooking Notes
          </label>
          <textarea
            id="recipe-steps-input"
            className="form-textarea"
            style={{ minHeight: '132px' }}
            placeholder="Write marination, air fryer temp/flips, or cooking steps…"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
          />
        </div>

        <button type="submit" className="primary-cta-btn">
          {initialRecipe ? 'Save Changes' : 'Save Recipe'}
        </button>
      </form>
    </ModalSheet>
  )
}
