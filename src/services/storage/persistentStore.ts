import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

export interface TimestampedSnapshot {
  updatedAt: string
}

export interface PersistentStoreConfig<TSnapshot extends TimestampedSnapshot> {
  storageKey: string
  backupFilenamePrefix: string
  changeEventName?: string
  createDefault: () => TSnapshot
  parse: (raw: string | null) => TSnapshot | null
  hasSeedData?: (snapshot: TSnapshot) => boolean
  onSaved?: (snapshot: TSnapshot) => void | Promise<void>
}

export interface PersistentStore<TSnapshot extends TimestampedSnapshot> {
  load: () => TSnapshot
  hydrate: () => Promise<TSnapshot>
  save: (next: TSnapshot) => TSnapshot
  exportBackupFile: (snapshot: TSnapshot) => void
  importBackupJson: (rawJson: string) => {
    ok: boolean
    snapshot?: TSnapshot
    message: string
  }
}

/**
 * Reusable offline-first persistence adapter backed by synchronous `localStorage`
 * + Android Native `SharedPreferences` (`@capacitor/preferences`) so user data
 * survives APK upgrades, RAM clears, and WebView cache resets.
 */
export function createPersistentStore<TSnapshot extends TimestampedSnapshot>(
  config: PersistentStoreConfig<TSnapshot>,
): PersistentStore<TSnapshot> {
  const {
    storageKey,
    backupFilenamePrefix,
    changeEventName,
    createDefault,
    parse,
    hasSeedData,
    onSaved,
  } = config

  function emitChange(): void {
    if (changeEventName && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(changeEventName))
    }
  }

  function load(): TSnapshot {
    if (typeof window === 'undefined') return createDefault()
    return parse(window.localStorage.getItem(storageKey)) ?? createDefault()
  }

  async function hydrate(): Promise<TSnapshot> {
    const local = load()
    if (!Capacitor.isNativePlatform()) {
      return local
    }

    try {
      const { value } = await Preferences.get({ key: storageKey })
      const nativeSnap = parse(value)

      if (nativeSnap) {
        const nativeTime = Date.parse(nativeSnap.updatedAt)
        const localTime = Date.parse(local.updatedAt)

        if (nativeTime >= localTime) {
          window.localStorage.setItem(storageKey, JSON.stringify(nativeSnap))
          emitChange()
          await onSaved?.(nativeSnap)
          return nativeSnap
        }
      }

      if (!hasSeedData || hasSeedData(local)) {
        await Preferences.set({ key: storageKey, value: JSON.stringify(local) })
        await onSaved?.(local)
      }
    } catch {
      // Fallback safely to synchronous local snapshot
    }

    return local
  }

  function save(next: TSnapshot): TSnapshot {
    const stamped: TSnapshot = {
      ...next,
      updatedAt: new Date().toISOString(),
    }
    const serialized = JSON.stringify(stamped)

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(storageKey, serialized)
      emitChange()
    }

    if (Capacitor.isNativePlatform()) {
      void Preferences.set({ key: storageKey, value: serialized })
    }

    void onSaved?.(stamped)
    return stamped
  }

  function exportBackupFile(snapshot: TSnapshot): void {
    const payload = JSON.stringify(snapshot, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const day = new Date().toISOString().slice(0, 10)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${backupFilenamePrefix}-${day}.json`
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    URL.revokeObjectURL(url)
  }

  function importBackupJson(rawJson: string): {
    ok: boolean
    snapshot?: TSnapshot
    message: string
  } {
    const parsed = parse(rawJson)
    if (!parsed) {
      return { ok: false, message: 'Invalid backup JSON file format.' }
    }
    const saved = save(parsed)
    return {
      ok: true,
      snapshot: saved,
      message: 'Backup restored successfully.',
    }
  }

  return {
    load,
    hydrate,
    save,
    exportBackupFile,
    importBackupJson,
  }
}
