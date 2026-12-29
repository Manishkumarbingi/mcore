interface NoteEditorViewProps {
  title: string
  content: string
  formattedTime: string
  onChange: (nextContent: string) => void
}

export function NoteEditorView({
  title,
  content,
  formattedTime,
  onChange,
}: NoteEditorViewProps) {
  return (
    <div className="note-editor-shell">
      <div className="note-editor-meta">
        <span>{formattedTime ? `Last edited ${formattedTime}` : 'New note'}</span>
        <span className="note-saved-indicator">Auto-saved ✓</span>
      </div>

      <textarea
        className="note-textarea"
        placeholder={`Write your ${title.toLowerCase()} notes here…`}
        value={content}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
