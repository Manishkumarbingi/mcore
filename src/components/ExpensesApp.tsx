import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  EXPENSE_NOTE_DEFINITIONS,
  exportExpenseNotesBackupFile,
  hydratePersistentExpenseNotes,
  importExpenseNotesBackupJson,
  loadExpenseNotesSnapshot,
  saveExpenseNoteContent,
  type ExpenseNoteId,
  type ExpenseNotesSnapshot,
} from '../utils/expenseNotesStorage'
import './ExpensesApp.css'
import { ExpensesLogo } from './ExpensesLogo'

interface ExpensesAppProps {
  activeNoteId: ExpenseNoteId | null
  onSelectNote: (noteId: ExpenseNoteId | null) => void
  onBackHome: () => void
}

function formatNoteTimestamp(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d)
}

function getPreviewSnippet(content: string): string {
  const firstNonEmpty = content
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0)
  return firstNonEmpty ?? ''
}

export function ExpensesApp({ activeNoteId, onSelectNote, onBackHome }: ExpensesAppProps) {
  const [snapshot, setSnapshot] = useState<ExpenseNotesSnapshot>(() =>
    loadExpenseNotesSnapshot(),
  )
  const [backupSheetOpen, setBackupSheetOpen] = useState(false)
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [copiedToast, setCopiedToast] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let mounted = true
    void hydratePersistentExpenseNotes().then((fresh) => {
      if (mounted) setSnapshot(fresh)
    })
    return () => {
      mounted = false
    }
  }, [])

  const activeDef = activeNoteId
    ? EXPENSE_NOTE_DEFINITIONS.find((d) => d.id === activeNoteId) ?? null
    : null

  const handleNoteChange = (noteId: ExpenseNoteId, nextText: string) => {
    const updated = saveExpenseNoteContent(snapshot, noteId, nextText)
    setSnapshot(updated)
  }

  const handleCopyActiveNote = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedToast(true)
      window.setTimeout(() => setCopiedToast(false), 1600)
    } catch {
      // Ignore if clipboard unavailable
    }
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const raw = await file.text()
    const res = importExpenseNotesBackupJson(raw)
    if (res.ok && res.snapshot) {
      setSnapshot(res.snapshot)
    }
    setBackupMsg({ ok: res.ok, text: res.message })
    e.target.value = ''
  }

  // View 2: Clean Normal Notepad Editor
  if (activeDef) {
    const entry = snapshot.notes[activeDef.id]
    return (
      <div className="expenses-app" role="region" aria-label={activeDef.title}>
        <header className="expenses-toolbar">
          <button
            type="button"
            className="inapp-back-btn"
            onClick={() => onSelectNote(null)}
            aria-label="Back to all Expense Notes"
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M12.5 15L7.5 10L12.5 5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Notes</span>
          </button>

          <div className="inapp-title-pill">
            <span className="inapp-title-text">{activeDef.title}</span>
          </div>

          <button
            type="button"
            className="expenses-util-btn"
            onClick={() => void handleCopyActiveNote(entry.content)}
            aria-label="Copy note text"
          >
            <span>{copiedToast ? 'Copied ✓' : 'Copy'}</span>
          </button>
        </header>

        <div className="note-editor-shell">
          <div className="note-editor-meta">
            <span>
              {entry.updatedAt
                ? `Last edited ${formatNoteTimestamp(entry.updatedAt)}`
                : 'New note'}
            </span>
            <span className="note-saved-indicator">Auto-saved ✓</span>
          </div>

          <textarea
            className="note-textarea"
            placeholder={`Write your ${activeDef.title.toLowerCase()} notes here…`}
            value={entry.content}
            onChange={(e) => handleNoteChange(activeDef.id, e.target.value)}
          />
        </div>
      </div>
    )
  }

  // View 1: The 6 Expense Note Pads List
  return (
    <div className="expenses-app" role="region" aria-label="Expenses Notes">
      <header className="expenses-toolbar">
        <button
          type="button"
          className="inapp-back-btn"
          onClick={onBackHome}
          aria-label="Back to MCore Home"
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M12.5 15L7.5 10L12.5 5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Home</span>
        </button>

        <div className="inapp-title-pill">
          <ExpensesLogo size={20} className="inapp-title-icon" />
          <span className="inapp-title-text">Expenses</span>
        </div>

        <button
          type="button"
          className="expenses-util-btn"
          onClick={() => {
            setBackupMsg(null)
            setBackupSheetOpen(true)
          }}
          aria-label="Backup Expense Notes"
        >
          <span>Backup</span>
        </button>
      </header>

      <div className="expenses-list-scroll">
        {EXPENSE_NOTE_DEFINITIONS.map((def) => {
          const entry = snapshot.notes[def.id]
          const preview = getPreviewSnippet(entry.content)
          const timeStr = formatNoteTimestamp(entry.updatedAt)

          return (
            <button
              key={def.id}
              type="button"
              className="note-pad-card"
              onClick={() => onSelectNote(def.id)}
            >
              <div className="note-card-left">
                <span className="note-index-badge" aria-hidden="true">
                  {def.number}
                </span>
                <div className="note-card-body">
                  <div className="note-card-title-row">
                    <span className="note-card-title">{def.title}</span>
                    {timeStr && <span className="note-card-time">{timeStr}</span>}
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
        })}
      </div>

      {/* Local JSON Export / Import Sheet */}
      {backupSheetOpen && (
        <div className="bills-modal-backdrop" onClick={() => setBackupSheetOpen(false)}>
          <div
            className="bills-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Expense Notes Backup"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <h2 className="sheet-title">Expense Notes Backup</h2>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setBackupSheetOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="schedule-rule-note">
              All 6 notes auto-save offline on your phone and persist across app updates. You can
              also export or restore a local JSON copy anytime.
            </div>

            <div className="sheet-secondary-actions">
              <button
                type="button"
                className="sheet-sec-btn"
                onClick={() => exportExpenseNotesBackupFile(snapshot)}
              >
                ⬇ Export Notes JSON
              </button>
              <button
                type="button"
                className="sheet-sec-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                ⬆ Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none'
                }}
                onChange={(e) => void handleImportFile(e)}
              />
            </div>

            {backupMsg && (
              <div className={backupMsg.ok ? 'push-feedback-msg ok' : 'push-feedback-msg err'}>
                {backupMsg.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
