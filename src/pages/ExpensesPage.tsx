import { useEffect, useState } from 'react'
import { ExpensesIcon } from '../assets/icons'
import { AppHeader } from '../components/common/AppHeader'
import { BackupModalContent } from '../components/common/BackupModalContent'
import { ModalSheet } from '../components/common/ModalSheet'
import { NoteEditorView } from '../components/expenses/NoteEditorView'
import { NotePadCard } from '../components/expenses/NotePadCard'
import '../components/expenses/expenses.css'
import { useAppState } from '../context/AppStateContext'
import { useRouter } from '../router/RouterContext'
import {
  EXPENSE_NOTE_DEFINITIONS,
  expensesStore,
  updateExpenseNote,
  type ExpenseNoteId,
  type ExpenseNotesSnapshot,
} from '../services/storage/expensesStore'

interface ExpensesPageProps {
  activeNoteId: ExpenseNoteId | null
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

export function ExpensesPage({ activeNoteId }: ExpensesPageProps) {
  const { goHome, navigate } = useRouter()
  const { activeModal, openModal, closeModal } = useAppState()

  const [snapshot, setSnapshot] = useState<ExpenseNotesSnapshot>(() =>
    expensesStore.load(),
  )
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let mounted = true
    void expensesStore.hydrate().then((fresh) => {
      if (mounted) setSnapshot(fresh)
    })
    return () => {
      mounted = false
    }
  }, [])

  const activeDef = activeNoteId
    ? EXPENSE_NOTE_DEFINITIONS.find((d) => d.id === activeNoteId) ?? null
    : null

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Ignore if clipboard unavailable
    }
  }

  if (activeDef) {
    const entry = snapshot.notes[activeDef.id]
    return (
      <div className="module-page" role="region" aria-label={activeDef.title}>
        <AppHeader
          backLabel="Notes"
          onBack={() => navigate({ page: 'expenses', noteId: null }, { replace: true })}
          title={activeDef.title}
          rightSlot={
            <button
              type="button"
              className="toolbar-util-btn"
              onClick={() => void handleCopy(entry.content)}
              aria-label="Copy note text"
            >
              <span>{copied ? 'Copied ✓' : 'Copy'}</span>
            </button>
          }
        />

        <NoteEditorView
          title={activeDef.title}
          content={entry.content}
          formattedTime={formatNoteTimestamp(entry.updatedAt)}
          onChange={(nextText) =>
            setSnapshot((prev) => updateExpenseNote(prev, activeDef.id, nextText))
          }
        />
      </div>
    )
  }

  return (
    <div className="module-page" role="region" aria-label="Expenses">
      <AppHeader
        backLabel="Home"
        onBack={goHome}
        title="Expenses"
        Icon={ExpensesIcon}
        rightSlot={
          <button
            type="button"
            className="toolbar-util-btn"
            onClick={() => openModal({ type: 'expenses-backup' })}
            aria-label="Backup Expense Notes"
          >
            <span>Backup</span>
          </button>
        }
      />

      <div className="module-scroll-body">
        <div className="expenses-list">
          {EXPENSE_NOTE_DEFINITIONS.map((def) => (
            <NotePadCard
              key={def.id}
              definition={def}
              entry={snapshot.notes[def.id]}
              formattedTime={formatNoteTimestamp(snapshot.notes[def.id].updatedAt)}
              onSelect={(noteId) => navigate({ page: 'expenses', noteId })}
            />
          ))}
        </div>
      </div>

      {activeModal?.type === 'expenses-backup' && (
        <ModalSheet title="Expense Notes Backup" onClose={closeModal}>
          <BackupModalContent
            description="All 6 notes auto-save offline on your phone and persist across app updates. You can also export or restore a local JSON copy anytime."
            exportLabel="Export Notes JSON"
            onExport={() => expensesStore.exportBackupFile(snapshot)}
            onImportJson={(raw) => {
              const res = expensesStore.importBackupJson(raw)
              if (res.ok && res.snapshot) {
                setSnapshot(res.snapshot)
              }
              return { ok: res.ok, message: res.message }
            }}
          />
        </ModalSheet>
      )}
    </div>
  )
}
