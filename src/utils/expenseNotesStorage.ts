import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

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

const STORAGE_KEY = 'mcore.expenses.notes.v1'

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

function createEmptySnapshot(): ExpenseNotesSnapshot {
  return {
    notes: createDefaultNotesMap(),
    updatedAt: new Date(0).toISOString(),
  }
}

function parseSnapshotJson(raw: string | null): ExpenseNotesSnapshot | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<ExpenseNotesSnapshot>
    if (!parsed || typeof parsed.notes !== 'object' || parsed.notes === null) {
      return null
    }

    const base = createDefaultNotesMap()
    for (const def of EXPENSE_NOTE_DEFINITIONS) {
      const incoming = (parsed.notes as Record<string, Partial<ExpenseNoteEntry> | undefined>)[
        def.id
      ]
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
}

export function loadExpenseNotesSnapshot(): ExpenseNotesSnapshot {
  if (typeof window === 'undefined') return createEmptySnapshot()
  return parseSnapshotJson(window.localStorage.getItem(STORAGE_KEY)) ?? createEmptySnapshot()
}

export async function hydratePersistentExpenseNotes(): Promise<ExpenseNotesSnapshot> {
  const local = loadExpenseNotesSnapshot()
  if (!Capacitor.isNativePlatform()) {
    return local
  }

  try {
    const { value } = await Preferences.get({ key: STORAGE_KEY })
    const nativeSnap = parseSnapshotJson(value)

    if (nativeSnap) {
      const nativeTime = Date.parse(nativeSnap.updatedAt)
      const localTime = Date.parse(local.updatedAt)

      if (nativeTime >= localTime) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nativeSnap))
        return nativeSnap
      }
    }

    const hasLocalContent = EXPENSE_NOTE_DEFINITIONS.some(
      (d) => local.notes[d.id].content.length > 0,
    )
    if (hasLocalContent) {
      await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(local) })
    }
  } catch {
    // Continue safely with local snapshot
  }

  return local
}

export function saveExpenseNoteContent(
  snapshot: ExpenseNotesSnapshot,
  noteId: ExpenseNoteId,
  content: string,
): ExpenseNotesSnapshot {
  const nowIso = new Date().toISOString()
  const next: ExpenseNotesSnapshot = {
    notes: {
      ...snapshot.notes,
      [noteId]: {
        content,
        updatedAt: nowIso,
      },
    },
    updatedAt: nowIso,
  }

  const serialized = JSON.stringify(next)
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, serialized)
  }
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key: STORAGE_KEY, value: serialized })
  }

  return next
}

export function exportExpenseNotesBackupFile(snapshot: ExpenseNotesSnapshot): void {
  const payload = JSON.stringify(snapshot, null, 2)
  const blob = new Blob([payload], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const day = new Date().toISOString().slice(0, 10)
  const a = document.createElement('a')
  a.href = url
  a.download = `mcore-expenses-notes-${day}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function importExpenseNotesBackupJson(rawJson: string): {
  ok: boolean
  snapshot?: ExpenseNotesSnapshot
  message: string
} {
  const parsed = parseSnapshotJson(rawJson)
  if (!parsed) {
    return { ok: false, message: 'Invalid expense notes backup JSON file.' }
  }

  const stamped: ExpenseNotesSnapshot = {
    ...parsed,
    updatedAt: new Date().toISOString(),
  }
  const serialized = JSON.stringify(stamped)

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, serialized)
  }
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key: STORAGE_KEY, value: serialized })
  }

  return {
    ok: true,
    snapshot: stamped,
    message: 'Expense notes restored successfully.',
  }
}
