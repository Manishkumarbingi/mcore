import { createPersistentStore } from './persistentStore'

export interface SavedPanProfile {
  id: string
  label: string
  pan: string
  createdAt: string
}

export interface IpoCheckSnapshot {
  pans: SavedPanProfile[]
  updatedAt: string
}

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/

export function normalizePanInput(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
}

export function isValidIndianPan(pan: string): boolean {
  return PAN_REGEX.test(pan.trim().toUpperCase())
}

export function maskPan(pan: string): string {
  const clean = pan.trim().toUpperCase()
  if (clean.length !== 10) return clean
  return `${clean.slice(0, 5)}••••${clean.slice(9)}`
}

export const ipoCheckStore = createPersistentStore<IpoCheckSnapshot>({
  storageKey: 'mcore.ipocheck.pans.v1',
  backupFilenamePrefix: 'mcore-ipo-pans-backup',
  createDefault: () => ({
    pans: [],
    updatedAt: new Date(0).toISOString(),
  }),
  parse: (raw) => {
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as Partial<IpoCheckSnapshot>
      if (!parsed || !Array.isArray(parsed.pans)) return null

      const pans: SavedPanProfile[] = []
      const seen = new Set<string>()
      for (const item of parsed.pans) {
        if (!item || typeof item !== 'object') continue
        const candidate = item as Partial<SavedPanProfile>
        const cleanPan = typeof candidate.pan === 'string' ? normalizePanInput(candidate.pan) : ''
        if (!isValidIndianPan(cleanPan) || seen.has(cleanPan)) continue
        seen.add(cleanPan)
        pans.push({
          id: typeof candidate.id === 'string' && candidate.id ? candidate.id : crypto.randomUUID(),
          label:
            typeof candidate.label === 'string' && candidate.label.trim()
              ? candidate.label.trim()
              : 'Account',
          pan: cleanPan,
          createdAt:
            typeof candidate.createdAt === 'string'
              ? candidate.createdAt
              : new Date().toISOString(),
        })
      }

      return {
        pans,
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      }
    } catch {
      return null
    }
  },
  hasSeedData: (snap) => snap.pans.length > 0,
})
