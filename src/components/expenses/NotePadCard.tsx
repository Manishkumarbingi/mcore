import type {
  ExpenseNoteDefinition,
  ExpenseNoteEntry,
  ExpenseNoteId,
} from '../../services/storage/expensesStore'

interface NotePadCardProps {
  definition: ExpenseNoteDefinition
  entry: ExpenseNoteEntry
  formattedTime: string
  onSelect: (id: ExpenseNoteId) => void
}

function getFirstNonEmptyLine(content: string): string {
  return (
    content
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ''
  )
}

export function NotePadCard({
  definition,
  entry,
  formattedTime,
  onSelect,
}: NotePadCardProps) {
  const preview = getFirstNonEmptyLine(entry.content)

  return (
    <button
      type="button"
      className="note-pad-card"
      onClick={() => onSelect(definition.id)}
    >
      <div className="note-card-left">
        <span className="note-index-badge" aria-hidden="true">
          {definition.number}
        </span>
        <div className="note-card-body">
          <div className="note-card-title-row">
            <span className="note-card-title">{definition.title}</span>
            {formattedTime && <span className="note-card-time">{formattedTime}</span>}
          </div>
          <span className={preview ? 'note-card-preview' : 'note-card-preview empty'}>
            {preview || 'Tap to write notes…'}
          </span>
        </div>
      </div>

      <svg
        width="16"
        height="16"
        viewBox="0 0 20 20"
        fill="none"
        className="note-card-chevron"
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
