import { createPersistentStore } from './persistentStore'

export type ExpenseNoteId =
  | 'bills-bank'
  | 'bills-card'
  | 'misc-bank'
  | 'misc-card'
  | 'investments'
  | 'others'

export interface ExpenseNoteDefinition {
  id: ExpenseNoteId
  number: number
  title: string
}

export const EXPENSE_NOTE_DEFINITIONS: readonly ExpenseNoteDefinition[] = [
  { id: 'bills-bank', number: 1, title: 'Bills — Bank Account' },
  { id: 'bills-card', number: 2, title: 'Bills — Credit Card' },
  { id: 'misc-bank', number: 3, title: 'Misc — Bank Account' },
  { id: 'misc-card', number: 4, title: 'Misc — Credit Card' },
  { id: 'investments', number: 5, title: 'Investments' },
  { id: 'others', number: 6, title: 'Others' },
] as const

export interface ExpenseNoteEntry {
  content: string
  updatedAt: string | null
}

export interface ExpenseNotesSnapshot {
  notes: Record<ExpenseNoteId, ExpenseNoteEntry>
  updatedAt: string
}

function createDefaultNotesMap(): Record<ExpenseNoteId, ExpenseNoteEntry> {
  return {
    'bills-bank': { content: '', updatedAt: null },
    'bills-card': { content: '', updatedAt: null },
    'misc-bank': { content: '', updatedAt: null },
    'misc-card': { content: '', updatedAt: null },
    investments: { content: '', updatedAt: null },
    others: { content: '', updatedAt: null },
  }
}

export const expensesStore = createPersistentStore<ExpenseNotesSnapshot>({
  storageKey: 'mcore.expenses.notes.v1',
  backupFilenamePrefix: 'mcore-expenses-notes',
  createDefault: () => ({
    notes: createDefaultNotesMap(),
    updatedAt: new Date(0).toISOString(),
  }),
  parse: (raw) => {
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Partial<ExpenseNotesSnapshot>
      if (!parsed || typeof parsed.notes !== 'object' || parsed.notes === null) {
        return null
      }

      const base = createDefaultNotesMap()
      for (const def of EXPENSE_NOTE_DEFINITIONS) {
        const incoming = (
          parsed.notes as Record<string, Partial<ExpenseNoteEntry> | undefined>
        )[def.id]
        if (incoming && typeof incoming.content === 'string') {
          base[def.id] = {
            content: incoming.content,
            updatedAt: typeof incoming.updatedAt === 'string' ? incoming.updatedAt : null,
          }
        }
      }

      return {
        notes: base,
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      }
    } catch {
      return null
    }
  },
  hasSeedData: (snap) =>
    EXPENSE_NOTE_DEFINITIONS.some((d) => snap.notes[d.id].content.length > 0),
})

export function updateExpenseNote(
  snapshot: ExpenseNotesSnapshot,
  noteId: ExpenseNoteId,
  content: string,
): ExpenseNotesSnapshot {
  const nowIso = new Date().toISOString()
  return expensesStore.save({
    notes: {
      ...snapshot.notes,
      [noteId]: {
        content,
        updatedAt: nowIso,
      },
    },
    updatedAt: nowIso,
  })
}
