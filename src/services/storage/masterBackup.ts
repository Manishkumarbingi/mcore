import { billsStore } from './billsStore'
import { expensesStore } from './expensesStore'
import { homeLayoutStore } from './homeLayoutStore'
import { ipoCheckStore } from './ipoCheckStore'
import { plannerStore } from './plannerStore'
import { recipesStore } from './recipesStore'

interface MCoreMasterBackup {
  app: 'MCore'
  schemaVersion: 1
  exportedAt: string
  bills: ReturnType<typeof billsStore.load>
  expenses: ReturnType<typeof expensesStore.load>
  recipes: ReturnType<typeof recipesStore.load>
  ipoCheck?: ReturnType<typeof ipoCheckStore.load>
  planner?: ReturnType<typeof plannerStore.load>
  homeLayout: ReturnType<typeof homeLayoutStore.load>
}

export function exportMasterBackupFile(): void {
  const bundle: MCoreMasterBackup = {
    app: 'MCore',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    bills: billsStore.load(),
    expenses: expensesStore.load(),
    recipes: recipesStore.load(),
    ipoCheck: ipoCheckStore.load(),
    planner: plannerStore.load(),
    homeLayout: homeLayoutStore.load(),
  }

  const payload = JSON.stringify(bundle, null, 2)
  const blob = new Blob([payload], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const day = new Date().toISOString().slice(0, 10)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `mcore-master-backup-${day}.json`
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function importMasterBackupJson(rawJson: string): {
  ok: boolean
  message: string
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<MCoreMasterBackup> | null
    if (!parsed || typeof parsed !== 'object' || parsed.app !== 'MCore') {
      return { ok: false, message: 'Not a valid MCore Master Backup JSON file.' }
    }

    let restoredSections = 0
    if (parsed.bills) {
      const res = billsStore.importBackupJson(JSON.stringify(parsed.bills))
      if (res.ok) restoredSections += 1
    }
    if (parsed.expenses) {
      const res = expensesStore.importBackupJson(JSON.stringify(parsed.expenses))
      if (res.ok) restoredSections += 1
    }
    if (parsed.recipes) {
      const res = recipesStore.importBackupJson(JSON.stringify(parsed.recipes))
      if (res.ok) restoredSections += 1
    }
    if (parsed.ipoCheck) {
      const res = ipoCheckStore.importBackupJson(JSON.stringify(parsed.ipoCheck))
      if (res.ok) restoredSections += 1
    }
    if (parsed.planner) {
      const res = plannerStore.importBackupJson(JSON.stringify(parsed.planner))
      if (res.ok) restoredSections += 1
    }
    if (parsed.homeLayout) {
      const res = homeLayoutStore.importBackupJson(JSON.stringify(parsed.homeLayout))
      if (res.ok) restoredSections += 1
    }

    if (restoredSections === 0) {
      return { ok: false, message: 'No recognizable module data found in backup.' }
    }

    return {
      ok: true,
      message: `Restored ${restoredSections} MCore data sections successfully.`,
    }
  } catch {
    return { ok: false, message: 'Could not parse backup JSON file.' }
  }
}
